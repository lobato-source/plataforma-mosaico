// SPDX-License-Identifier: AGPL-3.0-or-later
import {assert, checksum, text} from './domain.mjs';
import {isManager, norm, requireSchool} from './institution.mjs';
import {institution, roster} from './school.mjs';
import {validStageLevel} from '../public/school-stages.mjs';
import {managementForNetwork} from '../public/work-areas.mjs';

const schoolKey = value => norm(value).replace(/\s+/g, ' ');
const statuses = new Set(['ativo', 'cancelado', 'transferido']);

function authorisedNetwork(state, user, networkId) {
 assert(isManager(user), 'O cadastro escolar exige acesso de administração ou gestão documental.', 403);
 const network = state.networks.find(item => item.id === networkId);
 assert(network, 'Escolha a rede que receberá a escola.');
 if (user.role === 'gestao') {
  assert(state.schools.some(s => s.networkId === networkId && user.schoolIds?.includes(s.id)) &&
   managementForNetwork(network, user.function)?.domains.includes('documental'),
   'Você precisa de um vínculo com gestão documental nesta rede.', 403);
 }
 return network;
}

export function packageTargets(state, user, {networkId, schoolId}) {
 authorisedNetwork(state, user, networkId);
 requireSchool(state, user, schoolId, true);
 assert(state.schools.some(s => s.id === schoolId && s.networkId === networkId), 'A escola deve pertencer à rede escolhida.');
 return state.classes.filter(c => c.schoolId === schoolId).map(({id, name, year, active}) => ({id, name, year, active}));
}

function chooseSchool(state, user, input, sourceName) {
 const network = authorisedNetwork(state, user, input.networkId);
 if (input.schoolId) {
  requireSchool(state, user, input.schoolId, true);
  const school = state.schools.find(s => s.id === input.schoolId && s.networkId === network.id);
  assert(school, 'A escola deve pertencer à rede escolhida.');
  return school;
 }
 assert(user.role === 'admin', 'Para criar uma escola, entre como administrador. A gestão pode escolher uma escola existente.', 403);
 const same = state.schools.filter(s => s.networkId === network.id && schoolKey(s.name) === schoolKey(sourceName));
 assert(same.length <= 1, 'Há mais de uma escola com esse nome nesta rede. Escolha a escola pelo cadastro.');
 return same[0] || null;
}

function packageGroups(source, options, classes) {
 assert(Array.isArray(source.classes) && source.classes.length > 0 && source.classes.length <= 100,
  'O arquivo deve conter entre uma e cem turmas.');
 assert(options == null || Array.isArray(options) && options.length === source.classes.length, 'Revise o destino de cada turma.');
 const used = new Set();
 return source.classes.map((sourceClass, index) => {
  const option = options?.[index] ?? {};
  assert(sourceClass && typeof sourceClass === 'object' && option && typeof option === 'object', 'Turma inválida no arquivo.');
  const name = text(sourceClass.name, 'Nome da turma', 120, true);
  const year = Number(option.year ?? sourceClass.year);
  assert(Number.isInteger(year) && year >= 2000 && year <= 2100, 'O ano letivo deve estar entre 2000 e 2100.');
  const stage = sourceClass.stage ?? 'regular';
  const gradeLevel = sourceClass.gradeLevel ?? null;
  assert(validStageLevel(stage, gradeLevel), 'A série indicada no pacote é incompatível com a etapa.');
  assert(Array.isArray(sourceClass.students), 'Lista de estudantes inválida.');
  const matches = classes.filter(c => schoolKey(c.name) === schoolKey(name) && c.year === year);
  if (!option.classId) assert(matches.length <= 1, 'Há turmas homônimas neste ano. Escolha um cadastro de destino.');
  const existing = option.classId ? classes.find(c => c.id === option.classId) : matches[0];
  assert(!option.classId || existing, 'A turma de destino deve pertencer à escola selecionada.');
  assert(!existing || existing.active !== false, 'Uma turma de destino está arquivada. Escolha uma turma ativa ou edite o cadastro.');
  const key = existing ? 'id:' + existing.id : JSON.stringify([schoolKey(name), year]);
  assert(!used.has(key), 'Cada lista de origem precisa de uma turma de destino distinta.');
  used.add(key);
  return {name, year, stage, gradeLevel, existing, source: sourceClass.students, additions: [], kept: 0};
 });
}

function readPerson(entry, registrations) {
 assert(entry && typeof entry === 'object', 'Há um estudante inválido no pacote.');
 const name = text(entry.name, 'Nome do estudante', 180, true);
 const registration = text(entry.registration, 'Matrícula em texto', 80, true);
 const status = entry.status ?? 'ativo';
 assert(statuses.has(status), 'Confira a situação do estudante no pacote.');
 assert(!registrations.has(registration), 'Uma matrícula aparece mais de uma vez no pacote. Registre as alternativas como pendência.');
 registrations.add(registration);
 return {name, registration, status};
}

export function mergeRosterPackage(state, user, input, commit = false) {
 const source = input?.package;
 assert(source?.format === 'mosaico-turmas' && source.schema === 1, 'Selecione um pacote de cadastros Mosaico (.mosaico-turmas.json).');
 const sourceName = text(source.school?.name, 'Escola de origem', 180, true);
 const school = chooseSchool(state, user, input, sourceName);
 const groups = packageGroups(source, input.classOptions, school ? state.classes.filter(c => c.schoolId === school.id) : []);
 const records = school ? state.students.filter(p => p.schoolId === school.id) : [];
 const byRegistration = new Map();
 const byName = new Map();
 for (const record of records) {
  if (record.registration) {
   const matches = byRegistration.get(record.registration) || [];
   matches.push(record);
   byRegistration.set(record.registration, matches);
  }
  const normalized = schoolKey(record.name);
  const matches = byName.get(normalized) || [];
  matches.push(record);
  byName.set(normalized, matches);
 }
 const registrations = new Set(), conflicts = [], deferred = [];
 function assess(person, index) {
  const group = groups[index];
  const matches = byRegistration.get(person.registration) || [];
  let reason;
  if (matches.length > 1) reason = 'Matrícula repetida na escola de destino.';
  else if (matches.length) {
   const prior = matches[0];
   if (schoolKey(prior.name) !== schoolKey(person.name)) reason = 'A matrícula pertence a um nome diferente na escola.';
   else if (prior.classId !== group.existing?.id) reason = 'A matrícula já está vinculada a outra turma na escola.';
   else group.kept++;
  } else if (byName.has(schoolKey(person.name))) reason = 'O nome já está na escola com matrícula diferente ou em branco. Confira o cadastro.';
  else group.additions.push(person);
  if (reason) conflicts.push({name: person.name, registration: person.registration, className: group.name, reason});
 }
 const pending = source.pending ?? [];
 assert(Array.isArray(pending) && pending.length + groups.reduce((sum, g) => sum + g.source.length, 0) <= 5000,
  'O pacote admite até cinco mil matrículas.');
 const choices = input.resolutions ?? [];
 assert(Array.isArray(choices) && choices.length <= pending.length, 'Revise as escolhas para as matrículas pendentes.');
 for (const [i, group] of groups.entries()) {
  for (const entry of group.source) assess(readPerson(entry, registrations), i);
 }
 for (const [i, entry] of pending.entries()) {
  const person = readPerson(entry, registrations);
  const candidates = entry.classIndexes;
  assert(Array.isArray(candidates) && candidates.length >= 2 && new Set(candidates).size === candidates.length &&
   candidates.every(c => Number.isInteger(c) && c >= 0 && c < groups.length), 'Turmas alternativas inválidas no pacote.');
  const chosen = choices[i];
  if (chosen == null || chosen === '') {
   const current = byRegistration.get(person.registration) || [];
   const established = current.length === 1 && schoolKey(current[0].name) === schoolKey(person.name)
    ? candidates.find(c => groups[c].existing?.id === current[0].classId) : undefined;
   if (established !== undefined) groups[established].kept++;
   else deferred.push(i);
  } else {
   assert(Number.isInteger(chosen) && candidates.includes(chosen), 'A turma deve ser uma das alternativas da matrícula.');
   assess(person, chosen);
  }
 }
 const classList = groups.map(g => ({
  sourceName: g.name, name: g.existing?.name ?? g.name, year: g.existing?.year ?? g.year, classId: g.existing?.id ?? '',
  stage: g.existing?.stage || (g.existing ? 'regular' : g.stage),
  gradeLevel: g.existing ? (g.existing.gradeLevel ?? null) : g.gradeLevel,
  sourceStage: g.stage, sourceGradeLevel: g.gradeLevel, newClass: !g.existing,
  added: g.additions.length, kept: g.kept
 }));
 const result = {schoolName: school?.name ?? sourceName, schoolId: school?.id ?? '', classes: classList, conflicts, deferred,
  added: classList.reduce((n, g) => n + g.added, 0), kept: classList.reduce((n, g) => n + g.kept, 0)};
 assert(state.students.length + result.added <= 50000, 'Esta carga excede a capacidade de estudantes da instalação.');
 assert(state.classes.length + groups.filter(g => !g.existing).length <= 50000, 'Esta carga excede a capacidade de turmas da instalação.');
 const fingerprint = checksum([source, input.networkId, input.schoolId ?? '', input.classOptions ?? [], choices, result]);
 if (!commit) return {...result, fingerprint};
 assert(input.fingerprint === fingerprint, 'Os dados ou destinos mudaram. Confira a prévia novamente.', 409);
 assert(!conflicts.length, 'Resolva os conflitos apresentados antes de gravar.', 409);
 const destination = school || institution(state, user, {kind: 'school', networkId: input.networkId, name: sourceName});
 result.schoolId = destination.id;
 for (const [i, group] of groups.entries()) {
  const target = group.existing || roster(state, user, {kind: 'class', schoolId: destination.id, name: group.name, year: group.year,
   stage: group.stage, gradeLevel: group.gradeLevel, subject: 'A definir'});
  result.classes[i].classId = target.id;
  for (const person of group.additions) roster(state, user, {kind: 'student', schoolId: destination.id, classId: target.id, ...person});
 }
 return result;
}
