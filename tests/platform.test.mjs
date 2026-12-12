import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createServer} from '../app/server.mjs';
import {seed,putLesson,submitResponse} from '../app/domain.mjs';
import {gradeTotal} from '../app/school.mjs';
import {validateSnapshot} from '../app/institution.mjs';
import JSZip from '../public/vendor/jszip.min.cjs';
const fixtureRoot=path.join(os.tmpdir(),'mosaico-020-verificacao');fs.mkdirSync(fixtureRoot,{recursive:true});
async function start(dir){const o=createServer({dataDir:dir});await new Promise(r=>o.server.listen(0,'127.0.0.1',r));return {...o,url:`http://127.0.0.1:${o.server.address().port}`,close:()=>new Promise(r=>o.server.close(r))};}
test('migração 0.1 preserva IDs, respostas, perfil e autenticação; backup anterior completo',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mosaico-migrate-')),db=new DatabaseSync(path.join(dir,'mosaico.sqlite'));db.exec('CREATE TABLE kv(key TEXT PRIMARY KEY,value TEXT NOT NULL)');const state=seed();submitResponse(state,{lessonId:state.lessons[0].id,studentId:state.students[0].id,lessonRevision:1,text:'Uma resposta anterior.'});
 const auth={password:'valor-de-teste-preservado',recovery:'codigo-preservado'},profile={name:'Docente anterior',school:'Escola anterior'};for(const [k,v] of Object.entries({state,auth,profile}))db.prepare('INSERT INTO kv VALUES(?,?)').run(k,JSON.stringify(v));db.close();const srv=await start(dir);
 try{const after=srv.store.get('state');assert.equal(after.schema,4);assert.equal(after.responses[0].id,state.responses[0].id);assert.equal(after.responses[0].text,'Uma resposta anterior.');assert.deepEqual(srv.store.get('auth'),auth);assert.equal(after.schools[0].name,profile.school);assert.ok(fs.readdirSync(path.join(dir,'backups')).some(x=>x.endsWith('_antes-030.sqlite')));assert.equal(validateSnapshot(after).students.length,12);}finally{await srv.close();fs.rmSync(dir,{recursive:true,force:true});}
});
test('perfis, importação, frequência, notas, conselho, relatório assinado e exportações',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mosaico-platform-'));const srv=await start(dir);let cookie='';
 const call=async(route,body)=>{const r=await fetch(srv.url+'/api/'+route,{method:body===undefined?'GET':'POST',headers:{Cookie:cookie,...(body===undefined?{}:{Origin:srv.url,'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});const type=r.headers.get('content-type')||'';return {status:r.status,body:type.includes('application/json')?await r.json():Buffer.from(await r.arrayBuffer()),headers:r.headers};};
 const login=async(name)=>{const r=await call('login',{login:name,password:'SenhaDeTeste123'});assert.equal(r.status,200,JSON.stringify(r.body));cookie=r.headers.get('set-cookie').split(';')[0];};
 const post=async(route,body)=>{const r=await call(route,body);assert.equal(r.status,200,JSON.stringify(r.body));return r.body.result??r.body;};
 try{
  await post('setup',{login:'admin',initialData:'demo',name:'Rodolfo Lobato Teste',school:'Escola Alfa',password:'SenhaDeTeste123'});await login('admin');
  let s=(await call('state')).body.state;const c=s.classes[0],p=s.students[0],l=s.lessons[0],sid=c.schoolId;
  const second=await post('institutions',{kind:'school',networkId:s.networks[0].id,name:'Escola Beta',city:'Município',inep:'12345678'});
  const otherClass=await post('roster',{kind:'class',schoolId:second.id,name:'B1',year:2026,subject:'História'});
  const addUser=async(login,role,extra={})=>post('users',{login,name:'Pessoa '+login,role,schoolIds:[sid],assignments:role==='docente'?[{classId:c.id,subject:l.subject}]:[],password:'SenhaDeTeste123',active:true,...extra});
  await addUser('prof','docente');await addUser('gestao','gestao',{function:'Secretaria'});await addUser('aluno','estudante',{studentId:p.id});await addUser('rede','rede',{networkId:s.networks[0].id,schoolIds:[]});
  await login('prof');s=(await call('state')).body.state;assert.equal(s.classes.length,1);assert.equal(s.schools.length,1);assert.equal(s.students[0].guardianContact,undefined);assert.equal((await call('context',{schoolId:second.id})).status,403);
  assert.equal((await call('roster',{kind:'student',name:'Fora do vínculo',classId:otherClass.id,schoolId:otherClass.schoolId})).status,403);
  assert.equal((await call('lessons',{...l,id:undefined,classId:otherClass.id,subject:'História'})).status,403);
  assert.equal((await call('lessons',{...l,id:undefined,subject:'Filosofia'})).status,403);
  await post('attendance',{lessonId:l.id,rows:[{studentId:p.id,statuses:['P','JP'],justification:'Atestado em conferência'}]});
  let a=(await call('state')).body.state.attendance[0];assert.equal((await call('attendance',{lessonId:l.id,rows:[{...a,statuses:['P','JV']}]})).status,403);
  const inc=[];for(let i=0;i<3;i++)inc.push(await post('incidents',{lessonId:l.id,studentId:p.id,kind:'Uso indevido de celular',description:'Fato observado '+i,justification:'Relato do estudante',action:'Orientação registrada'}));
  s=(await call('state')).body.state;assert.equal(s.requests.filter(x=>x.automatic).length,1);
  const g=await post('grades',{classId:c.id,studentId:p.id,subject:l.subject,year:2026,trimester:l.trimester,items:[{max:3,type:'Prova',score:1,noa:2},{max:3,type:'Trabalho',score:2,noa:null},{max:4,type:'Debate',score:1,noa:null}],quarterlyNoa:7,consolidated:null});assert.equal(gradeTotal(g),7);
  const r=await post('reports/batch',{classId:c.id,from:'2026-01-01',to:'2026-12-31',trimester:l.trimester,filter:'incidents_absences'});assert.equal(r.count,1);
  await post('sign',{ids:r.ids,confirm:true});s=(await call('state')).body.state;assert.equal(s.reports[0].signatures[0].name,'Pessoa prof');assert.equal(s.reports[0].snapshot.absences,1);
  for(const format of ['pdf','xlsx','docx','csv']){const file=await call('export',{kind:'report',id:r.ids[0],format});assert.equal(file.status,200);assert.ok(file.body.length>100);assert.match(file.headers.get('content-disposition'),/Ana_Clara_Almeida/);fs.writeFileSync(path.join(fixtureRoot,'relatorio.'+format),file.body);if(format==='docx'){const zip=await JSZip.loadAsync(file.body);assert.match(await zip.file('word/document.xml').async('string'),/Assinado eletronicamente por Pessoa prof/);}if(format==='csv')assert.match(file.body.toString(),/Assinado eletronicamente por Pessoa prof/);}
  const zipped=await call('export/zip',{ids:r.ids,format:'pdf'});assert.equal(zipped.status,200);assert.equal(Object.keys((await JSZip.loadAsync(zipped.body)).files).length,1);
  await post('incidents',{...inc[2],cancelled:true});s=(await call('state')).body.state;assert.equal(s.requests[0].belowThreshold,true);assert.equal(s.reports[0].snapshot.incidents.length,3);
  await login('gestao');a=(await call('state')).body.state.attendance[0];await post('attendance',{lessonId:l.id,rows:[{...a,statuses:['P','JV']}]});
  const council=await post('councils',{classId:c.id,date:'2026-11-28',year:2026,trimester:3,summary:'Decisões da reunião',entries:[{studentId:p.id,strengths:'Participação',difficulties:'Organização',actions:'Plano de estudos',responsible:'Coordenação',deadline:'2026-12-10',status:'pendente'}],status:'finalizado'});
  assert.equal((await call('councils',{...council,summary:'Mudança posterior'})).status,400);await post('sign',{ids:[council.id],confirm:true,kind:'council'});
  const payload={kind:'students',schoolId:sid,rows:[{name:'Érica Nova',registration:'0099',className:c.name,status:'Matriculado',guardianName:'Pessoa responsável',guardianContact:'contato fictício'},{name:'Cancelado Teste',registration:'0100',className:c.name,status:'Cancelado'}]};
  const preview=await post('import/preview',payload);assert.equal(preview.errors,0);assert.equal(preview.skipped,1);assert.ok(!(await call('state')).body.state.students.some(x=>x.registration==='0099'));
  await post('import/commit',{...payload,fingerprint:preview.fingerprint});assert.equal((await call('state')).body.state.students.filter(x=>x.registration==='0099').length,1);
  assert.equal((await call('import/commit',{...payload,fingerprint:preview.fingerprint})).status,409);
  const bad=await post('import/preview',{...payload,rows:[payload.rows[0],{...payload.rows[0],name:'duplicada'}]});assert.equal(bad.errors,1);
  const grades={kind:'grades',schoolId:sid,rows:[{registration:'0099',className:c.name,subject:l.subject,year:'2026',trimester:'1',grade:'0',absences:'2'},{registration:'0099',className:c.name,subject:l.subject,year:'2026',trimester:'2',grade:'7,5',absences:'1'}]};const gp=await post('import/preview',grades);await post('import/commit',{...grades,fingerprint:gp.fingerprint});s=(await call('state')).body.state;assert.equal(s.grades.find(x=>x.trimester===1).consolidated,0);assert.equal(s.grades.find(x=>x.trimester===2).consolidated,7.5);
  assert.equal((await call('resources',{schoolId:sid,name:'Laboratório'})).status,403);
  await login('admin');
  const lab=await post('resources',{schoolId:sid,name:'Laboratório de informática'});await post('reservations',{resourceId:lab.id,start:'2026-12-01T09:00',end:'2026-12-01T10:00',purpose:'Atividade de pesquisa'});assert.equal((await call('reservations',{resourceId:lab.id,start:'2026-12-01T09:30',end:'2026-12-01T10:30',purpose:'Conflito'})).status,400);
  await login('aluno');s=(await call('state')).body.state;assert.equal(s.students.length,1);assert.equal(s.incidents.length,0);assert.equal(s.councils.length,0);assert.equal(s.requests.length,0);assert.equal((await call('backup')).status,403);assert.equal((await call('sign',{ids:r.ids,confirm:true})).status,403);assert.equal((await call('export',{kind:'council',id:council.id,format:'pdf'})).status,404);
  assert.equal((await call('responses',{lessonId:l.id,studentId:'estudante-0-1',lessonRevision:l.revision,text:'Outra pessoa'})).status,403);await post('responses',{lessonId:l.id,studentId:p.id,lessonRevision:l.revision,text:'Minha resposta.'});
  await login('rede');s=(await call('state')).body.state;assert.equal(s.students.length,0);assert.equal(s.reports.length,0);assert.equal((await call('state')).body.metrics.length,2);assert.equal((await call('lessons',{...l,id:undefined})).status,403);
  await login('admin');let full=srv.store.get('state');const current=full.students.find(x=>x.id===p.id);await post('roster',{...current,kind:'student',classId:full.classes[1].id});full=srv.store.get('state');assert.equal(validateSnapshot(full).responses.length,1);
  const backup=(await call('backup')).body;assert.ok(backup.payload.state.reports.length);assert.equal((await call('restore',{confirm:'RESTAURAR',backup})).status,200);assert.equal(srv.store.get('state').reports[0].signatures[0].name,'Pessoa prof');
 }finally{await srv.close();fs.rmSync(dir,{recursive:true,force:true});}
});
