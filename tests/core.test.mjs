import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {request as httpRequest} from 'node:http';
import {createServer} from '../app/server.mjs';
import {seed,validateState,putLesson,putBoard,checksum} from '../app/domain.mjs';
async function runServer(dir){const instance=createServer({dataDir:dir});await new Promise(resolve=>instance.server.listen(0,'127.0.0.1',resolve));return {...instance,base:`http://127.0.0.1:${instance.server.address().port}`,close:()=>new Promise(resolve=>instance.server.close(resolve))};}
test('validação de data, vínculos e lousa',()=>{
 const s=seed();assert.equal(validateState(s).students.length,12);const l=s.lessons[0];
 assert.throws(()=>putLesson(s,{...l,date:'2025-02-29'}),/data válida/);
 assert.throws(()=>putLesson(s,{...l,links:[{label:'inseguro',url:'javascript:alert(1)'}]}),/HTTP/);
 assert.throws(()=>putBoard(s,{...s.boards[0],slides:[{id:'s',title:'x',body:'',strokes:[{color:'#ffffff',width:3,points:[[-1,0]]}]}]}),/horizontal/);
 const broken=structuredClone(s);broken.students[0].classId='fora';assert.throws(()=>validateState(broken),/Vínculo/);
});
test('percurso completo, conflitos, recuperação e persistência',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mosaico-test-'));let srv=await runServer(dir),cookie='';
 async function call(route,body,options={}){const r=await fetch(srv.base+'/api/'+route,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json',Origin:srv.base}),...(cookie?{Cookie:cookie}:{}),...options.headers},...(body===undefined?{}:{body:JSON.stringify(body)})});const parsed=await r.json();return {status:r.status,body:parsed,headers:r.headers};}
 try{
  assert.equal((await call('state')).status,401);
  const badHost=await new Promise(resolve=>{const req=httpRequest(srv.base+'/api/health',{headers:{host:'evil.example'}},res=>{res.resume();resolve(res.statusCode);});req.end();});assert.equal(badHost,403);
  assert.equal((await call('setup',{login:'admin',initialData:'demo',name:'Docente teste',school:'Escola teste',password:'Password123'},{headers:{Origin:'https://evil.example'}})).status,403);
  const setup=await call('setup',{login:'admin',initialData:'demo',name:'Docente teste',school:'Escola teste',password:' Password123 '});assert.equal(setup.status,200);const recovery=setup.body.recoveryCode;
  assert.equal((await call('login',{password:'Password123'})).status,401);
  const login=await call('login',{password:' Password123 '});assert.equal(login.status,200);cookie=login.headers.get('set-cookie').split(';')[0];
  let data=(await call('state')).body;assert.equal(data.state.students.length,12);assert.equal(data.state.responses.length,0);
  let draft={...data.state.lessons[0],id:undefined,title:'Aula criada no teste',published:false};delete draft.revision;
  let result=await call('lessons',draft);assert.equal(result.status,200);let l=result.body.result;
  assert.equal((await call('responses',{lessonId:l.id,studentId:'estudante-0-0',lessonRevision:l.revision,text:'teste'})).status,404);
  result=await call('lessons',{...l,published:true});l=result.body.result;
  assert.equal((await call('lessons',{...l,revision:l.revision-1,title:'conflito'})).status,409);
  assert.equal((await call('responses',{lessonId:l.id,studentId:'estudante-1-0',lessonRevision:l.revision,text:'fora da turma'})).status,403);
  assert.equal((await call('responses',{lessonId:l.id,studentId:'estudante-0-0',lessonRevision:l.revision-1,text:'versão anterior'})).status,409);
  const answer={lessonId:l.id,studentId:'estudante-0-0',lessonRevision:l.revision,text:'Conferiria a fonte e procuraria outras evidências.'};
  result=await call('responses',answer);assert.equal(result.status,200);const r=result.body.result;
  assert.equal((await call('responses',answer)).status,409);
  result=await call('feedback',{id:r.id,revision:r.revision,feedback:'Boa análise. Explique como conferir a fonte.'});assert.equal(result.status,200);
  result=await call('lessons',{...l,question:'Novo enunciado'});l=result.body.result;
  data=(await call('state')).body;assert.notEqual(data.state.responses[0].questionSnapshot,l.question);
  const board=data.state.boards.find(b=>b.lessonId===l.id);board.slides[0].body='Texto da lousa';board.slides[0].strokes.push({color:'#087f83',width:3,points:[[20,30],[40,50]]});
  assert.equal((await call('boards',board)).status,200);assert.equal((await call('boards',board)).status,409);
  const backup=(await call('backup')).body;assert.ok(backup.checksum);assert.equal(backup.payload.state.responses[0].feedback,'Boa análise. Explique como conferir a fonte.');assert.equal(backup.payload.auth,undefined);
  const corrupt=structuredClone(backup);corrupt.payload.state.lessons[0].title='mudança';assert.equal((await call('restore',{confirm:'RESTAURAR',backup:corrupt})).status,400);
  const invalid=structuredClone(backup);invalid.payload.state.students[0].classId='invalido';invalid.checksum=checksum(invalid.payload);assert.equal((await call('restore',{confirm:'RESTAURAR',backup:invalid})).status,400);
  await call('lessons',{...l,title:'Temporária'});assert.equal((await call('restore',{confirm:'RESTAURAR',backup})).status,200);
  assert.ok(fs.readdirSync(path.join(dir,'backups')).some(x=>x.includes('antes-restauracao')));
  assert.deepEqual((await call('state')).body.state,backup.payload.state);
  await srv.close();srv=await runServer(dir);cookie='';
  result=await call('login',{password:' Password123 '});cookie=result.headers.get('set-cookie').split(';')[0];assert.deepEqual((await call('state')).body.state,backup.payload.state);
  const reset=await call('recover',{code:recovery,password:'NovaSenha12345'});assert.equal(reset.status,200);assert.notEqual(reset.body.recoveryCode,recovery);
  assert.equal((await call('state')).status,401);assert.equal((await call('login',{password:' Password123 '})).status,401);
  assert.equal((await call('recover',{code:recovery,password:'OutraSenha12345'})).status,401);
  result=await call('login',{password:'NovaSenha12345'});cookie=result.headers.get('set-cookie').split(';')[0];assert.equal((await call('state')).body.state.responses.length,1);
  const loginPage=await fetch(srv.base+'/');assert.match(loginPage.headers.get('content-security-policy'),/frame-ancestors 'none'/);
 }finally{await srv.close();fs.rmSync(dir,{recursive:true,force:true});}
});
