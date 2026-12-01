// SPDX-License-Identifier: AGPL-3.0-or-later
import {assert,id,text} from './domain.mjs';
import {managementFunctions} from '../public/work-areas.mjs';
import {roles,owner,change} from './institution.mjs';
export function allUsers(store){return [owner(store.get('profile'),store.get('auth')?.login),...(store.get('users')||[])];}
export const safeUser=u=>{const {password,...publicData}=u;return publicData;};
export function updateUser(store,actor,v,hashPassword){
 assert(actor.role==='admin','Somente o administrador gerencia os acessos.',403);
 assert(v.id!=='admin','O administrador principal é editado em Cópias e acesso.');
 const s=store.get('state'),users=store.get('users')||[],c=v.id?users.find(x=>x.id===v.id):null;assert(!v.id||c,'Usuário não encontrado.');
 const login=text(v.login,'Nome de acesso',60,true).toLowerCase();assert(/^[a-z0-9._-]{3,60}$/.test(login),'Use de 3 a 60 letras sem acento, números, ponto, traço ou sublinhado.');assert(login!=='admin'&&login!==(store.get('auth')?.login||'admin')&&!users.some(x=>x.id!==c?.id&&x.login===login),'Este nome de acesso já existe.');
 assert(Object.keys(roles).filter(x=>x!=='admin').includes(v.role),'Perfil inválido.');
 if(v.role==='gestao')assert(managementFunctions.includes(v.function),'Escolha a função da gestão escolar para definir as áreas de trabalho da conta.');
 assert(Array.isArray(v.schoolIds)&&v.schoolIds.every(sid=>s.schools.some(x=>x.id===sid)),'Escolas inválidas.');
 if(v.role!=='rede')assert(v.schoolIds.length>0,'Vincule pelo menos uma escola.');else assert(s.networks.some(n=>n.id===v.networkId),'Selecione a rede da secretaria.');
 const assignments=(v.assignments||[]).map(a=>{assert(s.classes.some(c=>c.id===a.classId&&v.schoolIds.includes(c.schoolId)),'Vínculo com turma fora das escolas autorizadas.');return {classId:a.classId,subject:text(a.subject,'Disciplina',100,true)};});
 if(v.role==='docente')assert(assignments.length>0,'Vincule pelo menos uma turma e disciplina.');
 if(v.role==='estudante')assert(s.students.some(p=>p.id===v.studentId&&v.schoolIds.includes(p.schoolId)&&p.status==='ativo'),'Selecione um estudante ativo da escola.');
 const professionalId=String(v.professionalId||'');if(professionalId){assert(['docente','gestao'].includes(v.role),'Vincule cadastros profissionais apenas aos perfis Professor ou Gestão.');const professional=s.professionals.find(p=>p.id===professionalId);assert(professional&&v.schoolIds.includes(professional.schoolId),'Cadastro profissional fora das escolas autorizadas.');assert(!users.some(x=>x.id!==c?.id&&x.professionalId===professionalId),'Este profissional já possui acesso. Edite a conta existente.');}
 if(v.role==='estudante')assert(!users.some(x=>x.id!==c?.id&&x.role==='estudante'&&x.studentId===v.studentId),'Este estudante já possui acesso. Edite a conta existente.');
 let password=c?.password;if(v.password){assert(typeof v.password==='string'&&v.password.length>=10&&v.password.length<=256,'Use uma senha com 10 a 256 caracteres.');password=hashPassword(v.password);}assert(password,'Crie a senha do novo acesso.');
 const result={...change(c,v),professionalId,login,name:text(v.name,'Nome',180,true),role:v.role,function:text(v.function||'', 'Função institucional',120),active:v.active!==false,networkId:v.role==='rede'?v.networkId:'',schoolIds:[...new Set(v.schoolIds)],assignments,studentId:v.role==='estudante'?v.studentId:'',password};
 const i=users.findIndex(x=>x.id===result.id);if(i<0)users.push(result);else users[i]=result;store.set('users',users);return safeUser(result);
}
