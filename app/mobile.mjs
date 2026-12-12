// SPDX-License-Identifier: AGPL-3.0-or-later
import {createHash,randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {assert,id,now} from './domain.mjs';
import {requireClass,isManager,recordAudit} from './institution.mjs';
import {takeAttendance,incident,grade,enrollment} from './school.mjs';
import {sameTerm,planFor} from './assessments.mjs';
import {policyFor,initialItems,educationalIncidents} from '../public/education-rules.mjs';
import {isGradedStage} from '../public/school-stages.mjs';

const sha=data=>createHash('sha256').update(data).digest();
const digest=data=>sha(JSON.stringify(data)).toString('hex');
const rev=x=>x?.revision||0;
const indexOf=(list,key='studentId')=>Object.fromEntries(list.map(x=>[x[key],rev(x)]));
const kinds=[...educationalIncidents,'Uso indevido de celular','Não copiou o conteúdo','Copiou parcialmente o conteúdo','Conversa paralela','Cabeça baixa durante a aula','Saída da sala','Não respondeu à chamada','Dificuldade na atividade','Conflito entre estudantes','Necessidade de apoio pedagógico','Outro fato observado'];
const token=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,90}$/.test(x);
const context=(s,u,lessonId,schoolId)=>{
 assert(['admin','gestao','docente'].includes(u.role),'O caderno é reservado à equipe escolar.',403);
 const lesson=s.lessons.find(l=>l.id===lessonId&&l.schoolId===schoolId);
 assert(lesson,'Selecione a escola e a aula de origem.',409);
 const group=requireClass(s,u,lesson.classId,lesson.subject);
 const key={classId:group.id,subject:lesson.subject,year:+lesson.date.slice(0,4),trimester:lesson.trimester};
 const plan=planFor(s,key),rule=policyFor(s,group.schoolId,key.year);
 return {lesson,group,key,plan,rule};
};
export function mobileExport(store,u,v){
 const s=store.get('state'),{lesson:l,group:c,key,plan,rule}=context(s,u,v.lessonId,v.schoolId);
 const p=s.students.filter(x=>x.classId===c.id&&x.status==='ativo').sort((a,b)=>(a.socialName||a.name).localeCompare(b.socialName||b.name,'pt-BR'));
 assert(p.length&&p.length<=500,'Escolha uma turma com 1 a 500 estudantes ativos.');
 const ids=new Set(p.map(x=>x.id)),thisLesson=x=>x.lessonId===l.id&&ids.has(x.studentId);
 const presence=s.attendance.filter(thisLesson);
 const history=s.incidents.filter(x=>thisLesson(x)&&!x.cancelled&&(isManager(u)||x.authorId===u.id));
 const marks=s.grades.filter(x=>sameTerm(x,key)&&ids.has(x.studentId));
 const defs=isGradedStage(c.stage)?(plan?.items||marks[0]?.items||initialItems(rule)):[];
 const describe=items=>items.map(x=>({type:x.type,specification:x.specification||'',unit:x.unit||'',max:x.max,date:x.dateOverride?'':x.date||''}));
 if(!plan&&marks.length)assert(marks.every(g=>digest(describe(g.items))===digest(describe(defs))),'As avaliações antigas variam entre estudantes. Confira e aplique os instrumentos da turma em Lançamento de notas antes de exportar.');
 const packageId=id(),code=randomBytes(10).toString('hex').toUpperCase(),secret=sha(code);
 const packet={format:'mosaico-caderno',version:1,packageId,exportedAt:now(),
  school:{id:c.schoolId,name:s.schools.find(x=>x.id===c.schoolId).name},class:{id:c.id,name:c.name},
  lesson:{id:l.id,title:l.title,date:l.date,...key},teacher:{name:u.name},
  students:p.map(x=>({id:x.id,name:x.socialName||x.name,status:x.status,revision:x.revision})),
  assessments:describe(defs),incidentKinds:[...new Set([...kinds,...(rule.incidentTypes||[])])],attendance:presence.map(({studentId,statuses,justification})=>({studentId,statuses,justification})),
  grades:marks.map(g=>({studentId:g.studentId,items:g.items.map(({score,noa,date,dateOverride})=>({score,noa,date,dateOverride}))})),
  incidents:history.map(({id,studentId,kind,description,action,justification})=>({id,studentId,kind,description,action,justification}))};
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',secret,iv);
 const data=Buffer.concat([cipher.update(JSON.stringify(packet)),cipher.final(),cipher.getAuthTag()]);
 assert(data.length<=8*1024*1024,'A aula excede o limite do caderno.');
 const envelope={format:'mosaico-seguro',version:1,packageId,iv:iv.toString('base64'),data:data.toString('base64')};
 store.set('mobile:'+packageId,{user:u.id,profile:u.profileId,schoolId:c.schoolId,lessonId:l.id,revision:rev(l),group:rev(c),
  key:secret.toString('hex'),created:Date.now(),plan:rev(plan),rule:digest(rule),people:indexOf(p,'id'),marks:indexOf(marks),
  presence:indexOf(presence),incidents:indexOf(history,'id')});
 return {packet:envelope,code:code.match(/.{4}/g).join('-'),count:p.length};
}
function unwrap(pack,entry){
 try{
  const data=Buffer.from(pack.data,'base64'),iv=Buffer.from(pack.iv,'base64');
  if(data.length<17||iv.length!==12)throw Error();
  const decoder=createDecipheriv('aes-256-gcm',Buffer.from(entry.key,'hex'),iv);
  decoder.setAuthTag(data.subarray(-16));
  return JSON.parse(Buffer.concat([decoder.update(data.subarray(0,-16)),decoder.final()]).toString('utf8'));
 }catch{assert(false,'O retorno foi alterado ou não corresponde ao pacote deste computador.');}
}
// A conferência e a gravação passam pelas mesmas regras. Só a última usa a transação de escrita.
export function mobileReturn(s,store,u,input,commit=false){
 const pack=input.packet;
 assert(pack?.format==='mosaico-retorno-seguro'&&pack.version===1&&token(pack.packageId),'Selecione o retorno protegido gerado pelo celular.');
 const meta=store.get('mobile:'+pack.packageId);
 assert(meta&&meta.user===u.id&&meta.profile===u.profileId&&meta.schoolId===input.schoolId,'Use o computador, a escola, a conta e a função de origem.',403);
 const {lesson:l,group:c,key,plan,rule}=context(s,u,meta.lessonId,meta.schoolId);
 const result={className:c.name,title:l.title,date:l.date,rows:[],packageId:pack.packageId};
 const request=unwrap(pack,meta);
 assert(request?.format==='mosaico-caderno-retorno'&&request.version===1&&request.packageId===pack.packageId&&Array.isArray(request.operations)&&request.operations.length&&request.operations.length<=2500,'Retorno inválido ou vazio.');
 const fingerprint=digest(request);
 if(meta.receipt){
  assert(meta.receipt===fingerprint,'Outro retorno deste pacote já foi aplicado. Gere um novo caderno.',409);
  return {...result,repeated:true};
 }
 if(commit)assert(input.confirm===true&&input.fingerprint===fingerprint,'Confira o arquivo antes de confirmar.');
 const conflict='O cadastro ou o lançamento mudou no computador. Nenhum item foi importado. Confira os registros e gere outro caderno.';
 assert(meta.revision===rev(l)&&meta.group===rev(c),conflict,409);
 const unique=new Set(),cancelled=new Set(request.operations.filter(x=>x?.kind==='cancel').map(x=>x.studentId));
 for(const op of request.operations){
  assert(token(op?.id)&&token(op.studentId)&&!unique.has(op.id)&&Object.hasOwn(meta.people,op.studentId),'Operação inválida, duplicada ou fora da lista.');
  const studentId=op.studentId,person=s.students.find(x=>x.id===studentId);
  const unit=op.kind+':'+(op.kind==='incident'?op.entryId:studentId);
  assert(!unique.has(unit)&&(!cancelled.has(studentId)||op.kind==='cancel'),'O retorno contém ações incompatíveis.');
  unique.add(unit);unique.add(op.id);
  assert(person?.classId===c.id&&person.status==='ativo'&&rev(person)===meta.people[studentId],conflict,409);
  const name=person.socialName||person.name;
  let label;
  if(op.kind==='attendance'){
   const old=s.attendance.find(x=>x.studentId===studentId&&x.lessonId===l.id);
   assert(rev(old)===(meta.presence[studentId]||0),conflict,409);
   takeAttendance(s,u,{lessonId:l.id,rows:[{studentId,statuses:op.statuses,justification:op.justification,revision:rev(old)}]});
   label='Chamada · '+op.statuses.join(' / ');
  }else if(op.kind==='incident'){
   assert(token(op.entryId),'Identificação da intercorrência inválida.');
   const old=s.incidents.find(x=>x.id===op.entryId);
   assert(old?Object.hasOwn(meta.incidents,op.entryId)&&rev(old)===meta.incidents[op.entryId]:!Object.hasOwn(meta.incidents,op.entryId),conflict,409);
   incident(s,u,{id:old?.id,revision:rev(old),studentId,lessonId:l.id,kind:op.category,description:op.description,action:op.action,justification:op.justification});
   label='Intercorrência · '+op.category;
  }else if(op.kind==='grade'){
   const old=s.grades.find(x=>sameTerm(x,key)&&x.studentId===studentId);
   assert(meta.plan===rev(plan)&&meta.rule===digest(rule)&&rev(old)===(meta.marks[studentId]||0),conflict,409);
   const defs=plan?.items||old?.items||s.grades.find(x=>sameTerm(x,key)&&Object.hasOwn(meta.marks,x.studentId))?.items||initialItems(rule);
   assert(Array.isArray(op.items)&&op.items.length===defs.length&&op.items.every(x=>x&&Object.hasOwn(x,'score')&&Object.hasOwn(x,'noa')),'Confira as notas devolvidas.');
   const items=defs.map((a,i)=>({...a,score:op.items[i].score,noa:op.items[i].noa,dateOverride:op.items[i].dateOverride||'',date:!plan&&a.dateOverride?'':a.date||''}));
   grade(s,u,{...old,...key,studentId,items,revision:rev(old)});
   label='Notas · '+items.map(x=>(x.score??'—')+(x.noa!=null?' (rec. '+x.noa+')':'')+(x.dateOverride?' em '+x.dateOverride:'')).join(' / ');
  }else if(op.kind==='cancel'){
   enrollment(s,u,{studentId,schoolId:c.schoolId,status:'cancelado',confirm:true,revision:person.revision});
   label='Cancelar matrícula em toda a plataforma';
  }else assert(false,'Tipo de operação inválido.');
  result.rows.push({name,label,kind:op.kind});
 }
 if(commit){
  store.set('mobile:'+pack.packageId,{...meta,receipt:fingerprint});
  recordAudit(s,u,'Retorno do caderno · '+result.rows.length+' registros',l.id);
 }
 return {...result,fingerprint};
}
