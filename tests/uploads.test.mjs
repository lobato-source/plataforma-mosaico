// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createServer} from '../app/server.mjs';
import {firstState} from '../app/onboarding.mjs';
import {owner, makeBackup, readBackup} from '../app/institution.mjs';
import {importRows} from '../app/imports.mjs';

test('listas simples, homônimos, matrículas, escola e prévia antes da gravação',()=>{
  const state=firstState('Escola de teste','demo');
  const user=owner({name:'Teste'}), group=state.classes[0], other=state.classes[1];
  const list={schoolId:group.schoolId,kind:'students',defaultClassId:group.id,rows:[{name:'Nome Fictício A'},{name:'Nome Fictício B'}]};
  const before=state.students.length;
  let result=importRows(state,user,list);
  assert.deepEqual([result.ready,result.errors,state.students.length],[2,0,before]);
  importRows(state,user,{...list,fingerprint:result.fingerprint},true);
  assert.equal(state.students.length,before+2);
  assert.equal(importRows(state,user,list).skipped,2);
  assert.equal(importRows(state,user,{...list,defaultClassId:other.id}).errors,2);
  assert.equal(importRows(state,user,{...list,rows:[{name:'Homônimo'},{name:'HOMÔNIMO',registration:'001'}]}).errors,1);
  assert.equal(importRows(state,user,{...list,defaultClassId:'',rows:[{name:'Sem turma'}]}).errors,1);
  assert.equal(importRows(state,user,{...list,rows:[{name:'Nome Fictício A',registration:'007'}]}).errors,1);
  const registered={...list,rows:[{name:'Estudante de teste',registration:'0012',className:other.name,guardianName:'Responsável de teste'}]};
  result=importRows(state,user,registered);
  importRows(state,user,{...registered,fingerprint:result.fingerprint},true);
  const update={...list,rows:[{registration:'0012',name:'Estudante de teste',guardianName:''}]};
  result=importRows(state,user,update);
  assert.equal(result.results[0].status,'atualizar');
  const id=state.students.find(p=>p.registration==='0012').id;
  importRows(state,user,{...update,fingerprint:result.fingerprint},true);
  const person=state.students.find(p=>p.id===id);
  assert.equal(person.classId,group.id);assert.equal(person.guardianName,'Responsável de teste');
  assert.ok(person.history.some(h=>h.classId===other.id));
  assert.throws(()=>importRows(state,user,{...update,fingerprint:'antiga'},true),/base mudou/i);
  const mixed={...list,rows:[{name:'Não gravar'},{name:'Turma inexistente',className:'Inexistente'}]};
  const preview=importRows(state,user,mixed);
  assert.throws(()=>importRows(state,user,{...mixed,fingerprint:preview.fingerprint},true),/erros/);
  assert.ok(!state.students.some(p=>p.name==='Não gravar'));
  assert.throws(()=>importRows(state,{...user,role:'docente',schoolIds:[group.schoolId]},list),/gestão/);
});

test('uma base com mais de mil estudantes importados aceita cópia e restauração',()=>{
  const state=firstState('Escola de teste','demo'), group=state.classes[0], user=owner({name:'Teste'});
  const list={schoolId:group.schoolId,kind:'students',defaultClassId:group.id,
    rows:Array.from({length:1000},(_,i)=>({name:'Fictício '+i,registration:String(i).padStart(5,'0')}))};
  const preview=importRows(state,user,list);assert.equal(preview.ready,1000);
  importRows(state,user,{...list,fingerprint:preview.fingerprint},true);
  const backup=makeBackup(state,{name:'Docente',school:'Escola de teste'});
  assert.equal(readBackup(backup).state.students.length,state.students.length);
});

test('originais publicados, rascunhos, revisão, reinício e restauração integral ou interrompida',async t=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'mosaico-arquivos-'));
  let app, url;
  async function start(){
    app=createServer({dataDir:directory});
    await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));url='http://127.0.0.1:'+app.server.address().port;
  }
  async function stop(){if(app.server.listening)await new Promise(resolve=>app.server.close(resolve));}
  await start();t.after(async()=>{await stop();fs.rmSync(directory,{recursive:true,force:true});});
  async function call(route,body,cookie=''){
    return fetch(url+'/api/'+route,{method:body===undefined?'GET':'POST',headers:{Cookie:cookie,...(body===undefined?{}:{Origin:url,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
  }
  async function post(route,body,cookie){const r=await call(route,body,cookie);const v=await r.json();assert.equal(r.status,200,JSON.stringify(v));return v.result??v;}
  const password='SomenteParaTeste';
  async function login(login){const r=await call('login',{login,password});assert.equal(r.status,200);return r.headers.get('set-cookie').split(';')[0];}
  async function restore(bytes,cookie){
    return fetch(url+'/api/restore-file',{method:'POST',headers:{Cookie:cookie,Origin:url,'Content-Type':'application/octet-stream','X-Mosaico-Confirmacao':'RESTAURAR'},body:bytes});
  }
  await post('setup',{name:'Teste',school:'Escola fictícia',login:'doc.teste',password,initialData:'demo'});
  let admin=await login('doc.teste');
  const state=(await (await call('state',undefined,admin)).json()).state;
  const group=state.classes[0];
  for(const [loginName,role,member] of [['prof.teste','docente',null],['aluno.teste','estudante',state.students.find(p=>p.classId===group.id)],['outra.turma','estudante',state.students.find(p=>p.classId!==group.id)]]){
    await post('users',{name:'Perfil de teste',login:loginName,role,password,active:true,schoolIds:[group.schoolId],
      studentId:member?.id||'',assignments:role==='docente'?[{classId:group.id,subject:group.subject}]:[]},admin);
  }
  const teacher=await login('prof.teste'),student=await login('aluno.teste'),other=await login('outra.turma');
  const bytes=Buffer.from('Texto pedagógico fictício.\nSegunda linha.\n');
  const attached={name:'Reflexão sobre a aula.txt',size:bytes.length,data:bytes.toString('base64')};
  const draft={...state.lessons[0],id:undefined,revision:undefined,content:'',published:false,title:'Aula com original',materials:[attached]};
  let lesson=await post('lessons',draft,teacher);
  const material=lesson.materials[0];
  const route='lessons/'+lesson.id+'/materials/'+material.hash;
  assert.ok(!Object.hasOwn(material,'data'));
  assert.equal((await call(route,undefined,student)).status,404);
  assert.equal((await call(route,undefined,other)).status,404);
  assert.equal((await call(route,undefined,teacher)).status,200);
  assert.equal((await call(route)).status,401);
  const before=lesson.revision;
  lesson=await post('lessons',{...lesson,published:true,materials:[{hash:material.hash}]},teacher);
  const downloaded=await call(route,undefined,student);
  assert.equal(downloaded.status,200);assert.match(downloaded.headers.get('content-disposition'),/attachment/);
  assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()),bytes);
  assert.equal((await call(route,undefined,other)).status,404);
  assert.equal((await call('lessons',{...lesson,revision:before,materials:[]},teacher)).status,409);
  assert.equal((await call('lessons',{...draft,materials:[{hash:material.hash}]},teacher)).status,400);
  assert.equal((await call('lessons',{...lesson,materials:[]},student)).status,403);
  assert.equal((await call('lessons',{...lesson,materials:[{...attached,data:'aaaa'}]},teacher)).status,400);
  const copy=await call('backup',undefined,admin);
  assert.match(copy.headers.get('content-disposition'),/\.mosaico/);const portable=await copy.text();
  await stop();await start();admin=await login('doc.teste');
  assert.deepEqual(Buffer.from(await (await call(route,undefined,admin)).arrayBuffer()),bytes);
  const incomplete=portable.trimEnd().split('\n')[0]+'\n';
  assert.equal((await restore(incomplete,admin)).status,400);
  assert.equal((await call(route,undefined,admin)).status,200);
  const bad=portable.replace(attached.data,Buffer.alloc(bytes.length,1).toString('base64'));
  assert.equal((await restore(bad,admin)).status,400);
  const removed=await post('lessons',{...lesson,content:'Texto de reposição',materials:[]},admin);assert.equal(removed.materials.length,0);
  assert.equal((await call(route,undefined,admin)).status,404);
  const jsonCopy=await call('backup',undefined,admin);assert.match(jsonCopy.headers.get('content-disposition'),/\.json/);
  assert.equal((await restore(portable,admin)).status,200);
  assert.deepEqual(Buffer.from(await (await call(route,undefined,admin)).arrayBuffer()),bytes);
});
