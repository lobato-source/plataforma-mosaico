// SPDX-License-Identifier: AGPL-3.0-or-later
import {managementProfiles} from '../public/management-profiles.mjs';
import {assert,text,now} from './domain.mjs';
import {change,requireSchool,requireClass,isManager,putInto,recordAudit,validDate} from './institution.mjs';
import {workAreas,areasFor,managementForNetwork,canReadOffice,officeKey,workStatus,mapColors,mapNodesError,mapMaxNodes} from '../public/work-areas.mjs';
const str=(v,k,max,required=false)=>text(v??'',k,max,required);
export function saveMindMap(s,u,v){
 assert(['admin','gestao','docente'].includes(u.role),'Mapas reservados à equipe escolar.',403);
 const old=v.id?s.mindMaps.find(m=>m.id===v.id):null;assert(!v.id||old,'Mapa indisponível.',404);
 const subject=str(v.subject,'Componente curricular',100,true),c=requireClass(s,u,v.classId,subject);
 if(old){requireClass(s,u,old.classId,old.subject);assert(isManager(u)||old.authorId===u.id,'Somente a autoria ou a gestão pode editar.',403);}
 const lessonId=v.lessonId||'';
 if(lessonId)assert(s.lessons.some(l=>l.id===lessonId&&l.classId===c.id&&l.subject===subject),'Vincule uma aula da mesma turma e componente.');
 assert(Array.isArray(v.nodes)&&v.nodes.length>=1&&v.nodes.length<=mapMaxNodes,'Use de 1 a 100 tópicos.');
 const nodes=v.nodes.map(n=>{
  assert(n&&typeof n==='object','Tópico inválido.');
  return {id:n.id,parent:n.parent??'',label:str(n.label,'Tópico',110,true),note:str(n.note,'Anotação',1800),color:mapColors.includes(n.color)?n.color:mapColors[0]};
 });
 const error=mapNodesError(nodes);
 assert(!error,error);
 const m={...change(old,v),schoolId:c.schoolId,classId:c.id,subject,lessonId,title:nodes.find(n=>!n.parent).label,nodes,authorId:old?.authorId||u.id,authorName:old?.authorName||u.name};
 putInto(s,'mindMaps',m);recordAudit(s,u,'Mapa mental salvo',m.id);return m;
}
export function schoolWork(s,u,v,materials=[]){
 const sid=requireSchool(s,u,v.schoolId),network=s.networks.find(n=>s.schools.some(c=>c.id===sid&&c.networkId===n.id));
 const allowed=u.role==='gestao'?managementForNetwork(network,u.function)?.domains||[]:areasFor(u);
 assert(allowed.includes(v.area),'Esta área pertence a outra função da equipe.',403);
 const old=v.id?s.managementRecords.find(x=>x.id===v.id):null;assert(!v.id||old,'Registro indisponível.',404);
 const activeOffice=officeKey(u),target={...u,managementDomains:allowed};
 if(old)assert(old.schoolId===sid&&old.area===v.area&&canReadOffice(target,old),'Este registro pertence a outra área ou função.',403);
 const office=old?(old.office||''):u.role==='admin'?(v.office||''):activeOffice;
 if(office){
  const pos=office==='secretaria'?'Secretaria':managementProfiles[office]?.label;
  assert(pos&&managementForNetwork(network,pos)?.domains.includes(v.area),'Escolha uma área atribuída a esta função.');
 }
 const area=workAreas[v.area];assert(area.types.includes(v.kind)&&workStatus.includes(v.status),'Tipo ou situação inválidos.');
 const date=validDate(v.date),due=v.due?validDate(v.due):'';
 const amount=v.amount==null||v.amount===''?null:Number(v.amount);
 const financial=v.area==='financeira'&&v.kind!=='Prestação de contas';
 assert(financial?(Number.isFinite(amount)&&amount>=0&&amount<=1e12):amount===null,'Confira o valor do lançamento financeiro.');
 const classId=v.classId||'',studentId=v.studentId||'',lessonId=v.lessonId||'';
 if(classId)assert(s.classes.some(c=>c.id===classId&&c.schoolId===sid),'Turma fora da escola selecionada.');
 if(studentId)assert(classId&&s.students.some(p=>p.id===studentId&&p.status!=='cancelado'&&p.schoolId===sid&&(p.classId===classId||p.history?.some(h=>h.classId===classId))),'Vínculo individual inválido.');
 if(lessonId)assert(s.lessons.some(l=>l.id===lessonId&&l.schoolId===sid&&l.classId===classId),'Aula fora da turma selecionada.');
 const outcome=str(v.outcome,'Devolutiva ou resultado',2500,v.status==='Concluído');
 const record={...change(old,v),schoolId:sid,office,area:v.area,kind:v.kind,status:v.status,date,due,title:str(v.title,'Assunto',180,true),responsible:str(v.responsible,'Responsável',180,true),reference:str(v.reference,'Referência',400),detail:str(v.detail,'Registro e providências',3500,true),outcome,
  classId,studentId,lessonId,amount:amount===null?null:Math.round(amount*100)/100,materials,by:u.name,history:[...(old?.history||[]),{at:now(),by:u.name,status:v.status}]};
 putInto(s,'managementRecords',record);recordAudit(s,u,'Registro da equipe de gestão atualizado',record.id);return record;
}
