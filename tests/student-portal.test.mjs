// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createServer} from '../app/server.mjs';
import {firstState} from '../app/onboarding.mjs';
import {studentViewState} from '../app/student-access.mjs';
import {resultsPage,opportunityPage,opportunitiesFor,studentSections} from '../public/student-portal.mjs';

test('matrícula recebe resultados, frequência e avisos da própria etapa',()=>{
 const data=firstState('Escola de exemplo','demo');
 const person=data.students[0],other=data.students.find(p=>p.id!==person.id),group=data.classes.find(c=>c.id===person.classId);
 const school=data.schools.find(s=>s.id===person.schoolId);
 const year=2026;
 Object.assign(group,{year,stage:'fundamental_finais',gradeLevel:7});
 const lessons=[{id:'aula-nominal',schoolId:school.id,classId:group.id,published:true,date:'2026-03-03',trimester:1,subject:'Matemática'},
 {id:'chamada-pendente',schoolId:school.id,classId:group.id,published:false,date:'2026-03-04',trimester:1,subject:'Matemática'}];
 data.lessons=lessons;
 data.attendance=[{studentId:person.id,lessonId:lessons[1].id,statuses:['P','F']},{studentId:other.id,lessonId:lessons[1].id,statuses:['P','P']}];
 data.grades=[person,other].map((p,i)=>({id:'resultado-'+i,schoolId:school.id,classId:group.id,studentId:p.id,year,trimester:1,subject:'Matemática',consolidated:i?9:3.5,scoring:{max:10}}));
 data.bulletins=['todos','fundamental_finais','medio'].map(stage=>({stage,id:stage,schoolId:school.id,title:'Publicação '+stage,date:'2026-02-03',kind:stage==='todos'?'aviso':'oportunidade',body:'Texto de exemplo.'}));
 data.responses=[{id:'real',lessonId:lessons[0].id,studentId:person.id},{id:'simulada',lessonId:lessons[0].id,studentId:person.id,simulated:true},{id:'outra',lessonId:lessons[0].id,studentId:other.id}];
 const {state}=studentViewState(data,{studentId:person.id},school);
 assert.deepEqual(state.students.map(p=>p.id),[person.id]);assert.deepEqual(state.responses.map(r=>r.id),['real']);
 assert.equal(state.lessons.length,1);assert.equal(state.grades.length,1);
 assert.equal(state.studentAttendance.length,1);assert.equal(state.attendance.length,0);
 assert.deepEqual(state.bulletins.map(p=>p.id),['todos','fundamental_finais']);
 const html=resultsPage(state,person,year,1);
 assert.match(html,/3,5 \/ 10 · abaixo do mínimo/);assert.match(html,/50% de presença/);
 assert.match(resultsPage(state,person,year),/Aguardando todos os períodos/);
 assert.match(opportunityPage(state,person,true),/OBMEP/);assert.doesNotMatch(opportunityPage(state,person,true),/Enem/);
 state.classes[0].stage='pre';
 assert.match(resultsPage(state,person,year,1),/Abaixo do mínimo de 60%/);
 state.classes[0].stage='creche';
 assert.doesNotMatch(resultsPage(state,person,year,1),/Abaixo do mínimo de/);
 assert.match(studentSections(person,'avisos'),/aria-current="page">Avisos da escola/);
 assert.ok(!opportunitiesFor('fundamental_iniciais',1).some(x=>x.title.includes('Mirim')));
 assert.ok(opportunitiesFor('fundamental_iniciais',5).some(x=>x.title.includes('Mirim')));
 assert.ok(opportunitiesFor('medio',3).some(x=>x.title==='Enem'));
});

test('conta do estudante entrega e edita a atividade após simulação docente',async t=>{
 const dir=mkdtempSync(path.join(tmpdir(),'mosaico-aluno-'));
 const {server}=createServer({dataDir:dir});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{await new Promise(r=>server.close(r));rmSync(dir,{recursive:true,force:true});});
 const base='http://127.0.0.1:'+server.address().port, password='AcessoDeExemplo060';
 async function call(route,body,cookie=''){
  return fetch(base+'/api/'+route,{method:body?'POST':'GET',headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
 }
 async function ok(route,body,session){const r=await call(route,body,session);const v=await r.json();assert.equal(r.status,200,route+' '+JSON.stringify(v));return v;}
 async function login(login){const r=await call('login',{login,password});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0];}
 await ok('setup',{name:'Professora de exemplo',school:'Escola local',login:'prof.teste',password,initialData:'demo'});
 const admin=await login('prof.teste');
 const {state,schoolId}=await ok('state',undefined,admin),group=state.classes[0],person=state.students.find(p=>p.classId===group.id);
 await ok('users',{name:'Pessoa estudante',login:'matricula.teste',password,role:'estudante',studentId:person.id,schoolIds:[schoolId],active:true},admin);
 const l=(await ok('lessons',{...state.lessons.find(x=>x.classId===group.id),id:undefined,revision:undefined,title:'Atividade deste teste',published:true},admin)).result;
 const input={studentId:person.id,lessonId:l.id,lessonRevision:l.revision,text:'Resposta fictícia para o estudo.'};
 const sim=(await ok('responses',input,admin)).result;
 const student=await login('matricula.teste');
 assert.equal((await ok('state',undefined,student)).state.responses.some(r=>r.id===sim.id),false);
 const real=(await ok('responses',input,student)).result;
 assert.notEqual(real.id,sim.id);assert.equal(real.simulated,false);
 const amended=(await ok('responses',{...input,id:real.id,revision:real.revision,text:'Revisão da resposta.'},student)).result;
 assert.equal(amended.history[0].text,input.text);
 assert.equal((await call('backup',undefined,student)).status,403);
 assert.deepEqual((await ok('state',undefined,student)).state.responses.filter(r=>r.lessonId===l.id).map(r=>r.id),[real.id]);
});
