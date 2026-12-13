// SPDX-License-Identifier: AGPL-3.0-or-later
import {areasFor,domainAllowed} from './work-areas.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const memory=new Map();
function groupsFor(user){const role=user.role;
 if(!['admin','gestao','docente','rede','estudante'].includes(role))return [];
 if(role==='estudante')return [{id:'learn',name:'Aprender',icon:'book',items:[['student','Meu espaço do estudante'],['mural','Mural Escolar']]}];
 if(role==='rede')return [{id:'network',name:'Rede',icon:'network',items:[['network','Redes e escolas'],['management-policy','Atribuições da rede'],['academic','Períodos letivos'],['policies','Regras de avaliação']]}];
 const groups=[
  {id:'home',name:'Início',icon:'home',items:[['home','Visão geral']]},
  {id:'teach',name:'Aulas',icon:'book',items:[['lessons','Minhas aulas e conteúdos'],['lesson/new/materials','Preparar aula com arquivo'],...(role==='docente'?[['imports','Extrair texto de documentos']]:[]),['boards','Lousa de apresentação'],['maps','Mapas mentais'],['local-ia','IA local · texto e conceitos'],['ai','Apoio com ChatGPT']]},
  {id:'students',name:'Turmas',icon:'users',items:[['classes','Turmas e estudantes'],['classes/new','Lançar estudante'],['situacao','Cancelar ou reativar matrícula'],['mobile','Caderno no celular'],['attendance','Chamadas e intercorrências'],['grades','Lançamentos e notas'],['indicators','Notas e frequência anual'],['makeups','Segunda chamada'],['plans','Dependências e planos de estudos'],['care','Educação infantil'],['reports','Relatórios e assinaturas'],['followups','Acompanhamento'],['requests','Conversar com responsáveis']]},
  ...(areasFor(user).length?[{id:'management',name:'Gestão',icon:'school',items:[['management',role==='gestao'?(user.functionLabel||user.function||'Gestão escolar'):'Painéis de gestão']]}]:[]),
  {id:'school',name:'Escola',icon:'school',items:[['mural','Mural Escolar'],['councils','Conselhos de classe'],['resources','Laboratórios e recursos'],...(['admin','gestao'].includes(role)?[['imports',domainAllowed(user,'pessoas','documental')?'Importar cadastros e notas':'Importar notas'],...(domainAllowed(user,'pessoas')?[['professionals','Profissionais e vínculos']]:[]),...(domainAllowed(user,'curriculo','pedagogica')?[['subjects','Disciplinas']]:[]),['academic','Períodos letivos'],['policies','Regras de avaliação']]:[])]},
  ...(role==='admin'?[{id:'network',name:'Rede',icon:'network',items:[['network','Redes e escolas'],['management-policy','Atribuições da rede']]}]:[]),
  ...(role==='admin'?[{id:'settings',name:'Configurações',icon:'settings',items:[['ia-settings','Assistente IA (OpenClaw)'],['users','Acessos e permissões'],['backup','Cópias e acesso'],['archive','Fechamento anual e espaço']]}]:[])
 ];return groups;
}
export function renderNavigation(user,section,brand,icon,version){
 const groups=groupsFor(user);if(!groups.length)return '';
 const selected=groups.find(g=>g.items.some(([id])=>id===section))?.id||groups[0].id;
 const items=groups.map(g=>`<button type="button" class="activity-button ${g.id===selected?'active':''}" data-nav-group="${g.id}" aria-pressed="${g.id===selected}" aria-controls="tool-panel" title="${esc(g.name)} — mostrar ferramentas" data-area-name="${esc(g.name)}" aria-label="${esc(g.name)}">${icon(g.icon)}<span>${esc(g.id==='settings'?'Ajustes':g.name)}</span></button>`).join('');
 return `<nav class="activity-rail" aria-label="Áreas do Mosaico"><button type="button" class="panel-toggle" aria-expanded="true" aria-controls="tool-panel" title="Recolher painel de ferramentas" aria-label="Recolher painel de ferramentas">${icon('panel')}</button><div class="activity-groups">${items}</div><div class="activity-support"><a class="activity-button ${section==='about'?'active':''}" href="#about" title="Sobre e suporte" aria-label="Sobre e suporte">${icon('info')}<span>Suporte</span></a>${user.role==='estudante'?'':`<a class="activity-button coffee-link ${section==='coffee'?'active':''}" href="#coffee" title="Apoie o Mosaico" aria-label="Apoie o Mosaico">${icon('coffee')}<span>Apoiar</span></a>`}</div></nav><section class="sidebar-panel" id="tool-panel" aria-label="Ferramentas da área selecionada" data-section="${esc(section)}" data-account="${esc(user.id+"-"+user.profileId)}" data-group="${selected}">${brand}<div class="panel-heading"><h2 id="panel-title">${esc(groups.find(g=>g.id===selected).name)}</h2><p>Escolha uma ferramenta</p></div><div id="tool-navigation" class="sidebar-scroll" tabindex="0" role="region" aria-label="Ferramentas com rolagem própria">${groups.map(g=>`<nav data-panel-group="${g.id}" aria-label="Ferramentas: ${esc(g.name)}" ${g.id===selected?'':'hidden'}>${g.items.map(([id,label])=>`<a href="#${id}" class="${id===section?'active':''}" ${id===section?'aria-current="page"':''}>${esc(label)}</a>`).join('')}</nav>`).join('')}</div><div class="sidebar-note"><strong>Mosaico ${esc(version)}</strong><p><a href="#signature">Minha assinatura</a></p><a href="/guia.html#navegacao" target="_blank" rel="noopener">Como usar este menu</a></div></section>`;
}
export function captureNavigation(){
 const panel=document.querySelector('.sidebar-panel');if(!panel)return;
 memory.set(panel.dataset.account,{group:panel.dataset.group,section:panel.dataset.section,top:panel.querySelector('.sidebar-scroll').scrollTop,collapsed:document.querySelector('.layout').classList.contains('nav-collapsed')});
}
export function wireNavigation(account){
 const panel=document.querySelector('.sidebar-panel'),layout=document.querySelector('.layout');if(!panel)return;
 const button=document.querySelector('.panel-toggle'),scroll=panel.querySelector('.sidebar-scroll'),small=matchMedia('(max-width:780px)').matches;
 const collapse=value=>{layout.classList.toggle('nav-collapsed',value);button.setAttribute('aria-expanded',String(!value));button.setAttribute('aria-label',value?'Abrir painel de ferramentas':'Recolher painel de ferramentas');button.title=button.getAttribute('aria-label');};
 const select=id=>{
  panel.dataset.group=id;
  document.querySelectorAll('[data-nav-group]').forEach(b=>{b.classList.toggle('active',b.dataset.navGroup===id);b.setAttribute('aria-pressed',String(b.dataset.navGroup===id));if(b.dataset.navGroup===id)document.querySelector('#panel-title').textContent=b.dataset.areaName||b.textContent;});
  panel.querySelectorAll('[data-panel-group]').forEach(n=>n.hidden=n.dataset.panelGroup!==id);scroll.scrollTop=0;collapse(false);
 };
 const old=memory.get(account);if(old&&old.section===panel.dataset.section&&document.querySelector(`[data-nav-group="${old.group}"]`)){select(old.group);scroll.scrollTop=old.top;}
 collapse(small||old?.collapsed===true);
 document.querySelectorAll('[data-nav-group]').forEach(b=>b.onclick=()=>select(b.dataset.navGroup));
 button.onclick=()=>collapse(!layout.classList.contains('nav-collapsed'));
 panel.onkeydown=e=>{if(e.key==='Escape'){collapse(true);button.focus();}};
}
