// SPDX-License-Identifier: AGPL-3.0-or-later
import {mapColors,mapTreeError,mapMaxDepth,mapMaxNodes} from './work-areas.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nid=()=>crypto.randomUUID();
let suggested=null;
export function suggestMap(analysis,title,lessonId,scope){
 suggested={scope,lessonId,nodes:[{id:'tema',label:title.slice(0,110)||'Tema da aula',parent:'',note:'',color:mapColors[0]},
 ...analysis.keywords.map((k,i)=>({id:nid(),parent:'tema',label:k.word,note:k.sentence.slice(0,1800),color:mapColors[i%mapColors.length]}))]};
}
function wrap(text,limit){
 const words=text.split(/\s+/).flatMap(word=>word.length>limit?word.match(new RegExp('.{1,'+limit+'}','gu')):[word]);const lines=[];let current='';
 for(const word of words){if(current&&(current+' '+word).length>limit){lines.push(current);current=word;}else current+=(current?' ':'')+word;}if(current)lines.push(current);return lines;
}
export function diagram(nodes,selected=''){
 const root=nodes.find(n=>!n.parent);if(!root)return '';
 const byParent=new Map();for(const n of nodes){if(!byParent.has(n.parent))byParent.set(n.parent,[]);byParent.get(n.parent).push(n);}
 const placed=[],pos=new Map();let cursor=20,maxDepth=0;
 function place(n,depth){
  const children=byParent.get(n.id)||[],lines=wrap(n.label,23),height=Math.max(48,lines.length*19+18),start=cursor;
  for(const child of children)place(child,depth+1);
  if(!children.length)cursor+=height+18;
  const span=cursor-start;
  if(span<height+14)cursor+=height+14-span;
  const y=start+(cursor-start)/2;
  const color=mapColors.includes(n.color)?n.color:mapColors[0];
  const point={n,color,x:20+depth*230,y,lines,height};placed.push(point);pos.set(n.id,point);maxDepth=Math.max(maxDepth,depth);
 }
 place(root,0);
 const width=240+maxDepth*230,height=cursor+12;
 const edges=placed.filter(p=>p.n.parent).map(p=>{const a=pos.get(p.n.parent),left=a.x+192,right=p.x,mid=(left+right)/2;return '<path d="M '+left+' '+a.y+' C '+mid+' '+a.y+', '+mid+' '+p.y+', '+right+' '+p.y+'" fill="none" stroke="'+p.color+'" stroke-width="2"/>';});
 const boxes=placed.map(({n,color,x,y,lines,height})=>'<g data-node="'+esc(n.id)+'" role="button" tabindex="0" aria-label="'+esc(n.label)+'" aria-pressed="'+(n.id===selected)+'"><title>'+esc(n.label+(n.note?' · '+n.note:''))+'</title><rect x="'+x+'" y="'+(y-height/2)+'" width="192" height="'+height+'" rx="10" fill="'+(!n.parent?color:'#fff')+'" stroke="'+color+'" stroke-width="'+(n.id===selected?4:2)+'"/><text x="'+(x+96)+'" text-anchor="middle" font-family="Arial,sans-serif" font-size="14" fill="'+(!n.parent?'white':'#142d37')+'">'+lines.map((line,i)=>'<tspan x="'+(x+96)+'" y="'+(y-(lines.length-1)*9.5+5+i*19)+'">'+esc(line)+'</tspan>').join('')+'</text></g>');
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" role="group" aria-label="Mapa mental de '+esc(root.label)+'"><title>'+esc(root.label)+'</title>'+edges.join('')+boxes.join('')+'</svg>';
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
  '<section class="card map-sheet"><div id="map-canvas" tabindex="0" aria-label="Diagrama com rolagem"></div></section><section class="card stack" id="map-controls"><label>Selecionar tópico<select id="map-select"></select></label><div id="map-properties"></div></section>'+
  '<dialog id="map-presentation" aria-labelledby="presentation-title"><header class="row between"><h2 id="presentation-title"></h2><div class="row"><label class="row"><input type="checkbox" id="map-fit" checked>Ajustar à tela</label><button type="button" id="map-back">Voltar ao mapa</button></div></header><div class="map-projection" tabindex="0" aria-label="Mapa para apresentação"></div><p id="projection-note" aria-live="polite"></p></dialog>'+
  (editing?'<div class="actions"><button type="button" class="primary" id="map-save">Salvar mapa</button></div>':''),'maps');
 const q=t=>document.querySelector(t),link=q('#map-link');
 function fillLink(currentLesson){
  const choices=subjects();if(!choices.includes(subject))subject=choices[0];
  link.querySelector('[name=subject]').innerHTML=opts(choices,subject);
  const available=s.lessons.filter(l=>l.classId===classId&&l.subject===subject);
  link.querySelector('[name=lessonId]').innerHTML=opts([{id:'',name:'Sem aula vinculada'},...available.map(l=>({id:l.id,name:l.title}))],currentLesson||'');
 }
 fillLink(lesson?.id);for(const el of link.querySelectorAll('select'))el.disabled=!editing;
 link.onchange=e=>{if(e.target.name==='classId'){classId=e.target.value;fillLink();}if(e.target.name==='subject'){subject=e.target.value;fillLink();}ctx.setDirty(true);};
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
 q('[data-work-action=svg]').onclick=()=>ctx.download(diagram(nodes),'Mosaico_Mapa_mental.svg','image/svg+xml');
 q('[data-work-action=print]').onclick=()=>window.print();
 if(editing)q('#map-save').onclick=async e=>{const b=e.target;b.disabled=true;try{
   const payload={id:existing?.id,revision:existing?.revision,classId,subject,lessonId:link.querySelector('[name=lessonId]').value,nodes};
   const r=await ctx.api('mind-maps',payload);ctx.setDirty(false);suggested=null;await ctx.reload();location.hash='#maps/'+r.result.id;ctx.render();ctx.say('Mapa mental salvo.');
  }catch(err){ctx.say(err.message,true);}finally{b.disabled=false;}};
}
