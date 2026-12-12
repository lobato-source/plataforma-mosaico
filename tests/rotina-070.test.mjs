// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from '../app/server.mjs';
import {validateSnapshot} from '../app/institution.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {crc32,deflateSync} from 'node:zlib';
import JSZip from '../public/vendor/jszip.min.cjs';

async function fixture(t){
 const dir=mkdtempSync(path.join(tmpdir(),'mosaico-070-')),o=createServer({dataDir:dir});
 await new Promise(r=>o.server.listen(0,'127.0.0.1',r));
 t.after(async()=>{await new Promise(r=>o.server.close(r));rmSync(dir,{recursive:true,force:true});});
 const origin='http://127.0.0.1:'+o.server.address().port;
 let cookie='';
 async function call(route,v,status=200){
  const req=v===undefined?{}:{method:'POST',body:JSON.stringify(v)};
  const res=await fetch(origin+'/api/'+route,{...req,headers:{cookie,origin,'content-type':'application/json'}});
  if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0];
  const data=res.headers.get('content-type').includes('application/json')?await res.json():Buffer.from(await res.arrayBuffer());
  assert.equal(res.status,status,route+' · '+(data.error||'retorno inesperado'));
  return data.result??data;
 }
 const password='Ficticia070teste',login=(login,status)=>call('login',{login,password},status);
 await call('setup',{login:'admin',initialData:'demo',name:'Conta de teste',school:'Escola fictícia',password});
 await login('admin');
 const state=()=>o.store.get('state'),s=state(),schoolId=s.schools[0].id,l=s.lessons[0],p=s.students[0],q=s.students[1];
 const key={classId:l.classId,year:+l.date.slice(0,4),subject:l.subject,trimester:l.trimester};
 const items=[3,3,4].map((max,i)=>({max,type:'Trabalho',specification:'Individual '+i,unit:'Unidade '+i,date:l.date,score:i,noa:null}));
 const row=(person,rev=0)=>({...key,studentId:person.id,revision:rev,items,quarterlyNoa:null,consolidated:null,importedAbsences:null});
 await call('users',{login:'docente',name:'Docência',role:'docente',schoolIds:[schoolId],assignments:[{classId:l.classId,subject:l.subject}],password});
 return {state,call,login,s,schoolId,l,p,q,key,items,row,password};
}
async function phone(envelope,code){
 const secret=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code.replaceAll('-',''))),'AES-GCM',false,['encrypt','decrypt']);
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:Buffer.from(envelope.iv,'base64')},secret,Buffer.from(envelope.data,'base64'));
 const packet=JSON.parse(new TextDecoder().decode(raw)),packageId=packet.packageId;
 return {packet,reply:async operations=>{
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const obj={packageId,version:1,format:'mosaico-caderno-retorno',operations:operations.map(x=>({id:randomUUID(),...x}))};
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},secret,new TextEncoder().encode(JSON.stringify(obj)));
  return {format:'mosaico-retorno-seguro',version:1,packageId,iv:Buffer.from(iv).toString('base64'),data:Buffer.from(bytes).toString('base64')};
 }};
}

test('docente cadastra na própria turma, respeita nome social e cancela sem apagar histórico ou permitir acesso',async t=>{
 const {call,state,login,l,s,p,key,row,schoolId,password}=await fixture(t);
 await call('users',{login:'estudante',name:'Estudante',role:'estudante',schoolIds:[schoolId],studentId:p.id,password});
 await login('docente');
 const base={kind:'student',classId:l.classId,name:'Nome cadastral',socialName:'Nome de uso',registration:'00014',schoolId};
 const added=await call('roster',base);
 assert.equal(added.socialName,'Nome de uso');
 const entry=(await call('state')).state.students.find(x=>x.id===added.id);
 assert.equal(entry.name,'Nome de uso');assert.equal(entry.legalName,undefined);
 await call('roster',{...base,classId:s.classes[1].id,registration:'00015'},403);
 await call('grades/batch',{...key,rows:[row(p)]});
 const status={schoolId,studentId:p.id,revision:p.revision,status:'cancelado',confirm:true};
 const saved=await call('student-status',status);
 assert.equal(state().grades.length,1);
 await call('grades',row(p,1),400);
 await call('incidents',{studentId:p.id,lessonId:l.id,kind:'Outro'},400);
 await call('attendance',{lessonId:l.id,rows:[{studentId:p.id,statuses:['P','F']}]},400);
 await call('login',{login:'estudante',password},401);
 await call('student-status',{...status,status:'ativo',revision:saved.revision});
 await login('estudante');
 assert.equal((await call('state')).state.students.length,1);
 await call('student-status',status,403);
 await login('admin');
 const full=(await call('state')).state.students.find(x=>x.id===added.id);
 assert.equal(full.legalName,base.name);
 await call('roster',{...base,id:added.id,revision:added.revision,socialName:'Uso atualizado'});
 assert.equal(state().students.at(-1).name,base.name);
});
test('plano da turma, nota zero, exceção de data, concorrência e gravação integral do quadro',async t=>{
 const {call,state,login,key,items,row,p,q}=await fixture(t);
 await login('docente');
 const plan=await call('assessment-plan',{...key,items,revision:0});
 assert.equal(state().grades.length,0);
 const a=row(p);a.items=a.items.map((x,i)=>i?x:{...x,dateOverride:'2026-09-11'});
 await call('grades/batch',{...key,planRevision:0,rows:[a]},409);
 await call('grades/batch',{...key,rows:[a,{...row(q),items:items.map(x=>({...x,score:50}))}]},400);
 assert.equal(state().grades.length,0);
 await call('grades/batch',{...key,planRevision:1,rows:[a,row(q)]});
 const changed=items.map(x=>({...x,date:'2026-10-12',specification:'Novo enunciado'}));
 await call('assessment-plan',{...key,revision:plan.revision,items:changed});
 const all=state().grades;
 assert.equal(all[0].items[0].score,0);assert.equal(all[0].items[0].date,'2026-09-11');
 assert.equal(all[1].items[0].date,'2026-10-12');
 assert.equal(all[1].items[0].specification,'Novo enunciado');
 await call('assessment-plan',{...key,revision:2,items:items.map((x,i)=>({...x,max:[6,3,1][i]}))},400);
 await call('assessment-plan',{...key,revision:1,items},409);
 assert.equal(validateSnapshot(state()).assessmentPlans[0].revision,2);
});
test('caderno protegido, retorno com quatro tipos de operação e repetição idempotente',async t=>{
 const {call,state,login,l,schoolId,p,q,items,key}=await fixture(t);
 await login('docente');
 await call('assessment-plan',{...key,items,revision:0});
 const source=await call('mobile/export',{schoolId,lessonId:l.id});
 assert.ok(!JSON.stringify(source).includes(p.name));
 const mobile=await phone(source.packet,source.code);
 assert.equal(mobile.packet.students.length,6);
 assert.ok(!Object.hasOwn(mobile.packet.students[0],'registration'));
 const packet=await mobile.reply([
  {kind:'attendance',studentId:p.id,statuses:['P','JP'],justification:'Conferir'},
  {kind:'grade',studentId:p.id,items:items.map(x=>({score:x.score,noa:null,dateOverride:'2026-12-02'}))},
  {kind:'incident',studentId:p.id,entryId:randomUUID(),category:'Caderno ausente',description:''},
  {kind:'cancel',studentId:q.id}
 ]);
 const preview=await call('mobile/preview',{schoolId,packet});
 assert.equal(preview.rows.length,4);assert.equal(state().incidents.length,0);
 await call('mobile/preview',{schoolId,packet:{...packet,data:'AAAA'+packet.data.slice(4)}},400);
 await login('admin');await call('mobile/preview',{schoolId,packet},403);await login('docente');
 const commit={schoolId,packet,confirm:true,fingerprint:preview.fingerprint};
 await call('mobile/import',commit);
 assert.equal((await call('mobile/import',commit)).repeated,true);
 const s=state();assert.equal(s.incidents.length,1);assert.equal(s.incidents[0].description,'');
 assert.deepEqual(s.attendance[0].statuses,['P','JP']);assert.equal(s.grades[0].items[0].score,0);
 assert.equal(s.grades[0].items[1].date,'2026-12-02');assert.equal(s.students[1].status,'cancelado');
});
test('retorno conflitante desfaz inclusive a primeira operação do lote',async t=>{
 const {call,state,l,p,schoolId}=await fixture(t);
 const source=await call('mobile/export',{schoolId,lessonId:l.id});
 const mobile=await phone(source.packet,source.code);
 const packet=await mobile.reply([{kind:'incident',studentId:p.id,entryId:randomUUID(),category:'Outro'},{kind:'attendance',studentId:p.id,statuses:['P','F']}]);
 const {fingerprint}=await call('mobile/preview',{schoolId,packet});
 await call('attendance',{lessonId:l.id,rows:[{studentId:p.id,statuses:['F','F']}]});
 await call('mobile/import',{schoolId,packet,fingerprint,confirm:true},409);
 assert.equal(state().incidents.length,0);assert.deepEqual(state().attendance[0].statuses,['F','F']);
});
test('exclusão exige escopo, confirmação e cadastro vazio',async t=>{
 const {call,state,s,login}=await fixture(t);
 const net=await call('institutions',{kind:'network',name:'Rede temporária',type:'municipal'});
 const school=await call('institutions',{kind:'school',networkId:net.id,name:'Unidade de teste'});
 const remove=(kind,x,status)=>call('institutions/delete',{kind,id:x.id,revision:x.revision,confirm:x.name},status);
 await remove('network',net,409);await remove('school',s.schools[0],409);
 await login('docente');await remove('school',school,403);await login('admin');
 await remove('school',school,200);await remove('network',net,200);
 assert.equal(state().networks.length,1);assert.equal(state().schools.length,1);
});
function mark(){
 const chunk=(type,d)=>{const a=Buffer.alloc(d.length+12);a.writeUInt32BE(d.length);a.write(type,4);d.copy(a,8);a.writeUInt32BE(crc32(a.subarray(4,-4)),a.length-4);return a;};
 const header=Buffer.from('00000002000000010806000000','hex');
 return 'data:image/png;base64,'+Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',deflateSync(Buffer.from([0,12,45,68,255,0,0,0,0]))),chunk('IEND',Buffer.alloc(0))]).toString('base64');
}
test('assinatura por conta, imagem preservada no documento, revisão e emissão avulsa',async t=>{
 const {call,login,state,schoolId,l}=await fixture(t);
 const image=mark(),base={schoolId,classId:l.classId};
 await call('my-signature',{revision:0,image:'data:image/png;base64,AAAA'},400);
 await call('my-signature',{revision:0,image});
 await call('my-signature',{revision:0,image:''},409);
 await login('docente');assert.equal((await call('my-signature')).image,'');
 await login('admin');
 const batch=await call('reports/batch',{...base,from:l.date,to:l.date});
 await call('sign',{ids:batch.ids,confirm:true,image:'ignorado'});
 await call('my-signature',{revision:1,image:''});
 assert.equal(state().reports[0].signatures[0].image,image);
 const doc=await call('export',{...base,kind:'students',format:'docx',signOwn:true,documentSignature:{name:'Suplantação'}});
 const xml=await (await JSZip.loadAsync(doc)).file('word/document.xml').async('string');
 assert.match(xml,/Conta de teste/);assert.doesNotMatch(xml,/Suplantação/);
});
