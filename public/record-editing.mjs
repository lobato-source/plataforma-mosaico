// SPDX-License-Identifier: AGPL-3.0-or-later
const types = {
 reports: { label: 'Relatório individual', closed: () => true },
 councils: { label: 'Ata de conselho', closed: r => r.status === 'finalizado' },
 studyPlans: { label: 'Plano individual de estudos', closed: r => r.status === 'Concluída' },
 secondCalls: { label: 'Segunda chamada', closed: r => r.applied === true },
 careRecords: { label: 'Registro de educação infantil', closed: r => r.status === 'Cancelado' },
 incidents: { label: 'Intercorrência', closed: r => r.cancelled === true },
};

export function amendmentType(kind, record) {
 return record && Object.hasOwn(types, kind) && types[kind].closed(record) ? types[kind].label : '';
}

export function mayAmend(kind, record, actor) {
 if (!amendmentType(kind, record) || !['admin', 'gestao', 'docente'].includes(actor.role)) return false;
 if (actor.role !== 'docente') return true;
 if (['reports', 'incidents', 'careRecords'].includes(kind)) return record.authorId === actor.id;
 return true;
}

export function mayEditResponse(record, actor) {
 if (!actor || !record) return false;
 if (actor.role === 'estudante') return record.studentId === actor.studentId && record.simulated !== true && (!record.submittedBy || record.submittedBy === actor.id);
 return record.simulated === true && record.submittedBy === actor.id && ['admin', 'gestao', 'docente'].includes(actor.role);
}
