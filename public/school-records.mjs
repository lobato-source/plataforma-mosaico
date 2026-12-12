// SPDX-License-Identifier: AGPL-3.0-or-later
const classFilters = new Map();
const statuses = [{id:'pendente',name:'Pendente'},{id:'agendado',name:'Agendado'},{id:'concluido',name:'Concluído'}];

export function councilPeople(students, classId, council) {
 const names=new Map(students.filter(p=>p.classId===classId&&p.status==='ativo').map(p=>[p.id,p.name]));
 for(const entry of council?.entries||[]){
  if(!names.has(entry.studentId))names.set(entry.studentId,entry.studentName||students.find(p=>p.id===entry.studentId)?.name||'Estudante da ata');
 }
 return Array.from(names,([id,name])=>({id,name})).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
}

export function trackingView(h,editId,request){
 const {s,u,schoolId,head,layout,form,sel,area,inp,stamp,hidden,opts,esc,empty,exports,termSelect,ctx,year}=h;
 const key=request?'requests':'followups',title=request?'Conversar com responsáveis':'Acompanhamento';
 const scope=[u.id,u.profileId||u.role,schoolId,key].join('|');
 const record=s[key].find(r=>r.id===editId);
 const groups=new Map(s.classes.map(c=>[c.id,c]));
 const students=new Map(s.students.map(p=>[p.id,p]));
 const manager=['gestao','admin'].includes(u.role);
 let selected=classFilters.get(scope)||'';
 if(selected&&!groups.has(selected))selected='';
 if(record&&selected)selected=record.classId;
 classFilters.set(scope,selected);
 const filtered=s[key].filter(r=>!selected||selected===r.classId);
 const groupLabel=cid=>{const c=groups.get(cid);return c?c.name+(c.year?' · '+c.year:''):'Turma de origem';};
 const groupOptions=s.classes.map(c=>({id:c.id,name:groupLabel(c.id)}));
 const activeGroups=new Set(s.students.filter(p=>p.status==='ativo').map(p=>p.classId));
 const formClass=record?.classId||selected||s.classes.find(c=>activeGroups.has(c.id))?.id||'';
 const classStudents=cid=>s.students.filter(p=>p.classId===cid&&p.status==='ativo').sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
 const container=request?'do pedido de conversa':'do encaminhamento';
 const filter='<div class="toolbar">'+sel('Filtrar por turma','trackingClass',[{id:'',name:'Todas as turmas autorizadas'},...groupOptions],selected)+
  (request?exports('requests',{classId:selected}):'')+'</div>';
 const cards=filtered.map(r=>{
  const student=students.get(r.studentId),name=esc(student?.name||r.studentName||'Estudante');
  const contact=request&&manager&&student?.guardianContact?'<p><strong>Responsável</strong> '+esc(student.guardianName)+'<br><strong>Contato</strong> '+esc(student.guardianContact)+'</p>':'';
  const automatic=r.automatic?'<p class="small">Solicitação automática por intercorrências do período letivo.</p>':'';
  const warning=r.belowThreshold?'<p class="callout">Após anulação de registro, há menos de três intercorrências. Confira o encaminhamento.</p>':'';
  return '<article class="card stack"><div class="row between"><h2>'+name+'</h2><span class="pill">'+esc(statuses.find(a=>a.id===r.status)?.name||r.status)+'</span></div><p class="small">'+esc(groupLabel(r.classId))+'</p>'+automatic+warning+'<p>'+esc(request?r.reason:r.description)+'</p><p>'+esc(r.notes)+'</p>'+contact+
   (student?.status==='cancelado'?'<small>Matrícula cancelada · registro histórico</small>':'<div class="actions"><a class="button" href="#'+key+'/'+esc(r.id)+'">Editar '+(request?'pedido de conversa':'encaminhamento')+'</a>'+
   (request&&manager?'<button type="button" data-x="contact-text" data-id="'+esc(r.id)+'">Preparar mensagem</button>':'')+'</div>')+'</article>';
 }).join('');
 const hasForm=record||activeGroups.size>0;
 const identity=record?hidden('classId',record.classId)+hidden('studentId',record.studentId)+'<p><strong>'+esc(record.studentName||students.get(record.studentId)?.name||'Estudante')+'</strong><br>'+esc(groupLabel(record.classId))+'</p>':
  sel('Turma do estudante','classId',groupOptions,formClass,'required')+sel('Estudante','studentId',[{id:'',name:'Selecione o estudante'},...classStudents(formClass)],'','required');
 const status=request&&!manager?hidden('status',record?.status||'pendente')+'<p>Situação '+esc(statuses.find(a=>a.id===(record?.status||'pendente'))?.name)+'</p>':sel('Situação','status',statuses,record?.status||'pendente');
 const refYear=record?.year||groups.get(formClass)?.year||year;
 const fields=stamp(record)+identity+area(request?'Motivo da solicitação':'Encaminhamento',request?'reason':'description',request?record?.reason:record?.description,'required maxlength="2000"')+
  (request?'<div class="form-grid">'+inp('Ano','year',refYear,'number','min="2000" max="2100" required')+termSelect(String(record?.trimester||1),refYear,false)+'</div>':
   inp('Responsável pelo acompanhamento','responsible',record?.responsible||u.name,'text','required maxlength="180"')+inp('Prazo','deadline',record?.deadline,'date'))+status+
  area('Providências, retorno e registro de ciência','notes',record?.notes,'maxlength="2000"')+(record?'<a href="#'+key+'">Voltar à lista</a>':'');
 layout(head(title,request?'Solicite uma conversa e registre o retorno da família.':'Registre os encaminhamentos, responsáveis e prazos de cada turma.')+filter+
  '<div class="grid"><section class="stack"><h2>'+filtered.length+' '+(filtered.length===1?'registro':'registros')+'</h2>'+(cards||empty('Nenhum registro para a turma consultada.'))+'</section>'+
  (hasForm?form(request?'request':'followup','<h2>'+(record?'Editar ':'Novo ')+(request?'pedido de conversa':'encaminhamento')+'</h2>'+fields,record?'Salvar alterações':'Salvar registro'):empty('Vincule um estudante ativo a uma turma para criar um registro.'))+'</div>',key);
 const filterInput=document.querySelector('[name=trackingClass]');
 filterInput.onchange=()=>{
  if(ctx.get().dirty&&!confirm('Trocar a turma e descartar as alterações deste formulário?')){filterInput.value=selected;return;}
  classFilters.set(scope,filterInput.value);ctx.setDirty(false);
  if(editId)location.hash='#'+key;else trackingView(h,null,request);
 };
 const editor=document.querySelector(request?'#x-request':'#x-followup');
 if(!editor)return;
 if(record){requestAnimationFrame(()=>editor.querySelector('textarea')?.focus());return;}
 const group=editor.elements.classId,student=editor.elements.studentId;
 const syncStudents=()=>{
  const pupils=classStudents(group.value);
  student.innerHTML=opts([{id:'',name:pupils.length?'Selecione o estudante':'Sem estudantes ativos nesta turma'},...pupils],'');
  const saveButton=editor.querySelector('[type=submit]');saveButton.disabled=!pupils.length;
  if(request&&groups.get(group.value)?.year){const yearInput=editor.elements.year;yearInput.value=groups.get(group.value).year;yearInput.dispatchEvent(new Event('change',{bubbles:true}));}
 };
 group.onchange=syncStudents;
 editor.querySelector('[type=submit]').disabled=!classStudents(formClass).length;
}

export async function loadCalendar(ctx,values,editor,apply,filter) {
 const snapshot=()=>editor?JSON.stringify([...new FormData(editor)]):'';
 const route=filter?location.hash:null;
 function stillCurrent(){
  if(editor&&!editor.isConnected)return false;
  if(!filter)return true;
  return filter.isConnected&&location.hash===route&&filter.elements.schoolId.value===values.schoolId&&filter.elements.year.value===String(values.year);
 }
 const before=snapshot();
 if(editor&&ctx.get().dirty&&!confirm('Carregar o calendário e descartar as alterações ainda não salvas?'))return 'cancelled';
 await ctx.reload(stillCurrent);
 if(!stillCurrent())return 'stale';
 if(editor&&snapshot()!==before&&!confirm('O calendário foi editado durante a consulta. Deseja carregar a versão salva?'))return 'cancelled';
 apply(values);
 ctx.setDirty(false);
 return 'loaded';
}

export function wireCalendarFilter(ctx,filter,host,status,openCalendar,initialCalendar) {
 const button=filter.querySelector('button[type=submit]');
 const {schoolId,year}=filter.elements;
 let loading=false,description='';
 const editor=()=>host.querySelector('form');
 const selectionMatches=(fields)=>fields.schoolId.value===schoolId.value&&fields.year.value===year.value;
 function updateSaveButton() {
  const current=editor();
  if(current)current.querySelector('button[type=submit]').disabled=loading||!selectionMatches(current.elements);
 }
 function describe(calendar) {
  const school=schoolId.selectedOptions[0].textContent;
  const periods=calendar.periods.length===1?'1 período':calendar.periods.length+' períodos';
  description=calendar.id
   ?'Calendário salvo carregado para '+school+' · '+year.value+' ('+periods+').'
   :'Calendário novo para '+school+' · '+year.value+' ('+periods+'). Confira os períodos e salve para cadastrá-lo.';
  status.textContent=description;
 }
 function selectionChanged() {
  updateSaveButton();
  const current=editor();
  status.textContent=current&&selectionMatches(current.elements)?description:'Use Carregar calendário para abrir a escola e o ano selecionados.';
 }
 filter.oninput=filter.onchange=selectionChanged;
 filter.addEventListener('invalid',()=>{status.textContent='Selecione uma escola e informe um ano inteiro entre 2000 e 2100.';},true);
 filter.onsubmit=async event=>{
  event.preventDefault();
  event.stopPropagation();
  if(loading)return;
  year.value=String(Number(year.value));
  const values={schoolId:schoolId.value,year:year.value};
  loading=true;
  button.disabled=true;
  updateSaveButton();
  status.textContent='Consultando o calendário de '+schoolId.selectedOptions[0].textContent+' · '+year.value+'…';
  try {
   const current=editor();
   const result=await loadCalendar(ctx,values,current,selected=>{
    describe(openCalendar(selected));
    host.querySelector('h2')?.focus();
   },filter);
   if(result==='cancelled'&&current){
    schoolId.value=current.elements.schoolId.value;
    year.value=current.elements.year.value;
    status.textContent='Carregamento cancelado. Suas alterações continuam no calendário aberto.';
   }
  }catch(error){
   if(filter.isConnected&&schoolId.value===values.schoolId&&year.value===values.year){
    status.textContent='Falha ao carregar o calendário. '+error.message+' Você pode tentar novamente.';
   }
  }finally{
   loading=false;
   button.disabled=false;
   updateSaveButton();
  }
 };
 if(initialCalendar)describe(initialCalendar);
}
