// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {mapEditor,diagram} from '../public/map-editor.mjs';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nodes=[
 {id:'tema',parent:'',label:'Ambiente e sociedade',color:'#245e7a'},
 {id:'ramo',parent:'tema',label:'Território',color:'#126b62'}
];

function mount(t,role='admin',lessonId='aula-1'){
 const elements=new Map();
 let printed,downloaded;
 function query(selector){
  if(!elements.has(selector))elements.set(selector,{
   value:'',querySelector:query,querySelectorAll:()=>[],
   set innerHTML(value){
    this.markup=value;
    if(['[name=subject]','[name=lessonId]'].includes(selector)){
     const options=JSON.parse(value);
     this.value=options.values.includes(options.selected)?options.selected:options.values[0];
    }
   },
   get innerHTML(){return this.markup;}
  });
  return elements.get(selector);
 }
 const previousDocument=globalThis.document,previousWindow=globalThis.window;
 globalThis.document={querySelector:query};
 globalThis.window={print:()=>{printed=query('#map-print-context').innerHTML;}};
 t.after(()=>{
  if(previousDocument)globalThis.document=previousDocument;else delete globalThis.document;
  if(previousWindow)globalThis.window=previousWindow;else delete globalThis.window;
 });
 const state={
  classes:[{id:'turma-1',name:'7º A & B',subject:'História'},{id:'turma-2',name:'8º C',subject:'Geografia'}],
  subjects:[{name:'História',active:true},{name:'Geografia',active:true}],
  lessons:[{id:'aula-1',classId:'turma-1',subject:'História',title:'Território <local>'},
   {id:'aula-2',classId:'turma-1',subject:'História',title:'Memória & cidade'},
   {id:'aula-3',classId:'turma-2',subject:'Geografia',title:'Clima e ambiente'}],
  mindMaps:[{id:'mapa',classId:'turma-1',subject:'História',lessonId,nodes}],
  students:[{id:'aluno-sintetico',name:'Nome de estudante de teste'}]
 };
 let layout;
 mapEditor({state:()=>state,user:()=>({id:'leitor',role,assignments:[{classId:'turma-1',subject:'História'}]}),
  schoolId:()=> 'escola',layout:body=>{layout=body;},head:()=>'',esc,empty:String,
  opts:(items,selected)=>JSON.stringify({values:items.map(item=>item.id??item),selected}),
  ctx:{download:(svg,name,mime)=>{downloaded={svg,name,mime};},setDirty:()=>{}}
 },'mapa');
 assert.match(layout,/class="card map-sheet"><dl id="map-print-context"/);
 return {
  change(name,value){
   const control=query('[name='+name+']');control.value=value;
   query('#map-link').onchange({target:{name,value}});
  },
  output(){
   query('[data-work-action=svg]').onclick();
   query('[data-work-action=print]').onclick();
   return {printed,...downloaded};
  }
 };
}

function assertOutput(output,expected){
 assert.equal(output.mime,'image/svg+xml');assert.match(output.name,/\.svg$/);
 const svgHeader=output.svg.split('<g transform="translate(')[0];
 const visible=[...svgHeader.matchAll(/<text\b[^>]*>(.*?)<\/text>/gs)].map(m=>m[1]).join(' ');
 for(const [label,value] of Object.entries(expected)){
  assert.ok(visible.includes(label+' '+esc(value)),label+' ausente no desenho');
  assert.ok(output.printed.includes('<dt>'+label+'</dt><dd>'+esc(value)+'</dd>'),label+' ausente na impressão');
 }
 assert.doesNotMatch(output.svg+output.printed,/aluno-sintetico|Nome de estudante de teste|aula-[123]|turma-[12]/);
 assert.match(output.svg,/Território<\/tspan>/);
}

test('Imprimir e Baixar SVG utilizam a turma e a aula do formulário, inclusive durante a edição',t=>{
 const view=mount(t);
 assertOutput(view.output(),{Turma:'7º A & B',Componente:'História','Aula vinculada':'Território <local>'});
 view.change('lessonId','aula-2');
 assertOutput(view.output(),{Turma:'7º A & B',Componente:'História','Aula vinculada':'Memória & cidade'});
 view.change('classId','turma-2');
 view.change('subject','Geografia');
 assertOutput(view.output(),{Turma:'8º C',Componente:'Geografia','Aula vinculada':'Sem aula vinculada'});
 view.change('lessonId','aula-3');
 assertOutput(view.output(),{Turma:'8º C',Componente:'Geografia','Aula vinculada':'Clima e ambiente'});
});

test('mapa de consulta antigo identifica um vínculo indisponível sem usar a aula de outra turma',t=>{
 const view=mount(t,'docente','referencia-antiga');
 const out=view.output();
 assertOutput(out,{Turma:'7º A & B',Componente:'História','Aula vinculada':'Aula vinculada indisponível'});
 assert.doesNotMatch(out.svg+out.printed,/referencia-antiga|Clima e ambiente/);
});

test('identificação longa cabe no SVG e conserva todos os tópicos',()=>{
 const many=Array.from({length:100},(_,i)=>({id:'t'+i,parent:i?'t0':'',label:i===0?'W'.repeat(110):'Tópico '+i}));
 const fields=[['Turma','1º A'],['Componente','Ciências humanas'],['Aula vinculada','W'.repeat(140)]];
 const drawing=diagram(many);
 const svg=diagram(many,'',fields);
 const size=value=>value.match(/viewBox="0 0 (\d+) (\d+)"/).slice(1).map(Number);
 const [width,height]=size(svg),[,drawingHeight]=size(drawing);
 const offset=Number(svg.match(/<g transform="translate\(0 (\d+)\)">/)[1]);
 assert.equal(height,drawingHeight+offset);
 const header=svg.split('<g transform="translate(')[0];
 const wrapped=[...header.matchAll(/<text x="(\d+)" y="(\d+)">(W+)<\/text>/g)];
 assert.ok(wrapped.length>1);
 assert.equal(wrapped.map(m=>m[3]).join(''),'W'.repeat(140));
 for(const [,x,y,line] of wrapped){
  assert.ok(Number(x)+14*line.length<=width);
  assert.ok(Number(y)<offset);
 }
 assert.equal([...svg.matchAll(/data-node="/g)].length,100);
 assert.match(svg,/Tópico 99<\/tspan>/);
});
