// SPDX-License-Identifier: AGPL-3.0-or-later
import {assert,checksum} from './domain.mjs';
import {requireSchool,norm} from './institution.mjs';
import {roster,grade} from './school.mjs';
export function importRows(state,u,v,commit=false){
 requireSchool(state,u,v.schoolId,true);assert(['students','professionals','grades'].includes(v.kind),'Tipo de importação inválido.');
 assert(Array.isArray(v.rows)&&v.rows.length>=1&&v.rows.length<=1000,'Importe de 1 a 1.000 linhas por arquivo.');
 const fingerprint=checksum({classes:state.classes,students:state.students,professionals:state.professionals,grades:state.grades,academicCalendars:state.academicCalendars});
 if(commit)assert(v.fingerprint===fingerprint,'A base mudou após a conferência. Confira novamente o arquivo.',409);
 const s=structuredClone(state),results=[],seen=new Set();let skipped=0;
 v.rows.forEach((r,i)=>{try{
  const inactive=/cancel|transferid/i.test(r.status||'');if(inactive){skipped++;results.push({line:i+2,status:'ignorado',name:r.name||r.registration,message:'Situação cancelada ou transferida.'});return;}
  const group=s.classes.find(c=>c.schoolId===v.schoolId&&norm(c.name)===norm(r.className));assert(group,'Turma não encontrada. Cadastre a turma com o mesmo nome do arquivo.');
  if(v.kind==='students'){
   assert(String(r.registration||'').trim(),'Informe a matrícula para evitar duplicidades.');const registration=String(r.registration).trim(),key='p:'+registration;assert(!seen.has(key),'Matrícula repetida no arquivo.');seen.add(key);
   const current=s.students.find(p=>p.schoolId===v.schoolId&&p.registration===registration);
   roster(s,u,{...current,...r,kind:'student',id:current?.id,revision:current?.revision,schoolId:v.schoolId,classId:group.id,status:'ativo',guardianName:r.guardianName??current?.guardianName??'',guardianContact:r.guardianContact??current?.guardianContact??''});
   results.push({line:i+2,status:current?'atualizar':'inserir',name:r.name,message:group.name});
  }else if(v.kind==='professionals'){
   assert(String(r.email||'').includes('@'),'Informe e-mail para identificar o profissional.');const key=norm(r.email),current=s.professionals.find(p=>p.schoolId===v.schoolId&&norm(p.email)===key),assignments=[...(current?.assignments||[])];if(!assignments.some(a=>a.classId===group.id&&a.subject===r.subject))assignments.push({classId:group.id,subject:r.subject});
   roster(s,u,{...current,...r,kind:'professional',id:current?.id,revision:current?.revision,schoolId:v.schoolId,function:r.function||'Professor(a)',assignments});results.push({line:i+2,status:current?'vincular':'inserir',name:r.name,message:group.name+' · '+r.subject});
  }else{
   const student=s.students.find(p=>p.schoolId===v.schoolId&&p.registration===String(r.registration||'').trim());assert(student,'Matrícula não encontrada. Importe primeiro os estudantes.');
   const key=[student.id,group.id,r.subject,r.year,r.trimester].join('|');assert(!seen.has(key),'Nota repetida para estudante, disciplina e período letivo.');seen.add(key);
   const current=s.grades.find(x=>x.studentId===student.id&&x.classId===group.id&&x.subject===r.subject&&x.year===+r.year&&x.trimester===+r.trimester);
   assert(r.grade!==''&&r.grade!==undefined,'Informe a nota final.');
   grade(s,u,{...current,revision:current?.revision,classId:group.id,studentId:student.id,subject:r.subject,year:+r.year,trimester:+r.trimester,items:current?.items||[3,3,4].map(max=>({max,type:'Não discriminada na origem',score:null,noa:null})),quarterlyNoa:current?.quarterlyNoa??null,consolidated:+String(r.grade).replace(',','.'),importedAbsences:r.absences===''||r.absences===undefined?null:+r.absences});
   results.push({line:i+2,status:current?'atualizar':'inserir',name:student.name,message:r.subject+' · período '+r.trimester});
  }
 }catch(e){results.push({line:i+2,status:'erro',name:r.name||r.registration||'',message:e.message});}});
 const errors=results.filter(x=>x.status==='erro').length;
 if(commit){assert(!errors,'Há erros na importação. Corrija o arquivo e confira novamente.');Object.assign(state,s);}
 return {fingerprint,results,errors,skipped,ready:results.length-errors-skipped,committed:commit};
}
