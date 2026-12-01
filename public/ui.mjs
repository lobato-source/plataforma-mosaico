// SPDX-License-Identifier: AGPL-3.0-or-later
import {managementFunctions} from './work-areas.mjs';
// Required indicators follow native constraints, including conditional requirements.
const fields = {
  'academic': ['kind'], 'academic-filter': ['schoolId', 'year'], network: ['name', 'type'], school: ['networkId', 'name'],
  student: ['name', 'classId'], class: ['name', 'year', 'subject'],
  subject: ['name'], professional: ['name', 'function'], user: ['name', 'login', 'role'],
  incident: ['studentId', 'kind', 'description'],
  grade: ['type0', 'type1', 'type2', 'max0', 'max1', 'max2'],
  reports: ['filter'], council: ['classId', 'date', 'year', 'trimester', 'summary'],
  request: ['studentId', 'reason', 'year', 'trimester'],
  followup: ['studentId', 'description', 'responsible'],
  bulletin: ['title', 'date', 'body'], resource: ['name'],
  reservation: ['resourceId', 'start', 'end', 'purpose'],
  'import-file': ['kind', 'file'], 'extract-file': ['file'],
  ai: ['goal', 'context', 'instructions']
};
const importFields = {
  students: ['name'],
  professionals: ['name', 'email', 'className', 'subject'],
  grades: ['registration', 'className', 'subject', 'year', 'trimester', 'grade']
};
function required(form, name, value = true) {
  const control = form.elements.namedItem(name);
  if (control && 'required' in control) control.required = value;
}
function marker(caption, active, note = '') {
  let span = caption.querySelector(':scope > .required-mark');
  if (!active) { span?.remove(); return; }
  if (!span) { span = document.createElement('span'); span.className = 'required-mark'; caption.append(span); }
  const text = note || 'campo obrigatório';
  if (span.dataset.note === text) return;
  span.dataset.note = text;
  span.replaceChildren();
  const star = document.createElement('span'); star.setAttribute('aria-hidden', 'true'); star.textContent = ' *';
  const explanation = document.createElement('span');
  explanation.className = note ? 'required-condition' : 'sr-only';
  explanation.textContent = note ? ' (' + note + ')' : ' — campo obrigatório';
  span.append(star, explanation);
}
function markControl(control) {
  const label = control.labels?.[0];
  if (!label) return;
  let caption = label.querySelector(':scope > .field-caption');
  const active = !control.disabled && (control.required || control.dataset.requiredNote);
  if (!caption && active) {
    const textNodes = [...label.childNodes].filter(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
    if (!textNodes.length) return;
    caption = document.createElement('span'); caption.className = 'field-caption';
    textNodes[0].before(caption); textNodes.forEach(n => caption.append(n));
  }
  if (caption) marker(caption, active, control.dataset.requiredNote);
}
function groupRequirement(form, name, active, message) {
  const group = form.querySelector('[data-required-group="' + name + '"]');
  if (!group) return;
  const boxes = [...group.querySelectorAll('input[type=checkbox]')];
  boxes.forEach(box => box.setCustomValidity(''));
  if (active && boxes.length && !boxes.some(box => box.checked)) boxes[0].setCustomValidity(message);
  marker(group.querySelector('legend'), active, 'selecione ao menos uma opção');
}
function syncForm(form) {
  const kind = form.dataset.form;
  for (const name of fields[kind] || []) required(form, name);
  if (kind === 'import-map') for (const name of importFields[form.dataset.importKind] || []) required(form, name);
  if (kind === 'import-map' && form.dataset.importKind === 'students') {
    required(form, 'defaultClassId', form.elements.namedItem('className').value === '');
  }
  if (kind === 'attendance') {
    for (const input of form.querySelectorAll('input[name^="why-"]')) {
      const id = input.name.slice(4);
      const statuses = ['t1-', 't2-'].map(prefix => form.elements.namedItem(prefix + id));
      statuses.forEach(el => { el.required = true; });
      input.required = statuses.some(el => ['JP', 'JV'].includes(el.value));
    }
  }
  if (kind === 'edu-plan') {
    const status = form.elements.namedItem('status').value;
    for(const name of ['series','city','delivered','diagnosis','goals','methodology','assessment','schedule']) required(form, name, status !== 'Rascunho');
    for(const name of ['finished','outcome']) required(form, name, status === 'Concluída');
  }
  if (kind === 'edu-call') {
    const status = form.elements.namedItem('status').value;
    required(form, 'scheduled', ['Agendada','Realizada','Não compareceu'].includes(status));
  }
  if (kind === 'user') {
    const role = form.elements.namedItem('role').value;
    const teacher = role === 'docente';
    const position = form.elements.namedItem('function');
    const allowed = role === 'gestao' ? managementFunctions : teacher ? ['Professor(a)'] : ['Equipe da Secretaria de Educação'];
    for (const option of position.options) {
      const applies = !option.value || allowed.includes(option.value);
      option.hidden = !applies;
      option.disabled = !applies;
    }
    if (!allowed.includes(position.value)) position.value = role === 'gestao' ? '' : allowed[0];
    position.required = role === 'gestao';
    for(const group of form.querySelectorAll('[data-role-only]')){const applies=group.dataset.roleOnly.split(' ').includes(role);group.hidden=!applies;group.querySelectorAll('input,select,textarea').forEach(el=>el.disabled=!applies);}
    const schoolGroup=form.querySelector('[data-required-group=schoolIds]');if(schoolGroup){schoolGroup.hidden=role==='rede';schoolGroup.querySelectorAll('input').forEach(el=>el.disabled=role==='rede');}
    required(form, 'networkId', role === 'rede');
    required(form, 'studentId', role === 'estudante');
    groupRequirement(form, 'schoolIds', role !== 'rede', 'Selecione pelo menos uma escola autorizada.');
    groupRequirement(form, 'classIds', teacher, 'Selecione pelo menos uma turma do professor.');
    for (const box of form.querySelectorAll('[name=classIds]')) required(form, 'subject-' + box.value, teacher && box.checked);
  }
}
export function enhanceForms(root = document) {
  for (const control of root.querySelectorAll('#call-lesson,#school-context,#grade-filters input,#grade-filters select,#report-filters [name=classId]')) control.required = true;
  for (const form of root.querySelectorAll('form')) syncForm(form);
  for (const control of root.querySelectorAll('input,select,textarea')) markControl(control);
  const host = document.querySelector('#main') || document.querySelector('.auth .card');
  if (!host) return;
  const hasRequired = !!host.querySelector('.required-mark');
  let hint = host.querySelector(':scope > .required-hint');
  if (!hasRequired) { hint?.remove(); return; }
  if (!hint) {
    hint = document.createElement('p'); hint.className = 'required-hint';
    hint.textContent = '* Campo obrigatório. Condições específicas aparecem ao lado do campo.';
    const heading = host.querySelector(':scope > .page-head');
    const form = host.querySelector(':scope > form');
    if (heading) heading.after(hint); else if (form) form.before(hint); else host.prepend(hint);
  }
}
document.addEventListener('change', e => {
  const form = e.target.closest('form');
  if (form) { syncForm(form); for (const control of form.querySelectorAll('input,select,textarea')) markControl(control); }
});

export {captureNavigation,wireNavigation} from './navigation.mjs';
