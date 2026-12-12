// SPDX-License-Identifier: AGPL-3.0-or-later
import {areasFor,domainAllowed} from './work-areas.mjs';

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c]);

const paths = {
  panel:'M3 4.5h18v15H3z M15 5v14 M6 8h5 M6 11h4',
  toggle:'m7 10 5 5 5-5',
  add:'M12 4v16 M4 12h16',
  book:'M12 6.5C9 4.5 5 4 2.5 5v14c3-1 6.5-.5 9.5 1.5 3-2 6.5-2.5 9.5-1.5V5c-2.5-1-6.5-.5-9.5 1.5z M12 7v13',
  group:'M14 20v-2c0-2.2-2.2-4-5-4s-5 1.8-5 4v2 M12 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M16 5a3 3 0 0 1 0 6 M17 14c2 .4 3.5 1.8 3.5 4v2',
  map:'M3 10h5v4H3z M16 3h5v4h-5z M16 17h5v4h-5z M8 12h4 M12 5v14 M12 5h4 M12 19h4',
  board:'M3 4h18v12H3z M12 16v3 M8 21l4-2 4 2',
  report:'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h5',
  calendar:'M3.5 6h17v14h-17z M7 3v6 M17 3v6 M4 11h16 M8 15h2',
  chart:'M4 3v17h17 M9 15v-4 M13 15V7 M17 15V9',
  chat:'M3 4h18v13H9l-5 4v-4H3z M7 9h10 M7 12h7',
  file:'M5 3h9l5 5v13H5z M14 3v6h5',
  archive:'M3 4h18v5H3z M5 9v11h14V9 M9 13h6',
  print:'M7 9V3h10v6 M7 17H4V9h16v8h-3 M7 14h10v7H7z',
  download:'M12 3v12 M7 10l5 5 5-5 M4 17v4h16v-4',
  tools:'M4 7h16 M4 17h16 M8 4v6 M16 14v6',
  check:'m4 12 5 5L20 6'
};
function symbol(name) {
  return '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
}

const pageActions = {
  home:[['#lesson/new/edit','Preparar aula','book'], ['#attendance','Fazer chamada','check'], ['#indicators','Ver notas e frequência','chart']],
  classes:[['#attendance','Fazer chamada','check'], ['#requests','Conversar com responsáveis','chat']],
  lessons:[['#lesson/new/edit','Nova aula','add'], ['#lesson/new/materials','Criar aula com arquivo','file'], ['#maps','Ver mapas mentais','map']],
  boards:[['#lessons','Escolher uma aula','book'], ['#maps','Ver mapas mentais','map']],
  grades:[['#makeups','Registrar segunda chamada','calendar'], ['#indicators','Conferir notas e frequência','chart']],
  indicators:[['#grades','Lançar notas','check'], ['#plans','Preparar plano de estudos','report']],
  plans:[['@fill-plan','Sugerir plano de estudos','book'], ['#councils','Consultar conselho','group'], ['#indicators','Consultar resultados','chart']],
  councils:[['#plans','Abrir planos de estudos','report'], ['#indicators','Conferir resultados','chart']],
  care:[['/ficha-observacao.html','Abrir ficha para imprimir','print'], ['#reports','Consultar relatórios','report']],
  management:[['@new-work','Registrar acompanhamento','add'], ['#councils','Consultar conselhos','group'], ['#indicators','Ver indicadores','chart']],
  makeups:[['#grades','Conferir avaliação original','book'], ['#indicators','Consultar resultado','chart']],
  attendance:[['#requests','Conversar com responsáveis','chat'], ['#reports','Emitir relatório','report']],
  requests:[['#followups','Ver acompanhamentos','report'], ['#attendance','Consultar intercorrências','calendar']],
  followups:[['#requests','Consultar conversas','chat'], ['#reports','Ver relatórios','report']],
  reports:[['#attendance','Conferir chamada','check'], ['#followups','Ver acompanhamentos','report']],
  imports:[['#lessons','Abrir aulas e conteúdos','book'], ['#lesson/new/materials','Criar aula com arquivo','add']],
  archive:[['#backup','Abrir cópias e acesso','archive'], ['#plans','Ver planos em aberto','report']],
  backup:[['#archive','Ver fechamento anual','calendar'], ['/guia.html#backup-passo-a-passo','Abrir guia de cópias','book']],
  academic:[['@load-calendar','Carregar calendário','calendar'], ['#policies','Conferir regras de avaliação','tools']],
  policies:[['#academic','Conferir períodos letivos','calendar']],
  subjects:[['#professionals','Consultar vínculos docentes','group']],
  professionals:[['#classes','Consultar turmas','group']],
  users:[['#professionals','Consultar cadastro profissional','group']],
  'local-ia':[['@analyze','Analisar texto','report'], ['@to-map','Levar conceitos ao mapa','map'], ['#maps','Abrir meus mapas','map']]
};

function actionsFor(section,user,state,hash) {
  const [route,id] = hash.replace(/^#/, '').split('/');
  if (user.role === 'estudante' || user.role === 'pendente') return [];
  if (user.role === 'rede') return ['academic','policies'].includes(section) ? pageActions[section] : [];
  if (!['admin','gestao','docente'].includes(user.role)) return [];
  if (section === 'management' && !areasFor(user).length) return [];
  if (['backup','archive','users'].includes(section) && user.role !== 'admin') return [];
  if (['academic','policies','subjects','professionals'].includes(section) && user.role === 'docente') return [];
  if (section === 'maps') {
    const maps=state.mindMaps||[];
    const listForLesson=id?.startsWith('lesson-') && maps.some(m=>m.lessonId===id.slice(7));
    if (!id || listForLesson) {
      return [['@create',listForLesson?'Criar outro mapa para esta aula':'Criar mapa mental','add'], ['#local-ia','Extrair conceitos de um texto','report']];
    }
    const map=maps.find(m=>m.id===id);
    const edit=!map || user.role !== 'docente' || map.authorId === user.id;
    return [...(edit?[['@add','Adicionar ramo','map']]:[]), ['@present','Apresentar mapa','board'], ['@svg','Baixar desenho em SVG','download'], ['@print','Imprimir ou salvar PDF','print']];
  }
  if (route === 'lesson' && state.lessons?.some(lesson=>lesson.id===id)) {
    return [['#maps/lesson-'+id,'Mapa mental desta aula','map'], ['#local-ia/lesson-'+id,'Analisar texto da aula','report'],
      hash.endsWith('/board') ? ['#lesson/'+id+'/edit','Editar preparação','book'] : ['#lesson/'+id+'/board','Abrir a lousa','board']];
  }
  if (section === 'classes' && domainAllowed(user,'documental')) {
    return [['#imports/students','Importar lista de estudantes','file'], ...pageActions.classes];
  }
  const entries=pageActions[section] || [];
  if (user.role==='gestao' && !domainAllowed(user,'pessoas')) return entries.filter(([href])=>href!=='#professionals');
  return entries;
}

export function contextPanel(section,user,state,hash) {
  const actions=[...actionsFor(section,user,state,hash)];
  if(['admin','gestao','docente'].includes(user.role)){
    if(['classes','attendance','grades','indicators','plans','makeups','requests','followups','management','care','reports','councils','student','lesson','responses','imports'].includes(section))
      actions.push(['#situacao','Cancelar ou reativar matrícula','group']);
    if(['attendance','grades','classes'].includes(section))actions.push(['#mobile','Caderno no celular','download']);
    if(['reports','councils','plans','care','lessons'].includes(section))actions.push(['#signature','Minha assinatura','report']);
    if(section==='classes')actions.unshift(['#classes/new','Lançar estudante','add']);
  }
  if (!actions.length) return '';
  const items=actions.map(([target,label,icon])=>{
    const content='<span class="context-icon">'+symbol(icon)+'</span><span>'+escape(label)+'</span>';
    if (target.startsWith('@')) return '<li hidden><button type="button" class="context-action" data-context="'+escape(target.slice(1))+'">'+content+'</button></li>';
    const external=target.startsWith('/');
    const newTab=external?' target="_blank" rel="noopener"':'';
    return '<li><a class="context-action" href="'+escape(target)+'"'+newTab+'>'+content+(external?'<span class="sr-only"> (abre em nova aba)</span>':'')+'</a></li>';
  }).join('');
  return '<aside class="context-side" aria-label="Ações da tela"><button type="button" class="context-switch" aria-controls="context-actions" aria-expanded="false"><span class="context-heading-icon">'+symbol('panel')+'</span><span>Ações da tela</span><span class="context-chevron">'+symbol('toggle')+'</span></button><ul id="context-actions" hidden>'+items+'</ul></aside>';
}

let disconnect;
export function wireContextPanel(account) {
  disconnect?.();
  const button=document.querySelector('.context-switch');
  if (!button) return;
  const panel=document.getElementById('context-actions');
  const aside=button.closest('.context-side');
  const main=document.getElementById('main');
  const breakpoint=matchMedia('(min-width:1200px)');
  const key=()=> 'mosaico-context-'+account+(breakpoint.matches?'-ampla':'-compacta');
  function show(open) {
    panel.hidden=!open;
    button.setAttribute('aria-expanded',String(open));
    aside.classList.toggle('expanded',open);
  }
  function restore() {
    const saved=sessionStorage.getItem(key());
    show(saved === null ? breakpoint.matches : saved === 'open');
  }
  function remember(open) {
    show(open);
    sessionStorage.setItem(key(),open?'open':'closed');
  }
  restore();
  breakpoint.addEventListener('change',restore);
  button.onclick=()=>remember(panel.hidden);
  aside.onkeydown=event=>{
    if (event.key==='Escape' && !panel.hidden) {
      event.preventDefault();
      remember(false);
      button.focus();
    }
  };

  const commands=[...panel.querySelectorAll('[data-context]')];
  const commandsInForms={
    'fill-plan':'[data-fill-plan]',
    'load-calendar':'[data-form="academic-filter"] button[type="submit"]'
  };
  const source=command=>{
    const action=command.dataset.context;
    return main.querySelector(commandsInForms[action] || '[data-work-action="'+action+'"]');
  };
  function sync() {
    for (const command of commands) {
      const target=source(command);
      command.parentElement.hidden=!target || target.disabled || !!target.closest('[hidden]');
    }
    aside.hidden=![...panel.children].some(item=>!item.hidden);
  }
  sync();
  let observer;
  if (commands.length) {
    observer=new MutationObserver(sync);
    observer.observe(main,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','hidden']});
    for (const command of commands) command.onclick=()=>{
      if (!command.parentElement.hidden) source(command)?.click();
    };
  }
  disconnect=()=>{
    observer?.disconnect();
    breakpoint.removeEventListener('change',restore);
    disconnect=undefined;
  };
}
