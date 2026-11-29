// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createServer} from '../app/server.mjs';
const password='SenhaLocalParaTeste123';
async function open(dir){
 const app=createServer({dataDir:dir});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
 const url=`http://127.0.0.1:${app.server.address().port}`;let cookie='';
 const call=async(route,body)=>{const res=await fetch(url+'/api/'+route,{method:body===undefined?'GET':'POST',headers:{Cookie:cookie,...(body===undefined?{}:{Origin:url,'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});const parsed=await res.json();if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0];return {status:res.status,body:parsed};};
 return {...app,call,close:async()=>{await new Promise(r=>app.server.close(r));}};
}
test('primeiro acesso personalizado, base vazia, cópia/restauração e recuperação sem perda',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mosaico-onboarding-'));let app=await open(dir);
 try{
  assert.equal((await app.call('session')).body.setup,true);
  for(const login of ['', 'ab', 'professor x','josé'])assert.equal((await app.call('setup',{name:'Docente Teste',school:'Minhas aulas',login,password})).status,400);
  const created=await app.call('setup',{name:'Docente Teste',school:'Minhas aulas',login:'PROF.LIMA',password});assert.equal(created.status,200);assert.equal(created.body.login,'prof.lima');
  assert.equal((await app.call('login',{login:'admin',password})).status,401);
  assert.equal((await app.call('login',{login:'prof.lima',password})).status,200);
  const state=(await app.call('state')).body;assert.equal(state.user.id,'admin');assert.equal(state.user.login,'prof.lima');assert.equal(state.state.students.length,0);assert.equal(state.state.classes.length,0);assert.equal(state.state.lessons.length,0);
  const backup=(await app.call('backup')).body;assert.equal(backup.payload.auth,undefined);
  assert.equal((await app.call('restore',{backup,confirm:'RESTAURAR'})).status,200);
  const collision=await app.call('users',{login:'prof.lima',name:'Outra pessoa',role:'gestao',schoolIds:[state.schoolId],password,assignments:[]});assert.equal(collision.status,400);assert.match(collision.body.error,/já existe/);
  assert.equal((await app.call('setup',{name:'Outra pessoa',school:'Outra escola',login:'outro',password})).status,409);
  const before=app.store.get('state');assert.equal((await app.call('recover',{code:'invalido',password:'NovaSenhaTeste123'})).status,401);
  const recovered=await app.call('recover',{code:created.body.recoveryCode,password:'NovaSenhaTeste123'});assert.equal(recovered.status,200);assert.equal(recovered.body.login,'prof.lima');assert.deepEqual(app.store.get('state'),before);
  assert.equal((await app.call('state')).status,401);assert.equal((await app.call('login',{login:'prof.lima',password:'NovaSenhaTeste123'})).status,200);
  assert.equal((await app.call('recover',{code:created.body.recoveryCode,password})).status,401);
  await app.close();app=await open(dir);assert.equal((await app.call('session')).body.setup,false);assert.equal((await app.call('login',{login:'prof.lima',password:'NovaSenhaTeste123'})).status,200);assert.deepEqual(app.store.get('state'),before);
 }finally{await app.close();fs.rmSync(dir,{recursive:true,force:true});}
});
test('instalação existente mantém admin, exemplos, contas, registros e código de recuperação',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mosaico-legacy-access-'));let app=await open(dir);
 try{
  const setup=await app.call('setup',{name:'Docente anterior',school:'Escola anterior',login:'admin',initialData:'demo',password});assert.equal(setup.status,200);await app.call('login',{login:'admin',password});
  const state=app.store.get('state');assert.equal(state.students.length,12);assert.equal(state.lessons.length,1);
  const extra=await app.call('users',{login:'outra.docente',name:'Outra docente',role:'docente',schoolIds:[state.schools[0].id],assignments:[{classId:state.classes[0].id,subject:state.classes[0].subject}],password});assert.equal(extra.status,200);
  state.students[0].name='Nome já registrado';app.store.set('state',state);
  const auth=app.store.get('auth');delete auth.login;app.store.set('auth',auth);const users=app.store.get('users');
  await app.close();app=await open(dir);
  assert.equal((await app.call('session')).body.setup,false);assert.equal((await app.call('login',{login:'admin',password})).status,200);assert.deepEqual(app.store.get('state'),state);assert.deepEqual(app.store.get('users'),users);assert.deepEqual(app.store.get('auth'),auth);
  assert.equal((await app.call('login',{login:'outra.docente',password})).status,200);
  assert.equal((await app.call('setup',{login:'novo',name:'Novo',school:'Nova',password})).status,409);
  const recovered=await app.call('recover',{code:setup.body.recoveryCode,password:'SenhaAtualizada123'});assert.equal(recovered.status,200);assert.equal(recovered.body.login,'admin');assert.deepEqual(app.store.get('state'),state);
 }finally{await app.close();fs.rmSync(dir,{recursive:true,force:true});}
});
