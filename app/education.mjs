// SPDX-License-Identifier: AGPL-3.0-or-later
import {assert,text,now} from './domain.mjs';
import {requireSchool,requireClass,validDate,change,putInto,recordAudit,isManager,norm} from './institution.mjs';
import {calendarFor,validPeriod} from '../public/periods.mjs';
import {policyFor,planStages,planBlocks,callStages,careTypes,careCategories,careFields,childRoles,initialItems} from '../public/education-rules.mjs';
import {planFor} from './assessments.mjs';
import {grade} from './school.mjs';
import {isGradedStage,isInfantStage,classSeries} from '../public/school-stages.mjs';

const field=(x,name,max=2500,required=false)=>text(x??'',name,max,required);
const choice=(v,values,label)=>{assert(values.includes(v),'Confira '+label+'.');return v;};
function numeric(v,min,max,label,integer=false){
  const n=Number(v);
  assert(v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(n)&&n>=min&&n<=max&&(!integer||Number.isInteger(n)),label+' inválido.');return n;
}
const year=v=>numeric(v,2000,2100,'Ano',true);
const day=v=>v?validDate(v):'';
function previous(s,key,v){
  const old=v.id?s[key].find(x=>x.id===v.id):null;
  assert(!v.id||old,'Registro não encontrado.',404);return old;
}
export function configurePolicy(s,u,v) {
  assert(['admin','rede','gestao'].includes(u.role),'Configuração reservada à gestão.',403);
  const schoolId=v.scope==='network'?'':requireSchool(s,u,v.schoolId);
  const networkId=schoolId?s.schools.find(x=>x.id===schoolId).networkId:v.networkId;
  if(!schoolId)assert((u.role==='admin'||u.role==='rede'&&u.networkId===networkId)&&s.networks.some(x=>x.id===networkId),'Rede fora do seu acesso.',403);
  const yr=year(v.year),old=s.educationPolicies.find(x=>x.schoolId===schoolId&&x.networkId===networkId&&x.year===yr);
  assert((v.revision??0)===(old?.revision??0),'A regra mudou. Atualize antes de salvar.',409);
  const max=numeric(v.max,1,1000,'Escala'),minimum=numeric(v.minimum,0,max,'Mínimo por período');
  const method=choice(v.method,['sum','mean'],'o cálculo anual');
  const periodCount=schoolId?calendarFor(s,schoolId,yr).periods.length:12;
  const annual=numeric(v.annual,0,max*(method==='sum'?periodCount:1),'Mínimo anual');
  const additional=Array.isArray(v.incidentTypes)?v.incidentTypes:[];assert(additional.length<=40,'Use até 40 tipos locais de intercorrência.');
  const incidentTypes=[...new Set(additional.map(label=>field(label,'Tipo de intercorrência',150,true)))];
  const next={incidentTypes,planGuidance:field(v.planGuidance??old?.planGuidance,'Orientação para o PIE',1200),callGuidance:field(v.callGuidance??old?.callGuidance,'Orientação para a segunda chamada',1200),...change(old,v),schoolId,networkId,year:yr,max,minimum,annual,method,items:numeric(v.items,1,12,'Número de instrumentos',true),
    recovery:field(v.recovery,'Instrumento de recuperação',100,true),trigger:numeric(v.trigger,0,100,'Percentual de recuperação'),recoveryMode:choice(v.recoveryMode,['best','threshold'],'a regra da recuperação'),
    attendance:numeric(v.attendance,75,100,'Frequência mínima do ensino fundamental/médio'),reference:field(v.reference,'Referência da rede',400)};
  const affected=s.schools.filter(c=>schoolId?c.id===schoolId:c.networkId===networkId&&!s.educationPolicies.some(r=>r.year===yr&&r.schoolId===c.id));
  for(const c of affected){
    const count=calendarFor(s,c.id,yr).periods.length;
    assert(annual<=max*(method==='sum'?count:1),'O mínimo anual excede a escala de uma escola abrangida. Confira os períodos.');
    const before=policyFor(s,c.id,yr);
    if((s.assessmentPlans||[]).some(x=>x.schoolId===c.id&&x.year===yr)||s.grades.some(x=>x.schoolId===c.id&&x.year===yr)||s.secondCalls.some(x=>x.schoolId===c.id&&x.year===yr)){
      assert(max===before.max&&next.items===before.items,'Já há lançamentos. Preserve a escala e a quantidade de instrumentos neste ano.');
    }
  }
  putInto(s,'educationPolicies',next);recordAudit(s,u,'Regra de avaliação configurada',next.id);return next;
}
function context(s,u,v,key,subjectRequired=true){
  assert(['admin','gestao','docente'].includes(u.role),'Acesso reservado à equipe escolar.',403);
  const old=previous(s,key,v), subject=subjectRequired?field(v.subject,'Componente curricular',100,true):'';
  const c=requireClass(s,u,v.classId,subject||undefined),yr=year(v.year);
  const student=s.students.find(p=>p.id===v.studentId&&p.schoolId===c.schoolId&&(p.classId===c.id||p.history?.some(h=>h.classId===c.id)));
  assert(student&&student.status!=='cancelado','Estudante fora da turma.');
  assert(!old||(old.classId===c.id&&old.studentId===student.id&&old.year===yr&&(!subjectRequired||old.subject===subject)),'O vínculo do registro deve ser preservado.');
  return {old,c,student,base:{...change(old,v),schoolId:c.schoolId,classId:c.id,year:yr,studentId:student.id,subject}};
}
function logSave(s,u,key,record,action){
  putInto(s,key,record);recordAudit(s,u,action,record.id);return record;
}
export function studyPlan(s,u,v){
  const {old,c,student,base}=context(s,u,v,'studyPlans');
  assert(isGradedStage(c.stage),'A progressão parcial se destina ao ensino fundamental ou médio.');
  const status=choice(v.status,planStages,'a situação');
  assert(!old||old.status!=='Concluída','O plano já foi concluído.');
  assert(!old||planStages.indexOf(status)>=planStages.indexOf(old.status),'Preserve as etapas já registradas.');
  const targetYear=numeric(v.targetYear,base.year,2100,'Ano de execução',true);
  assert(!s.studyPlans.some(x=>x.id!==old?.id&&x.studentId===student.id&&x.schoolId===c.schoolId&&norm(x.subject)===norm(base.subject)&&x.year===base.year),'Já existe um plano para este componente e ano.');
  const periods=[...new Set((Array.isArray(v.periods)?v.periods:[]).map(Number))].sort((a,b)=>a-b);
  assert(periods.every(p=>validPeriod(s,c.schoolId,base.year,p)),'Período de recomposição inválido.');
  const councilId=v.councilId||'';
  if(councilId)assert(s.councils.some(x=>x.id===councilId&&x.classId===c.id&&x.year===base.year),'Escolha um conselho desta turma e ano.');
  const complete=status!=='Rascunho';
  const sections=Object.fromEntries(Object.keys(planBlocks).map(k=>[k,field(v[k],planBlocks[k],3500,complete)]));
  const diagnosis=field(v.diagnosis,'Diagnóstico das aprendizagens a recompor',2500,complete);
  const delivered=day(v.delivered),finished=day(v.finished);
  const formal=day(v.formal);
  if(formal)assert(+formal.slice(0,4)===targetYear,'A formalização deve pertencer ao ano de execução.');
  if(formal&&finished)assert(finished>=formal,'A conclusão deve ocorrer a partir da formalização.');
  const teacher=u.role==='docente'?(old?.teacher||u.name):field(v.teacher||u.name,'Docente',180,true);
  if(complete)assert(periods.length&&delivered,'Informe períodos e data da entrega do PIE.');
  assert(!finished||delivered&&finished>=delivered,'A conclusão deve ocorrer a partir da entrega.');
  const outcome=field(v.outcome,'Resultado e acompanhamento',2500,status==='Concluída');
  if(status==='Concluída')assert(finished,'Informe a data de conclusão.');
  const curriculumObjective=field(v.curriculumObjective??old?.curriculumObjective,'Objetivo curricular local',800);
  const suggestionSource=field(v.suggestionSource??old?.suggestionSource,'Origem da sugestão',1800);
  const event={at:now(),by:u.name,status};
  if(suggestionSource&&suggestionSource!==old?.suggestionSource)event.suggestionSource=suggestionSource;
  const history=[...(old?.history||[]),event];
  const result={...base,...sections,diagnosis,curriculumObjective,suggestionSource,formal,periods,status,targetYear,councilId,teacher,series:field(v.series??old?.series??classSeries(c),'Série',100,complete),city:field(v.city,'Município',120,complete),planDate:day(v.planDate)||new Date().toISOString().slice(0,10),delivered,finished,outcome,history,
    schoolName:old?.schoolName||s.schools.find(x=>x.id===c.schoolId).name,className:old?.className||c.name,studentName:old?.studentName||student.socialName||student.name,
    authorId:old?.authorId||u.id,periodNames:periods.map(p=>calendarFor(s,c.schoolId,base.year).periods[p-1].label)};
  return logSave(s,u,'studyPlans',result,'Plano individual de estudos salvo');
}
export function secondCall(s,u,v){
  const {old,c,base}=context(s,u,v,'secondCalls');
  assert(isGradedStage(c.stage),'A segunda chamada é um instrumento de avaliação do ensino fundamental ou médio.');
  const rule=policyFor(s,c.schoolId,base.year),term=Number(v.trimester);
  assert(validPeriod(s,c.schoolId,base.year,term),'Período letivo inválido.');
  const slot=numeric(v.slot,1,rule.items,'Número da avaliação',true),status=choice(v.status,callStages,'a situação');
  assert(!old?.applied,'Nota já vinculada ao lançamento original.');
  if(old)assert(old.slot===slot&&old.trimester===term,'Preserve a avaliação de origem.');
  assert(!s.secondCalls.some(x=>x.id!==old?.id&&x.schoolId===c.schoolId&&x.studentId===base.studentId&&x.subject===base.subject&&x.year===base.year&&x.trimester===term&&x.slot===slot),'Já existe segunda chamada para esta avaliação.');
  const original=validDate(v.original),scheduled=day(v.scheduled),requested=day(v.requested??old?.requested);
  assert(+original.slice(0,4)===base.year,'Confira o ano da avaliação original.');
  if(['Agendada','Realizada','Não compareceu'].includes(status))assert(scheduled,'Informe a data da segunda chamada.');
  assert(!scheduled||scheduled>=original,'A segunda chamada deve ocorrer a partir da data original.');
  const gradeRow=s.grades.find(g=>g.classId===c.id&&g.studentId===base.studentId&&g.subject===base.subject&&g.year===base.year&&g.trimester===term);
  const items=structuredClone(gradeRow?.items?.length?gradeRow.items:(planFor(s,{...base,trimester:term})?.items||initialItems(rule)));
  const max=items[slot-1].max;
  const score=v.score==null||v.score===''?null:numeric(v.score,0,max,'Nota da segunda chamada');
  assert(status==='Realizada'||score===null,'Uma nota exige situação Realizada.');
  let applied=false;
  if(v.apply===true){
    assert(status==='Realizada'&&score!=null&&gradeRow?.consolidated==null,'Confira a realização, a nota e a ausência de nota consolidada importada.');
    assert((gradeRow?.revision||0)===Number(v.gradeRevision||0),'O lançamento de notas mudou. Atualize e confira.',409);
    assert(items[slot-1].score==null,'Já existe nota na avaliação de origem. Confira o lançamento antes de modificá-lo.');
    items[slot-1].score=score;
    grade(s,u,{...gradeRow,...base,revision:gradeRow?.revision,items,trimester:term,quarterlyNoa:gradeRow?.quarterlyNoa??null,consolidated:null,importedAbsences:gradeRow?.importedAbsences??null});applied=true;
  }
  return logSave(s,u,'secondCalls',{...base,trimester:term,slot,status,original,requested,scheduled,score,applied,max,title:field(v.title,'Avaliação de origem',140,true),reason:field(v.reason,'Motivo',1200),notes:field(v.notes,'Providências',1200),by:u.name},'Segunda chamada registrada');
}
export function finalFrequency(s,u,v){
  assert(isManager(u),'Frequência oficial reservada à gestão.',403);
  const {old,base}=context(s,u,v,'frequencyTotals',false);
  assert(!s.frequencyTotals.some(x=>x.id!==old?.id&&x.schoolId===base.schoolId&&x.year===base.year&&x.studentId===base.studentId),'Já existe consolidado anual para este estudante.');
  const taught=numeric(v.taught,0.01,100000,'Carga horária letiva'),present=numeric(v.present,0,taught,'Carga horária de presença');
  return logSave(s,u,'frequencyTotals',{...base,taught,present,reference:field(v.reference,'Origem da conferência',300,true),by:u.name},'Frequência global conferida');
}
export function careRecord(s,u,v,materials=[]){
  assert(['admin','gestao','docente'].includes(u.role),'Registro reservado à equipe escolar.',403);
  const c=requireClass(s,u,v.classId),old=previous(s,'careRecords',v);
  assert(isInfantStage(c.stage),'Selecione uma turma da educação infantil.');
  assert(!old||old.classId===c.id,'Preserve a turma de origem.');
  assert(!old||isManager(u)||old.authorId===u.id,'Somente a autoria ou a gestão pode revisar.',403);
  assert(!old||old.status!=='Cancelado','Registro cancelado está preservado.');
  const status=choice(v.status,['Aberto','Em acompanhamento','Encerrado','Cancelado'],'a situação');
  const cancellation=field(v.cancellation,'Motivo do cancelamento',1200,status==='Cancelado');
  const base={...change(old,v),schoolId:c.schoolId,classId:c.id,authorId:old?.authorId||u.id,author:old?.author||u.name};
  const past=old?[...(old.versions||[]),Object.fromEntries(Object.entries(old).filter(([key])=>key!=='versions'))]:[];
  assert(past.length<200,'Limite de revisões do registro. Abra um acompanhamento relacionado.');
  if(status==='Cancelado'){assert(old,'Somente um registro existente pode ser cancelado.');return logSave(s,u,'careRecords',{...old,...base,status,cancellation,updatedBy:u.name,versions:past},'Registro de infância cancelado com justificativa');}
  assert(Array.isArray(v.children)&&v.children.length>0&&v.children.length<=200,'Indique ao menos uma criança.');
  const children=v.children.map(x=>{
    const student=s.students.find(p=>p.id===x.studentId&&p.schoolId===c.schoolId&&(p.classId===c.id||old?.children.some(k=>k.studentId===p.id)&&p.history?.some(h=>h.classId===c.id)));
    assert(student&&student.status!=='cancelado','Criança fora da turma.');return {studentId:student.id,role:choice(x.role,childRoles,'o vínculo da criança'),note:field(x.note,'Síntese individual',1000)};
  });
  assert(new Set(children.map(x=>x.studentId)).size===children.length,'Criança repetida.');
  const date=validDate(v.date),time=field(v.time,'Hora',5,true);assert(/^([01]\d|2[0-3]):[0-5]\d$/.test(time),'Hora inválida.');
  const fields=Object.fromEntries(Object.entries(careFields).map(([key,label])=>[key,field(v[key],label,2500,['facts','place'].includes(key))]));
  const pendingStatus=choice(v.pendingStatus,['Sem pendência','Pendente','Realizada','Dispensada'],'a pendência');
  const due=day(v.due);if(pendingStatus==='Pendente')assert(fields.pending&&due,'Informe pendência, responsável e prazo.');
  return logSave(s,u,'careRecords',{...base,...fields,children,date,time,year:+date.slice(0,4),status,cancellation,versions:past,updatedBy:u.name,
    type:choice(v.type,careTypes,'o tipo'),category:choice(v.category,careCategories,'a categoria'),priority:choice(v.priority,['Rotina','Atenção','Imediata'],'a prioridade'),
    mirror:choice(v.mirror,['Não se aplica','Pendente','Registrada'],'a correspondência em papel'),due,pendingStatus,materials},'Registro de educação infantil salvo');
}
