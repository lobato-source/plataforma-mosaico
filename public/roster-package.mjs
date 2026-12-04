// SPDX-License-Identifier: AGPL-3.0-or-later
import {managementForNetwork} from './work-areas.mjs';
import {schoolLevelLabel} from './school-stages.mjs';

const key = value => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().replace(/\s+/g,' ').toLowerCase();
const newSchool = '__new_school__';
function addOption(select, label, value = '') {
 select.add(new Option(label, value));
}
function clearSelect(select, label) {
 select.replaceChildren();
 addOption(select, label);
}

export function schoolPackageScreen({ctx, layout, head, esc}) {
 const {data, state} = ctx.get();
 let availableSchools = state.schools;
 const networks = state.networks.filter(network => data.user.role === 'admin' ||
  data.user.role === 'gestao' && managementForNetwork(network, data.user.function)?.domains.includes('documental'));
 const heading = head('Carregar cadastros de uma escola', 'Inclua turmas e matrículas de um pacote Mosaico na escola escolhida. O resumo mostra o que será gravado.');
 if (!networks.length) return layout(heading + '<p class="card">Entre com um perfil de administração ou gestão documental para carregar cadastros.</p>', 'classes');
 layout(heading + `<section class="card stack" id="school-package">
  <label>Pacote de cadastros<input type="file" id="rp-file" accept=".mosaico-turmas.json,.json,application/json"></label>
  <div id="rp-origin" role="status"></div>
  <fieldset id="rp-controls" class="stack" hidden><legend>Destino da carga</legend>
   <div class="form-grid"><label>Rede da instalação<select id="rp-network" required></select></label>
   <label>Escola de destino<select id="rp-school" required></select></label></div>
   <div id="rp-groups"></div><div id="rp-pending"></div>
   <div class="actions end"><button type="button" id="rp-check">Conferir cadastros</button></div>
  </fieldset><div id="rp-summary" aria-live="polite"></div>
 </section>`, 'classes');
 const panel = document.getElementById('school-package');
 const el = id => panel.querySelector('#rp-' + id);
 const file = el('file'), controls = el('controls'), network = el('network'), school = el('school');
 let source, fingerprint, revision = 0, targets = [], loadNumber = 0, busy = false, loadingTargets = false;
 clearSelect(network, 'Escolha a rede');
 for (const n of networks) addOption(network, n.name, n.id);
 clearSelect(school, 'Escolha a rede primeiro');

 function message(error) {
  if (panel.isConnected) el('summary').textContent = error?.message || 'Não foi possível concluir a operação.';
 }
 function invalidate() {
  fingerprint = null;
  revision++;
  el('summary').replaceChildren();
 }
 function renderGroups() {
  const body = el('groups');
  if (!school.value || !source || loadingTargets) { body.replaceChildren(); return; }
  const classOptions = targets.filter(c => c.active !== false).map(c => `<option value="${esc(c.id)}">${esc(c.name)} · ${esc(c.year)}</option>`).join('');
  body.innerHTML = `<h2>Turmas do pacote</h2><p class="muted">Confira o ano letivo. Uma turma ativa com o mesmo nome e ano será reaproveitada. Para vincular uma turma com outro nome, escolha-a na lista.</p>
   <div class="table-wrap"><table><thead><tr><th>Turma de origem</th><th>Etapa e série no arquivo</th><th>Ano letivo</th><th>Cadastro de destino</th></tr></thead>
   <tbody>${source.classes.map((g, i) => `<tr><th scope="row">${esc(g.name)}</th><td>${esc(schoolLevelLabel(g.stage,g.gradeLevel))}</td><td><input type="number" min="2000" max="2100" step="1" required data-year="${i}" aria-label="Ano letivo da turma ${esc(g.name)}" value="${esc(g.year)}"></td><td><select data-group="${i}" aria-label="Destino da turma ${esc(g.name)}"><option value="">Pelo nome e ano</option>${classOptions}</select></td></tr>`).join('')}</tbody></table></div>`;
 }
 function renderPending() {
  const box = el('pending');
  const pending = source?.pending || [];
  if (!school.value || !pending.length || loadingTargets) { box.replaceChildren(); return; }
  function classStatus(c) {
   const current = schoolLevelLabel(c.stage, c.gradeLevel);
   const provided = schoolLevelLabel(c.sourceStage, c.sourceGradeLevel);
   if (!c.newClass && current !== provided) {
    return esc(current) + '<br><small>O arquivo indica ' + esc(provided) + '. Confira a etapa em Editar turma.</small>';
   }
   return esc(current);
  }
  box.innerHTML = `<h2>Matrículas em mais de uma turma</h2><p class="muted">Selecione a turma atual se já a confirmou. Você pode gravar os demais cadastros agora e reabrir este mesmo arquivo depois.</p>
   <div class="table-wrap"><table><thead><tr><th>Nome no arquivo</th><th>Matrícula</th><th>Turma confirmada</th></tr></thead><tbody>${pending.map((p,i) => `<tr><td>${esc(p.name)}</td><td>${esc(p.registration)}</td><td><select data-resolution="${i}" aria-label="Turma confirmada de ${esc(p.name)}"><option value="">Decidir depois</option>${p.classIndexes.map(j => `<option value="${j}">${esc(source.classes[j].name)}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>`;
 }
 function updateSchools(preferredSchoolId, restore) {
  invalidate();
  ++loadNumber;
  targets = [];
  loadingTargets = false;
  clearSelect(school, network.value ? 'Escolha a escola' : 'Escolha a rede primeiro');
  if (network.value && source) {
   const schools = availableSchools.filter(s => s.networkId === network.value);
   for (const s of schools) {
    const sameName = schools.filter(candidate => key(candidate.name) === key(s.name));
    const detail = [s.city, s.inep && 'INEP ' + s.inep, sameName.length > 1 && 'Cadastro ' + s.id].filter(Boolean).join(' · ');
    addOption(school, s.name + (detail ? ' · ' + detail : ''), s.id);
   }
   const match = schools.filter(s => key(s.name) === key(source.school.name));
   if (data.user.role === 'admin' && !match.length) addOption(school, 'Criar ' + source.school.name, newSchool);
   if (schools.some(s => s.id === preferredSchoolId)) school.value = preferredSchoolId;
   else if (match.length === 1) school.value = match[0].id;
  }
  return updateTargets(restore);
 }
 async function updateTargets(restore) {
  invalidate();
  const turn = ++loadNumber;
  targets = [];
  loadingTargets = Boolean(school.value && school.value !== newSchool);
  renderGroups(); renderPending();
  el('check').disabled = !school.value || loadingTargets;
  try {
   if (loadingTargets) {
    const list = await ctx.api('roster-package/targets', {networkId: network.value, schoolId: school.value});
    if (!panel.isConnected || turn !== loadNumber) return;
    targets = list;
   }
   if (turn !== loadNumber) return;
   loadingTargets = false;
   renderGroups(); renderPending();
   if (restore?.groups) {
    for (const [i, group] of restore.groups.entries()) {
     const field = panel.querySelector('[data-group="' + i + '"]'), year = panel.querySelector('[data-year="' + i + '"]');
     field.value = group.classId; year.value = group.year; year.disabled = Boolean(field.value);
    }
    restore.resolutions.forEach((value, i) => {
     const field = panel.querySelector('[data-resolution="' + i + '"]');
     if (field && value != null) field.value = String(value);
    });
   }
   el('check').disabled = !school.value;
  } catch (error) { if (turn === loadNumber) message(error); }
 }
 file.onchange = async () => {
  invalidate();
  source = null; controls.hidden = true; el('origin').textContent = '';
  const uploaded = file.files?.[0], turn = ++loadNumber;
  if (!uploaded) return;
  try {
   if (uploaded.size > 8 * 1024 * 1024) throw Error('Escolha um pacote de até 8 MB.');
   let content;
   try { content = JSON.parse((await uploaded.text()).replace(/^\uFEFF/, '')); }
   catch { throw Error('O arquivo não contém um pacote JSON legível.'); }
   if (!panel.isConnected || turn !== loadNumber) return;
   const pending = content?.pending ?? [];
   if (content?.format !== 'mosaico-turmas' || content.schema !== 1 || typeof content.school?.name !== 'string' ||
    !Array.isArray(content.classes) || !content.classes.length || content.classes.length > 100 ||
    !content.classes.every(g => typeof g?.name === 'string' && Array.isArray(g.students)) ||
    !Array.isArray(pending) || !pending.every(p => Array.isArray(p?.classIndexes) && p.classIndexes.every(i => Number.isInteger(i) && content.classes[i])))
    throw Error('Selecione um arquivo .mosaico-turmas.json com escola e listas de turmas.');
   const count = content.classes.reduce((n, g) => n + g.students.length, pending.length);
   if (count > 5000) throw Error('Um pacote pode ter até cinco mil matrículas.');
   source = content;
   el('origin').textContent = `${source.school.name} · ${source.classes.length} turma(s) · ${count} matrícula(s)`;
   controls.hidden = false;
   network.value = networks.length === 1 ? networks[0].id : '';
   updateSchools();
  } catch (error) { if (turn === loadNumber) message(error); }
 };
 network.onchange = updateSchools;
 school.onchange = updateTargets;
 controls.addEventListener('input', event => {
  if (event.target.matches('[data-year], [data-group], [data-resolution]')) invalidate();
  if (event.target.matches('[data-group]')) {
   const yearField = panel.querySelector('[data-year="' + event.target.dataset.group + '"]');
   const existing = targets.find(c => c.id === event.target.value);
   yearField.disabled = Boolean(existing);
   yearField.value = existing ? existing.year : source.classes[Number(event.target.dataset.group)].year;
  }
 });
 function payload() {
  if (!network.value || !school.value || loadingTargets) throw Error('Escolha a rede e a escola de destino.');
  const years = [...panel.querySelectorAll('[data-year]')];
  const classFields = [...panel.querySelectorAll('[data-group]')];
  if (!years.every(field => field.reportValidity())) throw Error('Confira o ano letivo de cada turma.');
  return {package: source, networkId: network.value, schoolId: school.value === newSchool ? '' : school.value,
   classOptions: years.map((field, i) => ({year: Number(field.value), classId: classFields[i].value})),
   resolutions: [...panel.querySelectorAll('[data-resolution]')].map(field => field.value === '' ? null : Number(field.value))};
 }
 function showResult(result, saved, resolutions) {
  const box = el('summary');
  const deferred = result.deferred.length;
  const summary = saved ? `${result.added} matrícula(s) incluída(s), ${result.kept} já cadastrada(s) e ${deferred} adiada(s).` :
   `${result.added} matrícula(s) a incluir, ${result.kept} já cadastrada(s), ${deferred} adiada(s) e ${result.conflicts.length} conflito(s).`;
  const conflicts = result.conflicts.length ? `<h3>Cadastros que exigem conferência</h3><ul>${result.conflicts.map(c =>
   `<li>${esc(c.name)} · ${esc(c.registration)} · ${esc(c.className)} — ${esc(c.reason)}</li>`).join('')}</ul><button id="rp-open" type="button">Conferir a escola de destino em Turmas e estudantes</button>` : '';
  function classStatus(c) {
   const current = schoolLevelLabel(c.stage, c.gradeLevel);
   const provided = schoolLevelLabel(c.sourceStage, c.sourceGradeLevel);
   if (!c.newClass && current !== provided) {
    return esc(current) + '<br><small>O arquivo indica ' + esc(provided) + '. Confira a etapa em Editar turma.</small>';
   }
   return esc(current);
  }
  box.innerHTML = `<h2>${saved ? 'Cadastros conferidos e gravados' : 'Conferência da carga'}</h2><p><strong>${esc(result.schoolName)}</strong> · ${esc(network.selectedOptions[0].text)}</p><p>${summary}</p>
   <div class="table-wrap"><table><thead><tr><th>Turma de destino</th><th>Etapa e série do cadastro</th><th>Ano</th><th>${saved ? 'Incluídas' : 'A incluir'}</th><th>Já cadastradas</th></tr></thead><tbody>${result.classes.map(c => `<tr><th scope="row">${esc(c.name)}<br><small>${c.newClass ? (saved ? 'Turma criada' : 'Turma a criar') : 'Turma existente'}</small></th><td>${classStatus(c)}</td><td>${esc(c.year)}</td><td>${c.added}</td><td>${c.kept}</td></tr>`).join('')}</tbody></table></div>
   ${deferred ? '<p>As matrículas adiadas ficam disponíveis neste arquivo para uma nova conferência.</p>' : ''}${conflicts}
   <div class="actions end">${saved && deferred ? '<button id="rp-review" type="button">Resolver matrículas adiadas</button>' : ''}${saved ? '<button id="rp-open" type="button">Abrir turmas e editar estudantes</button>' : (!result.conflicts.length ? '<button class="primary" id="rp-save" type="button">Confirmar e gravar cadastros</button>' : '')}</div>`;
  if (el('review')) el('review').onclick = () => {
   controls.hidden = false;
   void updateSchools(result.schoolId, {groups: result.classes, resolutions});
  };
  if (el('open')) {
   el('open').onclick = async () => {
    try { await ctx.api('context', {schoolId: result.schoolId}); await ctx.reload(); location.hash = '#classes'; }
    catch (error) { message(error); }
   };
  } else if (el('save')) el('save').onclick = () => void run(true);
 }
 async function run(commit) {
  if (busy) return;
  const current = revision;
  try {
   const body = payload();
   if (commit && !fingerprint) throw Error('Confira novamente os cadastros antes de gravar.');
   busy = true;
   controls.disabled = true; file.disabled = true;
   if (el('save')) el('save').disabled = true;
   const result = await ctx.api('roster-package/' + (commit ? 'commit' : 'preview'), commit ? {...body, fingerprint} : body);
   if (!panel.isConnected || revision !== current) return;
   fingerprint = result.fingerprint || null;
   if (commit) {
    controls.hidden = true;
    file.value = '';
    if (!availableSchools.some(s => s.id === result.schoolId)) {
     availableSchools = [...availableSchools, {id: result.schoolId, networkId: body.networkId, name: result.schoolName}];
    }
   }
   showResult(result, commit, body.resolutions);
  } catch (error) { if (panel.isConnected && revision === current) { fingerprint = null; message(error); } }
  finally { busy = false; controls.disabled = false; file.disabled = false; }
 }
 el('check').onclick = () => void run(false);
}
