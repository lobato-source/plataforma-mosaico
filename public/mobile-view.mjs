// SPDX-License-Identifier: AGPL-3.0-or-later
export function mobileView({ctx,layout,head,esc,opts},lessonId){
 const {state:s,data}=ctx.get(),schoolId=data.schoolId;
 const lessons=s.lessons.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(l=>({
  id:l.id,name:[l.date.split('-').reverse().join('/'),s.classes.find(c=>c.id===l.classId)?.name,l.subject,l.title].join(' · ')
 }));
 layout(head('Caderno no celular','Leve uma aula para o celular e confira o retorno neste computador. A transferência funciona por arquivo, sem conta na nuvem.')+
 '<div class="grid transfer"><section class="card stack"><div class="eyebrow">01 · Antes de sair</div><h2>Levar a turma</h2>'+
 '<p>Baixe o caderno uma vez e copie o HTML para o celular. Abra no navegador. Se o aparelho não abrir arquivos HTML, use a versão do site.</p>'+
 '<div class="actions"><a class="button" href="/caderno.html" download>Baixar caderno offline</a><a href="https://lobato-source.github.io/mosaico-site/caderno.html" target="_blank" rel="noopener">Abrir no site</a></div>'+
 (lessons.length?'<label>Aula e turma<select id="packet-lesson">'+opts(lessons,lessonId)+'</select></label><button type="button" class="primary" id="make-packet">Baixar pacote da aula</button><div id="packet-code" aria-live="polite"></div>':'<a href="#lesson/new/edit" class="button">Criar a primeira aula</a>')+
 '</section><section class="card stack"><div class="eyebrow">02 · Na volta</div><h2>Conferir o retorno</h2>'+
 '<p>No celular, toque em <strong>Retorno</strong> e exporte. Traga o arquivo para cá e escolha o JSON que começa com <strong>Retorno_Mosaico</strong>.</p>'+
 '<label>Arquivo de retorno<input type="file" id="mobile-return" accept=".json,application/json"></label><p class="hint">A conferência é feita nesta instalação. Se alguém editou o mesmo registro, o arquivo inteiro fica pendente.</p><p id="packet-info" role="status"></p></section></div>'+
 '<section id="packet-review" aria-live="polite"></section><p class="callout info">Use um aparelho protegido. Guarde o código separado do arquivo. Após conferir a importação, limpe o caderno e apague os arquivos de transferência. Para outra aula, gere outro pacote.</p>','mobile');
 const $=id=>document.getElementById(id);
 if($('make-packet'))$('make-packet').onclick=async e=>{
  const button=e.currentTarget;button.disabled=true;
  try{
   const {packet,code,count}=await ctx.api('mobile/export',{schoolId,lessonId:$('packet-lesson').value});
   ctx.download(JSON.stringify(packet),'Mosaico_Aula_'+packet.packageId.slice(0,8)+'.json','application/json');
   $('packet-code').innerHTML='<div class="callout info"><strong>Código para '+count+' estudantes</strong><p class="transfer-code">'+esc(code)+'</p>Anote agora. No celular, digite o código e abra o pacote da turma. Se perder o código, gere outro pacote antes de lançar os dados.</div>';
  }catch(err){ctx.say(err.message,true);}finally{button.disabled=false;}
 };
 $('mobile-return').onchange=async e=>{
  const input=e.currentTarget,file=input.files[0],review=$('packet-review'),info=$('packet-info');
  input.disabled=true;review.innerHTML='';info.textContent='';ctx.setDirty(false);
  try{
   if(!file)return;
   if(file.size>12*1024*1024)throw Error('Selecione um retorno de até 12 MB.');
   const packet=JSON.parse(await file.text());
   const r=await ctx.api('mobile/preview',{packet,schoolId});
   if(r.repeated){info.textContent='Este retorno já foi aplicado. Nenhum registro foi duplicado.';return;}
   info.textContent='Confira abaixo. Nenhuma alteração foi gravada.';
   const cancels=r.rows.filter(x=>x.kind==='cancel').length;
   review.innerHTML='<article class="card stack"><h2>'+esc(r.className)+' · '+esc(r.title)+'</h2><p>'+esc(r.date)+' · '+r.rows.length+' lançamentos</p><div class="table-wrap"><table><thead><tr><th>Estudante</th><th>Alteração</th></tr></thead><tbody>'+
     r.rows.map(x=>'<tr'+(x.kind==='cancel'?' class="pending-cancel"':'')+'><td>'+esc(x.name)+'</td><td>'+esc(x.label)+'</td></tr>').join('')+
     '</tbody></table></div>'+(cancels?'<label class="row"><input type="checkbox" id="cancel-agree">Confirmo o cancelamento de '+cancels+' matrícula(s) em toda a plataforma.</label>':'')+
     '<button type="button" class="primary" id="apply-packet">Confirmar e importar</button></article>';
   ctx.setDirty(true);
   $('apply-packet').onclick=async event=>{
    const btn=event.currentTarget;btn.disabled=true;
    try{
     if(cancels&&!$('cancel-agree').checked)throw Error('Confira as matrículas e confirme os cancelamentos.');
     const result=await ctx.api('mobile/import',{packet,schoolId,confirm:true,fingerprint:r.fingerprint});
     ctx.setDirty(false);review.innerHTML='';input.value='';
     info.textContent=result.repeated?'Retorno já aplicado.':result.rows.length+' lançamentos importados. Você já pode conferir a aula.';
     await ctx.reload();
    }catch(error){ctx.say(error.message,true);}finally{btn.disabled=false;}
   };
  }catch(error){info.textContent=error instanceof SyntaxError?'Arquivo inválido. Escolha o JSON de retorno.':error.message;input.value='';}
  finally{input.disabled=false;}
 };
}

export function statusView({ctx,layout,head,esc,opts},id){
 const {state:s,data}=ctx.get(),selected=s.students.find(p=>p.id===id);
 layout(head('Situação da matrícula','O cancelamento impede novos lançamentos em todas as disciplinas e preserva os registros anteriores. A matrícula pode ser reativada.')+
  '<section class="card stack"><div class="form-grid"><label>Turma<select id="status-class">'+opts(s.classes,selected?.classId)+'</select></label><label>Estudante<select id="status-person"></select></label></div><div id="status-detail"></div><a href="#classes">Voltar às turmas</a></section>','situacao');
 const group=document.querySelector('#status-class'),person=document.querySelector('#status-person'),box=document.querySelector('#status-detail');
 const show=()=>{
  const p=s.students.find(x=>x.id===person.value);
  if(!p){box.textContent='Nenhuma matrícula ativa ou cancelada nesta turma.';return;}
  const active=p.status==='ativo',label=active?'Marcar como cancelado':'Reativar matrícula';
  box.innerHTML='<p><strong>'+esc(p.name)+'</strong> · '+(active?'Ativo':'Cancelado')+'</p><button type="button" class="'+(active?'danger':'primary')+'">'+label+'</button>';
  box.querySelector('button').onclick=async e=>{
   if(!confirm(label+' — '+p.name+'? A alteração vale para toda a plataforma. O histórico será preservado.'))return;
   const button=e.currentTarget;button.disabled=true;
   try{
    await ctx.api('student-status',{studentId:p.id,schoolId:data.schoolId,status:active?'cancelado':'ativo',revision:p.revision,confirm:true});
    await ctx.reload();statusView({ctx,layout,head,esc,opts},p.id);ctx.say(active?'Matrícula cancelada.':'Matrícula reativada.');
   }catch(err){ctx.say(err.message,true);}finally{button.disabled=false;}
  };
 };
 group.onchange=()=>{
  person.innerHTML=opts(s.students.filter(x=>x.classId===group.value&&x.status!=='transferido')
    .sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(x=>({id:x.id,name:x.name+(x.registration?' · '+x.registration:'')+(x.status==='cancelado'?' · Cancelado':'')})),id);
  show();
 };
 person.onchange=show;group.onchange();
}
