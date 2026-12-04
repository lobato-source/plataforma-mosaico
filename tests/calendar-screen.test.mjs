// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import test from 'node:test';
import {firstState} from '../app/onboarding.mjs';
import {configureCalendar} from '../app/academic.mjs';
import {owner, visibleState} from '../app/institution.mjs';
import {institution} from '../app/school.mjs';
import {defaultPeriods} from '../public/periods.mjs';

function install(t,key,value) {
 const original=Object.getOwnPropertyDescriptor(globalThis,key);
 Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key];});
}

// Mount the controls produced by the real academic route. The fixtures supply
// only the DOM operations used here, keeping the suite runnable with Node alone.
async function mount(t) {
 const database=firstState('Escola Ipê'),user=owner({name:'Direção fictícia'});
 const first=database.schools[0],second=institution(database,user,{kind:'school',networkId:first.networkId,name:'Escola Cedro'});
 const periods=defaultPeriods('semestral');
 periods[0]={...periods[0],label:'Primeira etapa',start:'2031-02-03',end:'2031-07-01'};
 configureCalendar(database,user,{schoolId:second.id,year:2031,kind:'semestral',periods});
 let activeSchool=first.id,visible=visibleState(database,user,activeSchool);
 let dirty=false,reads=0,appliedReads=0,wait=async()=>{},answer=false,focused=false;
 let filter,editor,status,host,heading,html;
 function fieldsOf(markup) {
  const fields={};
  for(const match of markup.matchAll(/<input\b([^>]*)>/g)){
   const name=match[1].match(/\bname="([^"]+)"/)?.[1];
   if(name)fields[name]={value:match[1].match(/\bvalue="([^"]*)"/)?.[1]||'',disabled:match[1].includes('disabled')};
  }
  for(const match of markup.matchAll(/<select name="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)){
   const options=[...match[2].matchAll(/<option value="([^"]*)"([^>]*)>([^<]*)<\/option>/g)]
    .map(item=>({value:item[1],selected:item[2].includes('selected'),textContent:item[3]}));
   fields[match[1]]={value:(options.find(option=>option.selected)||options[0]).value,get selectedOptions(){return options.filter(option=>option.value===this.value);}};
  }
  return fields;
 }
 const doc={addEventListener(){},querySelectorAll:()=>[],querySelector(selector){
  return {'#x-academic-filter':filter,'#calendar-status':status,'#calendar-editor':host}[selector];
 }};
 install(t,'document',doc);
 install(t,'location',{hash:'#academic'});
 install(t,'confirm',()=>answer);
 install(t,'FormData',class{
  constructor(form){this.form=form;}
  *[Symbol.iterator](){for(const [key,data] of Object.entries(this.form.elements))if(!data.disabled)yield [key,data.value];}
 });
 const {initPlatform,routeView}=await import('../public/platform.mjs');
 initPlatform({
  get:()=>({state:visible.state,data:{...visible,user},dirty}),
  setDirty:value=>{dirty=value;},enhanceForms(){},heading:()=>'',
  reload:async stillCurrent=>{reads++;const next=visibleState(database,user,activeSchool);await wait();if(stillCurrent()){appliedReads++;visible=next;}},
  layout(markup){
   if(filter)filter.isConnected=false;
   if(editor)editor.isConnected=false;
   editor=null;html=markup;focused=false;
   const button={disabled:false};
   filter={isConnected:true,elements:fieldsOf(markup),querySelector:()=>button,addEventListener(type,cb){if(type==='invalid')this.invalid=cb;}};
   status={textContent:markup.match(/aria-atomic="true">([^<]*)</)?.[1]};
   heading={focus(){focused=true;}};
   host={
    querySelector(selector){return selector==='form'?editor:selector==='h2'?heading:editor[selector];},
    set innerHTML(markup){
     if(editor)editor.isConnected=false;
     const saveButton={disabled:false},elements=fieldsOf(markup);
     const rows={
      querySelectorAll:()=>Object.keys(elements).filter(name=>name.startsWith('label-')).map(name=>({dataset:{period:name.slice(6)}})),
      set innerHTML(periodMarkup){
       for(const key of Object.keys(elements))if(/^(label|start|end)-/.test(key))delete elements[key];
       Object.assign(elements,fieldsOf(periodMarkup));
      }
     };
     editor={isConnected:true,elements,markup,saveButton,querySelector:()=>saveButton,'#period-count-wrap':{},'#period-rows':rows};
    }
   };
  }
 });
 const enter=()=>routeView('academic');
 enter();
 return {
  first,second,enter, get html(){return html;},get filter(){return filter;},get editor(){return editor;},
  get status(){return status.textContent;},get reads(){return reads;},get appliedReads(){return appliedReads;},get dirty(){return dirty;},get focused(){return focused;},
  choose(school,year){filter.elements.schoolId.value=school.id;filter.elements.year.value=String(year);filter.oninput();},
  submit(){
   let prevented=false,stopped=false;
   const task=filter.onsubmit({preventDefault(){prevented=true;},stopPropagation(){stopped=true;}});
   assert.ok(prevented&&stopped,'o envio não navega nem chega ao salvamento global');return task;
  },
  changeSchool(id){activeSchool=id;visible=visibleState(database,user,id);enter();},
  edit(name,value){editor.elements[name].value=value;dirty=true;},
  confirm(value){answer=value;}, onReload(fn){wait=fn;}
 };
}

test('a rota abre os períodos somente após consultar a escola e o ano pelo formulário',async t=>{
 const screen=await mount(t);
 assert.match(screen.html,/aria-controls="calendar-editor">Carregar calendário/);
 assert.match(screen.html,/id="calendar-status" role="status"/);
 assert.equal(screen.editor,null);
 screen.choose(screen.second,'2031.0');await screen.submit();
 assert.equal(screen.filter.elements.year.value,'2031');
 assert.match(screen.status,/Calendário salvo carregado.*Escola Cedro.*2031.*2 períodos/);
 assert.equal(screen.editor.elements['label-1'].value,'Primeira etapa');
 assert.equal(screen.editor.elements['start-1'].value,'2031-02-03');
 assert.equal(screen.focused,true);
 screen.choose(screen.first,2034);
 assert.equal(screen.editor.saveButton.disabled,true);
 await screen.submit();
 assert.match(screen.status,/Calendário novo.*Escola Ipê.*2034.*3 períodos/);
 assert.equal(screen.editor.elements.revision.value,'0');
 assert.equal(screen.editor.saveButton.disabled,false);
 screen.enter();
 assert.equal(screen.filter.elements.year.value,'2034');
 screen.changeSchool(screen.second.id);
 assert.equal(screen.filter.elements.schoolId.value,screen.second.id);
 assert.equal(screen.editor,null);
});

test('cancelamento, falha de consulta e respostas atrasadas conservam a edição aberta',async t=>{
 const screen=await mount(t);
 screen.choose(screen.second,2031);await screen.submit();
 const original=screen.editor;
 screen.edit('label-1','Rascunho local');
 screen.choose(screen.first,2032);await screen.submit();
 assert.equal(screen.editor,original);
 assert.equal(screen.reads,1);
 assert.equal(screen.dirty,true);
 assert.equal(screen.filter.elements.schoolId.value,screen.second.id);
 assert.equal(screen.filter.elements.year.value,'2031');
 assert.equal(original.saveButton.disabled,false);
 assert.match(screen.status,/cancelado/);
 screen.confirm(true);
 screen.onReload(async()=>{throw Error('Sem conexão com o Mosaico local.');});
 await screen.submit();
 assert.match(screen.status,/Falha.*Sem conexão.*tentar novamente/);
 assert.equal(original.elements['label-1'].value,'Rascunho local');
 assert.equal(screen.dirty,true);
 const waiting=Promise.withResolvers();
 screen.onReload(()=>waiting.promise);
 screen.choose(screen.first,2035);
 const pending=screen.submit();
 await screen.submit(); // Double activation while loading.
 assert.equal(screen.reads,3);
 screen.choose(screen.first,2036);
 waiting.resolve();await pending;
 assert.equal(screen.editor,original);
 assert.equal(screen.filter.elements.year.value,'2036');
 assert.match(screen.status,/Use Carregar calendário/);
 assert.equal(screen.appliedReads,1);
 assert.equal(screen.dirty,true);
 screen.onReload(async()=>{screen.edit('label-1','Editado durante a leitura');screen.confirm(false);});
 await screen.submit();
 assert.equal(screen.editor,original);
 assert.equal(original.elements['label-1'].value,'Editado durante a leitura');
 assert.equal(screen.filter.elements.year.value,'2031');
 assert.equal(original.saveButton.disabled,false);
});

test('uma consulta concluída após trocar de escola não substitui o contexto nem abre o editor anterior',async t=>{
 const screen=await mount(t);
 const waiting=Promise.withResolvers();
 screen.onReload(()=>waiting.promise);
 screen.choose(screen.first,2031);
 const pending=screen.submit();
 screen.changeSchool(screen.second.id);
 waiting.resolve();await pending;
 assert.equal(screen.appliedReads,0);
 assert.equal(screen.editor,null);
 assert.equal(screen.filter.elements.schoolId.value,screen.second.id);
});

test('mudar a organização ou a quantidade e voltar recupera datas e nomes digitados',async t=>{
 const screen=await mount(t);
 screen.choose(screen.second,2031);await screen.submit();
 const {kind,count}=screen.editor.elements;
 screen.edit('label-1','Data de mostra pedagógica');
 kind.value='personalizado';kind.onchange();
 count.value='5';count.onchange();
 screen.edit('label-5','Mostra final');
 screen.edit('start-5','2031-11-03');
 count.value='3';count.onchange();
 assert.equal(screen.editor.elements['label-5'],undefined);
 count.value='5';count.onchange();
 assert.equal(screen.editor.elements['label-5'].value,'Mostra final');
 assert.equal(screen.editor.elements['start-5'].value,'2031-11-03');
 kind.value='semestral';kind.onchange();
 assert.equal(screen.editor.elements['label-1'].value,'Data de mostra pedagógica');
 assert.equal(screen.editor.elements['start-1'].value,'2031-02-03');
});
