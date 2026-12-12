// SPDX-License-Identifier: AGPL-3.0-or-later
import {assert,text} from './domain.mjs';
import {requireClass,change,recordAudit,validDate,putInto} from './institution.mjs';
import {validPeriod} from '../public/periods.mjs';
import {policyFor} from '../public/education-rules.mjs';
import {isGradedStage} from '../public/school-stages.mjs';

export const sameTerm=(x,v)=>x.classId===v.classId && x.subject===v.subject && x.year===+v.year && x.trimester===+v.trimester;
export const planFor=(s,v)=>(s.assessmentPlans||[]).find(x=>sameTerm(x,v));
const date=v=>v?validDate(v):'';
function definition(x,rule){
 assert(x && typeof x==='object' && Number.isFinite(+x.max) && +x.max>0 && +x.max<=rule.max,'Confira a pontuação máxima.');
 return {type:text(x.type,'Tipo de avaliação',120,true),specification:text(x.specification??'','Especificação',120),
  unit:text(x.unit??'','Unidade temática',180),date:date(x.date),max:+x.max};
}
export function gradeItems(source,rule,old,plan){
 assert(Array.isArray(source)&&source.length===rule.items,'Confira o número de avaliações configurado.');
 const items=source.map((x,i)=>{
  assert(x && typeof x==='object','Avaliação inválida.');
  const prev=old?.items[i],shared=plan?.items[i];
  const def=definition(shared||{...prev,...x},rule);
  const dateOverride=date(x.dateOverride??prev?.dateOverride??(shared&&x.date!==shared.date?x.date:''));
  const value=v=>{
   if(v==null||v==='')return null;
   assert(['string','number'].includes(typeof v)&&Number.isFinite(+v)&&+v>=0&&+v<=def.max,'Uma nota ou recuperação excede o máximo da avaliação ou é inválida. Confira os valores antes de aplicar.');
   return +v;
  };
  return {...def,date:dateOverride||def.date,dateOverride,score:value(x.score),noa:value(x.noa)};
 });
 assert(Math.abs(items.reduce((a,b)=>a+b.max,0)-rule.max)<.001,'A soma das avaliações deve corresponder à escala do período.');
 return items;
}
export function assessmentPlan(s,u,v){
 assert(['admin','gestao','docente'].includes(u.role),'Função sem acesso às avaliações.',403);
 const subject=text(v.subject,'Componente',100,true),group=requireClass(s,u,v.classId,subject),schoolId=group.schoolId;
 const year=+v.year,trimester=+v.trimester;
 assert(isGradedStage(group.stage)&&Number.isInteger(year)&&year>=2000&&year<=2100&&validPeriod(s,schoolId,year,trimester),'Confira a etapa, o ano e o período da turma.');
 const key={classId:group.id,subject,schoolId,year,trimester};
 const rule=policyFor(s,schoolId,year),current=planFor(s,key);
 assert((current?.revision||0)===Number(v.revision||0),'Outra pessoa alterou as avaliações. Recarregue antes de aplicar.',409);
 assert(Array.isArray(v.items)&&v.items.length===rule.items,'Confira o número de avaliações configurado.');
 const plan={...change(current,v),...key,items:v.items.map(x=>definition(x,rule)),authorId:u.id,authorName:u.name};
 gradeItems(plan.items,rule,null,plan);
 const active=new Set(s.students.filter(p=>p.classId===group.id&&p.status==='ativo').map(p=>p.id));
 const affected=s.grades.filter(x=>sameTerm(x,key)&&active.has(x.studentId));
 const updated=affected.map(g=>({...g,...change(g,g),items:gradeItems(g.items.map(x=>({...x,dateOverride:x.dateOverride??x.date??''})),rule,g,plan)}));
 for(const call of s.secondCalls.filter(x=>sameTerm(x,key)&&active.has(x.studentId))){
  assert(call.score==null||call.score<=plan.items[call.slot-1]?.max,'A segunda chamada possui nota superior ao novo máximo.');
 }
 s.assessmentPlans??=[];
 putInto(s,'assessmentPlans',plan);
 updated.forEach(g=>putInto(s,'grades',g));
 recordAudit(s,u,'Avaliações da turma atualizadas',plan.id);
 return plan;
}
