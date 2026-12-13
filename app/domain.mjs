// SPDX-License-Identifier: AGPL-3.0-or-later
import {mayEditResponse} from '../public/record-editing.mjs';
import {randomUUID, createHash} from 'node:crypto';
import {validPeriod,calendarFor,schoolOfClass} from '../public/periods.mjs';
export const VERSION='0.8.0';
export function assert(ok,message,status=400){if(!ok)throw Object.assign(new Error(message),{status});}
export function text(value,label,max=1000,required=false){assert(typeof value==='string',`${label}: informe um texto.`);const v=value.trim();assert(v.length<=max,`${label}: limite de ${max} caracteres.`);assert(!required||v.length>0,`${label}: preencha este campo.`);return v;}
const str=(v,label,max=1000,required=false)=>text(v??'',label,max,required);
const number=(v,min,max,label)=>{assert(Number.isFinite(v)&&v>=min&&v<=max,`${label}: valor inválido.`);return v;};
const identifier=v=>{assert(typeof v==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(v),'Identificador inválido.');return v;};
const date=v=>{assert(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v,'Informe uma data válida.');return v;};
const revision=v=>{assert(Number.isInteger(v)&&v>=1,'Revisão inválida.');return v;};
export const now=()=>new Date().toISOString();
export const id=()=>randomUUID();
export function blankSlide(title='Nova página',body=''){return {id:id(),title,body,strokes:[]};}
export function seed(){
 const classes=[{id:'turma-1001',name:'1001 · turma fictícia',subject:'Sociologia'},{id:'turma-1002',name:'1002 · turma fictícia',subject:'Filosofia'}];
 const names=[['Ana Clara Almeida','Álvaro Mendes','Beatriz Costa','Caio Ferreira','Lívia Santos','Miguel Ribeiro'],['Alice Nascimento','Bruno Martins','Clara Oliveira','Davi Souza','Elisa Rocha','João Pedro Lima']];
 const students=classes.flatMap((c,i)=>names[i].map((name,n)=>({id:`estudante-${i}-${n}`,classId:c.id,name})));
 const lesson={id:'aula-exemplo',classId:classes[0].id,title:'Redes sociais e convivência',subject:'Sociologia',date:new Date().toISOString().slice(0,10),trimester:3,objectives:'Distinguir opinião, informação e evidência ao analisar a circulação de mensagens.',content:'Uma mensagem pode circular rapidamente sem que sua origem seja conhecida. Em grupo, discutimos como verificar a autoria, a data e o contexto de uma publicação. A análise sociológica também considera como pertencimento, interesses e desigualdades influenciam o que vemos e compartilhamos.',question:'Uma mensagem sem fonte circula no grupo da turma. Quais duas ações você adotaria antes de compartilhá-la? Justifique.',links:[],published:true,revision:1,createdAt:now(),updatedAt:now()};
 return {schema:1,classes,students,lessons:[lesson],boards:[{lessonId:lesson.id,revision:1,slides:[blankSlide('Antes de compartilhar…','O que faz uma informação parecer confiável?'),blankSlide('Investigar a mensagem','AUTORIA · DATA · CONTEXTO\nQue evidências sustentam a afirmação?'),blankSlide('Uma decisão responsável','Escreva duas atitudes possíveis e explique suas razões.')]}],responses:[]};
}
export function lessonFields(v,state){
 assert(v&&typeof v==='object','Aula inválida.');
 const classId=identifier(v.classId);assert(state.classes.some(c=>c.id===classId),'Turma não encontrada.');
 const year=+date(v.date).slice(0,4),schoolId=schoolOfClass(state,classId);
 assert(validPeriod(state,schoolId,year,v.trimester),'Selecione um período letivo válido para a escola e o ano.');
 const period=calendarFor(state,schoolId,year).periods[v.trimester-1];assert(!period.start||v.date>=period.start&&v.date<=period.end,'A data da aula está fora do período letivo selecionado.');
 assert(typeof v.published==='boolean','Situação da aula inválida.');
 assert(Array.isArray(v.links)&&v.links.length<=10,'Use até dez links por aula.');
 const links=v.links.map(l=>{const label=str(l.label,'Nome do material',120,true),url=str(l.url,'Endereço do material',2000,true);let u;try{u=new URL(url);}catch{assert(false,'Informe um link completo, começando por https:// ou http://.');}assert(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password,'Use links HTTP ou HTTPS sem credenciais.');return {label,url:u.href};});
 return {classId,title:str(v.title,'Título',140,true),subject:str(v.subject,'Disciplina',100,true),date:date(v.date),trimester:v.trimester,objectives:str(v.objectives,'Objetivos',2000),content:str(v.content,'Conteúdo',16000,v.published && !v.materials?.length),question:str(v.question,'Atividade',4000,v.published),links,published:v.published};
}
export function slidesFields(v){
 assert(Array.isArray(v)&&v.length>0&&v.length<=20,'A lousa deve ter de 1 a 20 páginas.');
 const ids=new Set();return v.map(s=>{const sid=identifier(s.id);assert(!ids.has(sid),'Há páginas repetidas.');ids.add(sid);assert(Array.isArray(s.strokes)&&s.strokes.length<=300,'Use até 300 traços por página.');
  return {id:sid,title:str(s.title,'Título da página',140),body:str(s.body,'Texto da página',1800),strokes:s.strokes.map(t=>{assert(/^#[a-fA-F0-9]{6}$/.test(t.color),'Cor inválida.');assert(Array.isArray(t.points)&&t.points.length>0&&t.points.length<=1000,'Traço inválido.');return {color:t.color,width:number(t.width,1,12,'Espessura'),points:t.points.map(p=>{assert(Array.isArray(p)&&p.length===2,'Ponto inválido.');return [number(p[0],0,1200,'Posição horizontal'),number(p[1],0,675,'Posição vertical')];})};})};
 });
}
export function putLesson(state,input){
 const current=input.id?state.lessons.find(x=>x.id===input.id):null;
 assert(!input.id||current,'Aula não encontrada.',404);
 if(current)assert(input.revision===current.revision,'A aula foi alterada em outra aba. Reabra-a antes de salvar.',409);
 if(current && (current.classId!==input.classId || current.subject!==input.subject)){
  assert(!state.mindMaps?.some(m=>m.lessonId===current.id),'Desvincule o mapa mental antes de alterar a turma ou o componente da aula.');
  if(current.classId!==input.classId)assert(!state.managementRecords?.some(r=>r.lessonId===current.id),'Desvincule a aula do acompanhamento da gestão antes de alterar a turma.');
 }
 const materials=input.materials ?? current?.materials ?? [];
 const fields=lessonFields({...input,materials},state),stamp=now();
 if(current&&fields.classId!==current.classId)assert(!state.responses.some(r=>r.lessonId===current.id),'Esta aula já recebeu respostas. Mantenha a turma para preservar o histórico.');
 const lesson={...fields,materials,id:current?.id||id(),revision:(current?.revision||0)+1,createdAt:current?.createdAt||stamp,updatedAt:stamp};
 if(current)state.lessons[state.lessons.indexOf(current)]=lesson;else {assert(state.lessons.length<500,'Limite do piloto: 500 aulas.');state.lessons.push(lesson);state.boards.push({lessonId:lesson.id,revision:1,slides:[blankSlide(lesson.title)]});}
 return lesson;
}
export function putBoard(state,input){
 const b=state.boards.find(x=>x.lessonId===input.lessonId);assert(b,'Lousa não encontrada.',404);assert(input.revision===b.revision,'A lousa foi alterada em outra aba. Reabra-a antes de salvar.',409);b.slides=slidesFields(input.slides);b.revision++;return b;
}
export function submitResponse(state,input,actor){
 const lesson=state.lessons.find(x=>x.id===input.lessonId&&x.published);
 assert(lesson,'A aula não está publicada.',404);
 const student=state.students.find(x=>x.id===input.studentId&&x.classId===lesson.classId);
 assert(student&&student.status!=='cancelado','Estudante não pertence à turma desta aula.',403);
 assert(input.lessonRevision===lesson.revision,'A aula mudou. Reabra a atividade para responder à versão atual.',409);
 if(actor?.role==='estudante')assert(actor.studentId===student.id,'Responda apenas pela sua conta.',403);
 const sameActivity=x=>x.lessonId===lesson.id&&x.studentId===student.id;
 const simulated=Boolean(actor&&actor.role!=='estudante');
 const existing=input.id?state.responses.find(x=>sameActivity(x)&&x.id===input.id):
  state.responses.find(x=>sameActivity(x)&&(simulated?x.simulated===true&&x.submittedBy===actor.id:x.simulated!==true));
 if(input.id){
  assert(existing&&existing.id===input.id,'Entrega não encontrada.',404);
  assert(mayEditResponse(existing,actor),'Somente a autoria pode editar esta entrega.',403);
  assert(input.revision===existing.revision,'A entrega ou a devolutiva mudou. Confira a versão atual.',409);
  const updated=str(input.text,'Resposta',6000,true);
  if(updated===existing.text)return existing;
  const history=existing.history||[];
  assert(history.length<200,'O histórico desta entrega atingiu 200 revisões.');
  existing.history=[...history,{revision:existing.revision,text:existing.text,at:existing.updatedAt||existing.submittedAt,feedback:existing.feedback,reviewedAt:existing.reviewedAt}];
  existing.text=updated;existing.updatedAt=now();existing.revision++;
  existing.feedback='';existing.reviewedAt=null;
  return existing;
 }
 assert(!existing,'Já existe uma resposta para esta atividade. Use Editar resposta.',409);
 const r={id:id(),lessonId:lesson.id,studentId:student.id,text:str(input.text,'Resposta',6000,true),questionSnapshot:lesson.question,lessonTitleSnapshot:lesson.title,submittedAt:now(),feedback:'',reviewedAt:null,revision:1};
 if(actor){r.submittedBy=actor.id;r.simulated=actor.role!=='estudante';}
 state.responses.push(r);return r;
}
function responseVersions(row,timestamp){
 const result={};
 if(row.submittedBy!==undefined){result.submittedBy=identifier(row.submittedBy);assert(typeof row.simulated==='boolean','Origem da resposta inválida.');result.simulated=row.simulated;}
 if(row.updatedAt!==undefined)result.updatedAt=timestamp(row.updatedAt);
 if(row.history!==undefined){
  assert(Array.isArray(row.history)&&row.history.length<=200,'Histórico da resposta inválido.');
  let previous=0;
  result.history=row.history.map(h=>{
   assert(h&&Number.isInteger(h.revision)&&h.revision>previous&&h.revision<row.revision,'Revisão histórica da entrega inválida.');
   previous=h.revision;
   return {revision:h.revision,text:str(h.text,'Resposta anterior',6000,true),at:timestamp(h.at),feedback:str(h.feedback,'Devolutiva anterior',4000),reviewedAt:h.reviewedAt?timestamp(h.reviewedAt):null};
  });
 }
 return result;
}
export function putFeedback(state,input){const r=state.responses.find(x=>x.id===input.id);assert(r,'Resposta não encontrada.',404);assert(!state.students.some(p=>p.id===r.studentId&&p.status==='cancelado'),'Matrícula cancelada.');assert(input.revision===r.revision,'A devolutiva mudou. Atualize a tela.',409);r.feedback=str(input.feedback,'Devolutiva',4000,true);r.reviewedAt=now();r.revision++;return r;}
export function validateState(v,maxStudents=1000,maxClasses=50){
 assert(v&&v.schema===1,'Backup de versão incompatível.');
 for(const [k,max] of Object.entries({classes:maxClasses,students:maxStudents,lessons:500,boards:500,responses:50000}))assert(Array.isArray(v[k])&&v[k].length<=max,`Backup inválido: ${k}.`);
 const unique=(items,key)=>{const ids=items.map(x=>x[key]);assert(new Set(ids).size===ids.length,'Há identificadores repetidos no backup.');};
 const classes=v.classes.map(c=>({id:identifier(c.id),schoolId:c.schoolId,name:str(c.name,'Turma',120,true),subject:str(c.subject,'Disciplina',100,true)}));unique(classes,'id');
 const students=v.students.map(s=>{assert(classes.some(c=>c.id===s.classId),'Vínculo de estudante inválido.');return {id:identifier(s.id),classId:s.classId,name:str(s.name,'Nome',180,true)};});unique(students,'id');
 const partial={classes,students,academicCalendars:v.academicCalendars},timestamp=(s)=>{assert(typeof s==='string'&&!Number.isNaN(Date.parse(s)),'Data do histórico inválida.');return s;};
 const lessons=v.lessons.map(l=>({...lessonFields(l,partial),id:identifier(l.id),revision:revision(l.revision),createdAt:timestamp(l.createdAt),updatedAt:timestamp(l.updatedAt)}));unique(lessons,'id');
 const boards=v.boards.map(b=>{assert(lessons.some(l=>l.id===b.lessonId),'Lousa sem aula.');return {lessonId:b.lessonId,revision:revision(b.revision),slides:slidesFields(b.slides)};});unique(boards,'lessonId');assert(boards.length===lessons.length,'Cada aula precisa de uma lousa.');
 const responses=v.responses.map(r=>{const l=lessons.find(x=>x.id===r.lessonId);assert(l&&students.some(s=>s.id===r.studentId&&(s.classId===l.classId||v.students.find(p=>p.id===s.id)?.history?.some(h=>h.classId===l.classId))),'Resposta com vínculo inválido.');return {id:identifier(r.id),lessonId:r.lessonId,studentId:r.studentId,text:str(r.text,'Resposta',6000,true),questionSnapshot:str(r.questionSnapshot,'Atividade original',4000,true),lessonTitleSnapshot:str(r.lessonTitleSnapshot,'Título original',140,true),submittedAt:timestamp(r.submittedAt),feedback:str(r.feedback,'Devolutiva',4000),reviewedAt:r.reviewedAt?timestamp(r.reviewedAt):null,revision:revision(r.revision),...responseVersions(r,timestamp)};});unique(responses,'id');assert(new Set(responses.map(r=>JSON.stringify([r.lessonId,r.studentId,r.simulated===true?r.submittedBy:null]))).size===responses.length,'Há entregas repetidas.');
 return {schema:1,classes,students,lessons,boards,responses};
}
export const checksum=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function makeBackup(state,profile){const payload={state,profile};return {format:'mosaico-piloto-local',schema:1,version:VERSION,exportedAt:now(),checksum:checksum(payload),payload};}
export function readBackup(v){assert(v?.format==='mosaico-piloto-local'&&v.schema===1,'Selecione um backup do Mosaico piloto. Backups do sistema escolar anterior ainda não são importados.');assert(v.checksum===checksum(v.payload),'A cópia está incompleta ou foi alterada.');const state=validateState(v.payload.state);const profile={name:str(v.payload.profile?.name,'Professor',120,true),school:str(v.payload.profile?.school,'Instituição',180,true)};return {state,profile};}
