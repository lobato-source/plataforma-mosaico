// SPDX-License-Identifier: AGPL-3.0-or-later
import {assert,id,text} from './domain.mjs';
import {allUsers,safeUser} from './access.mjs';
import {recordAudit,roles,schoolsFor} from './institution.mjs';
import {managementFunctions,managementForNetwork,areasFor,workAreas} from '../public/work-areas.mjs';
import {managementProfiles} from '../public/management-profiles.mjs';

export const primary='principal';
const extraRoles=['admin','gestao','docente','rede'];
const emptyGrants=()=>({revision:0,items:[]});
export const grantsFor=(store,userId)=>(store.get('functionGrants')||{})[userId]||emptyGrants();

function validScope(s,g){
 if(g.role==='admin')return true;
 if(g.role==='rede')return s.networks.some(n=>n.id===g.networkId);
 if(!s.schools.some(x=>x.id===g.schoolId))return false;
 return g.role!=='docente'||g.assignments.some(a=>s.classes.some(c=>c.id===a.classId&&c.schoolId===g.schoolId));
}
function profileUser(account,g,s){
 if(g===null)return safeUser(account);
 const assignments=g.assignments.filter(a=>s.classes.some(c=>c.id===a.classId&&c.schoolId===g.schoolId));
 return {...safeUser(account),role:g.role,function:g.function,schoolIds:g.schoolId?[g.schoolId]:[],networkId:g.networkId,assignments,studentId:'',professionalId:''};
}
export function chooseUser(s,account,grants,profileId,schoolId=''){
 if(account.role==='estudante'&&profileId!==primary)return null;
 const g=profileId===primary?null:grants.items.find(x=>x.id===profileId&&validScope(s,x));
 if(g===undefined)return null;
 const u=profileUser(account,g,s),schools=schoolsFor(s,u);
 const school=schools.find(x=>x.id===schoolId)||schools[0];
 const network=s.networks.find(n=>n.id===(school?.networkId||u.networkId));
 const spec=managementForNetwork(network,u.function);
 return {...u,profileId,functionLabel:u.role==='gestao'?spec?.label||u.function:roles[u.role],managementDomains:u.role==='gestao'?spec?.domains||[]:areasFor(u)};
}
export function choicesFor(s,account,grants){
 const items=[{id:primary},...(account.role==='estudante'?[]:grants.items.filter(g=>validScope(s,g)))];
 return items.map(g=>{
  const u=chooseUser(s,account,grants,g.id);
  const schools=schoolsFor(s,u);
  const scope=u.role==='admin'?'Toda a instalação':u.role==='rede'?s.networks.find(n=>n.id===u.networkId)?.name:schools.map(x=>x.name).join(', ');
  return {id:g.id,label:u.functionLabel,scope:scope||'Sem escola vinculada'};
 });
}
export function modifyGrants(store,actor,v){
 assert(actor.role==='admin','Somente a administração atribui funções.',403);
 const account=allUsers(store).find(x=>x.id===v.userId);
 assert(account&&account.role!=='estudante','Selecione uma conta profissional.',404);
 const configs=store.get('functionGrants')||{},old=configs[account.id]||emptyGrants();
 assert(v.revision===old.revision,'As funções mudaram. Atualize antes de salvar.',409);
 const s=store.get('state');let items=[...old.items];
 const index=v.id?items.findIndex(g=>g.id===v.id):-1;
 assert(!v.id||index>=0,'Função adicional não encontrada.',404);
 if(v.remove){assert(index>=0,'Selecione a função a remover.');items.splice(index,1);}
 else{
  assert(extraRoles.includes(v.role),'Função inválida.');
  const schoolId=['gestao','docente'].includes(v.role)?v.schoolId:'',networkId=v.role==='rede'?v.networkId:'';
  assert(!schoolId||s.schools.some(x=>x.id===schoolId),'Escola inválida.');
  const fn=v.role==='gestao'?v.function:'';
  if(v.role==='gestao')assert(managementFunctions.includes(fn),'Escolha a função de gestão.');
  const assignments=[];
  if(v.role==='docente'){
   assert(Array.isArray(v.assignments)&&v.assignments.length>0&&v.assignments.length<=1000,'Vincule pelo menos uma turma e disciplina.');
   for(const a of v.assignments){
    assert(s.classes.some(c=>c.id===a.classId&&c.schoolId===schoolId),'Escolha uma turma da escola desta função.');
    const subject=text(a.subject,'Disciplina',100,true);
    if(!assignments.some(x=>x.classId===a.classId&&x.subject===subject))assignments.push({classId:a.classId,subject});
   }
  }
  const g={id:index>=0?v.id:id(),role:v.role,function:fn,schoolId,networkId,assignments};
  assert(validScope(s,g),'Selecione a escola ou rede da função.');
  const same=p=>p.role===g.role&&p.function===fn&&p.schoolId===schoolId&&p.networkId===networkId;
  assert(!items.some((p,i)=>i!==index&&same(p)),'Esta função já está atribuída para este âmbito.');
  assert(!(v.role==='admin'&&account.role==='admin'),'A conta já administra esta instalação.');
  if(index>=0)items[index]=g;else items.push(g);
  assert(items.length<=60,'Limite de funções adicionais por conta atingido.');
 }
 configs[account.id]={revision:old.revision+1,items};store.set('functionGrants',configs);
 recordAudit(s,actor,v.remove?'Função adicional removida':'Função adicional atribuída ou editada',account.id);store.set('state',s);
 return configs[account.id];
}
export function setManagementRule(s,u,v){
 const n=s.networks.find(x=>x.id===v.networkId);
 assert(n&&(u.role==='admin'||u.role==='rede'&&u.networkId===n.id),'Esta regra pertence à administração da rede.',403);
 assert(Object.hasOwn(managementProfiles,v.key),'Função inválida.');
 assert((n.rulesRevision||0)===v.revision,'A matriz de atribuições mudou. Atualize a página.',409);
 const next={...n.managementRules};
 if(v.reset)delete next[v.key];
 else{
  const label=text(v.label,'Nome da função',100,true);
  assert(Array.isArray(v.domains)&&v.domains.every(k=>Object.hasOwn(workAreas,k)),'Confira as áreas autorizadas.');
  next[v.key]={label,domains:[...new Set(v.domains)]};
 }
 n.managementRules=next;n.rulesRevision=(n.rulesRevision||0)+1;n.revision=(n.revision||0)+1;
 recordAudit(s,u,'Matriz de atribuições da rede atualizada',n.id);return n;
}
