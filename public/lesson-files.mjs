// SPDX-License-Identifier: AGPL-3.0-or-later
import {materialExtensions, readableExtensions, extensionOf, maxMaterials, maxMaterialBytes} from './material-types.mjs';
import {readFileText} from './file-text.mjs';

const fileUrl = (lessonId, hash) => '/api/lessons/'+encodeURIComponent(lessonId)+'/materials/'+encodeURIComponent(hash);
const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function studentMaterials(lesson) {
  if (!lesson.materials?.length) return '';
  return '<section class="stack"><h2>Arquivos da aula</h2><ul>'+lesson.materials.map(m=>
    '<li><a download href="'+fileUrl(lesson.id,m.hash)+'">'+esc(m.name)+'</a></li>').join('')+'</ul></section>';
}

export function materialFields() {
  return `<section class="card stack"><h2>Arquivos da aula</h2>
    <label for="lesson-files">Anexar materiais do computador</label>
    <input id="lesson-files" type="file" multiple accept="${materialExtensions.map(ext=>'.'+ext).join(',')}" aria-describedby="file-help">
    <p id="file-help" class="hint">Até cinco arquivos de 10 MB cada. Use PDF, documentos, apresentações, planilhas, texto ou imagens JPG e PNG. O original ficará disponível para a turma quando a aula for publicada.</p>
    <ul id="lesson-file-list" class="material-list"></ul><span id="file-status" class="hint" role="status"></span>
    <div id="file-review" class="stack" hidden><label>Texto do arquivo para revisão<textarea id="review-text" rows="6"></textarea></label>
    <div class="actions"><button type="button" id="append-text">Acrescentar ao texto da aula</button><button type="button" id="close-review">Fechar revisão</button></div></div></section>`;
}

function asBase64(file) {
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onerror=()=>reject(Error('Não foi possível ler '+file.name+'. Escolha o arquivo novamente.'));
    reader.onload=()=>resolve(reader.result.split(',')[1]);
    reader.readAsDataURL(file);
  });
}

export function wireMaterials(form, lesson, setDirty, say) {
  const items=(lesson?.materials||[]).map(meta=>({meta}));
  const picker=form.querySelector('#lesson-files'), list=form.querySelector('#lesson-file-list');
  const status=form.querySelector('#file-status'), panel=form.querySelector('#file-review'), review=form.querySelector('#review-text');
  let reviewing=null;
  function closeReview(){reviewing=null;review.value='';panel.hidden=true;}
  function render(){
    list.replaceChildren();
    for(const item of items){
      const li=document.createElement('li'), label=document.createElement(item.meta?'a':'span');
      label.textContent=item.name || item.meta.name;
      if(item.meta){label.href=fileUrl(lesson.id,item.meta.hash);label.download=item.meta.name;}
      li.append(label);
      const name=label.textContent;
      function button(text,action){
        const b=document.createElement('button');b.type='button';b.className='small';
        b.textContent=text;b.setAttribute('aria-label',text+' — '+name);li.append(b);b.onclick=action;
        return b;
      }
      if(readableExtensions.includes(extensionOf(name))){
        const read=button('Aproveitar texto',async()=>{
          closeReview();reviewing=item;read.disabled=true;
          try{
            let file=item.file;
            if(!file){const response=await fetch(fileUrl(lesson.id,item.meta.hash));if(!response.ok)throw Error('Não foi possível abrir este material.');file=new File([await response.blob()],name);}
            const text=await readFileText(file);
            if(reviewing!==item||!form.isConnected)return;
            if(!text.trim())throw Error('Este arquivo não contém texto selecionável.');
            review.value=text;panel.hidden=false;review.focus();
          }catch(e){if(reviewing===item)say(e.message,true);}finally{read.disabled=false;}
        });
      }
      button('Retirar',()=>{
        if(reviewing===item)closeReview();
        items.splice(items.indexOf(item),1);render();setDirty(true);picker.focus();
        status.textContent=name+' retirado da lista. Salve a aula para confirmar.';
      });
      list.append(li);
    }
  }
  picker.onchange=()=>{
    const chosen=[...picker.files];picker.value='';
    try{
      if(items.length+chosen.length>maxMaterials)throw Error('Selecione até cinco arquivos por aula.');
      for(const f of chosen){
        if(!materialExtensions.includes(extensionOf(f.name)))throw Error('Formato não aceito: '+f.name);
        if(!f.size||f.size>maxMaterialBytes)throw Error(f.name+' deve ter conteúdo e até 10 MB.');
      }
      items.push(...chosen.map(file=>({file,name:file.name})));render();
      if(chosen.length){setDirty(true);status.textContent=chosen.length+' arquivo(s) selecionado(s). Salve a aula para guardar.';}
    }catch(e){say(e.message,true);}
  };
  form.querySelector('#append-text').onclick=()=>{
    const field=form.elements.content,text=review.value.trim();
    if(!text){say('Selecione ou escreva um trecho para acrescentar.',true);return;}
    const joined=field.value+(field.value.trim()?'\n\n':'')+text;
    if(joined.length>field.maxLength){say('Reduza o trecho na revisão. O texto da aula comporta '+field.maxLength+' caracteres.',true);return;}
    field.value=joined;closeReview();setDirty(true);field.focus();status.textContent='Trecho acrescentado ao texto da aula.';
  };
  form.querySelector('#close-review').onclick=()=>{closeReview();picker.focus();};
  render();
  return async()=>Promise.all(items.map(async item=>item.meta?{hash:item.meta.hash}:
    {name:item.file.name,size:item.file.size,data:await asBase64(item.file)}));
}
