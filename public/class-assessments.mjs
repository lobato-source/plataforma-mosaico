// SPDX-License-Identifier: AGPL-3.0-or-later
import {initialItems, periodResult, policyFor, underRecovery} from './education-rules.mjs';
import {isGradedStage} from './school-stages.mjs';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const number = value => Number(value).toLocaleString('pt-BR', {maximumFractionDigits: 2});
const nullable = value => value == null || value === '' ? null : Number(value);
const localDate = value => value ? value.split('-').reverse().join('/') : 'sem data definida';
const displayName = person => person.socialName || person.name;
const sameContext = (record, filter) => record.classId === filter.classId &&
  record.subject === filter.subject && +record.year === +filter.year && +record.trimester === +filter.trimester;
const unique = names => [...new Set(names.filter(name => typeof name === 'string' && name.trim()))];

function input(label, name, value, type = 'text', attributes = '') {
  return '<label>' + escape(label) + '<input name="' + escape(name) + '" type="' + type +
    '" value="' + escape(value) + '" ' + attributes + '></label>';
}
function select(label, name, options, value, attributes = '') {
  return '<label>' + escape(label) + '<select name="' + name + '" ' + attributes + '>' +
    options.map(item => {
      const id = item.id ?? item;
      return '<option value="' + escape(id) + '"' + (String(id) === String(value) ? ' selected' : '') +
        '>' + escape(item.name ?? item) + '</option>';
    }).join('') + '</select></label>';
}
function textarea(label, name, value) {
  return '<label>' + escape(label) + '<textarea rows="2" maxlength="1800" name="' + name + '">' +
    escape(value) + '</textarea></label>';
}
const bounds = maximum => 'min="0" max="' + escape(maximum) + '" step="0.01"';
const normalizeDefinition = item => ({type: item.type || 'Prova escrita', specification: item.specification || '',
  unit: item.unit || '', date: item.date || '', max: +item.max});

// Older gradebooks can have different instruments per student. Keep them until the teacher applies a class plan.
export function studentInstruments(grade, plan, policy) {
  const recorded = grade?.items || [];
  const definitions = plan?.items?.length ? plan.items : recorded.length ? recorded : initialItems(policy);
  return definitions.map((item, i) => {
    const old = recorded[i];
    const definition = normalizeDefinition(item);
    const dateOverride = old?.dateOverride ?? (old?.date && (!plan || old.date !== definition.date) ? old.date : '');
    return {...definition, dateOverride, date: dateOverride || definition.date, score: old?.score ?? null, noa: old?.noa ?? null};
  });
}

export function gradePayload(filter, studentId, grade, instruments, values, manager) {
  return {classId: filter.classId, subject: filter.subject, year: +filter.year, trimester: +filter.trimester,
    studentId, revision: grade?.revision || 0,
    items: instruments.map((item, i) => {
      const dateOverride = values['individualDate' + i] || '';
      return {...normalizeDefinition(item), date: dateOverride || item.commonDate || '', dateOverride,
        score: nullable(values['score' + i]), noa: nullable(values['noa' + i])};
    }), quarterlyNoa: nullable(values.quarterlyNoa),
    consolidated: manager && values.replaceConsolidated ? null : grade?.consolidated ?? null,
    importedAbsences: grade?.importedAbsences ?? null, recoveryDate: values.recoveryDate || '',
    recoveryStrategy: values.recoveryStrategy || '', recoveryNext: values.recoveryNext || ''};
}

function planMarkup(items, types, policy) {
  return items.map((a, i) => '<fieldset data-instrument class="stack"><legend>Avaliação ' + (i + 1) +
    '</legend><div class="stack">' + select('Tipo de avaliação', 'type', unique([...types, a.type]), a.type, 'required') +
    input('Especificação do tipo', 'specification', a.specification, 'text', 'maxlength="120"') +
    input('Unidade temática ou aprendizagem avaliada', 'unit', a.unit, 'text', 'maxlength="180"') +
    input('Data da avaliação', 'date', a.date, 'date') +
    input('Pontuação máxima', 'max', a.max, 'number', 'required min="0.01" max="' +
      escape(policy.max) + '" step="0.01"') + '</div></fieldset>').join('');
}

function readPlan(form) {
  return [...form.querySelectorAll('[data-instrument]')].map(group => {
    const value = name => group.querySelector('[name="' + name + '"]').value;
    return {type: value('type'), specification: value('specification').trim(), unit: value('unit').trim(),
      date: value('date'), max: Number(value('max'))};
  });
}

function readStudent(group) {
  return Object.fromEntries([...group.querySelectorAll('input[name],textarea[name]')].map(field =>
    [field.name, field.type === 'checkbox' ? field.checked : field.value]));
}

function resultLabel(result, minimum) {
  return result == null ? 'Em aberto' : number(result) + (result < minimum ? ' · abaixo de ' + number(minimum) : '');
}

function recoveryWarnings(grade, instruments, policy) {
  const threshold = grade?.scoring?.trigger ?? policy.trigger;
  const warnings = [];
  for (const [i, item] of instruments.entries()) {
    if (underRecovery(item.score, item.max, threshold)) warnings.push('Avaliação ' + (i + 1) + ' abaixo do limiar.');
    if (underRecovery(item.noa, item.max, threshold)) warnings.push('Recuperação da avaliação ' + (i + 1) + ' abaixo do limiar.');
  }
  if (underRecovery(grade?.quarterlyNoa, grade?.scoring?.max ?? policy.max, threshold)) {
    warnings.push('Recuperação do período abaixo do limiar.');
  }
  if (underRecovery(periodResult(grade), grade?.scoring?.max ?? policy.max, threshold)) {
    warnings.push('Rendimento do período abaixo do limiar de recuperação.');
  }
  return warnings.join(' ');
}

function rowMarkup(entry, index, columns, policy, manager) {
  const {person, grade, instruments, active} = entry;
  const name = displayName(person);
  const detailId = 'grade-details-' + index;
  const result = periodResult(grade);
  const inactive = person.status === 'ativo' ? 'Histórico em outra turma' : person.status || 'Inativo';
  const scoreCells = Array.from({length: columns}, (_, i) => {
    const item = instruments[i];
    if (!item) return '<td>—</td>';
    if (!active) return '<td>' + (item.score == null ? '—' : number(item.score)) + '</td>';
    return '<td><input type="number" name="score' + i + '" aria-label="' + escape('Nota de ' + name +
      ' na avaliação ' + (i + 1) + ', máximo ' + number(item.max)) + '" value="' + escape(item.score) +
      '" ' + bounds(item.max) + '></td>';
  }).join('');
  const details = instruments.map((item, i) => {
    const title = [item.type, item.specification, item.unit].filter(Boolean).join(' · ');
    const lines = '<p class="hint">' + escape(title) + ' · ' + number(item.max) + ' pontos · ' +
      escape(item.commonDate ? 'Data da turma ' + localDate(item.commonDate) : 'Turma sem data definida') + '.</p>';
    const fields = active ? input('Data individual', 'individualDate' + i, item.dateOverride, 'date') +
      input(policy.recovery + ' da avaliação', 'noa' + i, item.noa, 'number', bounds(item.max)) :
      '<p>Data efetiva: ' + escape(localDate(item.date)) + '. ' + escape(policy.recovery) + ': ' +
        (item.noa == null ? 'em aberto' : number(item.noa)) + '.</p>';
    return '<fieldset><legend>Avaliação ' + (i + 1) + '</legend>' + lines + fields + '</fieldset>';
  }).join('');
  const cap = grade?.scoring?.max ?? policy.max;
  const consolidated = grade?.consolidated == null ? '' : '<div class="callout">Consolidado importado: ' +
    number(grade.consolidated) + (active && manager ? '<label class="row"><input type="checkbox" name="replaceConsolidated">Substituir o consolidado pelos instrumentos lançados</label>' : '') + '</div>';
  const history = grade && (grade.scoring?.mode || 'best') !== policy.recoveryMode ?
    '<p class="hint">Regra de recuperação deste lançamento: ' + ((grade.scoring?.mode || 'best') === 'best' ?
      'maior resultado.' : 'substituição a partir do percentual registrado.') + '</p>' : '';
  const tracking = active ? '<div class="form-grid">' +
    input(policy.recovery + ' do período', 'quarterlyNoa', grade?.quarterlyNoa, 'number', bounds(cap)) +
    input('Data da oferta de recuperação', 'recoveryDate', grade?.recoveryDate, 'date') +
    textarea('Estratégia ou atividade oferecida', 'recoveryStrategy', grade?.recoveryStrategy) +
    textarea('Devolutiva ou novo plano', 'recoveryNext', grade?.recoveryNext) + '</div>' :
    '<p>' + escape(policy.recovery) + ' do período: ' + (grade?.quarterlyNoa == null ? 'em aberto' : number(grade.quarterlyNoa)) +
    '. Oferta: ' + escape(localDate(grade?.recoveryDate)) + '.</p>' +
    [grade?.recoveryStrategy, grade?.recoveryNext].filter(Boolean).map(text => '<p>' + escape(text) + '</p>').join('');
  return '<tbody data-student="' + escape(person.id) + '"><tr><th scope="row">' + escape(name) +
    (!active ? '<br><span class="pill">' + escape(inactive) + '</span>' : '') + '</th>' + scoreCells +
    '<td><span data-result class="pill' + (result != null && result < policy.minimum ? ' threshold-low' : '') + '">' +
    escape(resultLabel(result, policy.minimum)) + '</span></td><td><button type="button" data-toggle-details aria-expanded="false" aria-controls="' +
    detailId + '" aria-label="' + escape('Detalhes de ' + name) + '">Detalhes</button></td></tr><tr id="' +
    detailId + '" hidden><td colspan="' + (columns + 3) + '"><div class="stack"><h3>' + escape(name) +
    '</h3>' + (active ? '<p class="hint">Use a data individual para registrar uma aplicação em outro dia. Deixe-a vazia para usar a data da turma.</p>' : '') +
    '<div class="form-grid">' + details + '</div>' + consolidated + tracking + history +
    '<p data-warnings class="threshold-low">' + escape(recoveryWarnings(grade, instruments, policy)) + '</p>' +
    (active ? '<a href="#situacao/' + escape(encodeURIComponent(person.id)) + '">Marcar estudante como cancelado</a>' : '') +
    '</div></td></tr></tbody>';
}

export function classGradeModel(state, user, manager, filter, periodsFor) {
  const groups = state.classes.filter(c => isGradedStage(c.stage) && (manager ||
    user.assignments?.some(a => a.classId === c.id)));
  if (!groups.length) return {groups};
  if (!groups.some(c => c.id === filter.classId)) {
    filter.classId = groups[0].id;
    filter.year = String(groups[0].year);
  }
  const selected = groups.find(c => c.id === filter.classId);
  const subjects = unique(manager ? [selected.subject, ...(selected.subjects || []),
    ...(state.subjects || []).filter(x => x.active).map(x => x.name)] :
    user.assignments.filter(a => a.classId === selected.id).map(a => a.subject));
  if (!subjects.includes(filter.subject)) filter.subject = subjects[0] || '';
  const periods = periodsFor(filter.year, selected.schoolId);
  if (!periods.some(p => String(p.id) === String(filter.trimester))) filter.trimester = String(periods[0]?.id || '1');
  const policy = policyFor(state, selected.schoolId, filter.year);
  const plan = (state.assessmentPlans || []).find(p => sameContext(p, filter));
  const records = new Map(state.grades.filter(g => sameContext(g, filter)).map(g => [g.studentId, g]));
  const people = state.students.filter(p => (p.classId === selected.id && p.status === 'ativo') || records.has(p.id))
    .sort((a, b) => displayName(a).localeCompare(displayName(b), 'pt-BR', {sensitivity: 'base'}));
  const entries = people.map(person => {
    const active = person.classId === selected.id && person.status === 'ativo';
    const grade = records.get(person.id);
    // Historic grades retain the instruments from their own snapshot, including the original maximum and dates.
    const applied = active ? plan : null;
    const instruments = studentInstruments(grade, applied, policy).map((item, i) => ({
      ...item, commonDate: applied?.items[i]?.date ?? (grade?.items[i]?.dateOverride ? '' : grade?.items[i]?.date || '')
    }));
    return {person, grade, active, instruments};
  });
  const definitions = (plan?.items || initialItems(policy)).map(normalizeDefinition);
  return {groups, selected, subjects, periods, policy, plan, definitions, entries};
}

function renderTable(entries, definitions, policy, manager, plan) {
  if (!entries.length) return '<p class="empty">Esta turma ainda não tem estudantes para o lançamento.</p>';
  const columns = Math.max(definitions.length, ...entries.map(entry => entry.instruments.length));
  const headings = Array.from({length: columns}, (_, i) => {
    const item = plan?.items[i];
    const description = item ? [item.type, item.specification, number(item.max) + ' pts', item.date && localDate(item.date)].filter(Boolean).join(' · ') : '';
    return '<th scope="col">Avaliação ' + (i + 1) + (description ? '<br><small>' + escape(description) + '</small>' : '') + '</th>';
  }).join('');
  return '<div class="table-wrap" role="region" aria-label="Quadro de notas com rolagem horizontal" tabindex="0"><table>' +
    '<caption class="sr-only">Notas por estudante e por avaliação</caption><thead><tr><th scope="col">Estudante</th>' +
    headings + '<th scope="col">Período</th><th scope="col">Datas e recuperação</th></tr></thead>' +
    entries.map((entry, i) => rowMarkup(entry, i, columns, policy, manager)).join('') + '</table></div>';
}

function capturePlan(form) {
  return [...form.querySelectorAll('[data-instrument]')].map(group =>
    Object.fromEntries([...group.querySelectorAll('[name]')].map(field => [field.name, field.value])));
}
function restorePlan(form, items) {
  [...form.querySelectorAll('[data-instrument]')].forEach((group, i) => {
    for (const field of group.querySelectorAll('[name]')) if (items[i]?.[field.name] !== undefined) field.value = items[i][field.name];
  });
}
function showDetails(group, open) {
  group.querySelector('[data-toggle-details]').setAttribute('aria-expanded', String(open));
  group.querySelector('tr[id]').hidden = !open;
}

export function renderClassAssessments(ui, retainedPlan = null) {
  const filter = ui.filter, manager = ui.management();
  const model = classGradeModel(ui.state(), ui.user(), manager, filter, ui.periodOptions);
  const {groups, subjects, selected, periods, definitions, policy, plan, entries} = model;
  if (!groups.length) return ui.layout(ui.head('Lançamentos e notas', 'Vincule uma turma do ensino fundamental ou médio para lançar notas.') +
    '<a class="button" href="#care">Acompanhamento da educação infantil</a>', 'grades');
  const filters = select('Turma', 'classId', groups, selected.id) + select('Disciplina', 'subject', subjects, filter.subject) +
    select('Período letivo', 'trimester', periods, filter.trimester) +
    input('Ano', 'year', filter.year, 'number', 'required min="2000" max="2100"');
  const key = {classId: filter.classId, subject: filter.subject, year: +filter.year, trimester: +filter.trimester};
  const hasLegacy = !plan && entries.some(e => e.active && e.grade?.items?.length);
  const header = ui.head('Lançamentos e notas', selected.name + ' · ' + filter.subject + ' · ' +
    (periods.find(p => String(p.id) === String(filter.trimester))?.name || '') + ' · ' + filter.year);
  const planContent = '<form id="class-assessment-plan" data-module="true" data-dirty="true" class="card stack">' +
    '<h2>Avaliações da turma</h2><details' + (!plan || retainedPlan ? ' open' : '') +
    '><summary>' + (plan ? 'Editar os instrumentos da turma' : 'Definir os instrumentos da turma') +
    '</summary><p class="hint">Defina as ' + policy.items + ' avaliações uma vez para esta turma, disciplina e período. ' +
    'As pontuações máximas devem somar ' + number(policy.max) + ' pontos.</p>' +
    (hasLegacy ? '<p class="callout info">Há avaliações individuais de versões anteriores. Confira os instrumentos antes de aplicar as definições comuns. As notas e datas individuais serão preservadas.</p>' : '') +
    '<div class="grid three">' + planMarkup(definitions, ui.evaluationTypes, policy) + '</div><div class="row between">' +
    '<span data-plan-sum class="hint"></span><button type="submit" class="primary">Aplicar avaliações à turma</button></div></details></form>';
  const activeCount = entries.filter(e => e.active).length;
  const book = '<form id="class-gradebook" data-module="true" data-dirty="true" class="card stack"><div class="row between">' +
    '<h2>Notas da turma</h2><span class="pill">' + activeCount + (activeCount === 1 ? ' estudante ativo' : ' estudantes ativos') + '</span></div>' +
    '<p class="hint">Lance as notas na linha de cada estudante. Em Detalhes, ajuste a data, registre a recuperação ou acesse a situação da matrícula.</p>' +
    '<div class="callout info">' + escape(policy.recovery) + ' · limiar de ' + number(policy.trigger) + '%. ' +
    (policy.recoveryMode === 'best' ? 'Prevalece o maior resultado.' : 'Ao alcançar o percentual configurado, a recuperação substitui o resultado correspondente.') +
    '</div>' + renderTable(entries, definitions, policy, manager, plan) + (activeCount ? '<div class="row between">' +
      '<span data-pending role="status" class="hint"></span><button type="submit" class="primary">Salvar notas da turma</button></div>' : '') + '</form>';
  ui.layout(header + '<div class="toolbar" id="grade-filters">' + filters + '</div>' +
    '<div class="actions"><a href="#indicators">Consultar consolidado e frequência</a><a href="#makeups">Registrar segunda chamada</a></div>' +
    ui.exports('grades', key) + '<div class="stack" id="class-assessments">' + planContent + book + '</div>', 'grades');

  const root = document.getElementById('class-assessments');
  const controls = document.getElementById('grade-filters');
  const planForm = root.querySelector('#class-assessment-plan');
  const bookForm = root.querySelector('#class-gradebook');
  const pending = root.querySelector('[data-pending]');
  const originalPlan = JSON.stringify(capturePlan(planForm));
  const expectedPlanRevision = retainedPlan?.revision ?? plan?.revision ?? 0;
  if (retainedPlan) restorePlan(planForm, retainedPlan.items);
  const changed = new Set(), byId = new Map(entries.map(e => [e.person.id, e]));
  const rows = new Map([...bookForm.querySelectorAll('tbody[data-student]')].map(row => [row.dataset.student, row]));
  const originalRows = new Map([...rows].map(([id, row]) => [id, JSON.stringify(readStudent(row))]));
  const planChanged = () => originalPlan !== JSON.stringify(capturePlan(planForm));
  let busy = false;
  function sync() {
    const total = readPlan(planForm).reduce((sum, a) => sum + Math.round(a.max * 100), 0) / 100;
    const sumLabel = planForm.querySelector('[data-plan-sum]');
    sumLabel.textContent = 'Total das avaliações: ' + number(total) + ' de ' + number(policy.max) + ' pontos.';
    sumLabel.classList.toggle('threshold-low', total !== +policy.max);
    if (pending) pending.textContent = changed.size === 0 ? 'Todas as notas exibidas estão salvas.' :
      changed.size === 1 ? '1 estudante com alterações para salvar.' : changed.size + ' estudantes com alterações para salvar.';
    ui.setDirty(changed.size > 0 || planChanged());
  }
  function updateRow(row) {
    const id = row.dataset.student, entry = byId.get(id);
    if (!entry?.active) return;
    const values = readStudent(row);
    if (JSON.stringify(values) !== originalRows.get(id)) changed.add(id);
    else changed.delete(id);
    const preview = {...gradePayload(key, id, entry.grade, entry.instruments, values, manager),
      scoring: entry.grade?.scoring || {max: policy.max, mode: policy.recoveryMode, trigger: policy.trigger}};
    const result = periodResult(preview), tag = row.querySelector('[data-result]');
    tag.textContent = resultLabel(result, policy.minimum);
    tag.classList.toggle('threshold-low', result != null && result < policy.minimum);
    row.querySelector('[data-warnings]').textContent = recoveryWarnings(preview, preview.items, policy);
  }
  function handleEdit(event) {
    const row = event.target.closest('tbody[data-student]');
    if (row) updateRow(row);
    // app.mjs also listens on document. Let its generic draft handling run first.
    queueMicrotask(sync);
  }
  root.addEventListener('input', handleEdit);
  root.addEventListener('change', handleEdit);
  bookForm.addEventListener('click', event => {
    const toggle = event.target.closest('[data-toggle-details]');
    if (toggle) showDetails(toggle.closest('tbody'), toggle.getAttribute('aria-expanded') === 'false');
  });
  bookForm.addEventListener('invalid', event => {
    const row = event.target.closest('tr[id]');
    if (row?.hidden) showDetails(row.closest('tbody'), true);
  }, true);

  controls.addEventListener('change', event => {
    const field = event.target;
    if (!field.name) return;
    if (!field.reportValidity()) {field.value = filter[field.name]; return;}
    if ((changed.size || planChanged()) && !window.confirm('Descartar as alterações desta turma e trocar o filtro?')) {
      field.value = filter[field.name]; return;
    }
    ui.setDirty(false);
    filter[field.name] = field.value;
    if (field.name === 'classId') filter.year = String(groups.find(group => group.id === filter.classId).year);
    renderClassAssessments(ui);
  });

  async function save(event) {
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;
    const savingPlan = event.currentTarget === planForm;
    const planItems = savingPlan ? readPlan(planForm) : null;
    if (savingPlan && changed.size) {
      ui.say('Há notas em edição. Use “Salvar notas da turma” primeiro. As definições em edição serão mantidas.', true);
      bookForm.querySelector('[type="submit"]')?.focus(); return;
    }
    if (savingPlan && planItems.reduce((sum, a) => sum + Math.round(a.max * 100), 0) !== Math.round(policy.max * 100)) {
      ui.say('A soma das pontuações máximas deve ser ' + number(policy.max) + '.', true);
      planForm.querySelector('[name="max"]').focus(); return;
    }
    if (savingPlan && hasLegacy && !window.confirm('Aplicar estes tipos, unidades, datas e máximos aos estudantes ativos desta turma? Notas e datas individuais serão preservadas.')) return;
    if (!savingPlan && !changed.size) {ui.say('Nenhuma nota foi alterada.'); return;}
    const drafts = !savingPlan && planChanged() ? {items: capturePlan(planForm), revision: expectedPlanRevision} : null;
    // Once the write starts, keep its filter and form values together until the response arrives.
    busy = true; root.inert = true; controls.inert = true; root.setAttribute('aria-busy', 'true');
    let committed = false;
    try {
      if (savingPlan) {
        await ui.api('assessment-plan', {...key, revision: expectedPlanRevision, items: planItems});
      } else {
        const gradeRows = [...changed].map(id => {
          const entry = byId.get(id);
          return gradePayload(key, id, entry.grade, entry.instruments, readStudent(rows.get(id)), manager);
        });
        await ui.api('grades/batch', {...key, planRevision: plan?.revision ?? 0, rows: gradeRows});
      }
      committed = true;
      await ui.reload(() => root.isConnected);
      if (!root.isConnected) return;
      ui.setDirty(Boolean(drafts));
      renderClassAssessments(ui, drafts);
      ui.say(savingPlan ? 'Avaliações aplicadas à turma.' :
        'Notas da turma salvas.' + (drafts ? ' As definições em edição continuam disponíveis.' : ''));
    } catch (error) {
      if (root.isConnected) ui.say(committed ?
        'Os dados foram gravados. Recarregue a página para conferir a versão atual antes de enviar outro lançamento.' : error.message, true);
    } finally {
      busy = false; root.inert = false; controls.inert = false; root.removeAttribute('aria-busy');
    }
  }
  planForm.addEventListener('submit', save);
  bookForm.addEventListener('submit', save);
  sync();
}
