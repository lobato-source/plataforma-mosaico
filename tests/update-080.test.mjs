// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {createServer as http} from 'node:http';
import {createServer} from '../app/server.mjs';
import {installProfile} from '../scripts/install-ia.mjs';
import {runtimeConfig} from '../app/ia-gateway.mjs';
import {readSettings,persist,unlock,display,localUrl} from '../app/ia-settings.mjs';
import {managementFunctions} from '../public/work-areas.mjs';
import {attendanceRow,markTime} from '../public/quick-attendance.mjs';
const root=fileURLToPath(new URL('..',import.meta.url));
const original={name:'Usuário de teste',login:'owner',password:'SenhaSomenteEmTeste1',school:'Espaço de testes',initialData:'empty',firstClass:'101',firstSubject:'Filosofia'};
const student={learnerLogin:'estudo',learnerName:'Aluno fictício',learnerPassword:'OutraSenhaTeste2',learnerRepeat:'OutraSenhaTeste2'};
async function listen(server,t){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(()=>new Promise(r=>server.close(r)));
 return 'http://127.0.0.1:'+server.address().port;
}
async function env(t){
 const dir=fs.mkdtempSync(path.join(tmpdir(),'mosaico-080-'));
 t.after(()=>fs.rmSync(dir,{force:true,recursive:true}));
 const {server,store}=createServer({dataDir:path.join(dir,'dados')});
 const origin=await listen(server,t);
 let cookie='';
 async function call(endpoint,input,status=200){
  const r=await fetch(origin+'/api/'+endpoint,{method:input?'POST':'GET',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(input)});
  if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
  const data=await r.json();
  assert.equal(r.status,status,endpoint+' · '+(data.error||'código inesperado'));
  return data;
 }
 return {call,dir,store,login:(openAs,status)=>call('login',{login:original.login,password:original.password,openAs},status)};
}
for(const use of ['docente','rede',...managementFunctions])test('A instalação cria o vínculo de '+use+' e conserva o acesso administrativo',async t=>{
 const {call,login}=await env(t);
 await call('setup',{...original,firstUse:use,firstStage:'medio',firstLevel:'1'});await login(use);
 const info=await call('state');assert.equal(info.choices.length,2);
 assert.equal(info.user.role==='gestao'?info.user.function:info.user.role,use);
 if(use==='docente')assert.equal(info.user.assignments[0].subject,'Filosofia');
 await call('ia/settings',undefined,403);
 await call('logout',{});await call('state',undefined,401);await login();
 assert.equal((await call('session')).needsChoice,true);
 await call('function',{profileId:'principal'});assert.equal((await call('state')).user.role,'admin');
});
test('A matrícula de estudante fica em conta separada e o primeiro acesso é atômico',async t=>{
 const {call,login}=await env(t);
 await call('setup',{...original,firstUse:'estudante',...student,learnerPassword:original.password},400);
 assert.equal((await call('session')).setup,true);
 await call('setup',{...original,firstUse:'estudante',...student});
 await login('admin');
 await call('ia/settings',{...readSettings({get:()=>null}),enabled:true});
 await call('logout',{});
 const creds={login:student.learnerLogin,password:student.learnerPassword};
 await call('login',{...creds,openAs:'admin'},403);
 await call('login',{...creds,openAs:'estudante'});
 const s=await call('state');assert.equal(s.user.role,'estudante');assert.equal(s.state.students.length,1);assert.equal(s.choices.length,1);
 await call('ia/settings',undefined,403);
 await call('ia/preview',{schoolId:s.schoolId,screen:'conselho',classId:s.state.classes[0].id},403);
 await call('ia/preview',{schoolId:s.schoolId,screen:'estudo',lessonId:'estranha'},403);
});
test('Checkbox ausente vira F. A validação só se conserva com o texto anterior.',()=>{
 const f=new FormData(),p={id:'x',name:'Teste'},u={role:'docente'},before={statuses:['JV','P'],justification:'Recebida'};
 f.set('revision-x','4');f.set('t2-x','on');f.set('why-x','Recebida');
 assert.deepEqual(attendanceRow(p,f,before,u).statuses,['JV','P']);
 f.set('why-x','Corrigida');assert.deepEqual(attendanceRow(p,f,before,u).statuses,['JP','P']);
 f.set('valid1-x','on');assert.deepEqual(attendanceRow(p,f,before,{role:'gestao',function:'Secretaria'}).statuses,['JV','P']);
 f.delete('why-x');assert.deepEqual(attendanceRow(p,f,before,u).statuses,['F','P']);
 f.set('t1-x','on');assert.deepEqual(attendanceRow(p,f,before,u).statuses,['P','P']);
 assert.match(markTime(1,p,null,x=>x),/type="checkbox".*checked/);
 assert.doesNotMatch(markTime(1,p,before,x=>x),/select|checked/);
});
test('Instalação isolada, configuração de modelos e proteção da chave do provedor',async t=>{
 const {dir,store}=await env(t),modules=path.join(dir,'npm test');
 fs.mkdirSync(path.join(modules,'openclaw'),{recursive:true});
 fs.writeFileSync(path.join(modules,'openclaw','openclaw.mjs'),'');
 const folder=installProfile({base:dir,modules});
 const base=JSON.parse(fs.readFileSync(path.join(folder,'openclaw.json')));
 const local=runtimeConfig(base,readSettings(store),dir);
 assert.deepEqual(local.tools.deny,['*']);assert.equal(local.gateway.port,18789);
 assert.equal(local.models.providers.ollama.models[0].id,'qwen2.5:7b');
 const cfg=persist(store,{...readSettings(store),enabled:true,mode:'cloud',model:'google/gemini-2.5-flash',apiKey:'nao-e-chave-real'},true);
 assert.equal(unlock(store,cfg.byok,'byok:google'),'nao-e-chave-real');
 assert.ok(!JSON.stringify([cfg,display(cfg,true),runtimeConfig(base,cfg,dir)]).includes('nao-e-chave-real'));
 assert.ok(!persist(store,{...readSettings(store),model:'openai/gpt-4o-mini'},true).byok);
 assert.throws(()=>persist(store,{...readSettings(store),mode:'local',model:'ollama/model:cloud'},true));
 for(const url of ['https://example.org','http://0.0.0.0:18789','http://localhost:4873','http://localhost:2000/x','http://user@localhost:1234'])assert.throws(()=>localUrl(url));
 assert.equal(localUrl('http://localhost:18789/'),'http://127.0.0.1:18789');
});
test('Lupi usa endpoint local, escopo da turma, confirmação, notas, faltas e intercorrências sem identificação',async t=>{
 const {call,store,login}=await env(t);
 const chats=[];
 const server=http(async(req,res)=>{
  const reply=(data,code=200)=>{res.writeHead(code,{'content-type':'application/json'});res.end(JSON.stringify(data));};
  if(req.url==='/healthz')return reply({ok:true,status:'live'});
  if(req.headers.authorization!=='Bearer credencial-de-teste')return reply({},401);
  if(req.url==='/v1/models')return reply({data:[{id:'openclaw/default'}]});
  let raw='';for await(const p of req)raw+=p;
  chats.push({url:req.url,body:JSON.parse(raw),model:req.headers['x-openclaw-model']});
  reply({choices:[{message:{content:'Pauta simulada para revisão.'}}]});
 });
 const url=await listen(server,t);
 await call('setup',{...original,firstUse:'docente',initialData:'demo'});await login('admin');
 const s=store.get('state'),l=s.lessons[0],p=s.students.find(x=>x.classId===l.classId);
 const context={schoolId:l.schoolId,screen:'conselho',classId:l.classId,year:+l.date.slice(0,4),trimester:l.trimester};
 const config=await call('ia/settings');
 assert.equal(config.enabled,false);await call('ia/preview',context,403);
 assert.equal((await call('ia/test',{url})).ready,false);
 const saved=await call('ia/settings',{...config,enabled:true,url,token:'credencial-de-teste'});
 assert.ok(saved.hasToken);assert.ok((await call('ia/test',{url})).ready);assert.equal(chats.length,0);
 assert.ok(!JSON.stringify([saved,store.get('ia:settings'),await call('state'),await call('backup')]).includes('credencial-de-teste'));
 const data=await call('state');
 await call('function',{profileId:data.choices.find(x=>x.id!=='principal').id});
 await call('attendance',{lessonId:l.id,rows:[{studentId:p.id,statuses:['F','P']}]});
 await call('incidents',{lessonId:l.id,studentId:p.id,kind:'Caderno ausente',description:'relato não compartilhável'});
 await call('grades/batch',{...context,subject:l.subject,rows:[{...context,subject:l.subject,studentId:p.id,items:[3,3,4].map((max,i)=>({max,type:'Trabalho',date:l.date,score:i,noa:null})),consolidated:null,quarterlyNoa:null,importedAbsences:null}]});
 const prev=await call('ia/preview',context);
 assert.equal(prev.data.temposDeFalta,1);assert.equal(prev.data.intercorrencias,1);assert.equal(prev.data.mediaDasNotas,3);
 await call('ia/ask',{...context,proof:'vencido'},409);
 assert.equal(chats.length,0);
 assert.match((await call('ia/ask',{...context,proof:prev.proof})).answer,/Pauta/);
 assert.equal(chats[0].model,config.model);assert.equal(chats[0].url,'/v1/chat/completions');assert.equal(chats[0].body.model,'openclaw/default');
 assert.equal(chats[0].body.tool_choice,'none');assert.equal(JSON.parse(chats[0].body.messages[1].content).perfil,'Professor');
 assert.ok(!JSON.stringify(chats).includes(p.name));assert.ok(!JSON.stringify(chats).includes('relato não compartilhável'));
 const lesson={...context,screen:'aula',subject:l.subject,title:'Texto de teste',attachment:'anexo proibido'};
 const review=await call('ia/preview',lesson);
 await call('ia/ask',{...lesson,proof:review.proof});
 assert.ok(!JSON.stringify(chats).includes(lesson.attachment));assert.match(chats[1].body.messages[0].content,/mapa mental/);
 await call('ia/preview',{...lesson,classId:'turma-ausente'},403);
 await call('ia/preview',{...lesson,subject:'disciplina indevida'},403);
 await call('ia/preview',{...lesson,schoolId:'outra'},409);
 await call('ia/test',{url},403);
});
test('A validação dos formulários aceita uma falta e uma intercorrência sem narrativa',async t=>{
 const listeners={};globalThis.document={addEventListener:(kind,run)=>{listeners[kind]=run;}};t.after(()=>{delete globalThis.document;});
 await import('../public/ui.mjs?teste-frequencia-080');
 const inputs={'t1-p':{checked:true},'t2-p':{checked:false},'why-p':{name:'why-p'},description:{required:false},kind:{required:false},studentId:{required:false}};
 const form={dataset:{form:'attendance'},elements:{namedItem:name=>inputs[name]},querySelectorAll:q=>q.includes('why-')?[inputs['why-p']]:[]};
 const target={closest:()=>form};
 listeners.change({target});assert.ok(!inputs['t2-p'].required);
 form.dataset.form='incident';listeners.change({target});
 assert.equal(inputs.kind.required,true);assert.equal(inputs.description.required,false);
});
