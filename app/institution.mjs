// SPDX-License-Identifier: AGPL-3.0-or-later
import {assert,id,now,text,validateState,checksum,VERSION} from './domain.mjs';
import {studentViewState} from './student-access.mjs';
import {externalUrl,bulletinKinds} from '../public/student-portal.mjs';
import {stages} from '../public/school-stages.mjs';
import {validateAmendments} from './record-amendments.mjs';
import {validStageLevel} from '../public/school-stages.mjs';
import {managementProfiles} from '../public/management-profiles.mjs';
import {followupIndex} from './followup-class.mjs';
import {areasFor,canReadOffice,workAreas,workStatus,mapNodesError} from '../public/work-areas.mjs';
import {defaultPeriods,calendarError,validPeriod,periodLabel,schoolOfClass,usedCalendarKeys} from '../public/periods.mjs';
export const roles={admin:'Administrador da instalação',rede:'Secretaria de Educação',gestao:'Gestão escolar',docente:'Professor(a)',estudante:'Estudante'};
export const educationLists=['educationPolicies','studyPlans','secondCalls','careRecords','frequencyTotals','mindMaps','managementRecords'];
export const extraLists=['attendance','incidents','requests','grades','councils','reports','followups','bulletins','resources','reservations','professionals','audit'];
export const norm=v=>String(v||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').trim().toLocaleLowerCase('pt-BR');
function migrateV2(state,profile={}){
 if(state.schema===2)return state;
 assert(state.schema===1,'A base é de uma versão não reconhecida.');
 const s=structuredClone(state);s.schema=2;
 s.networks=[{id:'rede-inicial',name:'Meu espaço educacional',type:'individual',revision:1}];
 s.schools=[{id:'escola-inicial',networkId:'rede-inicial',name:profile.school||'Escola de demonstração',inep:'',city:'',revision:1}];
 s.classes=s.classes.map(c=>({...c,schoolId:'escola-inicial',year:new Date().getFullYear(),subjects:[c.subject],revision:1}));
 s.students=s.students.map(p=>({...p,schoolId:'escola-inicial',registration:'',status:'ativo',history:[],guardianName:'',guardianContact:'',revision:1}));
 s.lessons=s.lessons.map(l=>({...l,schoolId:'escola-inicial',authorId:'admin'}));
 s.subjects=[...new Set(s.classes.map(c=>c.subject))].map(name=>({id:id(),schoolId:'escola-inicial',name,active:true,revision:1}));
 for(const key of extraLists)s[key]=[];
 s.settings={supportUrl:'',mascotName:'',notice:'Edição local. Pessoas de exemplo são fictícias.'};return s;
}
export function migrate(state,profile={}){
 if(state.schema===4)return state;
 if(state.schema===3){
  const next=structuredClone(state);next.schema=4;
  for(const key of educationLists)next[key]=[];
  return next;
 }
 const s=structuredClone(state.schema===1?migrateV2(state,profile):state);assert(s.schema===2,'A base é de uma versão não reconhecida.');
 s.schema=3;s.academicCalendars=[];const years=new Map();
 const add=(schoolId,year)=>{if(schoolId&&Number.isInteger(+year)&&+year>=2000&&+year<=2100)years.set(schoolId+'|'+year,{schoolId,year:+year});};
 for(const c of s.classes)add(c.schoolId,c.year);
 for(const l of s.lessons)add(l.schoolId,l.date.slice(0,4));
 for(const key of ['grades','councils','requests','reports'])for(const x of s[key])add(x.schoolId,x.year);
 for(const v of years.values())s.academicCalendars.push({id:id(),revision:1,...v,kind:'trimestral',periods:defaultPeriods()});
 if(!s.settings.mascotName)s.settings.mascotName='Lupi';
 for(const x of s.reports)if(x.trimester&&!x.snapshot.periodLabel)x.snapshot.periodLabel=periodLabel(s,x.schoolId,x.year,x.trimester);
 return migrate(s,profile);
}
export function owner(profile,login='admin'){return {id:'admin',login,name:profile?.name||'Administrador',role:'admin',active:true,assignments:[],schoolIds:[],networkId:'',revision:1};}
export const isManager=u=>['admin','gestao'].includes(u.role);
export function schoolsFor(s,u){
 if(u.role==='estudante'){
  const person=s.students.find(p=>p.id===u.studentId&&p.status==='ativo');
  return person?s.schools.filter(c=>c.id===person.schoolId&&u.schoolIds?.includes(c.id)):[];
 }
 return s.schools.filter(c=>u.role==='admin'||u.role==='rede'&&c.networkId===u.networkId||u.schoolIds?.includes(c.id));}
export function requireSchool(s,u,schoolId,manage=false){assert(schoolsFor(s,u).some(c=>c.id===schoolId),'Você não tem acesso a esta escola.',403);if(manage)assert(isManager(u),'Esta ação é reservada à gestão escolar.',403);return schoolId;}
export function classAllowed(s,u,classId,subject){const c=s.classes.find(x=>x.id===classId);if(!c||!schoolsFor(s,u).some(x=>x.id===c.schoolId))return false;if(isManager(u))return true;if(u.role==='rede')return false;if(u.role==='estudante')return s.students.some(p=>p.id===u.studentId&&p.classId===classId);return (u.assignments||[]).some(a=>a.classId===classId&&(!subject||a.subject===subject));}
export function requireClass(s,u,classId,subject){assert(classAllowed(s,u,classId,subject),'Turma ou disciplina fora do seu vínculo.',403);return s.classes.find(c=>c.id===classId);}
export function visibleState(s,u,schoolId){
 const allowed=schoolsFor(s,u),selected=schoolId||allowed[0]?.id||'';
 if(selected)requireSchool(s,u,selected);
 const school=allowed.find(x=>x.id===selected);
 if(u.role==='estudante')return studentViewState(s,u,school);
 const v=structuredClone(s);
 const calendarUsage=usedCalendarKeys(s).filter(k=>allowed.some(c=>k.startsWith(c.id+'|')));
 v.academicCalendars=s.academicCalendars.filter(c=>allowed.some(x=>x.id===c.schoolId));
 v.networks=s.networks.filter(n=>u.role==='admin'||u.role==='rede'&&n.id===u.networkId||allowed.some(c=>c.networkId===n.id));v.schools=allowed;
 const metrics=allowed.map(c=>({schoolId:c.id,school:c.name,classes:s.classes.filter(x=>x.schoolId===c.id).length,students:s.students.filter(x=>x.schoolId===c.id&&x.status==='ativo').length,lessons:s.lessons.filter(x=>x.schoolId===c.id).length}));
 v.classes=s.classes.filter(c=>c.schoolId===selected&&classAllowed(s,u,c.id));
 const cs=new Set(v.classes.map(c=>c.id));
 v.students=s.students.filter(p=>p.schoolId===selected&&cs.has(p.classId)&&(u.role!=='estudante'||p.id===u.studentId)).map(p=>{if(p.socialName)p={...p,...(isManager(u)?{legalName:p.name}:{}),name:p.socialName};if(!isManager(u)){const {guardianContact,guardianName,...rest}=p;return rest;}return p;});
 const tracking=followupIndex(s);
 v.lessons=s.lessons.filter(l=>l.schoolId===selected&&classAllowed(s,u,l.classId,l.subject)&&(u.role!=='estudante'||l.published));
 const ls=new Set(v.lessons.map(l=>l.id));v.boards=s.boards.filter(b=>ls.has(b.lessonId));v.responses=s.responses.filter(r=>ls.has(r.lessonId)&&(u.role!=='estudante'||r.studentId===u.studentId));
 v.subjects=s.subjects.filter(x=>x.schoolId===selected&&(isManager(u)||u.role==='estudante'||u.assignments?.some(a=>a.subject===x.name)));
 for(const k of ['attendance','incidents'])v[k]=u.role==='estudante'?[]:s[k].filter(x=>ls.has(x.lessonId));
 if(s.assessmentPlans)v.assessmentPlans=(s.assessmentPlans||[]).filter(x=>x.schoolId===selected&&classAllowed(s,u,x.classId,x.subject));
 v.grades=s.grades.filter(x=>x.schoolId===selected&&classAllowed(s,u,x.classId,x.subject)&&(u.role!=='estudante'||x.studentId===u.studentId));
 for(const k of ['requests','followups']){
  v[k]=[];
  if(!['docente','gestao','admin'].includes(u.role))continue;
  for(const entry of s[k]){
   if(entry.schoolId!==selected||(!isManager(u)&&entry.authorId!==u.id))continue;
   const classId=tracking.resolve(entry);
   if(cs.has(classId))v[k].push({...entry,classId,studentName:entry.studentName||tracking.students.get(entry.studentId)?.name});
  }
 }
 v.reports=s.reports.filter(x=>x.schoolId===selected&&(isManager(u)||u.role==='docente'&&x.authorId===u.id||u.role==='estudante'&&x.studentId===u.studentId&&x.signatures.length));
 v.councils=u.role==='estudante'?[]:s.councils.filter(x=>x.schoolId===selected&&cs.has(x.classId)).map(c=>({...c,
  entries:c.entries.map(e=>({...e,studentName:e.studentName||tracking.students.get(e.studentId)?.name}))
 }));
 v.bulletins=s.bulletins.filter(x=>x.schoolId===selected);v.resources=s.resources.filter(x=>x.schoolId===selected);v.reservations=s.reservations.filter(x=>x.schoolId===selected);
 v.professionals=isManager(u)?s.professionals.filter(x=>x.schoolId===selected):[];v.audit=u.role==='admin'?s.audit.slice(-100):[];
 v.educationPolicies=(s.educationPolicies||[]).filter(r=>r.schoolId?allowed.some(c=>c.id===r.schoolId):v.networks.some(n=>n.id===r.networkId));
 for(const key of ['studyPlans','secondCalls','careRecords','frequencyTotals']){
  v[key]=['admin','gestao','docente'].includes(u.role)?(s[key]||[]).filter(x=>x.schoolId===selected&&classAllowed(s,u,x.classId,x.subject)):[];
 }
 const areaKeys=areasFor(u);
 v.managementRecords=(s.managementRecords||[]).filter(r=>r.schoolId===selected&&areaKeys.includes(r.area)&&canReadOffice(u,r));
 v.mindMaps=['gestao','admin','docente'].includes(u.role)?(s.mindMaps||[]).filter(m=>m.schoolId===selected&&classAllowed(s,u,m.classId,m.subject)):[];
 if(u.role==='estudante')v.settings={...v.settings,supportUrl:''};return {state:v,schoolId:selected,school,metrics,calendarUsage};
}
export function recordAudit(s,u,action,entityId){s.audit.push({id:id(),at:now(),userId:u.id,name:u.name,role:u.role,function:u.function||'',profileId:u.profileId||'principal',action,entityId});if(s.audit.length>5000)s.audit.splice(0,s.audit.length-5000);}
export function validDate(v){assert(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v+'T12:00Z').toISOString().slice(0,10)===v,'Informe uma data válida.');return v;}
export function change(current,input){if(current)assert(current.revision===input.revision,'Este registro mudou em outra aba. Atualize antes de salvar.',409);return {id:current?.id||id(),revision:(current?.revision||0)+1,updatedAt:now()};}
export function putInto(s,key,value){const i=s[key].findIndex(x=>x.id===value.id);if(i<0){assert(s[key].length<50000,'Limite de registros desta instalação atingido.');s[key].push(value);}else s[key][i]=value;return value;}
export function validateSnapshot(input){
 const s=input.schema===1?migrate(validateState(input)):[2,3].includes(input.schema)?migrate(input):structuredClone(input);assert(s.schema===4,'Versão de dados incompatível.');
 const unique=(a,k='id')=>assert(new Set(a.map(x=>x[k])).size===a.length,'Identificadores repetidos.');
 for(const key of ['networks','schools','subjects','academicCalendars',...extraLists,...educationLists]){assert(Array.isArray(s[key])&&s[key].length<=50000,`Dados inválidos: ${key}.`);unique(s[key]);}
 if(s.assessmentPlans!==undefined){
  assert(Array.isArray(s.assessmentPlans)&&s.assessmentPlans.length<=50000,'Planos de avaliação inválidos.');unique(s.assessmentPlans);
  const terms=new Set();
  for(const x of s.assessmentPlans){
   const term=JSON.stringify([x.classId,x.subject,x.year,x.trimester]);
   assert(!terms.has(term)&&s.classes.some(c=>c.id===x.classId&&c.schoolId===x.schoolId)&&validPeriod(s,x.schoolId,x.year,x.trimester)&&Array.isArray(x.items)&&x.items.length&&x.items.every(i=>i.max>0&&typeof i.type==='string'&&(!i.date||validDate(i.date))),'Avaliações sem vínculo ou inválidas.');terms.add(term);
  }
 }
 for(const c of s.academicCalendars){const error=calendarError(c);assert(!error,error);assert(s.schools.some(x=>x.id===c.schoolId),'Calendário sem escola.');}
 assert(new Set(s.academicCalendars.map(c=>c.schoolId+'|'+c.year)).size===s.academicCalendars.length,'Calendário repetido para escola e ano.');
 const backupBase=structuredClone(s);backupBase.schema=1;
 // Entregas históricas sobrevivem a uma transferência de turma.
 for(const r of backupBase.responses){const p=backupBase.students.find(x=>x.id===r.studentId),l=backupBase.lessons.find(x=>x.id===r.lessonId);assert(p&&l&&(p.classId===l.classId||p.history?.some(h=>h.classId===l.classId)),'Vínculo histórico de resposta inválido.');}
 validateState(backupBase,50000,50000);
 for(const c of s.schools)assert(s.networks.some(n=>n.id===c.networkId),'Escola sem rede.');
 for(const c of s.classes){assert(s.schools.some(n=>n.id===c.schoolId),'Turma sem escola.');assert(validStageLevel(c.stage,c.gradeLevel),'Turma com etapa e ano de escolaridade incompatíveis.');}
 for(const p of s.students)assert(s.classes.some(c=>c.id===p.classId&&c.schoolId===p.schoolId),'Estudante com escola divergente.');
 for(const l of s.lessons)assert(s.classes.some(c=>c.id===l.classId&&c.schoolId===l.schoolId),'Aula com escola divergente.');
 for(const key of ['attendance','incidents'])for(const x of s[key])assert(s.lessons.some(l=>l.id===x.lessonId)&&s.students.some(p=>p.id===x.studentId),'Registro sem estudante ou aula.');
 for(const key of ['requests','grades','reports','followups'])for(const x of s[key])assert(s.students.some(p=>p.id===x.studentId&&p.schoolId===x.schoolId),'Registro individual com vínculo inválido.');
 for(const key of ['councils','bulletins','resources','reservations','professionals','subjects'])for(const x of s[key])assert(s.schools.some(c=>c.id===x.schoolId),'Registro com escola inválida.');
 for(const b of s.bulletins){
  assert(!b.kind||Object.hasOwn(bulletinKinds,b.kind),'Tipo de publicação inválido.');
  assert(!b.stage||b.stage==='todos'||Object.hasOwn(stages,b.stage),'Etapa de publicação inválida.');
  assert(!b.url||typeof b.url==='string'&&b.url.length<=1000&&externalUrl(b.url),'Link de publicação inválido.');
  validDate(b.date);if(b.deadline){validDate(b.deadline);assert(b.deadline>=b.date,'Prazo anterior à publicação.');}
 }
 for(const key of ['grades','councils','requests','reports'])for(const x of s[key])if(x.trimester!=null)assert(validPeriod(s,x.schoolId,x.year,x.trimester),'Registro com período letivo inválido.');
 for(const key of ['studyPlans','secondCalls','frequencyTotals','careRecords'])for(const x of s[key]){
  assert(s.classes.some(c=>c.id===x.classId&&c.schoolId===x.schoolId),'Registro pedagógico sem turma válida.');
  const people=key==='careRecords'?x.children.map(p=>p.studentId):[x.studentId];
  assert(people.length&&people.every(id=>s.students.some(p=>p.id===id&&p.schoolId===x.schoolId)),'Registro pedagógico sem vínculo com estudante.');
  if(key==='studyPlans')assert(Array.isArray(x.periods)&&x.periods.every(p=>validPeriod(s,x.schoolId,x.year,p))&&(!x.councilId||s.councils.some(c=>c.id===x.councilId&&c.classId===x.classId&&c.year===x.year)),'Vínculo inválido no plano.');
  if(key==='secondCalls')assert(validPeriod(s,x.schoolId,x.year,x.trimester),'Período inválido na segunda chamada.');
 }
 for(const p of s.educationPolicies)assert(s.networks.some(n=>n.id===p.networkId)&&(!p.schoolId||s.schools.some(c=>c.id===p.schoolId&&c.networkId===p.networkId)),'Regra sem escola ou rede válida.');
 for(const m of s.mindMaps){
  assert(s.classes.some(c=>c.id===m.classId&&c.schoolId===m.schoolId),'Mapa mental sem turma válida.');
  const error=mapNodesError(m.nodes);
  assert(!error,error);
  assert(m.title===m.nodes.find(node=>!node.parent).label,'Título divergente do tema central.');
  text(m.subject,'Componente curricular do mapa',100,true);
  if(m.lessonId)assert(s.lessons.some(l=>l.id===m.lessonId&&l.classId===m.classId&&l.subject===m.subject),'Aula vinculada fora da turma ou componente do mapa.');
 }
 for(const r of s.managementRecords){assert(s.schools.some(c=>c.id===r.schoolId)&&workAreas[r.area]?.types.includes(r.kind)&&workStatus.includes(r.status),'Registro de gestão inválido.');}
 for(const kind of ['reports','councils','studyPlans','secondCalls','careRecords','incidents'])for(const row of s[kind])validateAmendments(kind,row);
 for(const n of s.networks)if(n.managementRules!==undefined){
  assert(n.managementRules&&typeof n.managementRules==='object'&&!Array.isArray(n.managementRules),'Matriz de atribuições inválida.');
  for(const [key,rule] of Object.entries(n.managementRules)){
   assert(Object.hasOwn(managementProfiles,key)&&rule&&Array.isArray(rule.domains)&&rule.domains.every(d=>Object.hasOwn(workAreas,d)),'Área de gestão inválida.');
   text(rule.label,'Nome da função',100,true);
  }
 }
 assert(s.settings&&typeof s.settings==='object','Configuração ausente.');return s;
}
export function makeBackup(state,profile){const payload={state,profile};return {format:'mosaico-piloto-local',schema:4,version:VERSION,exportedAt:now(),checksum:checksum(payload),payload};}
export function readBackup(v){assert(v?.format==='mosaico-piloto-local'&&[1,2,3,4].includes(v.schema),'Selecione um backup do Mosaico. Use uma cópia exportada pela própria plataforma.');assert(v.checksum===checksum(v.payload),'A cópia está incompleta ou foi alterada.');const profile={name:text(v.payload.profile?.name,'Nome',120,true),school:text(v.payload.profile?.school,'Instituição',180,true)};const state=v.payload.state.schema===1?migrate(validateState(v.payload.state),profile):validateSnapshot(v.payload.state);return {state,profile};}
