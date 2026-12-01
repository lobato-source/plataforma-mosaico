// SPDX-License-Identifier: AGPL-3.0-or-later
import {assert,text} from './domain.mjs';
import {requireSchool,change,recordAudit,putInto} from './institution.mjs';
import {policyFor} from '../public/education-rules.mjs';
import {calendarError,calendarFor,calendarUsed} from '../public/periods.mjs';
export function configureCalendar(s,u,v){
 assert(['admin','gestao','rede'].includes(u.role),'Configuração reservada à gestão e à secretaria de educação.',403);
 requireSchool(s,u,v.schoolId);
 const year=+v.year,current=s.academicCalendars.find(c=>c.schoolId===v.schoolId&&c.year===year);
 const periods=Array.isArray(v.periods)?v.periods.map((p,i)=>({number:i+1,label:text(p.label,'Nome do período',80,true),start:p.start||'',end:p.end||''})):[];
 const next={schoolId:v.schoolId,year,kind:v.kind,periods};const error=calendarError(next);assert(!error,error);
 const policy=policyFor(s,v.schoolId,year);
 if(policy.id)assert(policy.annual<=policy.max*(policy.method==='sum'?periods.length:1),'O novo calendário é incompatível com o mínimo anual configurado.');
 const original=calendarFor(s,v.schoolId,year);
 if(calendarUsed(s,v.schoolId,year))assert(original.kind===next.kind&&JSON.stringify(original.periods.map(p=>p.label))===JSON.stringify(periods.map(p=>p.label)),'Este ano já tem registros. O formato, a quantidade e os nomes dos períodos ficam preservados. Configure outro ano ou mantenha a organização atual.');
 for(const l of s.lessons.filter(l=>l.schoolId===v.schoolId&&+l.date.slice(0,4)===year)){
  const p=periods[l.trimester-1];assert(p&&(!p.start||(l.date>=p.start&&l.date<=p.end)),'As datas propostas excluem uma aula já registrada no respectivo período. Confira o calendário.');
 }
 const result=putInto(s,'academicCalendars',{...change(current,v),...next});recordAudit(s,u,'Períodos letivos configurados',result.id);return result;
}
