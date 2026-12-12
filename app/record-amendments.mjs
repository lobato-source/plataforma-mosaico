// SPDX-License-Identifier: AGPL-3.0-or-later
import {assert, id, now, text} from './domain.mjs';
import {recordAudit, requireClass} from './institution.mjs';
import {amendmentType, mayAmend} from '../public/record-editing.mjs';

const collections = new Set(['reports', 'councils', 'studyPlans', 'secondCalls', 'careRecords', 'incidents']);

export function appendAmendment(state, actor, input) {
 assert(collections.has(input.kind), 'Tipo de registro inválido.');
 const record = state[input.kind].find(row => row.id === input.id);
 assert(record, 'Registro não encontrado.', 404);
 if(record.studentId)assert(!state.students.some(p=>p.id===record.studentId&&p.status==='cancelado'),'A matrícula está cancelada.');
 const incident = input.kind === 'incidents';
 const lesson = incident ? state.lessons.find(item => item.id === record.lessonId) : null;
 const classId = incident ? lesson?.classId : record.classId;
 const subject = incident ? lesson?.subject : ['studyPlans','secondCalls'].includes(input.kind) ? record.subject : undefined;
 const group = requireClass(state, actor, classId, subject);
 assert(group.schoolId === input.schoolId && (incident || record.schoolId === group.schoolId), 'Escolha a escola do registro.', 403);
 assert(amendmentType(input.kind, record), 'Este registro permite edição no formulário de origem.');
 assert(mayAmend(input.kind, record, actor), 'Este registro está fora da sua atuação.', 403);
 const amendments = record.amendments || [];
 assert(input.revision === record.revision && input.amendmentCount === amendments.length, 'O registro ou seus adendos mudaram. Atualize antes de salvar.', 409);
 assert(amendments.length < 200, 'Limite de adendos deste registro atingido.');
 const note = text(input.note, 'Texto da retificação', 2400, true);
 const amendment = {id:id(), at:now(), authorId:actor.id, author:actor.name, role:actor.function || actor.role, note, originalRevision:record.revision};
 record.amendments = [...amendments, amendment];
 recordAudit(state, actor, 'Retificação por adendo · ' + amendmentType(input.kind, record), record.id);
 return amendment;
}

export function validateAmendments(kind, record) {
 if (record.amendments === undefined) return;
 assert(amendmentType(kind, record) && Array.isArray(record.amendments) && record.amendments.length <= 200, 'Histórico de adendos inválido.');
 const ids = new Set();
 for (const item of record.amendments) {
  assert(item && typeof item.id === 'string' && item.id.length <= 100 && !ids.has(item.id) && typeof item.authorId === 'string' && item.authorId.length <= 180, 'Identificação de adendo inválida.');
  ids.add(item.id);
  assert(typeof item.at === 'string' && Number.isFinite(Date.parse(item.at)) && item.originalRevision === record.revision, 'Data ou revisão de adendo inválida.');
  text(item.note, 'Texto da retificação', 2400, true);
  text(item.author, 'Autoria do adendo', 180, true);
  text(item.role, 'Função do adendo', 160, true);
 }
}
