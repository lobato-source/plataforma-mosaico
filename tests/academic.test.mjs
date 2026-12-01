import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createServer} from '../app/server.mjs';
import {seed} from '../app/domain.mjs';
import {migrate,validateSnapshot} from '../app/institution.mjs';
import {openStore} from '../app/store.mjs';
import {defaultPeriods} from '../public/periods.mjs';
import {exportData} from '../app/exports.mjs';

test('migração 0.2.1 preserva aulas, notas, assinaturas e credenciais; define Lupi',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mosaico-v2-'));
 const old=migrate(seed(),{school:'Escola anterior'});old.schema=2;delete old.academicCalendars;old.settings.mascotName='';
 old.grades.push({id:'nota-anterior',revision:1,studentId:old.students[0].id,classId:old.classes[0].id,schoolId:old.schools[0].id,year:2026,trimester:2,subject:'Sociologia',consolidated:7.5,items:[],importedAbsences:2});
 old.reports.push({id:'relatorio-anterior',studentId:old.students[0].id,classId:old.classes[0].id,schoolId:old.schools[0].id,year:2026,trimester:2,from:'2026-05-01',to:'2026-08-31',snapshot:{studentName:old.students[0].name},signatures:[{userId:'admin',name:'Docente anterior',at:'2026-09-01T10:00:00Z'}]});
 let db=new DatabaseSync(path.join(dir,'mosaico.sqlite'));db.exec('CREATE TABLE kv(key TEXT PRIMARY KEY,value TEXT NOT NULL)');
 const auth={password:'credencial-preservada',recovery:'recuperacao-preservada'},users=[{id:'prof',login:'prof',password:'senha-preservada'}];
 for(const [key,value] of Object.entries({state:old,profile:{name:'Docente anterior',school:'Escola anterior'},auth,users}))db.prepare('INSERT INTO kv VALUES(?,?)').run(key,JSON.stringify(value));db.close();
 const store=openStore(dir);try{
  const after=store.get('state');assert.equal(after.schema,4);assert.deepEqual(after.lessons,old.lessons);assert.deepEqual(after.grades,old.grades);assert.deepEqual(after.reports[0].signatures,old.reports[0].signatures);assert.equal(after.reports[0].snapshot.periodLabel,'2º trimestre');assert.equal(after.settings.mascotName,'Lupi');assert.deepEqual(store.get('auth'),auth);assert.deepEqual(store.get('users'),users);assert.equal(validateSnapshot(after).schema,4);
  const file=fs.readdirSync(path.join(dir,'backups')).find(x=>x.endsWith('_antes-030.sqlite'));assert.ok(file);db=new DatabaseSync(path.join(dir,'backups',file));assert.equal(JSON.parse(db.prepare("SELECT value FROM kv WHERE key='state'").get().value).schema,2);db.close();
 }finally{store.db.close();fs.rmSync(dir,{recursive:true,force:true});}
});

test('4º bimestre atravessa aula, frequência, solicitação, nota, importação, conselho, PDF e restauração',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mosaico-periodos-'));const {server,store}=createServer({dataDir:dir});await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${server.address().port}`;let cookie='';
 const call=async(route,body)=>{const r=await fetch(url+'/api/'+route,{method:body===undefined?'GET':'POST',headers:{Cookie:cookie,...(body===undefined?{}:{Origin:url,'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:r.status,headers:r.headers,body:r.headers.get('content-type').includes('application/json')?await r.json():Buffer.from(await r.arrayBuffer())};};
 const post=async(route,body)=>{const r=await call(route,body);assert.equal(r.status,200,JSON.stringify(r.body));return r.body.result??r.body;};
 const login=async(login)=>{const r=await call('login',{login,password:'SenhaFicticia123'});assert.equal(r.status,200);cookie=r.headers.get('set-cookie').split(';')[0];};
 try{
  await post('setup',{login:'admin',initialData:'demo',name:'Teste de períodos',school:'Escola trimestral',password:'SenhaFicticia123'});await login('admin');const s=(await call('state')).body.state;
  assert.equal((await call('academic-calendars',{schoolId:s.schools[0].id,year:+s.lessons[0].date.slice(0,4),kind:'bimestral',periods:defaultPeriods('bimestral'),revision:1})).status,400);
  const school=await post('institutions',{kind:'school',name:'Escola bimestral',networkId:s.networks[0].id});const c=await post('roster',{kind:'class',schoolId:school.id,name:'B1',subject:'Ciências',year:2026});const p=await post('roster',{kind:'student',schoolId:school.id,classId:c.id,name:'Estudante Bimestre',registration:'B001'});
  const periods=defaultPeriods('bimestral');periods[3].start='2026-10-01';periods[3].end='2026-12-31';const calendar=await post('academic-calendars',{schoolId:school.id,year:2026,kind:'bimestral',periods});
  const lesson=await post('lessons',{classId:c.id,title:'Quarto bimestre',subject:'Ciências',date:'2026-11-02',trimester:4,content:'Conteúdo',question:'Pergunta',objectives:'',links:[],published:true});
  assert.equal((await call('lessons',{...lesson,id:undefined,date:'2026-09-01'})).status,400);assert.equal((await call('lessons',{...lesson,id:undefined,trimester:5})).status,400);
  assert.equal((await call('academic-calendars',{...calendar,kind:'trimestral',periods:defaultPeriods()})).status,400);
  for(let i=0;i<4;i++)await post('incidents',{lessonId:lesson.id,studentId:p.id,kind:'Intercorrência de teste',description:'Fato fictício '+i});assert.equal(store.get('state').requests.filter(x=>x.studentId===p.id).length,1);assert.match(store.get('state').requests.find(x=>x.studentId===p.id).reason,/4º bimestre/);
  await post('attendance',{lessonId:lesson.id,rows:[{studentId:p.id,statuses:['P','F'],justification:''}]});
  const items=[3,3,4].map(max=>({max,type:'Atividade',score:0,noa:null}));await post('grades',{classId:c.id,studentId:p.id,subject:'Ciências',year:2026,trimester:4,items,quarterlyNoa:null,consolidated:null});
  const payload={kind:'grades',schoolId:school.id,rows:[{registration:'B001',className:'B1',subject:'Ciências',year:'2026',trimester:'4',grade:'0',absences:'1'}]},preview=await post('import/preview',payload);assert.equal(preview.errors,0);await post('import/commit',{...payload,fingerprint:preview.fingerprint});
  const council=await post('councils',{classId:c.id,date:'2026-12-01',year:2026,trimester:4,summary:'Conselho do quarto bimestre',entries:[],status:'finalizado'});await post('sign',{kind:'council',ids:[council.id],confirm:true});
  const reports=await post('reports/batch',{classId:c.id,from:'2026-10-01',to:'2026-12-31',trimester:4,filter:'incidents_absences'});await post('sign',{ids:reports.ids,confirm:true});await post('context',{schoolId:school.id});
  const gradeExport=exportData(store.get('state'),{role:'admin'},{kind:'grades',classId:c.id,year:2026,trimester:4});assert.equal(gradeExport.columns[5],'Período (número)');assert.equal(gradeExport.rows[0][5],4);assert.equal(gradeExport.rows[0][6],'4º bimestre');
  const csv=await call('export',{kind:'report',id:reports.ids[0],format:'csv'});assert.equal(csv.status,200);assert.match(csv.body.toString(),/4º bimestre/);assert.match(csv.body.toString(),/Assinado eletronicamente/);
  const pdf=await call('export',{kind:'report',id:reports.ids[0],format:'pdf'});assert.equal(pdf.status,200);assert.ok(pdf.body.subarray(0,5).toString().startsWith('%PDF'));
  const custom=defaultPeriods('personalizado',5);custom[4].label='Etapa final';await post('academic-calendars',{schoolId:school.id,year:2027,kind:'personalizado',periods:custom});await post('lessons',{...lesson,id:undefined,date:'2027-11-02',trimester:5});
  const backup=(await call('backup')).body;assert.equal(backup.schema,4);await post('restore',{confirm:'RESTAURAR',backup});assert.equal(store.get('state').reports.find(x=>x.id===reports.ids[0]).snapshot.periodLabel,'4º bimestre');assert.ok(store.get('state').lessons.some(x=>x.trimester===5));
  const pro=await post('roster',{kind:'professional',schoolId:school.id,name:'Professora fictícia',function:'Professor(a)',assignments:[{classId:c.id,subject:'Ciências'}]});const account={name:pro.name,login:'professora',password:'SenhaFicticia123',role:'docente',schoolIds:[school.id],assignments:pro.assignments,professionalId:pro.id,active:true};await post('users',account);assert.equal((await call('users',{...account,login:'duplicada'})).status,400);
  await login('professora');const visible=(await call('state')).body;assert.equal(visible.state.classes.length,1);assert.equal(visible.state.classes[0].id,c.id);assert.equal((await call('academic-calendars',{...calendar})).status,403);assert.equal((await call('backup')).status,403);
  await login('admin');await post('users',{name:p.name,login:'aluno-b',password:'SenhaFicticia123',role:'estudante',schoolIds:[school.id],assignments:[],studentId:p.id,active:true});await login('aluno-b');assert.equal((await call('state')).body.state.students[0].id,p.id);
 }finally{await new Promise(r=>server.close(r));fs.rmSync(dir,{recursive:true,force:true});}
});
