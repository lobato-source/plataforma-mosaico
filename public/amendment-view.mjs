// SPDX-License-Identifier: AGPL-3.0-or-later
import {amendmentType, mayAmend} from './record-editing.mjs';

export function amendmentPanel(kind, record, h) {
 const label = amendmentType(kind, record);
 if (!label) return '';
 const notes = record.amendments || [];
 const controls = mayAmend(kind, record, h.user);
 if (!controls && !notes.length) return '';
 const detail = kind === 'secondCalls'
  ? 'O adendo documenta a correção. Para corrigir a pontuação da avaliação, faça também o lançamento em Notas.'
  : 'A correção identifica a autoria e fica vinculada ao original. As assinaturas existentes continuam associadas ao documento original.';
 const history = notes.map((item, i) => '<article class="list-entry"><strong>Adendo '+(i+1)+'</strong><p class="small">'+h.esc(item.author)+' · '+h.esc(new Date(item.at).toLocaleString('pt-BR'))+'</p><p class="prose">'+h.esc(item.note)+'</p></article>').join('');
 const form = controls ? '<form data-form="amendment" data-module="true" data-dirty="true" class="stack">'+
  h.hidden('id',record.id)+h.hidden('kind',kind)+h.hidden('revision',record.revision)+h.hidden('amendmentCount',notes.length)+
  '<label>Correção a registrar<textarea name="note" rows="3" maxlength="2400" required></textarea></label><div class="actions"><button type="submit" class="primary">Registrar adendo</button></div></form>' : '';
 const download = notes.length ? '<h3>Adendos deste registro</h3>'+h.exports('amendments',{collection:kind,id:record.id}) : '';
 return '<details class="card"><summary>'+(controls?'Editar por adendo':'Consultar adendos')+' · '+h.esc(label)+(notes.length?' ('+notes.length+')':'')+'</summary><div class="stack"><p>'+detail+'</p>'+history+download+form+'</div></details>';
}
