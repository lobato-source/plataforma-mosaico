// SPDX-License-Identifier: AGPL-3.0-or-later
import {assert,text} from './domain.mjs';
import {allUsers,updateUser} from './access.mjs';
import {roster} from './school.mjs';
import {modifyGrants,choicesFor,grantsFor,primary} from './function-grants.mjs';
import {managementFunctions} from '../public/work-areas.mjs';

// Only the first installation, inside the setup transaction, can seed a role.
export function firstUse(store,input,hashPassword) {
 const use=input.firstUse||'admin';
 if(use==='admin')return;
 const s=store.get('state'),actor=allUsers(store)[0],schoolId=s.schools[0].id;
 const chosen={userId:actor.id,schoolId,revision:0};
 if(use==='rede')return modifyGrants(store,actor,{...chosen,role:'rede',networkId:s.networks[0].id});
 if(managementFunctions.includes(use))return modifyGrants(store,actor,{...chosen,role:'gestao',function:use});
 assert(['docente','estudante'].includes(use),'Escolha o uso inicial.');
 const student=use==='estudante';
 const groups=input.initialData==='demo'?s.classes:[roster(s,actor,{kind:'class',name:input.firstClass,
  schoolId,subject:input.firstSubject,year:new Date().getFullYear(),stage:input.firstStage||'regular',gradeLevel:input.firstLevel})];
 if(!student){
  store.set('state',s);
  return modifyGrants(store,actor,{...chosen,role:'docente',assignments:groups.map(c=>({classId:c.id,subject:c.subject}))});
 }
 const person=roster(s,actor,{kind:'student',name:text(input.learnerName,'Nome do estudante',120,true),schoolId,classId:groups[0].id});
 assert(input.learnerPassword!==input.password,'Use uma senha diferente para o estudante e para a administração.');
 assert(input.learnerPassword===input.learnerRepeat,'As senhas do estudante precisam ser iguais.');
 store.set('state',s);
 updateUser(store,actor,{role:'estudante',login:input.learnerLogin,password:input.learnerPassword,name:person.name,schoolIds:[schoolId],studentId:person.id},hashPassword);
 return {studentLogin:input.learnerLogin.trim().toLowerCase()};
}

// Login preference only narrows a set already authorized on the server.
export function selectUse(store,user,requested){
 const state=store.get('state'),grants=grantsFor(store,user.id),choices=choicesFor(state,user,grants);
 if(!requested)return choices.length>1?null:primary;
 const matches=choices.filter(c=>{
  const g=c.id===primary?user:grants.items.find(r=>r.id===c.id);
  return g&&(g.role==='gestao'?g.function:g.role)===requested;
 });
 assert(matches.length,'Essa função não está vinculada à sua conta. Selecione “Minhas funções disponíveis” ou fale com a administração.',403);
 return matches.length===1?matches[0].id:null;
}
