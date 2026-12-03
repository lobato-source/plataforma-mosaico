// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {firstState} from '../app/onboarding.mjs';
import {owner, visibleState} from '../app/institution.mjs';
import {council, followup, grade, resource, roster, signDocuments} from '../app/school.mjs';
import {careRecord, secondCall, studyPlan} from '../app/education.mjs';
import {configureCalendar} from '../app/academic.mjs';
import {appendAmendment} from '../app/record-amendments.mjs';
import {exportData, exportFile} from '../app/exports.mjs';
import {followupIndex} from '../app/followup-class.mjs';
import {initialItems, policyFor} from '../public/education-rules.mjs';
import {calendarFor, defaultPeriods} from '../public/periods.mjs';
import {classSeries} from '../public/school-stages.mjs';
import {councilPeople, loadCalendar} from '../public/school-records.mjs';
import JSZip from '../public/vendor/jszip.min.cjs';

function school() {
 const s=firstState('Escola de demonstração'), u=owner({name:'Direção de teste'});
 const schoolId=s.schools[0].id;
 function group(name,stage='regular',gradeLevel=null) {
  return roster(s,u,{kind:'class',schoolId,name,stage,gradeLevel,subject:'Ciências',year:2027});
 }
 function pupil(group,name) {
  return roster(s,u,{kind:'student',schoolId,classId:group.id,name});
 }
 function move(person,destination) {
  return roster(s,u,{...person,kind:'student',schoolId,classId:destination.id});
 }
 return {s,u,schoolId,group,pupil,move};
}
function enrollment(group,person) {
 return {schoolId:group.schoolId,classId:group.id,studentId:person.id,subject:group.subject,year:group.year};
}
function assessments(s,u,base) {
 const items=initialItems(policyFor(s,base.schoolId,base.year));
 return {
  grade:()=>grade(s,u,{...base,trimester:1,items}),
  plan:()=>studyPlan(s,u,{...base,status:'Rascunho',targetYear:base.year+1}),
  call:(extra={})=>secondCall(s,u,{...base,status:'Pendente',slot:1,trimester:1,original:'2027-03-10',title:'Atividade escrita',...extra}),
 };
}

for(const [stage,level] of [['fundamental_iniciais',1],['fundamental_iniciais',5],['fundamental_finais',6],['fundamental_finais',9]]) {
 test('Fundamental, '+level+'º ano: plano e segunda chamada vinculados ao lançamento correto',()=>{
  const {s,u,group,pupil}=school();
  const c=group('Turma '+level,stage,String(level)), p=pupil(c,'Estudante'), a=assessments(s,u,enrollment(c,p));
  assert.equal(c.gradeLevel,level);
  assert.equal(c.year,2027);
  const plan=a.plan();
  assert.equal(plan.series,level+'º ano do Ensino Fundamental');
  assert.equal(plan.targetYear,2028);
  const g=a.grade(), call=a.call();
  assert.equal(g.items[0].score,null);
  const applied=a.call({...call,status:'Realizada',scheduled:'2027-03-15',score:2,apply:true,gradeRevision:g.revision});
  assert.equal(applied.applied,true);
  assert.equal(s.grades.length,1);
  assert.equal(s.grades[0].items[0].score,2);
  assert.equal(s.grades[0].items[1].score,null);
  assert.throws(()=>a.call({...applied,score:1,apply:true}));
 });
}
test('Classificar turmas antigas conserva identidade, matrícula, avaliações e registros anteriores',()=>{
 const {s,u,schoolId,group,pupil}=school();
 const c=group('Turma anterior'),p=pupil(c,'Estudante anterior');
 delete c.stage; delete c.gradeLevel;
 const a=assessments(s,u,enrollment(c,p));
 const oldGrade=structuredClone(a.grade()), oldPlan=structuredClone(a.plan());
 const edit={...c,kind:'class',schoolId,stage:'fundamental_finais'};
 for(const gradeLevel of [5,10,null])assert.throws(()=>roster(s,u,{...edit,gradeLevel}),/ano ou série/);
 assert.throws(()=>roster(s,u,{...edit,stage:'fundamental_iniciais',gradeLevel:6}),/ano ou série/);
 const classified=roster(s,u,{...edit,gradeLevel:6});
 assert.equal(classified.id,c.id);
 assert.equal(classSeries(classified),'6º ano do Ensino Fundamental');
 assert.equal(s.students[0].classId,c.id);
 assert.deepEqual(s.grades,[oldGrade]);
 assert.deepEqual(s.studyPlans,[oldPlan]);
 assert.throws(()=>roster(s,u,{...classified,kind:'class',stage:'pre',gradeLevel:null}),/registros específicos/);
 assert.equal(s.classes[0].gradeLevel,6);
});
for(const stage of ['creche','pre'])test('Educação Infantil, '+stage+': registro descritivo preservado',()=>{
 const {s,u,group,pupil}=school();
 const c=group('Infantil',stage),p=pupil(c,'Criança de teste'),a=assessments(s,u,enrollment(c,p));
 assert.throws(a.grade,/descritivo/);
 assert.throws(a.plan,/progressão parcial/);
 assert.throws(()=>a.call(),/segunda chamada/);
 const record=careRecord(s,u,{classId:c.id,children:[{studentId:p.id,role:'Principal',note:'Participou da brincadeira.'}],date:'2027-03-10',time:'10:30',place:'Pátio',facts:'Escolheu e compartilhou os brinquedos.',type:'Observação cotidiana',category:'Participação',priority:'Rotina',status:'Aberto',pendingStatus:'Sem pendência',mirror:'Não se aplica'});
 assert.equal(record.children[0].studentId,p.id);
 assert.throws(()=>roster(s,u,{...c,kind:'class',stage:'fundamental_iniciais',gradeLevel:1}),/registros específicos/);
 assert.equal(s.careRecords[0].id,record.id);
});

test('Carregar calendário lê novamente a escola e o ano escolhidos e protege um formulário em edição',async(t)=>{
 const {s,u,schoolId}=school();
 const query={schoolId,year:2029};
 configureCalendar(s,u,{...query,kind:'bimestral',periods:defaultPeriods('bimestral')});
 configureCalendar(s,u,{schoolId,year:2030,kind:'semestral',periods:defaultPeriods('semestral')});
 const editor={fields:[['year','2029']],isConnected:true};
 const previousFormData=globalThis.FormData,previousConfirm=globalThis.confirm;
 t.after(()=>{globalThis.FormData=previousFormData;if(previousConfirm===undefined)delete globalThis.confirm;else globalThis.confirm=previousConfirm;});
 globalThis.FormData=class {constructor(form){this.form=form;} *[Symbol.iterator](){yield* this.form.fields;}};
 let dirty=true,loads=0,displays=0;
 const ctx={get:()=>({dirty}),setDirty:value=>{dirty=value;},reload:async()=>{loads++;}};
 globalThis.confirm=()=>false;
 const apply=values=>{displays++;assert.deepEqual(values,query);const loaded=calendarFor(s,values.schoolId,values.year);assert.equal(loaded.periods.length,4);assert.equal(loaded.periods[0].label,'Unidade 1');};
 await loadCalendar(ctx,query,editor,apply);
 assert.deepEqual([loads,displays,dirty],[0,0,true]);
 globalThis.confirm=()=>true;
 ctx.reload=async()=>{loads++;const saved=calendarFor(s,schoolId,2029);const periods=structuredClone(saved.periods);periods[0].label='Unidade 1';configureCalendar(s,u,{...saved,periods});};
 await loadCalendar(ctx,query,editor,apply);
 assert.deepEqual([loads,displays,dirty],[1,1,false]);
 globalThis.confirm=()=>false;
 ctx.reload=async()=>{loads++;editor.fields.push(['label','Minha alteração']);dirty=true;};
 await loadCalendar(ctx,query,editor,apply);
 assert.deepEqual([loads,displays,dirty],[2,1,true]);
 globalThis.confirm=()=>true;
 ctx.reload=async()=>{loads++;editor.isConnected=false;};
 await loadCalendar(ctx,query,editor,apply);
 assert.deepEqual([loads,displays],[3,1]);
});

const trackFields={status:'pendente',reason:'Conversa sobre aprendizagem',description:'Retomar atividade',responsible:'Docente',year:2027,trimester:1,notes:'Primeiro registro'};
test('Filtros de conversa e acompanhamento conservam a turma de origem nas transferências e nas edições',()=>{
 const {s,u,schoolId,group,pupil,move}=school();
 const a=group('Origem'),b=group('Destino'),student=pupil(a,'Pessoa em transferência'),other=pupil(b,'Pessoa da segunda turma');
 const teacher={id:'docente-origem',name:'Docente de origem',role:'docente',schoolIds:[schoolId],assignments:[{classId:a.id,subject:a.subject}]};
 const records={};
 for(const key of ['requests','followups']){
  records[key]=followup(s,teacher,{...trackFields,schoolId,classId:a.id,studentId:student.id},key);
  followup(s,u,{...trackFields,schoolId,classId:b.id,studentId:other.id},key);
 }
 const moved=move(student,b);
 const until='2027-04-15T12:00:00Z';
 moved.history[0].until=until;
 for(const key of ['requests','followups']){
  const row=records[key];
  assert.equal(row.classId,a.id);
  delete row.classId;row.createdAt='2027-03-01T12:00:00Z';
  assert.equal(followupIndex(s).resolve(row),a.id);
  const scoped=visibleState(s,teacher,schoolId).state;
  assert.deepEqual(scoped[key].map(r=>[r.id,r.classId]),[[row.id,a.id]]);
  const updated=followup(s,teacher,{...row,classId:a.id,notes:'Encaminhamento revisto'},key);
  assert.equal(updated.classId,a.id);
  assert.equal(updated.id,row.id);
  assert.equal(updated.revision,row.revision+1);
  assert.throws(()=>followup(s,teacher,{...updated,classId:b.id},key));
  assert.equal(s[key].length,2);
 }
 const current=followup(s,u,{...trackFields,schoolId,classId:b.id,studentId:student.id},'requests');
 assert.equal(current.classId,b.id);
 for(const [id,expected] of [[a.id,1],[b.id,2]]){
  const exported=exportData(s,u,{kind:'requests',classId:id,schoolId});
  assert.equal(exported.rows.length,expected);
  assert.ok(exported.rows.every(row=>row[1]===(id===a.id?a.name:b.name)));
 }
});

test('Encaminhamento automático legado recupera a turma dos registros de origem',()=>{
 const {s,schoolId,group,pupil}=school();
 const old=group('Turma antiga'),current=group('Turma atual'),p=pupil(current,'Estudante');
 s.lessons.push({id:'aula-anterior',classId:old.id,schoolId});
 s.incidents.push(...['a','b','c'].map(id=>({id,lessonId:'aula-anterior'})));
 const automatic={schoolId,studentId:p.id,automatic:true,incidentIds:['a','b','c']};
 assert.equal(followupIndex(s).resolve(automatic),old.id);
 assert.equal(followupIndex(s).resolve({...automatic,classId:current.id}),current.id);
});

test('Uma transferência recusada conserva o histórico anterior usado nos filtros',()=>{
 const {s,u,schoolId,group,pupil,move}=school();
 const a=group('Primeira'),b=group('Segunda'),c=group('Terceira'),p=pupil(a,'Estudante');
 const transferred=move(p,b),original=structuredClone(transferred);
 const retry={...p,kind:'student',schoolId,classId:c.id};
 assert.throws(()=>roster(s,u,retry),error=>error.status===409);
 assert.deepEqual(s.students[0],original);
 assert.throws(()=>roster(s,u,{...transferred,kind:'student',classId:c.id,status:'inválido'}));
 assert.deepEqual(s.students[0],original);
 const confirmed=move(transferred,c);
 assert.deepEqual(confirmed.history.map(h=>h.classId),[a.id,b.id]);
});

test('Editar recurso altera o mesmo registro e recusa a revisão desatualizada',()=>{
 const {s,u,schoolId}=school();
 const initial=resource(s,u,{schoolId,name:'Sala',description:'Primeira descrição'});
 const edited=resource(s,u,{...initial,name:'Sala de estudo',description:'Descrição revisada'});
 assert.equal(s.resources.length,1);
 assert.equal(edited.id,initial.id);
 assert.equal(edited.revision,initial.revision+1);
 assert.throws(()=>resource(s,u,{...initial,name:'Versão desatualizada'}),error=>error.status===409);
 assert.equal(s.resources[0].name,'Sala de estudo');
});

async function pdfText(bytes,t) {
 // The included browser PDF reader needs these APIs in older supported Node versions.
 function supply(object,key,implementation) {
  if(key in object)return;
  Object.defineProperty(object,key,{configurable:true,value:implementation});
  t.after(()=>{delete object[key];});
 }
 supply(globalThis,'DOMMatrix',class {});
 supply(Uint8Array.prototype,'toHex',function(){return Buffer.from(this).toString('hex');});
 supply(Uint8Array,'fromHex',value=>Uint8Array.from(Buffer.from(value,'hex')));
 const {getDocument}=await import('../public/vendor/pdfjs/pdf.mjs');
 const doc=await getDocument({data:Uint8Array.from(bytes),isEvalSupported:false,useSystemFonts:false,useWorkerFetch:false}).promise;
 try {
  const pages=[];
  for(let i=1;i<=doc.numPages;i++){
   const page=await doc.getPage(i);
   pages.push((await page.getTextContent()).items.map(item=>item.str).join(' '));
  }
  return pages.join('\n');
 } finally {await doc.destroy();}
}

test('Conselho preserva observações nominais após transferência e inclui a ata assinada e seu adendo nas quatro exportações',async(t)=>{
 const {s,u,schoolId,group,pupil,move}=school();
 const c=group('Turma do conselho'),next=group('Outra turma');
 const alice=pupil(c,'Aluna Alfa'),bruno=pupil(c,'Aluno Beta');
 const entry=(p,observations)=>({studentId:p.id,observations});
 const initial=council(s,u,{schoolId,classId:c.id,date:'2027-06-15',year:2027,trimester:1,summary:'Síntese da equipe.',entries:[entry(alice,'NOTAALFA'),entry(bruno,'NOTABETA')]});
 move(bruno,next);
 assert.deepEqual(new Set(councilPeople(s.students,c.id,initial).map(person=>person.id)),new Set([alice.id,bruno.id]));
 const final=council(s,u,{...initial,status:'finalizado',entries:[entry(alice,'NOTAALFA atualizada')]});
 assert.deepEqual(final.entries.map(r=>[r.studentName,r.observations]),[['Aluna Alfa','NOTAALFA atualizada'],['Aluno Beta','NOTABETA']]);
 signDocuments(s,u,{kind:'council',ids:[final.id],confirm:true});
 const original=structuredClone(final);
 assert.throws(()=>council(s,u,{...final,summary:'Texto substituído'}),/finalizado/);
 const input={kind:'councils',id:final.id,schoolId,revision:final.revision,amendmentCount:0,note:'ADENDOX da equipe'};
 const amendment=appendAmendment(s,u,input);
 assert.equal(amendment.originalRevision,original.revision);
 assert.deepEqual(final.signatures,original.signatures);
 assert.deepEqual(final.entries,original.entries);
 assert.equal(final.revision,original.revision);
 assert.equal(final.signatures[0].revision,original.revision);
 assert.throws(()=>appendAmendment(s,u,input),error=>error.status===409);
 const doc=exportData(s,u,{kind:'council',id:final.id,schoolId});
 assert.deepEqual(doc.rows.map(row=>row.at(-1)),['NOTAALFA atualizada','NOTABETA']);
 for(const format of ['csv','xlsx','docx','pdf']){
  const {bytes,filename}=await exportFile(doc,format);
  assert.ok(filename.endsWith('.'+format));
  let contents;
  if(format==='pdf')contents=await pdfText(bytes,t);
  else if(format==='csv')contents=bytes.toString('utf8');
  else {
   const archive=await JSZip.loadAsync(bytes);
   const part=format==='xlsx'?'xl/worksheets/sheet1.xml':'word/document.xml';
   contents=await archive.file(part).async('string');
  }
  assert.match(contents,/Aluna Alfa[\s\S]*?NOTAALFA atualizada[\s\S]*?Aluno Beta[\s\S]*?NOTABETA/,format);
  assert.match(contents,/Observações/,format);
  assert.match(contents,/Assinado eletronicamente por Direção de teste/,format);
  assert.match(contents,/ADENDOX da equipe/,format);
 }
});
