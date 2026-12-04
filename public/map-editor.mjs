// SPDX-License-Identifier: AGPL-3.0-or-later
import {mapColors,mapTreeError,mapMaxDepth,mapMaxNodes} from './work-areas.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nid=()=>crypto.randomUUID();
let suggested=null;
export function suggestMap(analysis,title,lessonId,scope){
 suggested={scope,lessonId,nodes:[{id:'tema',label:title.slice(0,110)||'Tema da aula',parent:'',note:'',color:mapColors[0]},
 ...analysis.keywords.map((k,i)=>({id:nid(),parent:'tema',label:k.word,note:k.sentence.slice(0,1800),color:mapColors[i%mapColors.length]}))]};
}
// Both the editor and the printed vector use the same 14px label font.
const textMetrics=globalThis.document?.createElement?.('canvas').getContext('2d');
if(textMetrics)textMetrics.font='14px Arial, sans-serif';
function textWidth(value){
 return textMetrics?textMetrics.measureText(value).width:[...value].length*14;
}
function wrap(value,maxWidth){
 const lines=[];
 let line='';
 for(const word of value.trim().split(/\s+/u)){
  if(line&&textWidth(line+' '+word)<=maxWidth){line+=' '+word;continue;}
  if(line){lines.push(line);line='';}
  if(textWidth(word)<=maxWidth){line=word;continue;}
  for(const character of word){
   if(line&&textWidth(line+character)>maxWidth){lines.push(line);line='';}
   line+=character;
  }
 }
 if(line)lines.push(line);
 return lines;
}
function vectorCaption(fields,width){
 const labelX=20,valueX=138,margin=20;
 let baseline=30;
 const rows=[];
 for(const [label,value] of fields){
  rows.push('<text x="'+labelX+'" y="'+baseline+'" font-weight="bold">'+esc(label)+'</text>');
  for(const line of wrap(value,width-valueX-margin)){
   rows.push('<text x="'+valueX+'" y="'+baseline+'">'+esc(line)+'</text>');
   baseline+=20;
  }
  baseline+=5;
 }
 const ruleY=baseline-12;
 return {height:ruleY+4,markup:'<g font-family="Arial,sans-serif" font-size="14" fill="#173c50">'+rows.join('')+
  '<line x1="'+labelX+'" y1="'+ruleY+'" x2="'+(width-margin)+'" y2="'+ruleY+'" stroke="#9eb8bd"/></g>'};
}
export function diagram(nodes,selected='',fields=null){
 const root=nodes.find(n=>!n.parent);if(!root)return '';
 const byParent=new Map();for(const n of nodes){if(!byParent.has(n.parent))byParent.set(n.parent,[]);byParent.get(n.parent).push(n);}
 const placed=[],pos=new Map();let cursor=20,maxDepth=0;
 function place(n,depth){
  const children=byParent.get(n.id)||[],lines=wrap(n.label,171),height=Math.max(48,lines.length*19+18),start=cursor;
  for(const child of children)place(child,depth+1);
  if(!children.length)cursor+=height+18;
  const span=cursor-start;
  if(span<height+14)cursor+=height+14-span;
  const y=start+(cursor-start)/2;
  const color=mapColors.includes(n.color)?n.color:mapColors[0];
  const point={n,color,x:20+depth*230,y,lines,height};placed.push(point);pos.set(n.id,point);maxDepth=Math.max(maxDepth,depth);
 }
 place(root,0);
 const width=Math.max(240+maxDepth*230,fields?540:0);
 const caption=fields?vectorCaption(fields,width):null;
 const height=cursor+12+(caption?.height||0);
 const edges=placed.filter(p=>p.n.parent).map(p=>{const a=pos.get(p.n.parent),left=a.x+192,right=p.x,mid=(left+right)/2;return '<path d="M '+left+' '+a.y+' C '+mid+' '+a.y+', '+mid+' '+p.y+', '+right+' '+p.y+'" fill="none" stroke="'+p.color+'" stroke-width="2"/>';});
 const boxes=placed.map(({n,color,x,y,lines,height})=>'<g data-node="'+esc(n.id)+'" role="button" tabindex="0" aria-label="'+esc(n.label)+'" aria-pressed="'+(n.id===selected)+'"><title>'+esc(n.label+(n.note?' · '+n.note:''))+'</title><rect x="'+x+'" y="'+(y-height/2)+'" width="192" height="'+height+'" rx="10" fill="'+(!n.parent?color:'#fff')+'" stroke="'+color+'" stroke-width="'+(n.id===selected?4:2)+'"/><text x="'+(x+96)+'" text-anchor="middle" font-family="Arial,sans-serif" font-size="14" fill="'+(!n.parent?'white':'#142d37')+'">'+lines.map((line,i)=>'<tspan x="'+(x+96)+'" y="'+(y-(lines.length-1)*9.5+5+i*19)+'">'+esc(line)+'</tspan>').join('')+'</text></g>');
 const graph=edges.join('')+boxes.join('');
 const description=fields?'<desc>'+esc(fields.map(([label,value])=>label+': '+value).join(' · '))+'</desc>':'';
 const content=caption?caption.markup+'<g transform="translate(0 '+caption.height+')">'+graph+'</g>':graph;
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" role="'+(fields?'img':'group')+'" aria-label="Mapa mental de '+esc(root.label)+'"><title>'+esc(root.label)+'</title>'+description+content+'</svg>';
}
export function mapEditor(h,id){
 const {state,user,schoolId,layout,head,esc,opts,empty,ctx}=h,s=state(),u=user();
 if(!['admin','gestao','docente'].includes(u.role))return layout(empty('Ferramenta da equipe escolar.'),'maps');
 const existing=s.mindMaps.find(m=>m.id===id),scope=u.id+'|'+schoolId();
 const suggestion=id==='suggested'&&suggested?.scope===scope?suggested:null;
 const newForLesson=id?.startsWith('new-for-');
 const origin=newForLesson?id.slice(8):id?.startsWith('lesson-')?id.slice(7):suggestion?.lessonId||existing?.lessonId;
 const lesson=s.lessons.find(l=>l.id===origin);
 if(!s.classes.length)return layout(head('Mapas mentais','Vincule uma turma para preparar um mapa.'),'maps');
 if(!id){
  const cards=s.mindMaps.map(m=>'<article class="card stack"><h2>'+esc(m.title)+'</h2><p>'+esc(m.subject)+' · '+m.nodes.length+' tópicos</p><a href="#maps/'+esc(m.id)+'">Abrir mapa</a></article>').join('');
  return layout(head('Mapas mentais','Organize conceitos em ramos e leve o mapa para a sua aula.','<a class="button primary" data-work-action="create" href="#maps/new">Criar mapa mental</a>')+'<div class="grid">'+(cards||empty('Crie seu primeiro mapa a partir de um tema ou de um texto de aula.'))+'</div>','maps');
 }
 if(!existing&&id!=='new'&&!suggestion&&!lesson)return layout(empty('Mapa ou aula indisponível neste acesso.'),'maps');
 const editing=!existing||['admin','gestao'].includes(u.role)||existing.authorId===u.id;
 let classId=existing?.classId||lesson?.classId||s.classes[0].id;
 function subjects(){
  if(u.role==='docente')return [...new Set((u.assignments||[]).filter(a=>a.classId===classId).map(a=>a.subject))];
  const schoolClass=s.classes.find(x=>x.id===classId);
  const savedSubject=existing?.classId===classId?existing.subject:'';
  const lessonSubject=lesson?.classId===classId?lesson.subject:'';
  return [...new Set([schoolClass?.subject,savedSubject,lessonSubject,...s.subjects.filter(x=>x.active).map(x=>x.name)].filter(Boolean))];
 }
 let subject=existing?.subject||lesson?.subject||subjects()[0];
 const nodes=structuredClone(existing?.nodes||suggestion?.nodes||[{id:nid(),parent:'',label:lesson?.title||'Tema central',note:'',color:mapColors[0]}]);
 const root=nodes.find(n=>!n.parent);let selected=root.id;
 if(!existing&&lesson&&!suggestion&&!newForLesson){const prior=s.mindMaps.filter(x=>x.lessonId===lesson.id);if(prior.length)return layout(head('Mapas desta aula',lesson.title)+'<ul>'+prior.map(m=>'<li><a href="#maps/'+esc(m.id)+'">'+esc(m.title)+'</a></li>').join('')+'</ul><a data-work-action="create" href="#maps/new-for-'+esc(lesson.id)+'">Criar outro mapa para esta aula</a>','maps');}
 const toolbar='<div class="actions"><a href="#maps">Meus mapas</a><button type="button" data-work-action="present">Apresentar mapa</button><button type="button" data-work-action="svg">Baixar SVG</button><button type="button" data-work-action="print">Imprimir / PDF</button></div>';
 layout(head('Editor de mapa mental',editing?'Clique ou toque num tópico para editar o título. Com o teclado, use Enter ou Espaço.':'Mapa para consulta e apresentação.')+toolbar+
  '<div class="form-grid" id="map-link"><label>Turma<select name="classId">'+opts(s.classes,classId)+'</select></label><label>Componente<select name="subject"></select></label><label>Aula vinculada (opcional)<select name="lessonId"></select></label></div>'+
  '<section class="card map-sheet"><dl id="map-print-context" aria-label="Identificação do mapa"></dl><div id="map-canvas" tabindex="0" aria-label="Diagrama com rolagem"></div></section><section class="card stack" id="map-controls"><label>Selecionar tópico<select id="map-select"></select></label><div id="map-properties"></div></section>'+
  '<dialog id="map-presentation" aria-labelledby="presentation-title"><header class="row between"><h2 id="presentation-title"></h2><div class="row"><label class="row"><input type="checkbox" id="map-fit" checked>Ajustar à tela</label><button type="button" id="map-back">Voltar ao mapa</button></div></header><div class="map-projection" tabindex="0" aria-label="Mapa para apresentação"></div><p id="projection-note" aria-live="polite"></p></dialog>'+
  (editing?'<div class="actions"><button type="button" class="primary" id="map-save">Salvar mapa</button></div>':''),'maps');
 const q=t=>document.querySelector(t),link=q('#map-link');
 function fillLink(currentLesson){
  const choices=subjects();if(!choices.includes(subject))subject=choices[0];
  link.querySelector('[name=subject]').innerHTML=opts(choices,subject);
  const available=s.lessons.filter(l=>l.classId===classId&&l.subject===subject);
  const options=[{id:'',name:'Sem aula vinculada'},...available.map(l=>({id:l.id,name:l.title}))];
  if(currentLesson&&!available.some(l=>l.id===currentLesson))options.push({id:currentLesson,name:'Aula vinculada indisponível'});
  link.querySelector('[name=lessonId]').innerHTML=opts(options,currentLesson||'');
 }
 function mapFields(){
  const group=s.classes.find(c=>c.id===classId);
  const currentLesson=link.querySelector('[name=lessonId]').value;
  const linked=currentLesson&&s.lessons.find(l=>l.id===currentLesson&&l.classId===classId&&l.subject===subject);
  return [['Turma',group?.name||'Não informada'],['Componente',subject||'Não informado'],
   ['Aula vinculada',currentLesson?(linked?.title||'Aula vinculada indisponível'):'Sem aula vinculada']];
 }
 function refreshPrintContext(){
  q('#map-print-context').innerHTML=mapFields().map(([label,value])=>'<dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd>').join('');
 }
 fillLink(existing?.lessonId||lesson?.id);
 refreshPrintContext();
 for(const el of link.querySelectorAll('select'))el.disabled=!editing;
 link.onchange=e=>{
  if(e.target.name==='classId'){classId=e.target.value;fillLink();}
  if(e.target.name==='subject'){subject=e.target.value;fillLink();}
  refreshPrintContext();
  ctx.setDirty(true);
 };
 function redraw(){
  q('#map-canvas').innerHTML=diagram(nodes,selected);
  q('#map-select').innerHTML=opts(nodes.map(n=>({id:n.id,name:n.label})),selected);
 }
 function select(id, activate = false) {
  selected = id;
  properties();
  redraw();
  if (activate) {
   const field = q(editing ? '#node-label' : '#node-heading');
   field.focus({preventScroll: true});
   if (editing) field.select();
   field.scrollIntoView({block: 'nearest', inline: 'nearest'});
  }
 }
 function activateTopic(event) {
  const topic = event.target.closest('[data-node]');
  if (!topic) return;
  event.preventDefault();
  select(topic.dataset.node, true);
 }
 q('#map-canvas').onclick = activateTopic;
 q('#map-canvas').onkeydown = event => {
  if (event.key === 'Enter' || event.key === ' ') activateTopic(event);
 };
 q('#map-select').onchange = event => select(event.target.value, true);
 function properties(){
  const n=nodes.find(x=>x.id===selected),children=new Set([n.id]);
  for(let i=0;i<mapMaxDepth;i++)for(const child of nodes)if(children.has(child.parent))children.add(child.id);
  if(!editing){q('#map-properties').innerHTML='<h3 tabindex="-1" id="node-heading">'+esc(n.label)+'</h3><p>'+esc(n.note||'Sem anotação para este tópico.')+'</p>';return;}
  q('#map-properties').innerHTML='<div class="form-grid"><label>Título do tópico<input id="node-label" maxlength="110" value="'+esc(n.label)+'" required></label><label>Cor<select id="node-color">'+opts(mapColors.map((id,i)=>({id,name:['Azul-petróleo','Verde','Ocre','Violeta','Vinho','Índigo'][i]})),n.color)+'</select></label>'+(n.parent?'<label>Ramo de origem<select id="node-parent">'+opts(nodes.filter(other=>!children.has(other.id)).map(x=>({id:x.id,name:x.label})),n.parent)+'</select></label>':'')+'</div><label>Anotação<textarea id="node-note" maxlength="1800">'+esc(n.note)+'</textarea></label><div class="actions"><button type="button" data-work-action="add">Adicionar ramo</button>'+(n.parent?'<button type="button" id="node-remove">Retirar este ramo</button>':'')+'</div>';
  q('#node-label').oninput=e=>{n.label=e.target.value;ctx.setDirty(true);redraw();};q('#node-note').oninput=e=>{n.note=e.target.value;ctx.setDirty(true);redraw();};
  q('#node-color').onchange=e=>{n.color=e.target.value;ctx.setDirty(true);redraw();};
  if(n.parent){q('#node-parent').onchange=e=>{
    const next=e.target.value;
    const error=mapTreeError(nodes.map(node=>node.id===n.id?{...node,parent:next}:node));
    if(error){e.target.value=n.parent;ctx.say(error,true);return;}
    n.parent=next;ctx.setDirty(true);select(n.id);
   };q('#node-remove').onclick=()=>{if(!confirm('Retirar este ramo e os seus subtópicos do rascunho?'))return;const parent=n.parent;for(let i=nodes.length-1;i>=0;i--)if(children.has(nodes[i].id))nodes.splice(i,1);ctx.setDirty(true);select(parent,true);};}
  q('#map-properties [data-work-action=add]').onclick=()=>{if(nodes.length>=mapMaxNodes){ctx.say('O mapa comporta até 100 tópicos.',true);return;}let depth=0,parent=n;while(parent.parent){depth++;parent=nodes.find(p=>p.id===parent.parent);}if(depth>=mapMaxDepth){ctx.say('Este ramo já contém 12 níveis.',true);return;}
   const child={id:nid(),parent:n.id,label:'Novo tópico',note:'',color:n.parent?n.color:mapColors[(nodes.length-1)%mapColors.length]};nodes.push(child);ctx.setDirty(true);select(child.id,true);};
 }
 select(root.id);
 const presentation=q('#map-presentation'),projection=presentation.querySelector('.map-projection');
 function showProjection(nodeId){
  const topic=nodes.find(node=>node.id===nodeId)||root;
  projection.innerHTML=diagram(nodes,topic.id);
  q('#projection-note').textContent=topic.note?topic.label+' · '+topic.note:topic.label;
 }
 q('[data-work-action=present]').onclick=()=>{
  q('#presentation-title').textContent=root.label;
  showProjection(selected);
  presentation.showModal();
  q('#map-back').focus();
 };
 q('#map-fit').onchange=e=>projection.classList.toggle('original-size',!e.target.checked);
 q('#map-back').onclick=()=>presentation.close();
 function chooseProjected(e){
  const topic=e.target.closest('[data-node]');if(!topic)return;
  e.preventDefault();
  showProjection(topic.dataset.node);
  projection.querySelector('[aria-pressed="true"]').focus();
 }
 projection.onclick=chooseProjected;
 projection.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')chooseProjected(e);};
 q('[data-work-action=svg]').onclick=()=>ctx.download(diagram(nodes,'',mapFields()),'Mosaico_Mapa_mental.svg','image/svg+xml');
 q('[data-work-action=print]').onclick=()=>{refreshPrintContext();window.print();};
 if(editing)q('#map-save').onclick=async e=>{const b=e.target;b.disabled=true;try{
   const payload={id:existing?.id,revision:existing?.revision,classId,subject,lessonId:link.querySelector('[name=lessonId]').value,nodes};
   const r=await ctx.api('mind-maps',payload);ctx.setDirty(false);suggested=null;await ctx.reload();location.hash='#maps/'+r.result.id;ctx.render();ctx.say('Mapa mental salvo.');
  }catch(err){ctx.say(err.message,true);}finally{b.disabled=false;}};
}
