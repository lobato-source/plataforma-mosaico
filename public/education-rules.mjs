// SPDX-License-Identifier: AGPL-3.0-or-later
import {calendarFor} from './periods.mjs';

export {stages} from './school-stages.mjs';
export function policyFor(s,schoolId,year) {
  const networkId=s.schools.find(x=>x.id===schoolId)?.networkId;
  const matches=(s.educationPolicies||[]).filter(x=>x.year===+year);
  const rule=matches.find(x=>x.schoolId===schoolId)||matches.find(x=>!x.schoolId&&x.networkId===networkId);
  if(rule)return rule;
  const periods=calendarFor(s,schoolId,year).periods.length;
  return {schoolId,year:+year,max:10,minimum:5,annual:5*periods,method:'sum',recovery:'Recuperação',trigger:50,
    recoveryMode:'best',attendance:75,items:3,reference:'',revision:0};
}
export const educationalIncidents=['Caderno não apresentado na conferência','Caderno apresentado sem registro da atividade solicitada','Registro incompleto da atividade no caderno','Avaliação entregue a lápis','Indício de uso de recurso ou comunicação não autorizados','Tentativa observada de consulta ou comunicação não autorizada','Uso de recurso ou comunicação não autorizados verificado'];
export function initialItems(rule) {
  if(rule.max===10&&rule.items===3)return [3,3,4].map(max=>({type:'Prova escrita',max,score:null,noa:null}));
  const cents=Math.round(rule.max*100),step=Math.floor(cents/rule.items);
  return Array.from({length:rule.items},(_,i)=>({type:'Prova escrita',max:(i===rule.items-1?cents-step*i:step)/100,score:null,noa:null}));
}
export function underRecovery(score,maximum,threshold) {
  return score!=null&&Math.round(score*100)*10000<Math.round(maximum*100)*Math.round(threshold*100);
}
function recovered(base,redo,max,mode,trigger) {
  if(redo==null)return base;
  if(mode==='threshold')return underRecovery(redo,max,trigger)?base:redo;
  return base==null?redo:Math.max(base,redo);
}
export function periodResult(g) {
  if(!g)return null;
  if(g.consolidated!=null)return +g.consolidated;
  if(!g.items?.length)return null;
  const {max=10,mode='best',trigger=50}=g.scoring||{};
  const values=g.items.map(a=>recovered(a.score,a.noa,a.max,mode,trigger));
  const complete=values.every(v=>v!=null);
  const sum=values.reduce((a,v)=>a+(v??0),0);
  if(!complete&&g.quarterlyNoa==null)return null;
  const subtotal=complete||mode==='best'?Math.min(max,Math.round(sum*100)/100):null;
  return recovered(subtotal,g.quarterlyNoa,max,mode,trigger);
}
export function annualResult(grades,periods,rule) {
  const values=periods.map(p=>{
    const entries=grades.filter(g=>g.trimester===p.number);
    return entries.length===1?periodResult(entries[0]):null;
  });
  if(values.some(x=>x==null))return null;
  const sum=values.reduce((a,b)=>a+b,0);
  return Math.round(100*(rule.method==='mean'?sum/values.length:sum))/100;
}
export function attendanceMinimum(stage,rule) {
  if(stage==='creche')return null;
  return stage==='pre'?60:rule.attendance;
}
export function attendanceResult(s,studentId,schoolId,year) {
  const official=(s.frequencyTotals||[]).find(x=>x.schoolId===schoolId&&x.year===+year&&x.studentId===studentId);
  if(official)return {percent:100*official.present/official.taught,present:official.present,taught:official.taught,official:true};
  const lessons=new Set(s.lessons.filter(l=>l.schoolId===schoolId&&+l.date.slice(0,4)===+year).map(l=>l.id));
  const statuses=s.attendance.filter(a=>a.studentId===studentId&&lessons.has(a.lessonId)).flatMap(a=>a.statuses);
  const present=statuses.filter(x=>x==='P').length;
  return {percent:statuses.length?100*present/statuses.length:null,present,taught:statuses.length,official:false};
}
export const planBlocks={goals:'Metas da recomposição · competências e habilidades',methodology:'Metodologia · procedimentos e estratégias',assessment:'Composição formativa · formas de avaliação',schedule:'Cronograma de desenvolvimento · prazos de execução'};
export const planStages=['Rascunho','Entregue ao conselho','Em acompanhamento','Concluída'];
export const callStages=['Pendente','Agendada','Realizada','Não compareceu','Dispensada'];
export const careTypes=['Observação cotidiana','Intercorrência','Comunicação ou providência','Acompanhamento'];
export const careCategories=['Alimentação','Sono e repouso','Higiene','Acidente ou queda','Lesão ou marca observada','Alteração de saúde observada','Interação ou conflito','Participação','Relato recebido','Comunicação com a família','Orientação da direção','Acompanhamento pedagógico','Outra'];
export const childRoles=['Principal','Afetada','Envolvida','Testemunha','Mencionada'];
export const careFields={place:'Local',context:'Contexto',source:'Fonte do registro',facts:'Fatos observados',account:'Fala ou relato recebido',interpretation:'Interpretação pedagógica',actions:'Providências em ordem cronológica',outcome:'Resultado observado',communication:'Comunicação e resposta',witnesses:'Testemunhas adultas ou função',pending:'Pendência e responsável',mirrorRef:'Data ou referência da pasta física'};
