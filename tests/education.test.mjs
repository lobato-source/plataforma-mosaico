import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createServer} from '../app/server.mjs';
import {firstState} from '../app/onboarding.mjs';
import {visibleState,owner,makeBackup,readBackup} from '../app/institution.mjs';
import {roster,grade} from '../app/school.mjs';
import {configurePolicy,studyPlan,secondCall,careRecord,finalFrequency} from '../app/education.mjs';
import {annualResult,periodResult,policyFor,initialItems,attendanceResult,underRecovery} from '../public/education-rules.mjs';
import {calendarFor} from '../public/periods.mjs';
import {careDocument,planDocument,planPdf} from '../app/pedagogical-exports.mjs';
import {openStore} from '../app/store.mjs';

function setup(){
 const s=firstState('Escola fictícia','demo'),u=owner({name:'Profissional de teste'}),c=s.classes[0],p=s.students[0],y=c.year;
 return {s,u,c,p,y,base:{schoolId:c.schoolId,classId:c.id,studentId:p.id,subject:c.subject,year:y}};
}
const rj={max:10,minimum:5,annual:15,method:'sum',items:3,attendance:75,recovery:'NOA',trigger:50,recoveryMode:'threshold'};
function createEarly(s,u){
 const c=roster(s,u,{kind:'class',schoolId:s.schools[0].id,name:'Pré-escola fictícia',stage:'pre',year:2026,subject:'Experiências'});
 const kids=['Criança Alfa','Criança Beta'].map(name=>roster(s,u,{kind:'student',schoolId:c.schoolId,classId:c.id,name}));
 return {c,kids};
}
function observation(c,kids){
 return {classId:c.id,children:kids.map((p,i)=>({studentId:p.id,role:i?'Testemunha':'Principal',note:i?'Notou o ocorrido.':'Relatou o ocorrido.'})),date:'2026-10-18',time:'10:30',place:'Pátio',facts:'Descrição coletiva de teste.',type:'Observação cotidiana',category:'Participação',priority:'Rotina',status:'Aberto',pendingStatus:'Sem pendência',mirror:'Não se aplica'};
}

test('políticas de rede e escola, escala, recuperação, limites exatos e notas em aberto',()=>{
 const {s,u,c,p,y,base}=setup(),net=s.networks[0].id;
 const policy=configurePolicy(s,u,{...rj,year:y,scope:'network',networkId:net,incidentTypes:['Registro da rede']});
 assert.equal(policyFor(s,c.schoolId,y).id,policy.id);
 const terms=calendarFor(s,c.schoolId,y).periods;
 const marked=[4.99,5,5.01].map((n,i)=>grade(s,u,{...base,trimester:i+1,items:initialItems(rj),consolidated:n}));
 assert.equal(annualResult(marked,terms,rj),15);assert.equal(annualResult(marked.slice(1),terms,rj),null);
 assert.equal(underRecovery(2,4,50),false);assert.equal(underRecovery(1.99,4,50),true);assert.equal(underRecovery(null,4,50),false);
 const jr=grade(s,u,{...base,studentId:s.students[1].id,trimester:1,items:[{max:3,type:'Teste',score:0.5,noa:1.49},{max:3,type:'Teste',score:2,noa:null},{max:4,type:'Texto',score:1,noa:3}],quarterlyNoa:null,consolidated:null});
 assert.equal(periodResult(jr),5.5);assert.equal(periodResult({...jr,quarterlyNoa:4.99}),5.5);assert.equal(periodResult({...jr,quarterlyNoa:5}),5);
 assert.equal(periodResult({...jr,items:initialItems(rj),quarterlyNoa:4.9}),null);
 assert.throws(()=>configurePolicy(s,u,{...rj,max:100,year:y,scope:'school',schoolId:c.schoolId}),/Preserve/);
 const other=configurePolicy(s,u,{...rj,year:y+1,scope:'school',schoolId:c.schoolId,max:100,minimum:60,method:'mean',annual:60,items:4,recovery:'Retomada',recoveryMode:'best',trigger:60});
 assert.deepEqual(initialItems(other).map(x=>x.max),[25,25,25,25]);
 assert.equal(policyFor(s,c.schoolId,y+1).recovery,'Retomada');
 assert.throws(()=>configurePolicy(s,{role:'docente'},{...rj,year:y,schoolId:c.schoolId}),/gestão/);
 assert.ok(p.id);
});

test('plano por componente, entrega e formalização distintas, modelo A4 e histórico após transferência',async()=>{
 const {s,u,c,p,y,base}=setup();
 const initial=studyPlan(s,u,{...base,targetYear:y+1,periods:[1,3],status:'Rascunho',series:'1ª série'});
 const completed={...initial,status:'Entregue ao conselho',city:'Petrópolis',delivered:y+'-12-11',formal:(y+1)+'-02-10',diagnosis:'Conceito a construir',goals:'Relacionar conceitos',methodology:'Estudo orientado',assessment:'Produção comentada',schedule:'Até o fim do primeiro trimestre'};
 const plan=studyPlan(s,u,completed);
 assert.throws(()=>studyPlan(s,u,completed),/mudou/);
 assert.throws(()=>studyPlan(s,u,{...base,status:'Rascunho',targetYear:y+1}),/Já existe/);
 roster(s,u,{...p,kind:'student',classId:s.classes[1].id});
 const doc=planDocument(visibleState(s,u,c.schoolId).state,{id:plan.id});assert.equal(doc.plan.p.studentName,p.name);assert.deepEqual(doc.plan.p.periodNames,['1º trimestre','3º trimestre']);
 assert.match(doc.lines.join(' '),/Coordenação pedagógica/);const pdf=await planPdf(doc);assert.equal(pdf.subarray(0,4).toString(),'%PDF');
 assert.equal(readBackup(makeBackup(s,{name:'Teste',school:'Escola fictícia'})).state.studyPlans[0].formal,completed.formal);
 const foreign={id:'outro',role:'docente',schoolIds:[c.schoolId],assignments:[{classId:c.id,subject:'Arte'}]};
 assert.equal(visibleState(s,foreign,c.schoolId).state.studyPlans.length,0);
 const result=studyPlan(s,u,{...plan,status:'Concluída',finished:(y+1)+'-04-10',outcome:'Metas alcançadas'});
 assert.equal(result.history.length,3);
});

test('segunda chamada registra ausência sem zero e vincula uma nota uma única vez sem ocupar recuperação',()=>{
 const {s,u,y,base}=setup();
 let m=secondCall(s,u,{...base,trimester:2,slot:1,title:'Avaliação escrita',status:'Pendente',original:y+'-05-06'});
 assert.equal(s.grades.length,0);
 m=secondCall(s,u,{...m,status:'Não compareceu',scheduled:y+'-05-15'});
 assert.equal(m.score,null);assert.equal(s.grades.length,0);
 m=secondCall(s,u,{...m,status:'Realizada',score:2.5,apply:true,gradeRevision:0});
 assert.equal(m.applied,true);assert.equal(s.grades[0].items[0].score,2.5);assert.equal(s.grades[0].items[0].noa,null);assert.equal(periodResult(s.grades[0]),null);
 assert.throws(()=>secondCall(s,u,{...m,score:0}),/já vinculada/);
});

test('frequência parcial e global, limite de presença e ausência de chamadas',()=>{
 const {s,u,c,p,y,base}=setup();assert.equal(attendanceResult(s,p.id,c.schoolId,y).percent,null);
 const l=s.lessons[0];s.attendance.push({studentId:p.id,lessonId:l.id,statuses:['P','JV']});
 assert.deepEqual(attendanceResult(s,p.id,c.schoolId,y),{percent:50,taught:2,present:1,official:false});
 finalFrequency(s,u,{...base,taught:800,present:600,reference:'Consolidado fictício da escola'});
 assert.deepEqual(attendanceResult(s,p.id,c.schoolId,y),{percent:75,taught:800,present:600,official:true});
 assert.throws(()=>finalFrequency(s,{role:'docente'},base),/gestão/);
});

test('infância mantém versões, não aplica notas e limita a informação individual e o acesso por turma',()=>{
 const {s,u}=setup(),{c,kids}=createEarly(s,u),v=observation(c,kids);
 const record=careRecord(s,u,v);
 const next=careRecord(s,u,{...record,status:'Em acompanhamento',pendingStatus:'Pendente',pending:'Equipe acompanha.',due:'2026-11-20'});
 assert.equal(next.versions[0].status,'Aberto');assert.equal(next.children.length,2);
 const report=careDocument(s,{classId:c.id,mode:'individual',studentId:kids[0].id,from:'2026-01-01',to:'2026-12-31',coded:true});
 assert.match(JSON.stringify(report),/Relatou o ocorrido/);assert.doesNotMatch(JSON.stringify(report),/Criança Beta|Notou o ocorrido|Descrição coletiva/);
 assert.equal(careDocument(s,{classId:c.id,mode:'pending',from:'2026-01-01',to:'2026-12-31'}).rows.length,1);
 for(const profile of [{role:'estudante',studentId:kids[0].id,schoolIds:[c.schoolId]},{role:'rede',networkId:s.networks[0].id},{role:'docente',schoolIds:[c.schoolId],assignments:[{classId:s.classes[0].id,subject:'Sociologia'}]}]){
  assert.equal(visibleState(s,profile,c.schoolId).state.careRecords.length,0);
 }
 assert.throws(()=>grade(s,u,{classId:c.id,subject:c.subject,year:2026,trimester:1,studentId:kids[0].id,items:initialItems(rj)}),/infantil/);
 assert.throws(()=>careRecord(s,u,{...next,status:'Cancelado'}),/cancelamento/);
 assert.equal(careRecord(s,u,{...next,status:'Cancelado',cancellation:'Lançamento duplicado'}).versions.length,2);
});

test('migração 0.4.0 guarda banco anterior, contas e notas, inclusive cópia portável antiga',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mosaico-mig050-'));const {s}=setup(),profile={name:'Coordenação',school:'Escola fictícia'};
 s.schema=3;for(const k of ['educationPolicies','studyPlans','secondCalls','careRecords','frequencyTotals'])delete s[k];
 const db=new DatabaseSync(path.join(dir,'mosaico.sqlite'));db.exec('CREATE TABLE kv(key TEXT PRIMARY KEY,value TEXT NOT NULL)');
 for(const [k,v] of Object.entries({state:s,profile,auth:{login:'coordenacao'},users:[{id:'docente-ficticio'}]}))db.prepare('INSERT INTO kv VALUES(?,?)').run(k,JSON.stringify(v));db.close();
 const store=openStore(dir);try{const after=store.get('state');assert.equal(after.schema,4);assert.deepEqual(after.students,s.students);assert.equal(store.get('auth').login,'coordenacao');assert.ok(fs.readdirSync(path.join(dir,'backups')).some(x=>x.endsWith('_antes-050.sqlite')));
  const v=makeBackup(s,profile);v.schema=3;assert.equal(readBackup(v).state.schema,4);
 }finally{store.db.close();fs.rmSync(dir,{recursive:true,force:true});}
});

test('rotas da infância, anexos em revisões, backup anual completo, acesso e restauração',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mosaico-http050-')),app=createServer({dataDir:dir});
 await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));const url='http://127.0.0.1:'+app.server.address().port;
 let cookie='';const call=(route,body)=>fetch(url+'/api/'+route,{method:body===undefined?'GET':'POST',headers:{Cookie:cookie,...(body===undefined?{}:{Origin:url,'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
 const post=async(route,v)=>{const res=await call(route,v),data=await res.json();assert.equal(res.status,200,data.error);return data.result??data;};
 try{
  await post('setup',{name:'Gestão',school:'Escola fictícia',login:'gestao.teste',password:'SenhaTeste050!',initialData:'demo'});
  cookie=(await call('login',{login:'gestao.teste',password:'SenhaTeste050!'})).headers.get('set-cookie').split(';')[0];
  const {c,kids}=app.store.update(s=>createEarly(s,owner({name:'Gestão'}))),v=observation(c,kids),bytes=Buffer.from('%PDF-1.5\nexemplo de teste');
  const one=await post('care-records',{...v,materials:[{name:'observacao.pdf',size:bytes.length,data:bytes.toString('base64')}]});
  const two=await post('care-records',{...one,materials:[],facts:'Revisão confirmada.'});
  assert.equal(two.versions[0].materials.length,1);
  const link='care-records/'+one.id+'/materials/'+one.materials[0].hash;
  assert.deepEqual(Buffer.from(await (await call(link)).arrayBuffer()),bytes);
  const storage=await (await call('storage')).json();assert.equal(storage.attachments,bytes.length);
  const backup=await call('backup?ano=2026');assert.match(backup.headers.get('content-disposition'),/fechamento-2026.mosaico/);
  const portable=Buffer.from(await backup.arrayBuffer());
  const res=await fetch(url+'/api/restore-file',{method:'POST',headers:{Cookie:cookie,Origin:url,'Content-Type':'application/octet-stream','X-Mosaico-Confirmacao':'RESTAURAR'},body:portable});assert.equal(res.status,200);
  assert.deepEqual(Buffer.from(await (await call(link)).arrayBuffer()),bytes);
  await post('users',{name:'Estudante de teste',login:'aluno.teste',role:'estudante',active:true,password:'SenhaTeste050!',studentId:kids[0].id,schoolIds:[c.schoolId],assignments:[]});
  cookie=(await call('login',{login:'aluno.teste',password:'SenhaTeste050!'})).headers.get('set-cookie').split(';')[0];
  assert.equal((await call(link)).status,404);assert.equal((await call('storage')).status,403);assert.equal((await call('backup?ano=2026')).status,403);
 }finally{await new Promise(r=>app.server.close(r));fs.rmSync(dir,{recursive:true,force:true});}
});

test('a virada do ano distingue turmas de mesmo nome e impede dupla contagem anual',async()=>{
 const {s,u,c,p,y,base}=setup();
 const {importRows}=await import('../app/imports.mjs');
 const cadastro=roster(s,u,{...p,kind:'student',registration:'001',schoolId:c.schoolId});
 const nova=roster(s,u,{kind:'class',schoolId:c.schoolId,name:c.name,subject:c.subject,year:y+1});
 roster(s,u,{...cadastro,kind:'student',schoolId:c.schoolId,classId:nova.id});
 const input={kind:'grades',schoolId:c.schoolId,rows:[{registration:'001',className:c.name,subject:c.subject,year:y,trimester:1,grade:'5'}]};
 const preview=importRows(s,u,input);
 assert.equal(preview.errors,0);
 importRows(s,u,{...input,fingerprint:preview.fingerprint},true);
 assert.equal(s.grades[0].classId,c.id);
 const old=s.grades[0],terms=calendarFor(s,c.schoolId,y).periods;
 const grades=terms.map(p=>({...old,trimester:p.number}));
 assert.equal(annualResult(grades,terms,rj),15);
 assert.equal(annualResult([...grades,{...old,classId:nova.id}],terms,rj),null);
 const settings=configurePolicy(s,u,{...rj,year:y,schoolId:c.schoolId,callGuidance:'Protocolar na secretaria',planGuidance:'Conferir no conselho'});
 assert.equal(policyFor(s,c.schoolId,y).planGuidance,settings.planGuidance);
 const call=secondCall(s,u,{...base,trimester:1,slot:2,title:'Avaliação',status:'Agendada',original:y+'-05-04',requested:y+'-05-05',scheduled:y+'-05-12'});
 assert.equal(call.requested,y+'-05-05');assert.equal(call.score,null);
});

test('alterar o vínculo de uma aula preserva o mapa e o acompanhamento institucional',async()=>{
 const {s,u,c}=setup();
 const {saveMindMap,schoolWork}=await import('../app/workspace.mjs');
 const {putLesson}=await import('../app/domain.mjs');
 const l=s.lessons[0],other=s.classes.find(x=>x.id!==c.id);
 saveMindMap(s,u,{classId:c.id,subject:l.subject,lessonId:l.id,nodes:[{id:'raiz',label:'Tema',parent:''}]});
 assert.throws(()=>putLesson(s,{...l,subject:'Outro componente'}),/Desvincule o mapa/);
 s.mindMaps=[];
 schoolWork(s,u,{schoolId:c.schoolId,classId:c.id,lessonId:l.id,area:'equipe',kind:'Observação de aula',title:'Visita',detail:'Planejar devolutiva',date:l.date,responsible:u.name,status:'Em andamento'});
 assert.throws(()=>putLesson(s,{...l,classId:other.id}),/Desvincule a aula/);
 assert.equal(putLesson(s,{...l,title:'Aula atualizada'}).title,'Aula atualizada');
});
