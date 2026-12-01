// SPDX-License-Identifier: AGPL-3.0-or-later
import {areasFor} from './work-areas.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function contextPanel(section,u,s,hash){
 if(['estudante','rede'].includes(u.role))return '';
 const [,id]=hash.replace('#','').split('/'),lesson=hash.startsWith('#lesson/')?s.lessons.find(l=>l.id===id):null;
 const currentMap=section==='maps'&&s.mindMaps?.find(m=>m.id===id);
 const listForLesson=section==='maps'&&id?.startsWith('lesson-')&&s.mindMaps?.some(m=>m.lessonId===id.slice(7));
 const mapShortcuts=!id||listForLesson
  ? [['@create',listForLesson?'Criar outro mapa para esta aula':'Criar mapa mental']]
  : [...(!currentMap||u.role!=='docente'||currentMap.authorId===u.id?[['@add','Adicionar ramo']]:[]),['@svg','Exportar desenho'],['@print','Imprimir mapa']];
 const shortcuts={
  home:[['#lesson/new/edit','Preparar aula'],['#attendance','Abrir chamada'],['#indicators','Ver notas e frequência']],
  maps:[...mapShortcuts,['#local-ia','Extrair conceitos de um texto']],
  'local-ia':[['@analyze','Analisar texto'],['@to-map','Levar conceitos ao mapa'],['#maps','Abrir meus mapas']],
  lessons:lesson?[['#maps/lesson-'+lesson.id,'Mapa mental desta aula'],['#local-ia/lesson-'+lesson.id,'Analisar o texto desta aula'],['#lesson/'+lesson.id+'/board','Abrir a lousa']]:[['#maps','Abrir meus mapas'],['#local-ia','Analisar um texto'],['#lesson/new/materials','Criar aula com arquivo']],
  boards:[['#maps','Abrir meus mapas'],['#lessons','Consultar aulas']],
  grades:[['#makeups','Registrar segunda chamada'],['#indicators','Conferir consolidado e frequência']],
  indicators:[['#grades','Lançar notas'],['#plans','Preparar um plano de estudos']],
  plans:[['#councils','Consultar conselho'],['#indicators','Conferir notas e frequência']],
  councils:[['#plans','Abrir dependências'],['#indicators','Consultar resultados']],
  care:[['/ficha-observacao.html','Ficha para imprimir'],['#indicators','Consultar frequência']],
  management:[['@new-work','Novo acompanhamento'],['#councils','Abrir conselhos'],['#indicators','Consultar indicadores']],
  makeups:[['#grades','Conferir avaliação original'],['#indicators','Consultar resultado']],
  attendance:[['#makeups','Registrar segunda chamada'],['#reports','Emitir relatório']],
  archive:[['#backup','Restaurar ou copiar registros'],['#plans','Consultar planos em aberto']]
 };
 const items=shortcuts[section]||[['#lessons','Consultar aulas'],['#attendance','Abrir chamada'],...(areasFor(u).length?[['#management','Direção e coordenações']]:[])];
 return '<aside class="context-side" aria-label="Ações da tela"><button type="button" class="context-switch" aria-controls="context-actions" aria-expanded="false">Ações da tela</button><div id="context-actions" hidden><h2>Nesta tela</h2>'+items.map(([link,label])=>link.startsWith('@')?'<button type="button" class="context-command" hidden data-context="'+link.slice(1)+'">'+esc(label)+'</button>':'<a href="'+esc(link)+'" '+(link.startsWith('/')?'target="_blank" rel="noopener"':'')+'>'+esc(label)+'</a>').join('')+'</div></aside>';
}
let actionObserver;
export function wireContextPanel(account){
 actionObserver?.disconnect();
 const button=document.querySelector('.context-switch'),panel=document.getElementById('context-actions');if(!button)return;
 const key='mosaico-context-'+account,stored=sessionStorage.getItem(key);
 const set=value=>{panel.hidden=!value;button.setAttribute('aria-expanded',String(value));button.closest('.context-side').classList.toggle('expanded',value);};
 set(stored===null?matchMedia('(min-width:1350px)').matches:stored==='open');
 button.onclick=()=>{const open=panel.hidden;set(open);sessionStorage.setItem(key,open?'open':'closed');};
 const main=document.getElementById('main');
 const commands=[...panel.querySelectorAll('[data-context]')];
 const targetFor=button=>main.querySelector('[data-work-action="'+button.dataset.context+'"]');
 const sync=()=>{
  for(const command of commands){
   const target=targetFor(command);
   command.hidden=!target||target.disabled||!!target.closest('[hidden]');
  }
 };
 if(commands.length){
  sync();
  actionObserver=new MutationObserver(sync);
  actionObserver.observe(main,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','hidden']});
  for(const command of commands)command.onclick=()=>{if(!command.hidden)targetFor(command)?.click();};
 }
 panel.onkeydown=e=>{
  if(e.key==='Escape'&&!panel.hidden){set(false);sessionStorage.setItem(key,'closed');button.focus();}
 };
}
