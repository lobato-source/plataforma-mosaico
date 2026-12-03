import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createServer} from '../app/server.mjs';
import {firstState} from '../app/onboarding.mjs';
import {owner,visibleState,makeBackup,readBackup} from '../app/institution.mjs';
import {schoolWork,saveMindMap} from '../app/workspace.mjs';
import {extractIdeas} from '../public/local-analysis.mjs';
import {diagram} from '../public/map-editor.mjs';
import {contextPanel} from '../public/context-panel.mjs';
import {areasFor,managementFunctions,mapTreeError} from '../public/work-areas.mjs';

test('análise extrativa local preserva a fonte e a ordem e sugere conceitos',()=>{
 const body='A memória coletiva se constrói nas relações sociais. Grupos sociais preservam a memória por meio de narrativas. Monumentos podem mudar de sentido conforme a memória é disputada. A interpretação precisa considerar quem narra e em que contexto.';
 const a=extractIdeas(body,2);assert.deepEqual(a,extractIdeas(body,2));assert.equal(a.sentences.length,2);
 assert.ok(a.sentences[0].number<a.sentences[1].number);assert.ok(a.sentences.every(x=>body.includes(x.text)));
 assert.ok(a.keywords.some(k=>k.word.toLowerCase()==='memória'));assert.ok(a.keywords.every(k=>body.includes(k.sentence)));
 assert.throws(()=>extractIdeas('Breve'),/30/);
});
test('mapas persistem com vínculo de aula e impedem ciclos, vínculo de outra disciplina e edição por estudante',()=>{
 const s=firstState('Escola fictícia','demo'),u=owner({name:'Teste'}),l=s.lessons[0];
 const nodes=[{id:'a',parent:'',label:'Convívio'},{id:'b',parent:'a',label:'Memória & território <exemplo>',note:'Exemplo'}];
 const m=saveMindMap(s,u,{classId:l.classId,subject:l.subject,lessonId:l.id,nodes});
 const svg=diagram(m.nodes);assert.match(svg,/&lt;exemplo&gt;/);assert.doesNotMatch(svg,/<exemplo>/);
 assert.equal(visibleState(s,u,l.schoolId).state.mindMaps[0].lessonId,l.id);
 assert.throws(()=>saveMindMap(s,u,{...m,nodes:[nodes[0],{...nodes[1],parent:'b'}]}),/circular/);
 assert.throws(()=>saveMindMap(s,u,{...m,subject:'Outro'}),/mesma turma/);
 const updated=saveMindMap(s,u,{...m,nodes:[nodes[0],{...nodes[1],label:'Outro conceito'}]});assert.equal(updated.revision,2);
 assert.throws(()=>saveMindMap(s,u,m),/mudou/);assert.throws(()=>saveMindMap(s,{role:'estudante'},m),/equipe/);
});
test('direção e coordenações recebem áreas distintas por função e escola',()=>{
 const s=firstState('Escola fictícia','demo'),u=owner({name:'Responsável'}),sid=s.schools[0].id;
 const profile=name=>({id:name,role:'gestao',function:name,name,schoolIds:[sid]});
 assert.equal(areasFor(profile('Direção Geral')).length,11);
 assert.equal(areasFor(profile('Direção Adjunta')).length,5);
 assert.ok(!areasFor(profile('Direção Adjunta')).includes('financeira'));
 const financial=schoolWork(s,u,{schoolId:sid,area:'financeira',kind:'Despesa realizada',amount:150.43,status:'Em andamento',title:'Materiais de teste',detail:'Compra de material fictícia.',responsible:'Profissional de teste',date:'2026-12-01'});
 const ped=profile('Coordenação Pedagógica'),educ=profile('Coordenação Educacional');
 assert.throws(()=>schoolWork(s,ped,financial),/outra função/);assert.equal(visibleState(s,ped,sid).state.managementRecords.length,0);
 assert.throws(()=>schoolWork(s,profile('Secretaria'),financial),/outra função/);
 const follow=schoolWork(s,educ,{schoolId:sid,area:'escuta',kind:'Conversa com família',status:'Aguardando retorno',title:'Reunião fictícia',detail:'Escuta e encaminhamento',responsible:'Equipe',date:'2026-12-01'});
 assert.equal(visibleState(s,ped,sid).state.managementRecords.length,0);
 assert.equal(visibleState(s,educ,sid).state.managementRecords[0].id,follow.id);
 assert.throws(()=>schoolWork(s,educ,{...follow,status:'Concluído',outcome:''}),/resultado/);
 assert.equal(schoolWork(s,educ,{...follow,status:'Concluído',outcome:'Retorno recebido'}).history.length,2);
 assert.throws(()=>schoolWork(s,{...ped,schoolIds:[]},follow),/acesso/);
 assert.equal(visibleState(s,{id:'teacher',role:'docente',schoolIds:[sid],assignments:[]},sid).state.managementRecords.length,0);
});
test('registro financeiro e documento na API ficam restritos à função autorizada e entram na cópia do fechamento',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mosaico-roles-')),app=createServer({dataDir:dir});
 await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));const url='http://127.0.0.1:'+app.server.address().port;let cookie='';
 const call=(route,v)=>fetch(url+'/api/'+route,{method:v?'POST':'GET',headers:{Cookie:cookie,...(v?{Origin:url,'Content-Type':'application/json'}:{})},body:v?JSON.stringify(v):undefined});
 try{
  const password='TesteSomente050!';await call('setup',{login:'adm.teste',name:'Teste',school:'Escola fictícia',password,initialData:'demo'});
  cookie=(await call('login',{login:'adm.teste',password})).headers.get('set-cookie').split(';')[0];const state=(await (await call('state')).json()).state,sid=state.schools[0].id,l=state.lessons[0];
  const bytes=Buffer.from('Documento fictício'),v={schoolId:sid,area:'financeira',kind:'Orçamento previsto',amount:50,status:'A planejar',title:'Projeto',detail:'Previsão de teste.',responsible:'Teste',date:'2026-12-01'};
  const r=await call('management-records',{...v,materials:[{name:'orcamento.txt',size:bytes.length,data:bytes.toString('base64')}]});assert.equal(r.status,200);const record=(await r.json()).result;
  const link='management-records/'+record.id+'/materials/'+record.materials[0].hash;assert.deepEqual(Buffer.from(await (await call(link)).arrayBuffer()),bytes);
  const map=await call('mind-maps',{classId:l.classId,subject:l.subject,lessonId:l.id,nodes:[{id:'root',parent:'',label:'Tema'}]});assert.equal(map.status,200);
  const backup=await call('backup?ano=2026');assert.match(await backup.text(),/orcamento.txt/);
  await call('users',{login:'coord.teste',name:'Coordenação de teste',password,active:true,role:'gestao',function:'Coordenação Pedagógica',schoolIds:[sid],assignments:[]});
  cookie=(await call('login',{login:'coord.teste',password})).headers.get('set-cookie').split(';')[0];assert.equal((await call(link)).status,404);assert.equal((await call('management-records',v)).status,403);
 }finally{await new Promise(r=>app.server.close(r));fs.rmSync(dir,{recursive:true,force:true});}
});

test('uma cópia preserva o mapa e rejeita ramos, cores ou vínculos inválidos',()=>{
 const state=firstState('Escola fictícia','demo');
 const professor=owner({name:'Docente'});
 const lesson=state.lessons[0];
 const profile={name:'Docente',school:'Escola fictícia'};
 const map=saveMindMap(state,professor,{
  classId:lesson.classId,subject:lesson.subject,lessonId:lesson.id,
  nodes:[{id:'root',label:'Sociedade'},{id:'ramo',parent:'root',label:'Território'}]
 });
 const restored=readBackup(makeBackup(state,profile));
 assert.deepEqual(restored.state.mindMaps,[map]);
 for(const [change,expected] of [
  [m=>m.nodes[1].parent='ausente',/ramo sem origem/i],
  [m=>m.nodes[1].id=m.nodes[0].id,/repetido/i],
  [m=>m.nodes[0].color='azul-claro',/cor de tópico/i],
  [m=>m.nodes[1].label=' ',/título/i],
  [m=>m.lessonId='aula-inexistente',/aula vinculada/i]
 ]){
  const altered=structuredClone(state);
  change(altered.mindMaps[0]);
  assert.throws(()=>readBackup(makeBackup(altered,profile)),expected);
 }
 const recolored=structuredClone(map.nodes);
 recolored[0].color='azul-claro';
 assert.doesNotMatch(diagram(recolored),/azul-claro/);
 const branch=Array.from({length:13},(_,i)=>({id:'n'+i,parent:i?'n'+(i-1):''}));
 assert.equal(mapTreeError(branch),'');
 assert.match(mapTreeError([...branch,{id:'extra',parent:'n12'}]),/12 níveis/);
});

test('os atalhos de mapas seguem listagem, aula, autoria e perfil',()=>{
 const user={id:'prof-a',role:'docente'};
 const state={lessons:[{id:'aula'}],mindMaps:[{id:'mapa',lessonId:'aula',authorId:'prof-b'}]};
 const panel=(hash,account=user)=>contextPanel('maps',account,state,hash);
 assert.match(panel('#maps'),/data-context="create"/);
 assert.doesNotMatch(panel('#maps'),/data-context="(?:add|svg|print)"/);
 assert.match(panel('#maps/lesson-aula'),/Criar outro mapa para esta aula/);
 assert.doesNotMatch(panel('#maps/mapa'),/data-context="add"/);
 assert.match(panel('#maps/mapa'),/data-context="svg"/);
 assert.match(panel('#maps/mapa',{...user,id:'prof-b'}),/data-context="add"/);
 assert.equal(panel('#maps',{id:'aluno',role:'estudante'}),'');
 assert.deepEqual(areasFor({role:'gestao',function:'toString'}),[]);
 assert.ok(managementFunctions.includes('Coordenação Educacional'));
});
