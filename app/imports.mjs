// SPDX-License-Identifier: AGPL-3.0-or-later
import {assert,checksum} from './domain.mjs';
import {requireSchool,norm} from './institution.mjs';
import {policyFor,initialItems} from '../public/education-rules.mjs';
import {roster,grade} from './school.mjs';
function importGroup(s,v,row) {
 const groups=s.classes.filter(c=>c.schoolId===v.schoolId);
 if(!String(row.className||'').trim() && v.kind==='students'){
  const group=groups.find(c=>c.id===v.defaultClassId);
  assert(group,'Selecione a turma da lista ou relacione a coluna Turma.');
  return group;
 }
 const matches=groups.filter(c=>norm(c.name)===norm(row.className));
 if(matches.length>1 && v.kind==='grades'){
  const periodMatches=matches.filter(c=>c.year===Number(row.year));
  assert(periodMatches.length===1,'Confira o nome da turma e o ano do lançamento.');
  return periodMatches[0];
 }
 if(matches.length>1 && v.kind==='students'){
  const selected=matches.find(c=>c.id===v.defaultClassId);
  if(selected)return selected;
 }
 assert(matches.length===1,matches.length?'Mais de uma turma tem esse nome. Confira o ano e a turma da lista.':'Turma não encontrada. Cadastre a turma com o mesmo nome do arquivo.');
 return matches[0];
}
const studentNameKey = name => norm(name).replace(/\s+/g,' ');
function importStudent(s,u,row,group,seen,nameCounts) {
 const name=String(row.name||'').trim(), registration=String(row.registration||'').trim();
 assert(name,'Informe o nome do estudante.');
 const schoolPeople=s.students.filter(p=>p.schoolId===group.schoolId);
 const keyName=studentNameKey(name);
 const sameName=schoolPeople.filter(p=>studentNameKey(p.name)===keyName);
 if(!registration)assert(nameCounts.get(keyName)===1,'Nome repetido na lista. Informe as matrículas para distinguir os estudantes.');
 const key=registration?'matricula:'+registration:'nome:'+norm(name);
 assert(!seen.has(key),registration?'Matrícula repetida no arquivo.':'Nome repetido sem matrícula. Informe as matrículas para distinguir os estudantes.');
 seen.add(key);
 const current=registration?schoolPeople.find(p=>p.registration===registration):null;
 if(!registration && sameName.length){
  assert(sameName.length===1 && sameName[0].classId===group.id && sameName[0].status==='ativo','Nome já encontrado em outro vínculo, situação ou em mais de um cadastro. Confira a matrícula.');
  return {status:'ignorado',name,message:'Já existe um cadastro com este nome na turma. Confira a matrícula se forem homônimos.'};
 }
 if(registration && !current){
  assert(!sameName.some(p=>!p.registration),'Existe cadastro com este nome sem matrícula. Confira a identidade e complete o cadastro antes de importar.');
 }
 roster(s,u,{...current,kind:'student',id:current?.id,revision:current?.revision,schoolId:group.schoolId,
  classId:group.id,name,registration,status:'ativo',guardianName:row.guardianName||current?.guardianName||'',
  guardianContact:row.guardianContact||current?.guardianContact||''});
 return {status:current?'atualizar':'inserir',name,message:group.name};
}
export function importRows(state,u,v,commit=false){
 requireSchool(state,u,v.schoolId,true);assert(['students','professionals','grades'].includes(v.kind),'Tipo de importação inválido.');
 assert(Array.isArray(v.rows)&&v.rows.length>=1&&v.rows.length<=1000,'Importe de 1 a 1.000 linhas por arquivo.');
 const fingerprint=checksum({classes:state.classes,students:state.students,professionals:state.professionals,grades:state.grades,academicCalendars:state.academicCalendars,educationPolicies:state.educationPolicies});
 if(commit)assert(v.fingerprint===fingerprint,'A base mudou após a conferência. Confira novamente o arquivo.',409);
 const nameCounts=new Map();
 if(v.kind==='students')for(const row of v.rows){
  if(/cancel|transferid/i.test(row?.status||''))continue;
  const key=studentNameKey(row?.name);
  nameCounts.set(key,(nameCounts.get(key)||0)+1);
 }
 const s=structuredClone(state),results=[],seen=new Set();let skipped=0;
 v.rows.forEach((r,i)=>{try{
  const inactive=/cancel|transferid/i.test(r.status||'');if(inactive){skipped++;results.push({line:i+2,status:'ignorado',name:r.name||r.registration,message:'Situação cancelada ou transferida.'});return;}
  const group=importGroup(s,v,r);
  if(v.kind==='students'){
   const result=importStudent(s,u,r,group,seen,nameCounts);
   if(result.status==='ignorado')skipped++;
   results.push({line:i+2,...result});
  }else if(v.kind==='professionals'){
   assert(String(r.email||'').includes('@'),'Informe e-mail para identificar o profissional.');const key=norm(r.email),current=s.professionals.find(p=>p.schoolId===v.schoolId&&norm(p.email)===key),assignments=[...(current?.assignments||[])];if(!assignments.some(a=>a.classId===group.id&&a.subject===r.subject))assignments.push({classId:group.id,subject:r.subject});
   roster(s,u,{...current,...r,kind:'professional',id:current?.id,revision:current?.revision,schoolId:v.schoolId,function:r.function||'Professor(a)',assignments});results.push({line:i+2,status:current?'vincular':'inserir',name:r.name,message:group.name+' · '+r.subject});
  }else{
   const student=s.students.find(p=>p.schoolId===v.schoolId&&p.registration===String(r.registration||'').trim());assert(student,'Matrícula não encontrada. Importe primeiro os estudantes.');
   const key=[student.id,group.id,r.subject,r.year,r.trimester].join('|');assert(!seen.has(key),'Nota repetida para estudante, disciplina e período letivo.');seen.add(key);
   const current=s.grades.find(x=>x.studentId===student.id&&x.classId===group.id&&x.subject===r.subject&&x.year===+r.year&&x.trimester===+r.trimester);
   assert(r.grade!==''&&r.grade!==undefined,'Informe a nota final.');
   grade(s,u,{...current,revision:current?.revision,classId:group.id,studentId:student.id,subject:r.subject,year:+r.year,trimester:+r.trimester,items:current?.items||initialItems(policyFor(s,group.schoolId,r.year)).map(a=>({...a,type:'Não discriminada na origem'})),quarterlyNoa:current?.quarterlyNoa??null,consolidated:+String(r.grade).replace(',','.'),importedAbsences:r.absences===''||r.absences===undefined?null:+r.absences});
   results.push({line:i+2,status:current?'atualizar':'inserir',name:student.name,message:r.subject+' · período '+r.trimester});
  }
 }catch(e){results.push({line:i+2,status:'erro',name:r.name||r.registration||'',message:e.message});}});
 const errors=results.filter(x=>x.status==='erro').length;
 if(commit){assert(!errors,'Há erros na importação. Corrija o arquivo e confira novamente.');Object.assign(state,s);}
 return {fingerprint,results,errors,skipped,ready:results.length-errors-skipped,committed:commit};
}
