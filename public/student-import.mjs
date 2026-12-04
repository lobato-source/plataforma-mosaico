// SPDX-License-Identifier: AGPL-3.0-or-later
import {readListText,readWorkbook} from './import.mjs';

export const studentFields = {
 name:['Nome','Nome Aluno','Nome do aluno','Nome estudante','Nome do estudante','Nome completo','Aluno','Estudante','Name'],
 registration:['Matrícula','Matrícula do aluno','Número da matrícula','Número de matrícula','num matrícula','Registro do aluno','Registration'],
 className:['Turma','Nome da turma','Classe','className'],
 status:['Situação','Situação da matrícula','Status'],
 guardianName:['Responsável','Nome do responsável','guardianName'],
 guardianContact:['Contato','Contato do responsável','Telefone','guardianContact']
};
const normalized = v => String(v ?? '').trim().normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const headerKey = v => normalized(v).replace(/[^a-z0-9]/g,'');
export function suggestMapping(headers) {
 return Object.fromEntries(Object.entries(studentFields).map(([field,labels]) => {
  const candidates = labels.map(headerKey);
  return [field,Array.from(headers).findIndex(label => candidates.includes(headerKey(label)))];
 }));
}
export function fileClass(name) {
 return name.replace(/\.[^.]+$/,'').replace(/\s*\(\d+\)\s*$/,'').trim() || 'Lista';
}
export async function studentSheets(file) {
 if(!file.size || file.size > 10*1024*1024) throw Error('Cada arquivo deve conter dados e ter até 10 MB.');
 if(!/\.(csv|txt|ods|xlsx)$/i.test(file.name)) throw Error('Use CSV, Excel (.xlsx), LibreOffice (.ods) ou texto (.txt).');
 let sheets;
 if(/\.txt$/i.test(file.name)) {
  const entries=(await readListText(file)).split(/\r\n|\r|\n/).map((v,i)=>({name:v.trim(),line:i+1})).filter(r=>r.name);
  if(studentFields.name.map(headerKey).includes(headerKey(entries[0]?.name))) entries.shift();
  sheets=[{name:'Texto',rows:[['Nome'],...entries.map(e=>[e.name])],lines:entries.map(e=>e.line)}];
 } else sheets=await readWorkbook(file);
 const usable=sheets.filter(sh=>sh.rows.length>=2);
 if(!usable.length) throw Error(file.name+' não contém linhas de estudantes.');
 return usable.map(sh=>{
  const [headers,...records]=sh.rows;
  return {file:file.name,sheet:sh.name,headers:Array.from(headers,(v,i)=>String(v||'Coluna '+(i+1))),
   records,lines:sh.lines||sh.sourceLines?.slice(1)||records.map((_,i)=>i+2),mapping:suggestMapping(headers),
   defaultGroup:usable.length===1?fileClass(file.name):sh.name};
 });
}
export function mappedRows(sheets) {
 return sheets.flatMap(sh=>sh.records.map((record,i)=>{
  const values={};
  for(const [field,index] of Object.entries(sh.mapping)) values[field]=index<0?'':String(record[index]??'').trim();
  values.className ||= sh.defaultGroup;
  return {values,origin:sh.file+' · '+sh.sheet+' · linha '+sh.lines[i],include:true};
 }));
}

export function mountStudentImport(root,ctx,school,classes,escape) {
 const find=selector=>root.querySelector(selector);
 const option=(value,label,selected)=>'<option value="'+escape(value)+'" '+(String(value)===String(selected)?'selected':'')+'>'+escape(label)+'</option>';
 let sheets=[],rows=[],choices=new Map(),submission=null,busy=false,completed=false;
 const year=new Date().getFullYear(), available=classes.filter(c=>c.schoolId===school.id&&c.active!==false);
 const names=Object.keys(studentFields);
 root.innerHTML=`<fieldset class="student-import-controls stack"><legend class="sr-only">Importação de estudantes</legend><section class="card stack">
 <h2>Escolher listas</h2><p><strong>Escola de destino</strong> · ${escape(school.name)}</p>
 <label>Arquivo da lista<input id="student-files" type="file" accept=".xlsx,.csv,.ods,.txt" multiple></label>
 <p class="hint">Pode selecionar vários arquivos juntos. A coluna Turma tem prioridade. Sem ela, cada arquivo sugere uma turma pelo nome. Em uma planilha com várias abas, cada aba sugere uma turma.</p>
 <div class="actions"><button type="button" id="student-template">Baixar modelo CSV</button></div></section>
 <div id="student-settings"></div><div id="student-result"></div></fieldset><p class="callout" role="status" aria-live="polite" id="student-import-status">Selecione uma ou mais listas para começar.</p>`;
 const controls=find('fieldset'), settings=find('#student-settings'), output=find('#student-result'), status=find('#student-import-status');
 const notify=msg=>{status.textContent=msg;};
 const invalidate=()=>{submission=null;output.replaceChildren();};
 const locked=async action=>{
  if(busy)return;
  busy=true;controls.disabled=true;
  try {await action();}
  catch(e){if(root.isConnected)notify(e.message||'Falha ao ler a lista. Tente novamente.');}
  finally{busy=false;if(!completed)controls.disabled=false;}
 };
 const active=()=>root.isConnected && ctx.get().data.schoolId===school.id;
 function buildChoices() {
  const next=new Map();
  for(const r of rows) {
   if(!r.include)continue;
   const source=r.values.className.trim(),key=normalized(source);
   if(next.has(key))continue;
   const existing=available.find(c=>normalized(c.name)===key && c.year===year);
   next.set(key,choices.get(key)||{source,id:existing?.id||'',name:source,year});
  }
  choices=next;
 }
 function locations(){
  return [...choices.values()].map((choice,i)=>{
   const select=option('','Criar ou usar turma pelo nome e ano',choice.id)+available.map(c=>option(c.id,c.name+' · '+c.year,choice.id)).join('');
   return `<fieldset class="import-target" data-target="${i}"><legend>Origem · ${escape(choice.source)}</legend>
    <label>Turma de destino<select data-target-field="id">${select}</select></label>
    <div class="form-grid" data-new ${choice.id?'hidden':''}><label>Nome da turma<input data-target-field="name" value="${escape(choice.name)}" maxlength="120"></label>
    <label>Ano letivo<input data-target-field="year" type="number" min="2000" max="2100" value="${escape(choice.year)}"></label></div></fieldset>`;
  }).join('');
 }
 function paintSettings(){
  buildChoices();
  const mappings=sheets.map((sh,i)=>`<fieldset><legend>${escape(sh.file)} · ${escape(sh.sheet)}</legend><div class="form-grid">${names.map(field=>`<label>${escape(studentFields[field][0])}<select data-sheet="${i}" data-column="${field}">${option('-1','Sem coluna',sh.mapping[field])}${sh.headers.map((header,j)=>option(j,header,sh.mapping[field])).join('')}</select></label>`).join('')}</div></fieldset>`).join('');
  settings.innerHTML=`<section class="card stack"><h2>Destino das listas</h2><p>${rows.length} linha(s) lida(s). Uma nova turma é cadastrada ao confirmar a gravação. Depois, use <strong>Editar turma</strong> para escolher a etapa e os componentes.</p>${locations()}
   <details><summary>Conferir colunas dos arquivos</summary>${mappings}</details>
   <div class="actions"><button type="button" id="student-preview" class="primary">Conferir listas</button></div></section>`;
 }
 function paintResult(result){
  const included=rows.map((r,i)=>r.include?i:-1).filter(i=>i>=0);
  const details=new Map(included.map((rowIndex,j)=>[rowIndex,result.results[j]]));
  const body=rows.map((r,i)=>{
   const check=details.get(i);
   return `<tr><td>${escape(r.origin)}</td><td>${escape(r.values.name)}</td><td>${escape(r.values.registration)}</td><td>${escape(r.values.className)}</td><td>${escape(check?check.status+' · '+check.message:'Reservada para depois')}</td><td><button type="button" data-edit-row="${i}">Editar</button> <button type="button" data-toggle-row="${i}">${r.include?'Adiar linha':'Incluir linha'}</button></td></tr>`;
  }).join('');
  output.innerHTML=`<section class="card stack"><h2>Conferência da importação</h2><p><strong>${result.ready}</strong> prontos para gravar · ${result.skipped} já cadastrados ou inativos · ${result.errors} com erro · ${rows.length-included.length} adiados.</p>
   <div class="table-wrap"><table><thead><tr>${['Origem','Nome','Matrícula','Turma na origem','Conferência','Ações'].map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${body}</tbody></table></div>
   <button type="button" class="primary" id="student-commit" ${result.errors||!result.ready?'disabled':''}>Confirmar e gravar</button></section>`;
 }
 async function preview() {
  invalidate();
  if(sheets.some(s=>s.mapping.name<0))throw Error('Em Conferir colunas dos arquivos, escolha a coluna Nome de cada lista.');
  const selected=rows.filter(r=>r.include);
  if(!selected.length){paintResult({results:[],ready:0,skipped:0,errors:0});notify('Todas as linhas foram adiadas. Use Incluir linha para voltar à conferência.');return;}
  const payload={kind:'students',schoolId:school.id,rows:selected.map(r=>({...r.values})),classTargets:[...choices.values()].map(c=>({...c}))};
  const result=await ctx.api('import/preview',payload);
  if(!active())return;
  paintResult(result);
  submission=result.errors?null:{...payload,fingerprint:result.fingerprint};
  notify(result.errors?'Confira as linhas marcadas com erro. Você pode editar ou adiar cada uma.':result.ready?'Conferência pronta. Confira os destinos e confirme a gravação.':'Os registros conferidos já existem ou estão inativos.');
 }
 find('#student-files').onchange=e=>locked(async()=>{
  const files=[...e.target.files];invalidate();sheets=[];rows=[];choices=new Map();settings.replaceChildren();ctx.setDirty(false);
  if(!files.length){notify('Selecione uma lista.');return;}
  notify('Lendo as listas…');const parsed=[];
  let count=0;
  for(const file of files){const parts=await studentSheets(file);for(const sh of parts){count+=sh.records.length;if(count>1000)throw Error('Use até 1.000 linhas por lote. Selecione menos arquivos.');parsed.push(sh);}}
  if(!active())return;
  sheets=parsed;rows=mappedRows(sheets);ctx.setDirty(true);paintSettings();await preview();
 });
 find('#student-template').onclick=()=>ctx.download('\uFEFF'+names.map(f=>studentFields[f][0]).join(';')+'\r\n','Mosaico_Modelo_estudantes.csv','text/csv;charset=utf-8');
 settings.oninput=e=>{
  const field=e.target.dataset.targetField;
  if(!field)return;
  const group=[...choices.values()][Number(e.target.closest('[data-target]').dataset.target)];
  group[field]=field==='year'?Number(e.target.value):e.target.value;
  e.target.closest('[data-target]').querySelector('[data-new]').hidden=Boolean(group.id);
  invalidate();notify('Destino alterado. Clique em Conferir listas.');
 };
 settings.onchange=e=>{
  if(!e.target.dataset.column)return;
  const sh=sheets[Number(e.target.dataset.sheet)];
  const offset=sheets.slice(0,Number(e.target.dataset.sheet)).reduce((total,part)=>total+part.records.length,0);
  sh.mapping[e.target.dataset.column]=Number(e.target.value);
  rows.splice(offset,sh.records.length,...mappedRows([sh]));invalidate();paintSettings();settings.querySelector('details').open=true;notify('Colunas alteradas. Clique em Conferir listas para revisar os dados lidos novamente.');
 };
 settings.onclick=e=>{if(e.target.closest('#student-preview'))locked(preview);};
 function edit(index) {
  const r=rows[index], dialog=document.createElement('dialog');
  dialog.setAttribute('aria-label','Editar linha antes de importar');
  dialog.innerHTML=`<form method="dialog" data-module="true" class="stack"><h2>Editar estudante antes de gravar</h2><p>${escape(r.origin)}</p>${names.map(f=>`<label>${escape(studentFields[f][0])}<input name="${f}" value="${escape(r.values[f])}" ${f==='name'||f==='className'?'required':''}></label>`).join('')}<div class="actions"><button type="button" data-cancel>Cancelar</button><button class="primary" type="submit">Aplicar e conferir</button></div></form>`;
  root.append(dialog);dialog.showModal();
  dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.querySelector('form').onsubmit=e=>{
   e.preventDefault();e.stopPropagation();
   for(const [k,v] of new FormData(e.target))r.values[k]=String(v).trim();
   dialog.close();paintSettings();locked(preview);
  };
 }
 output.onclick=e=>{
  const editButton=e.target.closest('[data-edit-row]'),toggle=e.target.closest('[data-toggle-row]');
  if(editButton){edit(Number(editButton.dataset.editRow));return;}
  if(toggle){const r=rows[Number(toggle.dataset.toggleRow)];r.include=!r.include;paintSettings();locked(preview);return;}
  if(!e.target.closest('#student-commit')||!submission)return;
  locked(async()=>{
   let result;
   try {result=await ctx.api('import/commit',submission);} catch(error){invalidate();throw Error(error.message+' Use Conferir listas para atualizar a prévia.');}
   if(!active())return;
   completed=true;submission=null;ctx.setDirty(false);
   controls.hidden=true;
   await ctx.reload(active);
   if(!active())return;
   notify(result.ready+' registro(s) gravado(s). Use o cadastro da turma para editar nome, matrícula, responsáveis ou vínculo.');
   const links=result.groups.map(g=>`<a class="button" href="#classes/${escape(g.id)}">Abrir turma ${escape(g.name)} · ${g.year}</a>`).join('');
   root.insertAdjacentHTML('beforeend',`<section class="card stack"><h2>Importação concluída</h2><div class="actions">${links}<a href="#classes">Ver turmas e estudantes</a><button type="button" id="another-list">Importar outra lista</button></div></section>`);
   find('#another-list').onclick=()=>ctx.render();
  });
 };
}
