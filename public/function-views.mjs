// SPDX-License-Identifier: AGPL-3.0-or-later
import {managementProfiles,managementSources} from './management-profiles.mjs';
import {managementFunctions,managementForNetwork,workAreas} from './work-areas.mjs';

const roleTitles={admin:'Administrador da instalação',gestao:'Gestão escolar',docente:'Professor(a)',rede:'Secretaria de Educação',estudante:'Estudante'};
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const option=(value,label,selected)=>'<option value="'+escape(value)+'"'+(selected?' selected':'')+'>'+escape(label)+'</option>';
const check=(on)=>on?' checked':'';

export function entryChoices(session,brand){
 return '<section class="auth"><div class="card stack">'+brand+'<h1>Como deseja entrar?</h1><p>Escolha a função e a escola para esta sessão.</p><div class="stack function-choices">'+
 session.choices.map(c=>'<button class="button function-option" data-action="choose-function" data-profile="'+escape(c.id)+'"><strong>'+escape(c.label)+'</strong><span>'+escape(c.scope)+'</span></button>').join('')+
 '</div><button class="quiet entry-exit" data-action="logout" aria-label="Sair da conta"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 4H4v16h5M10 12h12M17 7l5 5-5 5"/></svg>Sair</button></div></section>';
}
export function functionSwitcher(data){
 return data.choices?.length>1?'<button class="button quiet" data-action="switch-function">Trocar função</button>':'';
}

export function grantsScreen(h,userId,editId=''){
 const {ctx,layout,head}=h,data=ctx.get().data;
 if(data.user.role!=='admin')return layout('<p>Esta ferramenta pertence à administração da instalação.</p>','users');
 const account=data.users.find(u=>u.id===userId);
 if(!account||account.role==='estudante')return layout('<p>Selecione uma conta profissional em <a href="#users">Acessos e permissões</a>.</p>','users');
 const config=data.profileGrants?.[userId]||{items:[],revision:0},items=config.items,old=items.find(g=>g.id===editId);
 const s=data.state,catalog=data.accessCatalog;
 const schoolName=id=>s.schools.find(x=>x.id===id)?.name||'Escola indisponível';
 const networkName=id=>s.networks.find(x=>x.id===id)?.name||'Rede indisponível';
 const row=g=>'<div class="student-row"><div><strong>'+escape(g.function||roleTitles[g.role])+'</strong><p>'+escape(g.schoolId?schoolName(g.schoolId):g.networkId?networkName(g.networkId):'Toda a instalação')+'</p></div><button type="button" data-edit-grant="'+escape(g.id)+'">Editar</button></div>';
 const role=old?.role||'gestao',school=old?.schoolId||data.schoolId||s.schools[0]?.id;
 const schools=s.schools.map(x=>option(x.id,x.name,x.id===school)).join('');
 const field=(show,html)=>'<div data-part="'+show+'">'+html+'</div>';
 layout(head('Funções de '+account.name,'Cada função tem seu próprio vínculo. A troca de função acontece após a identificação da pessoa.')+
 '<a href="#users">Voltar aos acessos</a><section class="card stack"><h2>Funções atribuídas</h2><p>Função principal · <strong>'+escape(account.role==='gestao'?account.function||roleTitles.gestao:roleTitles[account.role])+'</strong></p>'+items.map(row).join('')+'</section>'+
 '<form id="grant-editor" class="card stack" data-module="true" data-form="grant-editor" data-dirty="true"><h2>'+(old?'Editar função adicional':'Atribuir outra função')+'</h2>'+
 '<label>Tipo de acesso<select name="role">'+Object.entries(roleTitles).filter(([k])=>k!=='estudante'&&!(account.role==='admin'&&k==='admin')).map(([k,v])=>option(k,v,k===role)).join('')+'</select></label>'+
 field('gestao docente','<label>Escola desta função<select name="schoolId">'+schools+'</select></label>')+
 field('gestao','<label>Cargo de gestão<select name="function"></select></label>')+
 field('rede','<label>Rede da secretaria<select name="networkId">'+s.networks.map(x=>option(x.id,x.name,x.id===old?.networkId)).join('')+'</select></label>')+
 field('docente','<fieldset><legend>Turmas e disciplinas deste vínculo</legend><div id="grant-classes"></div></fieldset>')+
 field('admin','<p class="callout info">Esta função concede administração de todas as escolas, dos acessos e das cópias desta instalação.</p>')+
 '<div class="actions"><button class="primary" type="submit">'+(old?'Salvar alterações':'Atribuir função')+'</button>'+(old?'<button type="button" data-remove-grant>Remover esta função</button><button type="button" data-new-grant>Nova função</button>':'')+'</div></form>','users');
 const el=document.getElementById('grant-editor');
 function sync(){
  const r=el.elements.role.value,schoolId=el.elements.schoolId.value,network=s.networks.find(n=>s.schools.some(c=>c.id===schoolId&&c.networkId===n.id));
  const previous=el.elements.function.value||old?.function;
  el.elements.function.innerHTML=managementFunctions.map(fn=>option(fn,managementForNetwork(network,fn)?.label||fn,previous===fn)).join('');
  for(const group of el.querySelectorAll('[data-part]')){
   group.hidden=!group.dataset.part.split(' ').includes(r);
   for(const ctl of group.querySelectorAll('select,input'))ctl.disabled=group.hidden;
  }
  if(r==='docente'){
   const classes=catalog.classes.filter(c=>c.schoolId===schoolId);
   el.querySelector('#grant-classes').innerHTML=classes.map(c=>{
    const matches=old?.assignments.filter(a=>a.classId===c.id)||[];
    return '<div class="assignment-row"><label class="row"><input type="checkbox" name="classIds" value="'+escape(c.id)+'"'+check(matches.length)+'>'+escape(c.name+' · '+c.year)+'</label><label>Disciplinas (separadas por ponto e vírgula)<input name="subjects-'+escape(c.id)+'" value="'+escape(matches.map(a=>a.subject).join('; ')||c.subject)+'"></label></div>';
   }).join('')||'<p>Cadastre ao menos uma turma nesta escola para vincular a docência.</p>';
  }
 }
 sync();el.elements.role.onchange=sync;el.elements.schoolId.onchange=sync;
 function changeForm(id){if(ctx.get().dirty&&!confirm('Descartar as alterações desta função?'))return;ctx.setDirty(false);grantsScreen(h,userId,id);}
 document.querySelectorAll('[data-edit-grant]').forEach(b=>b.onclick=()=>changeForm(b.dataset.editGrant));
 const other=el.querySelector('[data-new-grant]');if(other)other.onclick=()=>changeForm('');
 async function persist(payload,button){
  await ctx.api('function-grants',{...payload,userId,revision:config.revision,id:old?.id});
  ctx.setDirty(false);await ctx.reload();grantsScreen(h,userId);ctx.say('Funções da conta atualizadas.');
 }
 const execute=(fn,button)=>{button.disabled=true;Promise.resolve().then(fn).catch(e=>ctx.say(e.message,true)).finally(()=>{button.disabled=false;});};
 el.onsubmit=e=>{
  e.preventDefault();e.stopPropagation();const fd=new FormData(el),assignments=fd.getAll('classIds').flatMap(classId=>String(fd.get('subjects-'+classId)||'').split(';').map(v=>v.trim()).filter(Boolean).map(subject=>({classId,subject})));
  execute(()=>persist({...Object.fromEntries(fd),assignments},e.submitter),e.submitter);
 };
 const remove=el.querySelector('[data-remove-grant]');
 if(remove)remove.onclick=()=>{if(confirm('Remover este vínculo de acesso da conta?'))execute(()=>persist({remove:true},remove),remove);};
}

export function managementRuleScreen(h,id){
 const {ctx,head,layout}=h,data=ctx.get().data,s=data.state,u=data.user;
 if(!['admin','rede'].includes(u.role))return layout('<p>Atribuições configuradas pela administração da rede.</p>','management');
 const networks=s.networks.filter(n=>u.role==='admin'||n.id===u.networkId);
 const net=networks.find(n=>n.id===id)||networks[0];
 if(!net)return layout('<p>Cadastre uma rede para configurar as funções.</p>','network');
 const cards=Object.entries(managementProfiles).map(([key,base])=>{
  const spec=managementForNetwork(net,base.label);
  return '<form data-module="true" data-form="office-policy" data-dirty="true" data-office="'+key+'" class="card stack"><h2>'+escape(base.label)+'</h2><p>'+escape(base.description)+'</p><label>Denominação adotada pela rede<input name="label" required maxlength="100" value="'+escape(spec.label)+'"></label><fieldset><legend>Áreas autorizadas</legend>'+Object.entries(workAreas).map(([k,v])=>'<label class="row"><input type="checkbox" name="domains" value="'+k+'"'+check(spec.domains.includes(k))+'>'+escape(v.name)+'</label>').join('')+'</fieldset><div class="actions"><button type="submit" class="primary">Salvar atribuições</button>'+(net.managementRules?.[key]?'<button type="submit" value="reset">Restaurar padrão</button>':'')+'</div></form>';
 }).join('');
 layout(head('Atribuições de direção e coordenação','Adapte os nomes e as áreas de trabalho ao regimento e aos atos de designação da rede.')+
 '<div class="toolbar"><label>Rede de educação<select id="policy-network">'+networks.map(n=>option(n.id,n.name,n.id===net.id)).join('')+'</select></label><a href="#network">Redes e escolas</a></div><div class="grid">'+cards+'</div>'+
 '<details class="card"><summary>Referências para a organização da equipe</summary>'+managementSources.map(x=>'<p>'+escape(x.description)+' <a target="_blank" rel="noopener" href="'+escape(x.url)+'">'+escape(x.label)+'</a></p>').join('')+'</details>','network');
 document.getElementById('policy-network').onchange=e=>{if(ctx.get().dirty&&!confirm('Descartar as alterações nesta rede?')){e.target.value=net.id;return;}ctx.setDirty(false);location.hash='#management-policy/'+e.target.value;};
 document.querySelectorAll('form[data-office]').forEach(f=>{f.onsubmit=async e=>{
  e.preventDefault();e.stopPropagation();const b=e.submitter,fd=new FormData(f),reset=b.value==='reset';if(reset&&!confirm('Restaurar a denominação e as áreas padrão desta função?'))return;
  if([...document.querySelectorAll('form[data-office]')].some(other=>other!==f&&other.dataset.edited==='yes')&&!confirm('Salvar esta função e descartar as alterações não salvas nas outras funções?'))return;
  b.disabled=true;try{await ctx.api('management-policy',{networkId:net.id,revision:net.rulesRevision||0,key:f.dataset.office,label:fd.get('label'),domains:fd.getAll('domains'),reset});ctx.setDirty(false);await ctx.reload();managementRuleScreen(h,net.id);ctx.say('Atribuições salvas para esta rede.');}catch(err){ctx.say(err.message,true);}finally{b.disabled=false;}
 };f.oninput=()=>{f.dataset.edited='yes';};});
}
