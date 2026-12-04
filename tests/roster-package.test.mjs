// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createServer} from '../app/server.mjs';
import {firstState} from '../app/onboarding.mjs';
import {owner} from '../app/institution.mjs';
import {institution,roster} from '../app/school.mjs';
import {mergeRosterPackage,packageTargets} from '../app/roster-package.mjs';

const administrator = owner({name: 'Administrador de teste'});
const schoolId = 'escola-inicial', networkId = 'rede-inicial';
function examplePackage() {
 return {format:'mosaico-turmas',schema:1,school:{name:'Escola dos Ipês de Exemplo'},classes:[
  {name:'Turma Azul',year:2026,stage:'medio',gradeLevel:2,students:[{name:'Estudante de Exemplo A',registration:'00001'}]},
  {name:'Turma Verde',year:2026,students:[{name:'Estudante de Exemplo B',registration:'00002',status:'cancelado'}]}
 ],pending:[{name:'Estudante de Exemplo C',registration:'00003',classIndexes:[0,1]}]};
}
const spec = () => ({package:examplePackage(),networkId,schoolId:''});
function save(state,user,input) {
 const preview = mergeRosterPackage(state,user,input);
 return mergeRosterPackage(state,user,{...input,fingerprint:preview.fingerprint},true);
}

test('carga institucional aditiva, reaplicação e escolha posterior da matrícula', () => {
 const state=firstState('Outra escola de exemplo','demo'), input=spec(), previous=structuredClone(state);
 const preview=mergeRosterPackage(state,administrator,input);
 assert.deepEqual(state,previous);
 assert.equal(preview.added,2); assert.deepEqual(preview.deferred,[0]);
 const saved=save(state,administrator,input);
 assert.notEqual(saved.schoolId,schoolId);
 assert.equal(state.schools.length,2);
 assert.deepEqual(state.students.filter(x=>x.schoolId!==saved.schoolId),previous.students);
 const created=state.classes.filter(x=>x.schoolId===saved.schoolId);
 assert.equal(created[0].gradeLevel,2);assert.equal(created[1].stage,'regular');
 assert.equal(state.students.find(x=>x.registration==='00002').status,'cancelado');
 const snapshot=structuredClone(state);
 assert.equal(save(state,administrator,input).added,0);
 assert.deepEqual(state,snapshot);
 const resolved=save(state,administrator,{...input,resolutions:[1]});
 assert.equal(resolved.added,1);assert.equal(resolved.kept,2);
 assert.equal(state.students.find(x=>x.registration==='00003').classId,created[1].id);
 const same=save(state,administrator,input);
 assert.equal(same.added,0);assert.equal(same.kept,3);assert.deepEqual(same.deferred,[]);
});

test('escola e turma com nomes diferentes, estado já cadastrado e ano de destino editável', () => {
 const state=firstState('Unidade renomeada','empty'), input=spec();
 const group=roster(state,administrator,{kind:'class',schoolId,name:'Outra denominação',subject:'Música',year:2024});
 const existing=roster(state,administrator,{kind:'student',schoolId,classId:group.id,name:input.package.classes[0].students[0].name,
  registration:'00001',status:'transferido',guardianContact:'Contato fictício'});
 input.schoolId=schoolId;input.classOptions=[{classId:group.id,year:2024},{year:2027}];
 const snapshot=structuredClone(existing),saved=save(state,administrator,input);
 assert.equal(state.schools.length,1);assert.equal(state.classes.length,2);
 assert.equal(saved.kept,1);assert.equal(saved.classes[1].year,2027);
 assert.deepEqual(state.students.find(x=>x.id===existing.id),snapshot);
});

test('conflitos de matrícula ou homônimos não gravam parte do lote; prévia obsoleta exige reconferência', () => {
 const state=firstState('Escola do teste','empty'),input={...spec(),schoolId};
 const g=roster(state,administrator,{kind:'class',schoolId,name:'Outro grupo',year:2026,subject:'Música'});
 const clean=mergeRosterPackage(state,administrator,input);
 const first=input.package.classes[0].students[0], second=input.package.classes[1].students[0];
 roster(state,administrator,{kind:'student',schoolId,classId:g.id,name:first.name,registration:first.registration});
 roster(state,administrator,{kind:'student',schoolId,classId:g.id,name:'Outra pessoa de exemplo',registration:second.registration});
 assert.throws(()=>mergeRosterPackage(state,administrator,{...input,fingerprint:clean.fingerprint},true),/mudaram/);
 const preview=mergeRosterPackage(state,administrator,input),untouched=structuredClone(state);
 assert.equal(preview.conflicts.length,2);
 assert.throws(()=>mergeRosterPackage(state,administrator,{...input,fingerprint:preview.fingerprint},true),/conflitos/);
 assert.deepEqual(state,untouched);
 input.package.classes[0].students[0].registration='00111';
 assert.match(mergeRosterPackage(state,administrator,input).conflicts[0].reason,/nome já está/);
});

test('permissão documental local, isolamento da rede e visibilidade das turmas', () => {
 const state=firstState('Unidade autorizada','empty');
 const network=institution(state,administrator,{kind:'network',name:'Outra rede',type:'municipal'});
 const other=institution(state,administrator,{kind:'school',networkId:network.id,name:'Outra unidade'});
 const manager={id:'gestor',name:'Profissional de Exemplo',role:'gestao',function:'Secretaria',schoolIds:[schoolId]};
 assert.equal(save(state,manager,{...spec(),schoolId}).schoolId,schoolId);
 assert.equal(packageTargets(state,manager,{networkId,schoolId}).length,2);
 assert.throws(()=>mergeRosterPackage(state,manager,spec()),/administrador/);
 assert.throws(()=>packageTargets(state,manager,{networkId:network.id,schoolId:other.id}),/vínculo/);
 for(const role of ['rede','docente','estudante'])assert.throws(()=>mergeRosterPackage(state,{...manager,role},spec()),e=>e.status===403);
 assert.throws(()=>mergeRosterPackage(state,{...manager,function:'Função sem cadastro'},{...spec(),schoolId}),e=>e.status===403);
});

test('HTTP local grava na transação e pode retomar seis escolhas ao reabrir o arquivo', async t => {
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mosaico-carga-teste-'));
 const app=createServer({dataDir:dir});
 await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{await new Promise(resolve=>app.server.close(resolve));fs.rmSync(dir,{recursive:true,force:true});});
 const url='http://127.0.0.1:'+app.server.address().port;
 let cookie='';
 async function post(route,payload) {
  const response=await fetch(url+'/api/'+route,{method:'POST',headers:{Origin:url,'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(payload)});
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
  return {status:response.status,data:await response.json()};
 }
 const password='SomenteTeste123';
 await post('setup',{name:'Pessoa Fictícia',school:'Antiga escola de teste',login:'admin',password,initialData:'empty'});
 await post('login',{login:'admin',password});
 const input=spec();
 input.package.pending=Array.from({length:6},(_,i)=>({name:'Exemplo pendente '+i,registration:'00P'+i,classIndexes:[0,1]}));
 async function submit(payload) {
  const preview=await post('roster-package/preview',payload);assert.equal(preview.status,200);
  return post('roster-package/commit',{...payload,fingerprint:preview.data.fingerprint});
 }
 const one=await submit(input);
 assert.equal(one.status,200);assert.equal(one.data.added,2);assert.equal(one.data.deferred.length,6);
 const two=await submit({...input,resolutions:[0,1,0,1,0,1]});
 assert.equal(two.status,200);assert.equal(two.data.added,6);assert.equal(two.data.kept,2);
 const three=await submit(input);
 assert.equal(three.status,200);assert.equal(three.data.kept,8);assert.equal(three.data.added,0);
 const targets=await post('roster-package/targets',{networkId,schoolId:three.data.schoolId});
 assert.equal(targets.status,200);assert.equal(targets.data.length,2);
 assert.equal((await post('context',{schoolId:three.data.schoolId})).status,200);
 const state = app.store.get('state'), student = state.students.find(x=>x.registration==='00001');
 const edit=await post('roster',{...student,kind:'student',guardianName:'Responsável após importação'});
 assert.equal(edit.status,200);
 assert.equal(app.store.get('state').students.find(x=>x.id===student.id).guardianName,'Responsável após importação');
});
