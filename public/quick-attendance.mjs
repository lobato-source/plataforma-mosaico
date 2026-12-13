// SPDX-License-Identifier: AGPL-3.0-or-later
// A presença é binária. A justificativa é informação complementar da falta.
export function frequency(checked, before, original, note, validated=false, mayValidate=false) {
 if (checked) return 'P';
 if (!note.trim()) return 'F';
 if(before==='F' && original.trim()===note.trim() && !validated)return 'F';
 if (mayValidate) return validated ? 'JV' : 'JP';
 return before==='JV' && note.trim()===original.trim() ? 'JV' : 'JP';
}
export function markTime(n,p,row,esc) {
 const checked=(row?.statuses[n-1]||'P')==='P';
 const label=n+'º tempo de '+esc(p.name);
 return '<label class="check-time"><input type="checkbox" name="t'+n+'-'+esc(p.id)+'" aria-label="Presença no '+label+'" '+(checked?'checked':'')+'><span class="yes">Presente</span><span class="no">Falta</span></label>';
}
export function noteField(p,row,user,esc) {
 const review=user.role==='admin'||user.role==='gestao'&&user.function==='Secretaria';
 return '<details class="absence-note"><summary>'+(row?.statuses.includes('JV')?'Justificativa validada':row?.justification?'Ver justificativa':'Justificar falta')+'</summary>'+
 '<label>Justificativa opcional<input name="why-'+esc(p.id)+'" value="'+esc(row?.justification||'')+'" maxlength="1000" aria-label="Justificativa de '+esc(p.name)+'"></label>'+
 (review?[1,2].map(n=>'<label class="row"><input type="checkbox" name="valid'+n+'-'+esc(p.id)+'" '+(row?.statuses[n-1]==='JV'?'checked':'')+'>Validar '+n+'º tempo</label>').join(''):'')+'</details>';
}
export function attendanceRow(p,fd,previous,user){
 const note=String(fd.get('why-'+p.id)||'').trim();
 const review=user.role==='admin'||user.role==='gestao'&&user.function==='Secretaria';
 const statuses=[1,2].map(n=>frequency(fd.has('t'+n+'-'+p.id),previous?.statuses[n-1],previous?.justification||'',note,fd.has('valid'+n+'-'+p.id),review));
 return {studentId:p.id,revision:Number(fd.get('revision-'+p.id))||0,statuses,justification:statuses.every(t=>t==='P')?'':note};
}
