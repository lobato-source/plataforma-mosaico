// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderNavigation} from '../public/navigation.mjs';
import {contextPanel, wireContextPanel} from '../public/context-panel.mjs';
import {searchEntry, wireSearchEntry} from '../public/global-search.mjs';

const navigation = (u,section='home') => renderNavigation({id:'test',...u},section,'',()=>'','piloto');
const menu = (html,group) => html.match(new RegExp('<nav data-panel-group="'+group+'"[^>]*>([\\s\\S]*?)</nav>'))?.[1] || '';

test('a busca e as importações acompanham a função ativa e as áreas da rede',()=>{
 const admin=navigation({role:'admin'}), teacher=navigation({role:'docente'},'imports');
 assert.doesNotMatch(admin+teacher,/data-nav-group="files"|href="#search"/);
 assert.match(menu(admin,'school'),/href="#imports"/);
 assert.doesNotMatch(menu(admin,'teach'),/href="#imports"/);
 assert.match(menu(teacher,'teach'),/href="#imports"[^>]*aria-current="page"[^>]*>Extrair texto de documentos/);
 assert.doesNotMatch(menu(teacher,'school'),/href="#imports"/);
 assert.match(menu(teacher,'teach'),/href="#lesson\/new\/materials"/);
 const pedagogia={role:'gestao',function:'Coordenação Pedagógica',functionLabel:'Supervisão curricular',managementDomains:['curriculo']};
 const local=navigation(pedagogia);
 assert.match(menu(local,'management'),/Supervisão curricular/);
 assert.match(menu(local,'school'),/Importar notas/);
 assert.doesNotMatch(menu(local,'school'),/href="#professionals"/);
 assert.doesNotMatch(contextPanel('classes',pedagogia,{},'#classes'),/#imports\/students/);
 assert.match(contextPanel('classes',{role:'admin'},{},'#classes'),/#imports\/students/);
 for (const role of ['admin','gestao','docente','rede']) assert.match(searchEntry({role}),/href="#search".*aria-keyshortcuts=/);
 for (const role of ['estudante','pendente']) {
   assert.equal(searchEntry({role}),'');
   assert.doesNotMatch(navigation({role}),/href="#imports(?:[/"#])/);
 }
});

test('os atalhos levam ao documento, à aula ou à ação da tela em uso',()=>{
 const user={id:'prof-1',role:'docente'};
 assert.equal(contextPanel('backup',user,{},'#backup'),'');
 assert.equal(contextPanel('mapas',{role:'pendente'},{},'#maps'),'');
 assert.match(contextPanel('lessons',user,{lessons:[{id:'aula'}]},'#lesson/aula/board'),/href="#lesson\/aula\/edit"/);
 assert.match(contextPanel('plans',user,{},'#plans'),/data-context="fill-plan"/);
 assert.match(contextPanel('academic',{role:'rede'},{},'#academic'),/data-context="load-calendar"/);
 assert.equal(contextPanel('home',{role:'rede'},{},'#home'),'');
 assert.match(contextPanel('care',user,{},'#care'),/target="_blank" rel="noopener".*abre em nova aba/);
});

function installGlobal(t,name,value) {
 const previous=Object.getOwnPropertyDescriptor(globalThis,name);
 Object.defineProperty(globalThis,name,{value,configurable:true,writable:true});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,name,previous);else delete globalThis[name];});
}
test('painel abre por teclado, recolhe com Escape, restaura por largura e delega somente comandos disponíveis',t=>{
 const preferences=new Map();
 const breakpoint={matches:true,addEventListener(event,fn){this.onchange=fn;},removeEventListener(){this.onchange=null;}};
 const container={classList:{toggle(name,active){this[name]=active;}}};
 const toggle={closest:()=>container,setAttribute(name,value){this[name]=value;},focus(){this.focused=true;}};
 const item={hidden:true};
 const command={dataset:{context:'fill-plan'},parentElement:item};
 const panel={children:[item],querySelectorAll:()=>[command]};
 let clicks=0,target={click(){clicks++;},closest:()=>null},update,disconnected=false;
 const main={querySelector:selector=>selector==='[data-fill-plan]'?target:null};
 let current=toggle;
 installGlobal(t,'document',{querySelector:()=>current,getElementById:id=>id==='main'?main:panel});
 installGlobal(t,'matchMedia',()=>breakpoint);
 installGlobal(t,'sessionStorage',{getItem:k=>preferences.get(k)??null,setItem:(k,v)=>preferences.set(k,v)});
 installGlobal(t,'MutationObserver',class {
   constructor(fn){update=fn;} observe(){} disconnect(){disconnected=true;}
 });
 wireContextPanel('account');
 assert.equal(panel.hidden,false);assert.equal(toggle['aria-expanded'],'true');
 assert.equal(item.hidden,false);
 command.onclick();assert.equal(clicks,1);
 target.disabled=true;update();assert.equal(item.hidden,true);assert.equal(container.hidden,true);
 command.onclick();assert.equal(clicks,1);
 target.disabled=false;update();assert.equal(container.hidden,false);
 container.onkeydown({key:'Escape',preventDefault(){}});
 assert.equal(toggle.focused,true);assert.equal(toggle['aria-expanded'],'false');
 breakpoint.matches=false;breakpoint.onchange();assert.equal(panel.hidden,true);
 toggle.onclick();assert.equal(panel.hidden,false);
 breakpoint.matches=true;breakpoint.onchange();assert.equal(panel.hidden,true);
 breakpoint.matches=false;breakpoint.onchange();assert.equal(panel.hidden,false);
 target=null;update();assert.equal(container.hidden,true);
 current=null;wireContextPanel('account');
 assert.equal(disconnected,true);assert.equal(breakpoint.onchange,null);
});

test('o atalho abre a pesquisa no papel autorizado sem interromper redação ou diálogo',t=>{
 let handler,navigations=0,focus=0,modal=false;
 const link={querySelector:()=>({}),click(){navigations++;this.onclick({preventDefault(){}});}};
 const doc={
  addEventListener(name,fn){if(name==='keydown')handler=fn;},
  removeEventListener(){},
  querySelector(selector){return selector==='a.search-entry'?link:modal?{}:null;},
  getElementById(){return {focus(){focus++;}};}
 };
 installGlobal(t,'document',doc);
 installGlobal(t,'location',{hash:'#grades'});
 installGlobal(t,'navigator',{platform:'Linux'});
 installGlobal(t,'requestAnimationFrame',fn=>{fn();return 1;});
 wireSearchEntry();
 const key=(editing=false)=>({key:'k',ctrlKey:true,target:{closest:()=>editing?{}:null},preventDefault(){this.defaultPrevented=true;}});
 handler(key(true));assert.equal(navigations,0);
 modal=true;handler(key());assert.equal(navigations,0);modal=false;
 const event=key();handler(event);assert.equal(event.defaultPrevented,true);assert.equal(navigations,1);
 location.hash='#search';wireSearchEntry();assert.equal(focus,1);
 handler(key());assert.equal(navigations,2);assert.equal(focus,2);
});
