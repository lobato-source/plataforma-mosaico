// SPDX-License-Identifier: AGPL-3.0-or-later
// Shared, dependency-free calendar model. "trimester" is retained as a legacy storage key.
export const calendarModes={trimestral:'Trimestral (3 períodos)',bimestral:'Bimestral (4 períodos)',semestral:'Semestral (2 períodos)',anual:'Anual (1 período)',personalizado:'Personalizado'};
const counts={trimestral:3,bimestral:4,semestral:2,anual:1};
export function defaultPeriods(kind='trimestral',count=3){
 const n=counts[kind]||Math.max(1,Math.min(12,+count||3));
 const word={trimestral:'trimestre',bimestral:'bimestre',semestral:'semestre',anual:'período anual'}[kind]||'período';
 return Array.from({length:n},(_,i)=>({number:i+1,label:kind==='anual'?'Período anual':`${i+1}º ${word}`,start:'',end:''}));
}
export function calendarFor(s,schoolId,year){return s.academicCalendars?.find(c=>c.schoolId===schoolId&&c.year===+year)||{schoolId,year:+year,kind:'trimestral',periods:defaultPeriods(),revision:0};}
export function schoolOfClass(s,classId){return s.classes.find(c=>c.id===classId)?.schoolId||'escola-inicial';}
export function periodLabel(s,schoolId,year,number){return calendarFor(s,schoolId,year).periods.find(p=>p.number===+number)?.label||`${number}º período`;}
export function lessonPeriod(s,l){return periodLabel(s,l.schoolId||schoolOfClass(s,l.classId),+l.date.slice(0,4),l.trimester);}
export function validPeriod(s,schoolId,year,number){return Number.isInteger(+number)&&calendarFor(s,schoolId,year).periods.some(p=>p.number===+number);}
export function calendarUsed(s,schoolId,year){
 const y=+year;
 if(s.lessons.some(l=>(l.schoolId||schoolOfClass(s,l.classId))===schoolId&&+l.date.slice(0,4)===y))return true;
 if(['grades','assessmentPlans','councils','requests','studyPlans','secondCalls'].some(key=>(s[key]||[]).some(x=>x.schoolId===schoolId&&+x.year===y)))return true;
 return (s.reports||[]).some(x=>x.schoolId===schoolId&&x.from<=`${y}-12-31`&&x.to>=`${y}-01-01`);
}
export function usedCalendarKeys(s){
 const keys=new Set();
 for(const l of s.lessons)keys.add((l.schoolId||schoolOfClass(s,l.classId))+'|'+l.date.slice(0,4));
 for(const name of ['grades','assessmentPlans','councils','requests','studyPlans','secondCalls'])for(const x of s[name]||[])keys.add(x.schoolId+'|'+x.year);
 for(const x of s.reports||[])for(let y=+x.from.slice(0,4);y<=+x.to.slice(0,4)&&y<=2100;y++)keys.add(x.schoolId+'|'+y);
 return [...keys];
}
const isDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
export function calendarError(c){
 if(!c||!Number.isInteger(c.year)||c.year<2000||c.year>2100)return 'Informe um ano letivo entre 2000 e 2100.';
 if(!Object.hasOwn(calendarModes,c.kind))return 'Escolha uma organização válida para o ano letivo.';
 if(!Array.isArray(c.periods)||!c.periods.length||c.periods.length>12)return 'Configure de 1 a 12 períodos.';
 if(counts[c.kind]&&c.periods.length!==counts[c.kind])return 'A quantidade de períodos não corresponde à organização escolhida.';
 const labels=new Set();let end='';
 for(const [i,p] of c.periods.entries()){
  if(!p||p.number!==i+1||typeof p.label!=='string'||!p.label.trim()||p.label.length>80)return 'Cada período precisa de um nome com até 80 caracteres.';
  const key=p.label.trim().toLocaleLowerCase('pt-BR');if(labels.has(key))return 'Os nomes dos períodos não podem se repetir.';labels.add(key);
  if(typeof p.start!=='string'||typeof p.end!=='string'||!!p.start!==!!p.end)return 'Preencha as duas datas do período ou deixe ambas em branco.';
  if(p.start){if(!isDate(p.start)||!isDate(p.end)||+p.start.slice(0,4)!==c.year||+p.end.slice(0,4)!==c.year||p.start>p.end)return 'As datas devem ser válidas, em ordem e dentro do ano letivo escolhido.';if(end&&p.start<=end)return 'Os períodos datados devem seguir a ordem e não podem se sobrepor.';end=p.end;}
 }
 return '';
}
