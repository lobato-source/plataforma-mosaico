// SPDX-License-Identifier: AGPL-3.0-or-later
// Older follow-ups stored the student, but omitted the class at the time of entry.
export function followupIndex(state) {
  const students = new Map(state.students.map(student => [student.id, student]));
  let lessons, incidents;
  function resolve(record) {
    if (record.classId) return record.classId;
    const student = students.get(record.studentId);
    if (!student) return '';
    const when = Date.parse(record.createdAt);
    const transfer = Number.isFinite(when) && student.history?.find(entry => Date.parse(entry.until) >= when);
    const enrolled = transfer?.classId || student.classId;
    if (!record.automatic || !record.incidentIds?.length) return enrolled;
    lessons ??= new Map(state.lessons.map(lesson => [lesson.id, lesson]));
    incidents ??= new Map(state.incidents.map(incident => [incident.id, incident]));
    const groups = record.incidentIds.map(id => lessons.get(incidents.get(id)?.lessonId))
      .filter(lesson => lesson && lesson.schoolId === record.schoolId).map(lesson => lesson.classId);
    return groups.includes(enrolled) ? enrolled : (groups[2] || groups[0] || enrolled);
  }
  return { students, resolve };
}
