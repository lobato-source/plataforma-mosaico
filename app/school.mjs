// SPDX-License-Identifier: AGPL-3.0-or-later
import {gradeItems,planFor,sameTerm} from './assessments.mjs';
import {assert,id,now,text} from './domain.mjs';
import {isManager,requireSchool,requireClass,classAllowed,change,putInto,recordAudit,validDate,norm,roles} from './institution.mjs';
import {followupIndex} from './followup-class.mjs';
import {validPeriod,periodLabel,lessonPeriod} from '../public/periods.mjs';
import {isGradedStage,isInfantStage,validStageLevel,gradeLevels} from '../public/school-stages.mjs';
import {externalUrl,bulletinKinds} from '../public/student-portal.mjs';
import {policyFor,periodResult,stages} from '../public/education-rules.mjs';
const str=(v,label,max=2000,required=false)=>text(v??'',label,max,required);
const year=v=>{assert(Number.isInteger(+v)&&+v>=2000&&+v<=2100,'Ano inválido.');return +v;};
const pick=(v,choices,label)=>{assert(choices.includes(v),`${label}: opção inválida.`);return v;};
const find=(s,key,v)=>{const c=v.id?s[key].find(x=>x.id===v.id):null;assert(!v.id||c,'Registro não encontrado.',404);return c;};
export function roster(s,u,v){
 const teacher=u.role==='docente'&&v.kind==='student';
 const schoolId=requireSchool(s,u,v.schoolId,!teacher);let result;
 if(v.kind==='class'){
  const c=find(s,'classes',v);if(c)assert(c.schoolId===schoolId,'Turma de outra escola.',403);
  const subject=str(v.subject,'Disciplina principal',100,true),name=str(v.name,'Turma',120,true),yr=year(v.year);
  assert(!s.classes.some(x=>x.id!==c?.id&&x.schoolId===schoolId&&x.year===yr&&norm(x.name)===norm(name)),'Esta turma já está cadastrada neste ano.');
  const stage=pick(v.stage||c?.stage||'regular',Object.keys(stages),'Etapa');
  const level=Object.hasOwn(v,'gradeLevel')?v.gradeLevel:(stage===c?.stage?c.gradeLevel:null);
  assert(validStageLevel(stage,level),'Selecione um ano ou série compatível com a etapa da turma.');
  if(c&&isInfantStage(c.stage)!==isInfantStage(stage)){
   const hasGradedData=['grades','assessmentPlans','studyPlans','secondCalls'].some(key=>(s[key]||[]).some(x=>x.classId===c.id));
   assert(!(isInfantStage(stage)?hasGradedData:s.careRecords.some(x=>x.classId===c.id)),'Esta turma já possui registros específicos da etapa.');
  }
  const offered=v.subjects??c?.subjects??[];
  assert(Array.isArray(offered)&&offered.length<=100,'Confira a lista de componentes da turma.');
  const subjects=[...new Set([subject,...offered.map(x=>str(x,'Componente da turma',100,true))])];
  result=putInto(s,'classes',{...c,...change(c,v),stage,gradeLevel:gradeLevels(stage).length?Number(level):null,schoolId,name,year:yr,subject,subjects,active:v.active!==false});
 }else if(v.kind==='student'){
  const c=find(s,'students',v);if(c)assert(c.schoolId===schoolId,'Estudante de outra escola.',403);
  const group=s.classes.find(x=>x.id===v.classId&&x.schoolId===schoolId);assert(group,'Escolha uma turma da escola.');
  if(teacher){
   requireClass(s,u,group.id);
   assert(!c,'A edição do cadastro completo é reservada à gestão. Use Situação para cancelar a matrícula.',403);
   assert(!v.status||v.status==='ativo','Cadastre o estudante como ativo.');
  }
  const registration=str(v.registration,'Matrícula',80),name=str(v.name,'Nome',180,true);
  assert(!registration||!s.students.some(x=>x.id!==c?.id&&x.schoolId===schoolId&&x.registration===registration),'Matrícula já cadastrada. Use Editar para atualizar.');
  const history=[...(c?.history||[])];if(c&&c.classId!==v.classId)history.push({classId:c.classId,until:now()});
  result=putInto(s,'students',{...c,...change(c,v),schoolId,classId:group.id,name,socialName:str(v.socialName??c?.socialName,'Nome social',180),registration,status:pick(v.status||c?.status||'ativo',['ativo','transferido','cancelado'],'Situação'),history,guardianName:teacher?'':str(v.guardianName,'Responsável',180),guardianContact:teacher?'':str(v.guardianContact,'Contato',240)});
 }else if(v.kind==='subject'){
  const c=find(s,'subjects',v);if(c)assert(c.schoolId===schoolId,'Disciplina de outra escola.',403);const name=str(v.name,'Disciplina',100,true);
  assert(!s.subjects.some(x=>x.id!==c?.id&&x.schoolId===schoolId&&norm(x.name)===norm(name)),'Disciplina já cadastrada.');
  // Historical records retain their subject label; a referenced subject is archived, never physically removed.
  if(c&&c.name!==name)assert(!s.lessons.some(x=>x.schoolId===schoolId&&x.subject===c.name)&&!s.grades.some(x=>x.schoolId===schoolId&&x.subject===c.name)&&!(s.assessmentPlans||[]).some(x=>x.schoolId===schoolId&&x.subject===c.name),'Esta disciplina tem histórico. Arquive e cadastre a nova denominação.');
  result=putInto(s,'subjects',{...change(c,v),schoolId,name,active:v.active!==false});
 }else if(v.kind==='professional'){
  const c=find(s,'professionals',v);if(c)assert(c.schoolId===schoolId,'Profissional de outra escola.',403);
  const assignments=(v.assignments||[]).map(a=>{assert(s.classes.some(c=>c.id===a.classId&&c.schoolId===schoolId),'Turma do profissional inválida.');return {classId:a.classId,subject:str(a.subject,'Disciplina',100,true)};});
  result=putInto(s,'professionals',{...change(c,v),schoolId,name:str(v.name,'Nome',180,true),email:str(v.email,'E-mail',180),function:str(v.function,'Função',120,true),assignments});
 }else assert(false,'Tipo de cadastro inválido.');recordAudit(s,u,'Cadastro: '+v.kind,result.id);return result;
}
export function institution(s,u,v){
 assert(['admin','rede'].includes(u.role),'Ação reservada à administração da rede.',403);
 if(v.kind==='network'){
  assert(u.role==='admin','Somente o administrador cria redes.',403);const c=find(s,'networks',v);
  return putInto(s,'networks',{...c,...change(c,v),name:str(v.name,'Nome da rede',180,true),type:pick(v.type,['individual','municipal','estadual','privada'],'Tipo de rede')});
 }
 assert(v.kind==='school','Tipo institucional inválido.');const c=find(s,'schools',v);if(c)requireSchool(s,u,c.id);
 assert(s.networks.some(n=>n.id===v.networkId)&&(u.role==='admin'||u.networkId===v.networkId),'Rede não autorizada.',403);
 const inep=str(v.inep,'Código INEP',8);assert(!inep||/^\d{8}$/.test(inep),'O código INEP deve ter oito dígitos.');
 assert(!inep||!s.schools.some(x=>x.id!==c?.id&&x.inep===inep),'Código INEP já cadastrado.');
 return putInto(s,'schools',{...change(c,v),networkId:v.networkId,name:str(v.name,'Nome da escola',180,true),inep,city:str(v.city,'Município',180)});
}
export function takeAttendance(s,u,v){
 assert(u.role!=='estudante','A chamada é registrada pelo profissional.',403);
 const l=s.lessons.find(x=>x.id===v.lessonId);assert(l,'Aula não encontrada.');requireClass(s,u,l.classId,l.subject);
 assert(Array.isArray(v.rows)&&v.rows.length<=200,'Chamada inválida.');const seen=new Set();
 for(const r of v.rows){assert(!seen.has(r.studentId),'Estudante duplicado na chamada.');seen.add(r.studentId);assert(s.students.some(p=>p.id===r.studentId&&p.classId===l.classId&&p.status==='ativo'),'Estudante fora da turma ou inativo.');assert(Array.isArray(r.statuses)&&r.statuses.length===2,'Registre os dois tempos da aula.');
  const c=s.attendance.find(x=>x.lessonId===l.id&&x.studentId===r.studentId);const statuses=r.statuses.map(x=>pick(x,['P','F','JP','JV'],'Frequência'));
  for(let n=0;n<2;n++)if(statuses[n]==='JV'&&c?.statuses[n]!=='JV')assert(u.role==='admin'||u.role==='gestao'&&u.function==='Secretaria','A Secretaria deve validar a justificativa.',403);
  const canValidate=u.role==='admin'||u.role==='gestao'&&u.function==='Secretaria';const justification=str(r.justification,'Justificativa',1000);assert(canValidate||!statuses.includes('JV')||justification===c?.justification,'Ao alterar uma justificativa já validada, marque-a como pendente para nova conferência da Secretaria.',403);assert(!statuses.some(x=>x==='JP'||x==='JV')||justification,'Descreva a justificativa da falta.');
  putInto(s,'attendance',{...change(c,r),lessonId:l.id,studentId:r.studentId,statuses,justification,authorId:c?.authorId||u.id,updatedBy:u.name,validatedBy:statuses.includes('JV')?(canValidate?u.name:c?.validatedBy):''});
 }recordAudit(s,u,'Chamada registrada',l.id);return {count:v.rows.length};
}
export function incident(s,u,v){
 assert(u.role!=='estudante','Registro reservado aos profissionais.',403);const l=s.lessons.find(x=>x.id===v.lessonId);assert(l,'Aula não encontrada.');requireClass(s,u,l.classId,l.subject);
 const c=find(s,'incidents',v);
 const student=s.students.find(p=>p.id===v.studentId&&p.schoolId===l.schoolId);
 assert(student&&student.status!=='cancelado'&&((student.classId===l.classId&&(student.status==='ativo'||c))||(c&&student.history?.some(h=>h.classId===l.classId))),'Estudante fora da turma ou inativo.');
 if(c)assert(c.lessonId===l.id&&c.studentId===v.studentId&&(isManager(u)||c.authorId===u.id),'Você não pode alterar este registro.',403);
 assert(!c?.cancelled,'Intercorrência anulada. Use Editar por adendo.');
 const result=putInto(s,'incidents',{...change(c,v),lessonId:l.id,studentId:v.studentId,studentName:c?.studentName||student.socialName||student.name,kind:str(v.kind,'Tipo da intercorrência',150,true),description:str(v.description,'Descrição factual',1800),justification:str(v.justification,'Justificativa do estudante',1000),action:str(v.action,'Providência pedagógica',1000),cancelled:v.cancelled===true,authorId:c?.authorId||u.id,authorName:c?.authorName||u.name});
 const incidents=s.incidents.filter(x=>x.studentId===v.studentId&&!x.cancelled).filter(x=>{const a=s.lessons.find(l=>l.id===x.lessonId);return a.schoolId===l.schoolId&&a.trimester===l.trimester&&a.date.slice(0,4)===l.date.slice(0,4);});
 const yr=+l.date.slice(0,4),existing=s.requests.find(x=>x.automatic&&x.studentId===v.studentId&&x.year===yr&&x.trimester===l.trimester);
 if(incidents.length>=3&&!existing)s.requests.push({id:id(),revision:1,schoolId:l.schoolId,classId:l.classId,studentId:v.studentId,year:yr,trimester:l.trimester,reason:'Três ou mais intercorrências registradas em '+lessonPeriod(s,l)+'. Conferir o contexto antes de conversar com os responsáveis.',status:'pendente',notes:'',authorId:u.id,authorName:u.name,createdAt:now(),automatic:true,incidentIds:incidents.map(x=>x.id)});
 if(existing){existing.incidentIds=incidents.map(x=>x.id);existing.belowThreshold=incidents.length<3;existing.revision++;}
 recordAudit(s,u,v.cancelled?'Intercorrência anulada':'Intercorrência registrada',result.id);return result;
}
export const gradeTotal=periodResult;
export function grade(s,u,v){
 assert(u.role!=='estudante','Lançamento reservado aos profissionais.',403);assert(typeof v.subject==='string'&&v.subject===v.subject.trim()&&v.subject,'Escolha o componente.');const c=requireClass(s,u,v.classId,v.subject);requireSchool(s,u,c.schoolId);
 assert(s.students.some(p=>p.id===v.studentId&&p.status!=='cancelado'&&p.schoolId===c.schoolId&&(p.classId===c.id||p.history?.some(h=>h.classId===c.id))),'Estudante fora da turma.');
 assert(validPeriod(s,c.schoolId,+v.year,v.trimester),'Período letivo inválido para esta escola e ano.');
 const yr=year(v.year),t=+v.trimester,current=s.grades.find(x=>x.studentId===v.studentId&&x.classId===c.id&&x.subject===v.subject&&x.trimester===t&&x.year===yr);
 const score=(x,max)=>{if(x===null||x===undefined||x==='')return null;assert(Number.isFinite(+x)&&+x>=0&&+x<=max,'Nota fora da pontuação permitida.');return +x;};
 const rule=policyFor(s,c.schoolId,yr);assert(isGradedStage(c.stage),'Educação infantil usa acompanhamento descritivo.');
 const items=gradeItems(v.items,rule,current,planFor(s,v));
 const consolidated=score(v.consolidated,rule.max);assert(isManager(u)||consolidated===current?.consolidated||consolidated===null&&current?.consolidated==null,'A substituição de nota consolidada é reservada à gestão.',403);
 assert(isManager(u)||(v.importedAbsences==null?null:+v.importedAbsences)===(current?.importedAbsences??null),'Somente a gestão altera faltas consolidadas importadas.',403);
 const total=putInto(s,'grades',{...change(current,v),schoolId:c.schoolId,classId:c.id,studentId:v.studentId,subject:str(v.subject,'Disciplina',100,true),year:yr,trimester:t,items,recoveryDate:(v.recoveryDate??current?.recoveryDate)?validDate(v.recoveryDate??current.recoveryDate):'',recoveryStrategy:str(v.recoveryStrategy??current?.recoveryStrategy,'Estratégia de recuperação',1800),recoveryNext:str(v.recoveryNext??current?.recoveryNext,'Devolutiva e novo plano',1800),scoring:current?.scoring||(current?{max:10,mode:'best',trigger:50}:{max:rule.max,mode:rule.recoveryMode,trigger:rule.trigger}),quarterlyNoa:score(v.quarterlyNoa,rule.max),consolidated,importedAbsences:v.importedAbsences==null?null:score(v.importedAbsences,2000),authorId:u.id,authorName:u.name});
 recordAudit(s,u,'Notas atualizadas',total.id);return total;
}
export function followup(s,u,v,key='followups'){
 assert(['docente','gestao','admin'].includes(u.role),'Registro reservado à equipe escolar.',403);
 const p=s.students.find(x=>x.id===v.studentId);assert(p&&p.status!=='cancelado','Estudante cancelado ou não encontrado.');
 const c=find(s,key,v);
 const classId=c?(c.classId||followupIndex(s).resolve(c)):(v.classId||p.classId);
 const group=requireClass(s,u,classId);
 if(c)assert(group.schoolId===c.schoolId&&p.schoolId===c.schoolId&&c.studentId===p.id&&(!v.classId||v.classId===classId)&&(isManager(u)||c.authorId===u.id),'Preserve a turma e o estudante do registro autorizado.',403);
 else assert(group.schoolId===p.schoolId&&p.classId===classId&&p.status==='ativo','Escolha um estudante ativo da turma selecionada.');
 const result={...c,...change(c,v),schoolId:group.schoolId,classId,studentId:p.id,studentName:c?.studentName||p.socialName||p.name,authorId:c?.authorId||u.id,authorName:c?.authorName||u.name,status:pick(v.status||'pendente',['pendente','agendado','concluido'],'Situação'),notes:str(v.notes,'Registro do acompanhamento',2000),createdAt:c?.createdAt||now()};
 if(key==='requests'){result.reason=str(v.reason,'Motivo da conversa',2000,true);result.year=year(v.year);result.trimester=+v.trimester;assert(validPeriod(s,p.schoolId,result.year,result.trimester),'Período letivo inválido.');if(!isManager(u))assert(result.status===(c?.status||'pendente'),'A gestão registra o andamento da conversa.',403);}
 else{result.description=str(v.description,'Encaminhamento',2000,true);result.responsible=str(v.responsible,'Responsável pelo acompanhamento',180,true);result.deadline=v.deadline?validDate(v.deadline):'';}
 recordAudit(s,u,key==='requests'?'Conversa com responsável':'Acompanhamento',result.id);return putInto(s,key,result);
}
export function council(s,u,v){
 assert(u.role!=='estudante','Conselho reservado aos profissionais.',403);const group=requireClass(s,u,v.classId);const c=find(s,'councils',v);
 if(c)assert(c.classId===group.id,'Conselho de outra turma.',403);
 assert(!c||c.status!=='finalizado','Conselho finalizado. Use Editar por adendo na ata.');
 if(v.status==='finalizado')assert(isManager(u),'A gestão finaliza a ata.',403);
 assert(Array.isArray(v.entries)&&v.entries.length<=200,'Registros do conselho inválidos.');const unique=new Set();
 const previous=new Map((c?.entries||[]).map(entry=>[entry.studentId,entry]));
 const entries=v.entries.map(x=>{
  assert(!unique.has(x.studentId),'Estudante duplicado no conselho.');unique.add(x.studentId);
  const oldEntry=previous.get(x.studentId),person=s.students.find(p=>p.id===x.studentId);
  assert(person&&person.status!=='cancelado'&&person.schoolId===group.schoolId&&(person.classId===group.id||oldEntry),'Estudante de outra turma.');
  return {studentId:person.id,studentName:oldEntry?.studentName||person.socialName||person.name,strengths:str(x.strengths,'Avanços',1200),difficulties:str(x.difficulties,'Dificuldades',1200),actions:str(x.actions,'Encaminhamentos',1200),observations:str(x.observations??oldEntry?.observations,'Observações do conselho',2500),responsible:str(x.responsible,'Responsável',180),deadline:x.deadline?validDate(x.deadline):'',status:pick(x.status||'pendente',['pendente','concluido'],'Situação')};
 });
 for(const entry of previous.values())if(!unique.has(entry.studentId))entries.push(entry);
 assert(entries.length<=200,'A ata comporta até 200 estudantes.');
 assert(validPeriod(s,group.schoolId,+v.year,v.trimester),'Período letivo inválido para o conselho.');
 const result=putInto(s,'councils',{...change(c,v),schoolId:group.schoolId,classId:group.id,date:validDate(v.date),year:year(v.year),trimester:+v.trimester,summary:str(v.summary,'Síntese da reunião',6000,true),entries,status:pick(v.status||'rascunho',['rascunho','finalizado'],'Situação'),authorId:c?.authorId||u.id,authorName:c?.authorName||u.name,signatures:[]});
 recordAudit(s,u,'Conselho registrado',result.id);return result;
}
export function makeReport(s,u,studentId,v){
 assert(u.role!=='estudante','Emissão reservada aos profissionais.',403);const p=s.students.find(x=>x.id===studentId);assert(p,'Estudante não encontrado.');const group=requireClass(s,u,v.classId||p.classId,v.subject||undefined);assert(group.schoolId===p.schoolId,'Escola divergente.');
 const from=validDate(v.from),to=validDate(v.to);assert(from<=to,'O início deve ser anterior ao fim do período.');const t=v.trimester===null||v.trimester===undefined||v.trimester===''?null:+v.trimester;assert(t===null||from.slice(0,4)===to.slice(0,4),'Para filtrar um período letivo, escolha datas do mesmo ano; para atravessar anos, use Todos os períodos.');assert(t===null||validPeriod(s,group.schoolId,+from.slice(0,4),t),'Período letivo inválido para o relatório.');
 const lessons=s.lessons.filter(l=>l.classId===group.id&&l.date>=from&&l.date<=to&&(!t||l.trimester===t)&&(!v.subject||l.subject===v.subject)&&classAllowed(s,u,l.classId,l.subject));const ids=new Set(lessons.map(x=>x.id));
 const incidents=s.incidents.filter(x=>x.studentId===p.id&&ids.has(x.lessonId)&&!x.cancelled).map(x=>({...x,date:s.lessons.find(l=>l.id===x.lessonId).date,subject:s.lessons.find(l=>l.id===x.lessonId).subject}));
 const att=s.attendance.filter(x=>x.studentId===p.id&&ids.has(x.lessonId));const statuses=att.flatMap(x=>x.statuses);const absences=statuses.filter(x=>x!=='P').length;
 if(v.filter==='incidents'&&!incidents.length)return null;if(v.filter==='incidents_absences'&&!incidents.length&&!absences)return null;
 const pending=s.followups.filter(x=>x.studentId===p.id&&x.status!=='concluido'&&(isManager(u)||x.authorId===u.id)).map(x=>({description:x.description,responsible:x.responsible,deadline:x.deadline}));
 return {id:id(),revision:1,schoolId:p.schoolId,classId:group.id,studentId:p.id,subject:str(v.subject||'Disciplinas vinculadas','Disciplina',120,true),year:+from.slice(0,4),trimester:t,from,to,createdAt:now(),authorId:u.id,authorName:u.name,summary:str(v.summary,'Síntese',1500),snapshot:{periodLabel:t?periodLabel(s,p.schoolId,+from.slice(0,4),t):'',schoolName:s.schools.find(x=>x.id===p.schoolId).name,className:group.name,studentName:p.socialName||p.name,registration:p.registration,incidents,pending,present:statuses.filter(x=>x==='P').length,absences,justified:statuses.filter(x=>x==='JV').length,pendingJustifications:statuses.filter(x=>x==='JP').length,recordedLessons:att.length},signatures:[]};
}
export function batchReports(s,u,v){requireClass(s,u,v.classId,v.subject||undefined);const people=s.students.filter(p=>p.classId===v.classId&&p.status==='ativo');assert(people.length<=200,'Divida a turma em lotes de até 200 estudantes.');const reports=people.map(p=>makeReport(s,u,p.id,v)).filter(Boolean);for(const r of reports)s.reports.push(r);recordAudit(s,u,'Relatórios gerados: '+reports.length,v.classId);return {count:reports.length,ids:reports.map(x=>x.id)};}
export function signDocuments(s,u,v,image=''){
 assert(u.role!=='estudante'&&u.role!=='rede','Assinatura reservada aos profissionais vinculados.',403);assert(v.confirm===true,'Confira os documentos antes de assinar.');
 assert(Array.isArray(v.ids)&&v.ids.length>=1&&v.ids.length<=50&&new Set(v.ids).size===v.ids.length,'Selecione de 1 a 50 documentos.');const key=v.kind==='council'?'councils':'reports';
 for(const item of v.ids){const r=s[key].find(x=>x.id===item);assert(r,'Documento não encontrado.');requireClass(s,u,r.classId);if(key==='reports'&&!isManager(u))assert(r.authorId===u.id,'Relatório de outro professor.',403);if(key==='councils')assert(r.status==='finalizado','A gestão precisa finalizar a ata antes de assiná-la.');if(!r.signatures.some(x=>x.userId===u.id)){r.signatures.push({...(image?{image}:{}),userId:u.id,name:u.name,role:u.function||roles[u.role],at:now(),revision:r.revision});recordAudit(s,u,'Assinatura eletrônica registrada',r.id);}}
 return {count:v.ids.length};
}
export function bulletin(s,u,v){
 const schoolId=requireSchool(s,u,v.schoolId,true),c=find(s,'bulletins',v);
 if(c)assert(c.schoolId===schoolId,'Publicação de outra escola.',403);
 const kind=pick(v.kind??c?.kind??'aviso',Object.keys(bulletinKinds),'Tipo de publicação');
 const stage=pick(v.stage??c?.stage??'todos',['todos',...Object.keys(stages)],'Etapa');
 const date=validDate(v.date),rawDeadline=v.deadline??c?.deadline??'';
 const deadline=rawDeadline?validDate(rawDeadline):'';
 assert(!deadline||deadline>=date,'O prazo deve ser igual ou posterior à data de publicação.');
 const raw=str(v.url??c?.url??'','Link de referência',1000),url=externalUrl(raw);
 assert(!raw||url,'Informe um endereço HTTPS sem credenciais.');
 return putInto(s,'bulletins',{...change(c,v),schoolId,title:str(v.title,'Título',180,true),date,body:str(v.body,'Informações',16000,true),authorName:u.name,kind,stage,deadline,url});
}
export function resource(s,u,v){const schoolId=requireSchool(s,u,v.schoolId,true),c=find(s,'resources',v);if(c)assert(c.schoolId===schoolId,'Recurso de outra escola.',403);return putInto(s,'resources',{...change(c,v),schoolId,name:str(v.name,'Recurso',120,true),description:str(v.description,'Descrição',1000)});}
export function reservation(s,u,v){assert(u.role!=='estudante','Reserva solicitada por profissional.',403);const r=s.resources.find(x=>x.id===v.resourceId);assert(r,'Recurso não encontrado.');requireSchool(s,u,r.schoolId);const c=find(s,'reservations',v);if(c)assert(c.schoolId===r.schoolId&&(isManager(u)||c.authorId===u.id),'Reserva de outro usuário.',403);const start=String(v.start),end=String(v.end);assert(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(start)&&/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(end)&&!Number.isNaN(Date.parse(start))&&Date.parse(end)>Date.parse(start),'Informe início e fim válidos.');assert(!s.reservations.some(x=>x.id!==c?.id&&x.resourceId===r.id&&x.start<end&&x.end>start),'Este recurso já está reservado nesse intervalo.');return putInto(s,'reservations',{...change(c,v),schoolId:r.schoolId,resourceId:r.id,start,end,purpose:str(v.purpose,'Atividade',2000,true),authorId:c?.authorId||u.id,authorName:c?.authorName||u.name});}
export function settings(s,u,v){assert(u.role==='admin','Configuração reservada à administração.',403);const url=str(v.supportUrl,'Link de contribuição',1000);if(url){let parsed;try{parsed=new URL(url);}catch{assert(false,'Link de contribuição inválido.');}assert(parsed.protocol==='https:'&&['mepagaumcafe.com.br','www.mepagaumcafe.com.br'].includes(parsed.hostname)&&parsed.pathname!=='/'&&!parsed.username&&!parsed.password,'Use o endereço HTTPS do seu perfil no Me Paga Um Café.');}s.settings={...s.settings,supportUrl:url,mascotName:str(v.mascotName,'Nome do mascote',50)};return s.settings;}

// A mudança é institucional. Os registros anteriores permanecem vinculados à matrícula.
export function enrollment(s,u,v){
 assert(['admin','gestao','docente'].includes(u.role),'Acesso reservado à equipe da escola.',403);
 const p=s.students.find(p=>p.id===v.studentId);
 assert(p&&p.schoolId===v.schoolId,'Estudante não localizado nesta escola.',404);
 requireClass(s,u,p.classId);
 assert(p.status==='ativo'||p.status==='cancelado','Transferências são tratadas no cadastro.');
 const status=pick(v.status,['ativo','cancelado'],'Situação');
 assert(v.confirm===true&&status!==p.status,'Confirme a alteração de situação.');
 Object.assign(p,change(p,v),{status});
 recordAudit(s,u,status==='cancelado'?'Matrícula cancelada':'Matrícula reativada',p.id);
 return {id:p.id,status,revision:p.revision};
}
export function removeInstitution(s,u,v,accounts=[],grants={}){
 const net=v.kind==='network';
 assert(net||v.kind==='school','Tipo institucional inválido.');
 assert(u.role==='admin'||(!net&&u.role==='rede'),'Exclusão reservada à administração.',403);
 const key=net?'networks':'schools',item=s[key].find(x=>x.id===v.id);
 assert(item,'Cadastro não encontrado.',404);
 if(!net)requireSchool(s,u,item.id);
 assert(item.revision===v.revision&&v.confirm===item.name,'Confira o nome e atualize a página antes de excluir.',409);
 const links=[...accounts,...Object.values(grants).flatMap(g=>g.items||[])];
 assert(!links.some(a=>net?a.networkId===item.id:(a.schoolIds?.includes(item.id)||a.schoolId===item.id)),'Há contas ou funções vinculadas. Revise os acessos antes de excluir.',409);
 if(net)assert(!s.educationPolicies.some(r=>r.networkId===item.id),'Existem regras de avaliação vinculadas à rede.',409);
 if(net)assert(!s.schools.some(c=>c.networkId===item.id),'A rede possui escolas. Transfira ou remova as escolas vazias primeiro.',409);
 else assert(!Object.values(s).some(a=>Array.isArray(a)&&a.some(x=>x.schoolId===item.id)),'Esta escola possui turmas ou registros. Para proteger o histórico, só é possível excluir escolas vazias.',409);
 assert(s[key].length>1,net?'Mantenha pelo menos uma rede.':'Cadastre outra escola antes de excluir a única desta instalação.',409);
 s[key]=s[key].filter(x=>x!==item);
 recordAudit(s,u,(net?'Rede excluída · ':'Escola excluída · ')+item.name,item.id);
 return {id:item.id};
}
export function gradesBatch(s,u,v){
 const group=requireClass(s,u,v.classId,v.subject);
 assert(Array.isArray(v.rows)&&v.rows.length&&v.rows.length<=500,'Selecione de 1 a 500 estudantes.');
 if(v.planRevision!=null)assert(v.planRevision===(planFor(s,v)?.revision||0),'As avaliações da turma mudaram. Recarregue.',409);
 const seen=new Set();
 for(const row of v.rows){
  assert(row&&sameTerm(row,v)&&!seen.has(row.studentId),'Confira a turma, o componente e as linhas repetidas.');
  assert(s.students.some(p=>p.id===row.studentId&&p.classId===group.id&&p.status==='ativo'),'Escolha somente estudantes ativos da turma.');
  seen.add(row.studentId);
  const old=s.grades.find(x=>sameTerm(x,row)&&x.studentId===row.studentId);
  assert((old?.revision||0)===(row.revision||0),'As notas mudaram. Recarregue a turma.',409);
  grade(s,u,row);
 }
 return {count:seen.size};
}
