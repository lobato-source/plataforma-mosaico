// SPDX-License-Identifier: AGPL-3.0-or-later
import {managementProfiles} from './management-profiles.mjs';
import {areasFor,workAreas,workStatus,managementForNetwork,officeKey} from './work-areas.mjs';
import {extractIdeas} from './local-analysis.mjs';
import {mapEditor,suggestMap} from './map-editor.mjs';

const filters=new Map();
const q=selector=>document.querySelector(selector);
const currency=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const op=(id,name)=>({id,name});
export function workViews(h){
 const {state,schoolId,user,layout,head,form,sel,inp,area,hidden,stamp,table,esc,opts,empty,save,ctx,today,yr}=h;
 const s=state(),u=user(),sid=schoolId();
 function localAI(id){
  if(!['gestao','docente','admin'].includes(u.role))return layout(empty('Ferramenta da equipe escolar.'),'local-ia');
  const l=id?.startsWith('lesson-')?s.lessons.find(x=>x.id===id.slice(7)):null;
  layout(head('IA local · texto e conceitos','Selecione as ideias centrais de um texto e use os conceitos como ponto de partida para um mapa mental.')+
   '<section class="card stack" id="local-text">'+sel('Usar uma das minhas aulas','source',[op('','Digitar ou colar texto'),...s.lessons.map(x=>op(x.id,x.title))],l?.id)+
   inp('Tema para o mapa','topic',l?.title,'text','maxlength="110"')+area('Texto para análise','body',l?.content,'maxlength="20000"')+
   sel('Quantidade de frases no resumo','count',['2','3','4','5','6'],'3')+'<div class="actions"><button class="primary" data-work-action="analyze">Analisar neste computador</button></div>'+
   '<p class="hint">O processamento ocorre no navegador e funciona offline. As frases vêm do texto fornecido. Revise as ideias, as ressalvas e os conceitos antes de usar com a turma.</p></section>'+
   '<section id="ideas-result" aria-live="polite"></section>','local-ia');
  const f=q('#local-text'),input=name=>f.querySelector('[name='+name+']');
  const result=q('#ideas-result');
  input('source').onchange=e=>{const chosen=s.lessons.find(x=>x.id===e.target.value);if(chosen){input('topic').value=chosen.title;input('body').value=chosen.content;}result.replaceChildren();};
  input('body').oninput=()=>result.replaceChildren();
  f.querySelector('[data-work-action=analyze]').onclick=()=>{try{
   const data=extractIdeas(input('body').value,input('count').value);
   result.innerHTML='<div class="card stack"><h2>Frases selecionadas</h2><ol>'+data.sentences.map(x=>'<li>'+esc(x.text)+' <small class="muted">Frase '+x.number+'</small></li>').join('')+'</ol><h3>Conceitos sugeridos</h3><p>'+data.keywords.map(x=>esc(x.word)).join(' · ')+'</p><div class="actions"><button data-work-action="to-map">Criar rascunho de mapa</button><button id="analysis-download">Baixar resumo em TXT</button></div></div>';
   q('[data-work-action=to-map]').onclick=()=>{if(!s.classes.length){ctx.say('Cadastre ou vincule uma turma para criar um mapa.',true);return;}suggestMap(data,input('topic').value.trim()||data.keywords[0].word,input('source').value,u.id+'|'+sid);location.hash='#maps/suggested';};
   q('#analysis-download').onclick=()=>ctx.download(data.sentences.map(x=>x.text).join('\n\n')+'\n\nConceitos: '+data.keywords.map(k=>k.word).join(', '),'Mosaico_Resumo_local.txt','text/plain;charset=utf-8');
  }catch(err){ctx.say(err.message,true);}};
 }
 function management(id){
  const old=s.managementRecords.find(r=>r.id===id);
  const net=s.networks.find(n=>s.schools.some(sc=>sc.id===sid&&sc.networkId===n.id));
  const requested=id?.startsWith('funcao-')?id.slice(7):'';
  const office=u.role==='admin'?(old?.office||(Object.hasOwn(managementProfiles,requested)?requested:'')):officeKey(u);
  const specOffice=managementForNetwork(net,managementProfiles[office]?.label||(office==='secretaria'?'Secretaria':''));
  const areas=specOffice?.domains||areasFor(u);
  const nav=u.role==='admin'?'<nav class="office-nav" aria-label="Espaços da gestão"><a href="#management" '+(!office?'aria-current="page"':'')+'>Visão da escola</a>'+
   Object.entries(managementProfiles).map(([key,p])=>'<a '+(key===office?'aria-current="page"':'')+' href="#management/funcao-'+key+'">'+esc(managementForNetwork(net,p.label).label)+'</a>').join('')+'</nav><a href="#management-policy/'+esc(net?.id||'')+'">Configurar atribuições desta rede</a>':'';
  const title=specOffice?.label||'Gestão da escola',description=specOffice?.description||'Selecione uma função para abrir suas atribuições e registros.';
  if(!areas.length)return layout(head(title,'A rede ainda não atribuiu áreas a esta função.')+nav,'management');
  const k=[u.id,u.profileId,sid,office].join('|');if(!filters.has(k))filters.set(k,{area:areas[0],year:yr(),status:''});const f=filters.get(k);
  if(old){f.area=old.area;f.year=+old.date.slice(0,4);}
  if(!areas.includes(f.area))f.area=areas[0];
  const spec=workAreas[f.area],all=s.managementRecords.filter(r=>r.area===f.area&&(!office||!r.office||r.office===office||u.role==='gestao'&&office==='direcao_geral')&&+r.date.slice(0,4)===+f.year);
  const list=all.filter(x=>!f.status||x.status===f.status).sort((a,b)=>(a.due||a.date).localeCompare(b.due||b.date));
  const filter='<div class="toolbar" id="team-filters">'+sel('Área de trabalho','area',areas.map(id=>op(id,workAreas[id].name)),f.area)+inp('Ano','year',f.year,'number','min="2000" max="2100" required')+sel('Situação','status',[op('','Todas'),...workStatus.map(t=>op(t,t))],f.status)+'</div>';
  const balance=type=>all.filter(x=>x.kind===type).reduce((a,r)=>a+(r.amount||0),0);
  const summary=f.area==='financeira'?'<section class="card stack"><h2>Controle financeiro do ano</h2>'+table(['Orçamento previsto','Receitas registradas','Despesas previstas','Despesas realizadas','Saldo de receitas e despesas'],[[...['Orçamento previsto','Receita realizada','Despesa prevista','Despesa realizada'].map(x=>currency(balance(x))),currency(balance('Receita realizada')-balance('Despesa realizada'))]])+'<p class="hint">Valores em reais referentes aos registros desta escola.</p></section>':'';
  const links={pedagogica:[['indicators','Notas e frequência'],['councils','Conselhos']],curriculo:[['lessons','Planejamentos docentes'],['maps','Mapas mentais']],equipe:[['lessons','Aulas para observação'],['councils','Pautas e conselhos']],aprendizagem:[['indicators','Indicadores por turma'],['plans','Planos individuais'],['care','Caderno da infância']],escuta:[['requests','Conversas com responsáveis'],['followups','Encaminhamentos']],comunidade:[['mural','Mural escolar'],['requests','Solicitações de conversa']],infraestrutura:[['resources','Recursos e reservas']],pessoas:[['professionals','Profissionais e vínculos']]};
  const records=table(['Assunto','Tipo','Responsável','Prazo','Situação','Registro'],list.map(x=>[esc(x.title),esc(x.kind),esc(x.responsible),esc(x.due||'—'),esc(x.status)+(x.due&&x.due<today()&&x.status!=='Concluído'?' · prazo vencido':''),'<a href="#management/'+esc(x.id)+'">Editar</a>']));
  const classes=[op('','Sem vínculo com turma'),...s.classes];
  const changeForm=stamp(old)+hidden('schoolId',sid)+hidden('office',office)+hidden('area',f.area)+'<div class="form-grid">'+sel('Tipo de registro','kind',spec.types,old?.kind)+
   inp('Assunto','title',old?.title,'text','required maxlength="180"')+inp('Data do registro','date',old?.date||(f.year===yr()?today():f.year+'-01-01'),'date','required')+
   inp('Responsável pela ação','responsible',old?.responsible||u.name,'text','required maxlength="180"')+inp('Prazo','due',old?.due,'date')+sel('Situação','status',workStatus,old?.status)+
   (f.area==='financeira'?'<div id="financial-amount">'+inp('Valor em reais','amount',old?.amount??'','number','min="0" max="1000000000000" step="0.01"')+'</div>':'')+
   inp('Número de protocolo, norma ou referência','reference',old?.reference,'text','maxlength="400"')+'</div>'+
   area('Contexto, objetivo e providências','detail',old?.detail,'required maxlength="3500"')+area('Devolutiva ou resultado','outcome',old?.outcome,'maxlength="2500"')+
   '<details><summary>Vincular a uma turma, estudante ou aula</summary><div class="form-grid">'+sel('Turma','classId',classes,old?.classId)+sel('Estudante','studentId',[op('','Sem vínculo individual')])+sel('Aula','lessonId',[op('','Sem aula vinculada')])+'</div></details>'+
   '<fieldset><legend>Documentos do registro</legend>'+(old?.materials||[]).map(m=>'<label class="row"><input type="checkbox" name="keepFile" value="'+esc(m.hash)+'" checked>Manter <a download href="/api/management-records/'+esc(old.id)+'/materials/'+esc(m.hash)+'">'+esc(m.name)+'</a></label>').join('')+
   '<label>Anexar documentos (até cinco arquivos de 10 MB cada)<input name="files" type="file" multiple accept=".pdf,.docx,.odt,.pptx,.odp,.xlsx,.ods,.csv,.txt,.md,.jpg,.jpeg,.png"></label></fieldset>';
  const history=old?'<details class="card"><summary>Histórico da ação</summary>'+old.history.map(e=>'<p>'+esc(e.at.slice(0,10)+' · '+e.by+' · '+e.status)+'</p>').join('')+'</details>':'';
  layout(head(title,description)+nav+filter+'<div class="actions">'+(links[f.area]||[]).map(([link,label])=>'<a href="#'+link+'">'+label+'</a>').join('')+'</div>'+summary+
   '<section class="card stack"><div class="row between"><h2>'+esc(spec.name)+'</h2><button type="button" data-work-action="new-work">Novo acompanhamento</button></div>'+records+'</section>'+history+
   form('work-record','<h2>'+(old?'Editar registro':'Novo registro')+'</h2>'+changeForm,'Salvar registro de gestão'),'management');
  const fm=q('[data-form=work-record]'),csel=fm.elements.classId;
  function scopes(cid,person='',lesson=''){
   fm.elements.studentId.innerHTML=opts([op('','Sem vínculo individual'),...s.students.filter(p=>p.status!=='cancelado'&&(p.classId===cid||p.id===person))],person);
   fm.elements.lessonId.innerHTML=opts([op('','Sem aula vinculada'),...s.lessons.filter(l=>l.classId===cid).map(x=>op(x.id,x.title))],lesson);
  }
  scopes(csel.value,old?.studentId,old?.lessonId);csel.onchange=()=>scopes(csel.value);
  function amountField(){if(fm.elements.amount){const active=fm.elements.kind.value!=='Prestação de contas';fm.elements.amount.disabled=!active;fm.elements.amount.required=active;q('#financial-amount').hidden=!active;}}
  amountField();fm.elements.kind.onchange=amountField;
  q('[data-work-action=new-work]').onclick=()=>{if(old){location.hash='#management';return;}fm.elements.title.focus();};
  q('#team-filters').onchange=e=>{if(!e.target.checkValidity()){e.target.reportValidity();return;}if(ctx.get().dirty&&!confirm('Trocar o filtro e descartar alterações não salvas?')){e.target.value=f[e.target.name];return;}ctx.setDirty(false);f[e.target.name]=e.target.name==='year'?+e.target.value:e.target.value;if(old)location.hash='#management';else management();};
 }
 async function submit(name,el,fd,v){
  if(name!=='work-record')return;
  const files=fd.getAll('files').filter(f=>f.size);
  const materials=fd.getAll('keepFile').map(hash=>({hash}));
  if(files.length+materials.length>5||files.some(f=>f.size>10*1024*1024))throw Error('Use até cinco arquivos de 10 MB cada.');
  for(const file of files){
   const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=()=>reject(Error('Falha ao ler o documento.'));r.readAsDataURL(file);});
   materials.push({name:file.name,size:file.size,data});
  }
  return save('management-records',{...v,materials},'Registro salvo na área da escola.','#management');
 }
 return {routes:{maps:id=>mapEditor(h,id),'local-ia':localAI,management},submit};
}
