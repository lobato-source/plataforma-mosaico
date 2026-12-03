// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createServer} from '../app/server.mjs';
import {visibleState} from '../app/institution.mjs';
import {firstState} from '../app/onboarding.mjs';
import {schoolWork} from '../app/workspace.mjs';
import {chooseUser} from '../app/function-grants.mjs';

test('titular entra como docente ou diretor sem herdar privilégios da outra função',async t=>{
 const dir=mkdtempSync(path.join(tmpdir(),'mosaico-funcoes-'));
 const {server}=createServer({dataDir:dir});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(async()=>{await new Promise(r=>server.close(r));rmSync(dir,{recursive:true,force:true});});
 const base='http://127.0.0.1:'+server.address().port;let cookie='';
 const call=(route,body,extraHeaders={})=>fetch(base+'/api/'+route,{method:body?'POST':'GET',headers:{Cookie:cookie,...(body?{Origin:base,'Content-Type':'application/json'}:{}),...extraHeaders},body:body?JSON.stringify(body):undefined});
 async function ok(route,body){const r=await call(route,body),v=await r.json();assert.equal(r.status,200,route+' '+JSON.stringify(v));return v;}
 const password='Teste-local-060-somente';
 await ok('setup',{login:'teste.local',name:'Profissional fictício',password,school:'Escola Alfa',initialData:'demo'});
 async function login(){const r=await call('login',{login:'teste.local',password});assert.equal(r.status,200);cookie=r.headers.get('set-cookie').split(';')[0];}
 await login();
 const data=await ok('state'),sid=data.schoolId,schoolB=(await ok('institutions',{kind:'school',name:'Escola Beta',networkId:data.school.networkId})).result;
 assert.equal(data.user.role,'admin');const c=data.state.classes[0];
 const teacher={userId:'admin',revision:0,role:'docente',schoolId:sid,assignments:[{classId:c.id,subject:c.subject}]};
 const g1=(await ok('function-grants',teacher)).result;
 assert.equal((await call('function-grants',teacher)).status,409);
 const g2=(await ok('function-grants',{userId:'admin',revision:g1.revision,role:'gestao',function:'Direção Adjunta',schoolId:schoolB.id})).result;
 await ok('logout',{});await login();
 assert.equal((await ok('session')).needsChoice,true);
 assert.equal((await call('state')).status,403);
 assert.equal((await call('backup')).status,403);
 assert.equal((await call('function',{profileId:'perfil-que-nao-existe'})).status,403);
 await ok('function',{profileId:g1.items[0].id});
 const asTeacher=await ok('state');
 assert.equal(asTeacher.user.role,'docente');assert.equal(asTeacher.state.classes.length,1);assert.equal(asTeacher.schoolId,sid);assert.equal(asTeacher.profileGrants,null);
 assert.equal((await call('context',{schoolId:schoolB.id})).status,403);
 assert.equal((await call('function-grants',{...teacher,revision:2})).status,403);
 assert.equal((await call('users',{role:'admin'})).status,403);
 const director=g2.items[1];await ok('function',{profileId:director.id});
 assert.equal((await ok('state')).schoolId,schoolB.id);
 assert.equal((await call('context',{schoolId:schoolB.id},{'X-Mosaico-Funcao':g1.items[0].id})).status,409);
 const action={schoolId:schoolB.id,area:'financeira',kind:'Despesa prevista',date:'2026-12-03',responsible:'Direção',detail:'Material fictício',title:'Reposição',status:'A planejar',amount:18};
 assert.equal((await call('management-records',action)).status,403);
 await ok('function',{profileId:'principal'});
 const spec={networkId:data.school.networkId,key:'direcao_adjunta',label:'Vice-direção',domains:['financeira'],revision:0};
 await ok('management-policy',spec);assert.equal((await call('management-policy',spec)).status,409);
 await ok('function',{profileId:director.id});
 const newState=await ok('state');assert.equal(newState.user.functionLabel,'Vice-direção');assert.deepEqual(newState.user.managementDomains,['financeira']);
 const saved=(await ok('management-records',action)).result;assert.equal(saved.office,'direcao_adjunta');
 assert.equal((await call('backup')).status,403);
 await ok('function',{profileId:'principal'});await ok('function-grants',{userId:'admin',revision:2,id:director.id,remove:true});
 assert.equal((await call('function',{profileId:director.id})).status,403);
});
test('portfólios por função separam registros da mesma área e preservam registros legados',()=>{
 const s=firstState('Escola','demo'),sid=s.schools[0].id;
 const actor=fn=>chooseUser(s,{id:'p',name:'Coordenação',role:'gestao',function:fn,schoolIds:[sid],assignments:[]},{items:[]},'principal',sid);
 const pedagogical=actor('Coordenação Pedagógica'),education=actor('Coordenação Educacional');
 const card={schoolId:sid,area:'aprendizagem',kind:'Intervenção pedagógica',status:'Em andamento',title:'Projeto',date:'2026-12-03',responsible:'Equipe',detail:'Exemplo'};
 const saved=schoolWork(s,pedagogical,card);
 assert.equal(visibleState(s,education,sid).state.managementRecords.length,0);
 assert.throws(()=>schoolWork(s,education,{...saved,title:'Outro registro'}),/outra área/);
 delete saved.office;
 assert.equal(visibleState(s,education,sid).state.managementRecords.length,1);
});
