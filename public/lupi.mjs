// SPDX-License-Identifier: AGPL-3.0-or-later
const get=(s,root=document)=>root.querySelector(s);
const icon='<img src="/assets/lobo-mosaico.png" alt="" width="34" height="34">';
const defaults={local:'ollama/qwen2.5:7b',cloud:'google/gemini-2.5-flash'};
const captions={perfil:'Perfil',tela:'Tela',titulo:'Título',turma:'Turma',componente:'Componente',ano:'Ano',periodo:'Período',alcance:'Recorte',matriculasAtivas:'Matrículas ativas',temposRegistrados:'Tempos registrados',temposDeFalta:'Faltas por tempo',notasConcluidas:'Notas concluídas',notasPendentes:'Notas pendentes',mediaDasNotas:'Média das notas',minimoDoPeriodo:'Mínimo por período',notasAbaixoDoMinimo:'Abaixo do mínimo',intercorrencias:'Intercorrências'};
function feedback(el,text,error=false){
 el.textContent=text;el.classList.toggle('warn',error);
}
export function settings({api,layout,dirty,data}){
 if(data.user.role!=='admin'){layout('<section class="empty">A administração da instalação configura o Lupi.</section>','ia-settings');return;}
 layout(`<div class="stack lupi-settings"><div><div class="eyebrow">Configurações</div><h1>Assistente IA (OpenClaw)</h1>
 <p>O Lupi sugere textos para você revisar. Não altera notas, diários ou atas.</p></div>
 <form id="lupi-settings" class="card stack" data-dirty="true" autocomplete="off">
 <fieldset disabled class="stack">
 <div class="lupi-head">${icon}<label class="row"><input name="enabled" type="checkbox">Ativar IA</label></div>
 <div class="form-grid">
 <label>Modo<select name="mode"><option value="local">Local via Ollama</option><option value="cloud">Nuvem via Chave API</option></select></label>
 <label>Provedor/Modelo<input required name="model" maxlength="170" spellcheck="false"></label></div>
 <p id="mode-info" class="hint"></p>
 <div id="provider-key" class="stack">
 <label>Chave de API (opcional · BYOK)<input type="password" name="apiKey" autocomplete="new-password" maxlength="4096"></label>
 <label class="row"><input type="checkbox" name="clearKey">Remover chave salva</label>
 <p class="hint">No gateway instalado pelo Mosaico, use uma chave do Google, OpenAI ou Anthropic. Em um gateway próprio, configure a chave nele e deixe este campo vazio. Mudar de provedor ou voltar ao modo local remove a chave anterior.</p></div>
 <label>URL do Gateway OpenClaw<input name="url" type="url" placeholder="http://127.0.0.1:18789" required></label>
 <p id="managed-info" class="hint"></p>
 <label class="row" id="auto-row"><input type="checkbox" name="autoStart">Iniciar o gateway opcional ao abrir o Mosaico</label>
 <details><summary>Já tenho um gateway próprio</summary><div class="stack">
 <label>Token do gateway (opcional)<input name="token" type="password" autocomplete="new-password" maxlength="4096"></label>
 <label class="row"><input type="checkbox" name="clearToken">Remover token salvo</label>
 <p class="hint">Use apenas um gateway de confiança neste computador. O token autoriza o acesso ao OpenClaw. Não cole aqui a chave da API. Trocar de endereço remove o token salvo.</p></div></details>
 <div class="actions"><button type="submit" class="primary">Salvar configurações</button><button type="button" id="lupi-test">Testar Conexão</button></div>
 </fieldset><p class="lupi-status" role="status">Carregando configurações…</p></form>
 <aside class="card stack"><h2>Usar no computador</h2><p>Para começar, execute <strong>INSTALAR_IA_OPCIONAL.cmd</strong> na pasta do Mosaico. Reabra o programa e teste a conexão. O teste não envia dados da escola.</p>
 <div class="actions"><a href="/guia.html#lupi" target="_blank" rel="noopener">Instalação passo a passo</a><a href="#local-ia">Análise local de texto</a><a href="#ai">Preparar solicitação manual</a></div></aside></div>`,'ia-settings');
 const f=get('#lupi-settings'),fields=f.elements,lock=get('fieldset',f),note=get('.lupi-status',f);
 let state;
 const toggle=()=>{
  const local=fields.mode.value==='local';
  get('#provider-key').hidden=local;
  fields.apiKey.disabled=local;
  fields.model.placeholder=defaults[fields.mode.value];
  get('#mode-info').textContent=local?'Use um modelo disponível no Ollama deste computador. Exemplo: ollama/qwen2.5:7b.':'O provedor externo receberá o conteúdo conferido e poderá cobrar pelo uso. O acesso estudantil à IA fica indisponível neste modo.';
 };
 function fill(c){
  state=c;
  for(const k of ['mode','url','model'])fields[k].value=c[k];
  fields.enabled.checked=c.enabled;fields.autoStart.checked=c.autoStart;
  fields.apiKey.value=fields.token.value='';fields.clearKey.checked=fields.clearToken.checked=false;
  fields.apiKey.placeholder=c.hasKey?'Chave salva · em branco para manter':'Sem chave salva';
  fields.token.placeholder=c.hasToken?'Token salvo · em branco para manter':'Sem token externo';
  get('#auto-row').hidden=!c.managed;
  get('#managed-info').textContent=c.managed?'Módulo opcional instalado. A inicialização usa a porta 18789, sem token externo.':'Nenhum módulo opcional detectado. É possível conectar um gateway local próprio.';
  toggle();
 }
 fields.mode.onchange=()=>{fields.model.value=defaults[fields.mode.value];toggle();};
 f.onsubmit=async e=>{
  e.preventDefault();e.stopPropagation();if(!state)return;
  const v=Object.fromEntries(new FormData(f));
  for(const k of ['autoStart','enabled','clearToken','clearKey'])v[k]=fields[k].checked;
  v.revision=state.revision;
  lock.disabled=true;
  try{
   const saved=await api('ia/settings',v);
   if(!f.isConnected)return;
   fill(saved);dirty(false);data.iaEnabled=saved.enabled;
   feedback(note,saved.warning||'Configurações salvas. Se o gateway iniciou agora, aguarde alguns instantes antes de testar.',!!saved.warning);
  }catch(error){feedback(note,error.message,true);}finally{lock.disabled=false;}
 };
 get('#lupi-test').onclick=async()=>{
  lock.disabled=true;feedback(note,'Verificando o gateway neste computador…');
  try{
   const r=await api('ia/test',{url:fields.url.value,token:fields.token.value,clearToken:fields.clearToken.checked});
   feedback(note,r.message,!r.ready);
  }catch(e){feedback(note,e.message,true);}finally{lock.disabled=false;}
 };
 api('ia/settings').then(c=>{if(f.isConnected){fill(c);lock.disabled=false;feedback(note,'');}}).catch(e=>feedback(note,e.message,true));
}

export function attachLupi(data,api){
 const main=get('#main'),[route,id,tab]=location.hash.slice(1).split('/');
 if(!main||!['admin','gestao','docente','estudante'].includes(data.user.role))return;
 let trigger,context;
 const base={schoolId:data.schoolId};
 const form=get('#lesson-form'),council=get('#x-council'),filter=get('[name=trackingClass]'),ind=get('#education-filter');
 if(data.user.role==='estudante'){
  if(!data.iaEnabled||route!=='student'||!data.state.lessons.some(l=>l.id===tab&&l.published))return;
  trigger=get('article',main);context=()=>({...base,screen:'estudo',lessonId:tab});
 }else if(form){
  trigger=form;context=()=>({...base,screen:'aula',title:form.elements.title.value,subject:form.elements.subject.value,classId:form.elements.classId.value});
 }else if(council){
  trigger=council.querySelector('.form-grid')||council;
  context=()=>({...base,screen:'conselho',classId:council.elements.classId.value,year:council.elements.year.value,trimester:council.elements.trimester.value});
 }else if(route==='councils'){
  const saved=data.state.councils.find(r=>r.id===id);if(!saved)return;
  trigger=get('.stack',main);context=()=>({...base,screen:'conselho',classId:saved.classId,year:saved.year,trimester:saved.trimester});
 }else if(route==='followups'&&filter){
  trigger=filter.closest('.toolbar');
  context=()=>({...base,screen:'acompanhamento',classId:filter.value});
 }else if(route==='indicators'&&ind){
  trigger=ind;context=()=>({...base,screen:'indicadores',classId:get('[name=classId]',ind).value,year:get('[name=year]',ind).value});
 }
 if(!trigger||!context)return;
 const button=document.createElement('button');button.type='button';button.className='lupi-help';
 button.innerHTML=icon+'<span>Pedir ajuda ao Lupi (IA)</span>';button.setAttribute('aria-haspopup','dialog');
 if(trigger===ind||filter&&route==='followups'||council&&trigger!==council)trigger.after(button);else trigger.before(button);
 button.onclick=()=>openPanel(data,api,context,button);
}

async function openPanel(data,api,context,button){
 const dialog=document.createElement('dialog');dialog.className='lupi-panel';dialog.setAttribute('aria-labelledby','lupi-title');
 dialog.innerHTML=`<div class="stack lupi-body"><header class="lupi-head">${icon}<h2 id="lupi-title">Lupi</h2><button type="button" class="quiet" id="lupi-close" autofocus>Fechar ×</button></header>
 <p role="status" class="lupi-status">Preparando a prévia…</p>
 <section id="lupi-preview" hidden><h3>O que será enviado</h3><dl></dl><p class="hint" id="scope-info"></p></section>
 <button class="primary" id="lupi-send" type="button" hidden>Pedir sugestões</button>
 <section id="lupi-result" class="stack" hidden><h3>Sugestão para revisão</h3><textarea readonly rows="14" aria-label="Resposta do Lupi"></textarea>
 <button type="button" id="lupi-copy">Copiar resposta</button><p class="hint">Revise o texto antes de usar. Nenhum registro foi alterado.</p></section></div>`;
 document.body.append(dialog);dialog.showModal();
 const note=get('.lupi-status',dialog),send=get('#lupi-send',dialog);
 const close=()=>{if(dialog.open)dialog.close();};
 const observer=new MutationObserver(()=>{if(!button.isConnected)close();});
 observer.observe(get('#app'),{childList:true,subtree:true});
 dialog.onclose=()=>{observer.disconnect();dialog.remove();button.focus();};
 get('#lupi-close',dialog).onclick=close;
 if(!data.iaEnabled){
  feedback(note,'A IA está desativada nesta instalação.');
  if(data.user.role==='admin'){
   const a=document.createElement('a');a.href='#ia-settings';a.textContent='Configurar o Lupi';a.onclick=close;note.after(a);
  }else note.append(' Peça à administração para ativá-la em Configurações. Se você também administra a instalação, use Trocar função.');
  return;
 }
 const payload=context();
 if(payload.screen==='acompanhamento'&&!payload.classId){feedback(note,'Escolha uma turma em “Filtrar por turma” antes de pedir a pauta.',true);return;}
 try{
  const preview=await api('ia/preview',payload);
  if(!dialog.open)return;
  const cloud=preview.mode==='cloud';
  feedback(note,(cloud?'Nuvem · ':'Local · ')+preview.model);
  const list=get('dl',dialog);
  for(const [key,value] of Object.entries(preview.data)){
   const dt=document.createElement('dt'),dd=document.createElement('dd');
   dt.textContent=captions[key]||key;dd.textContent=value==null?'Sem notas concluídas':String(value);list.append(dt,dd);
  }
  get('#lupi-preview',dialog).hidden=false;
  get('#scope-info',dialog).textContent=(cloud?'O provedor externo poderá cobrar e processar estes dados. ':'')+'Confira os campos e retire identificadores pessoais antes de enviar. Nenhum anexo ou relato individual será enviado.';
  send.textContent=cloud?'Enviar à nuvem e pedir sugestões':'Pedir sugestões ao modelo local';send.hidden=false;
  send.onclick=async()=>{
   send.disabled=true;feedback(note,'Lupi está preparando a resposta…');
   try{
    const result=await api('ia/ask',{...payload,proof:preview.proof});
    if(!dialog.open)return;
    const box=get('textarea',dialog);
    box.value=result.answer;get('#lupi-preview',dialog).hidden=true;send.hidden=true;
    feedback(note,'Resposta recebida · '+preview.model);get('#lupi-result',dialog).hidden=false;
    get('#lupi-copy',dialog).onclick=async()=>{
     try{await navigator.clipboard.writeText(box.value);feedback(note,'Resposta copiada.');}
     catch{box.focus();box.select();feedback(note,'Texto selecionado. Use Copiar no seu dispositivo.');}
    };
   }catch(error){feedback(note,error.message,true);send.disabled=false;}
  };
 }catch(error){feedback(note,error.message,true);}
}
