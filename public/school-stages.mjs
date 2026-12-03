// SPDX-License-Identifier: AGPL-3.0-or-later
// The academic year (e.g. 2027) is independent of the year of schooling.
export const stages = {
 creche:'Educação Infantil · creche',
 pre:'Educação Infantil · pré-escola',
 fundamental_iniciais:'Ensino Fundamental I · anos iniciais',
 fundamental_finais:'Ensino Fundamental II · anos finais',
 medio:'Ensino Médio',
 regular:'Fundamental ou Médio · outra organização ou etapa a classificar',
};
const levels = {
 fundamental_iniciais:[1,2,3,4,5], fundamental_finais:[6,7,8,9], medio:[1,2,3],
};
export const gradeLevels = stage => levels[stage] || [];
export const isInfantStage = stage => stage === 'creche' || stage === 'pre';
export const isGradedStage = stage => !stage || stage === 'regular' || Object.hasOwn(levels,stage);

export function validStageLevel(stage, level) {
 if (!Object.hasOwn(stages,stage||'regular')) return false;
 const allowed = gradeLevels(stage);
 if (!allowed.length) return level == null || level === '';
 if (typeof level !== 'string' && typeof level !== 'number') return false;
 return /^[1-9]$/.test(String(level)) && allowed.includes(Number(level));
}
export function schoolLevelLabel(stage, gradeLevel) {
 if (!gradeLevels(stage).length || !validStageLevel(stage,gradeLevel)) return stages[stage||'regular'] || '';
 return stage === 'medio' ? gradeLevel+'ª série do Ensino Médio' : gradeLevel+'º ano do Ensino Fundamental';
}
export const classSeries = c => gradeLevels(c?.stage).length ? schoolLevelLabel(c.stage,c.gradeLevel) : '';

// Keep the same keyboard-operable control as the stage changes. Clashing years
// across stages (e.g. EF I and EM) require an explicit new selection.
export function wireClassStage(form,level) {
 if (!form) return;
 const stage=form.elements.namedItem('stage'), year=form.elements.namedItem('gradeLevel');
 const holder=year.closest('label');
 function update(value) {
  const numbers=gradeLevels(stage.value);
  holder.hidden=!numbers.length;
  year.disabled=!numbers.length;
  year.required=Boolean(numbers.length);
  year.replaceChildren(new Option('Selecione o ano ou série',''));
  for(const n of numbers)year.add(new Option(stage.value==='medio'?n+'ª série':n+'º ano',String(n)));
  year.value=validStageLevel(stage.value,value)&&value!=null?String(value):'';
 }
 update(level);
 stage.addEventListener('change',()=>update(null));
}
