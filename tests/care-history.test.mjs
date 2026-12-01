// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {firstState} from '../app/onboarding.mjs';
import {owner,visibleState} from '../app/institution.mjs';
import {roster} from '../app/school.mjs';
import {studyPlan,careRecord} from '../app/education.mjs';
import {planDocument,careDocument} from '../app/pedagogical-exports.mjs';
import {educationViews} from '../public/education-views.mjs';

function earlyClass(){
 const s=firstState('Escola de teste','demo'),admin=owner({name:'Gestão de teste'}),schoolId=s.schools[0].id;
 const classInput={kind:'class',schoolId,stage:'pre',year:2026,subject:'Experiências'};
 const group=roster(s,admin,{...classInput,name:'Pré A'}),other=roster(s,admin,{...classInput,name:'Pré B'});
 const children=['Primeira criança','Segunda criança'].map(name=>roster(s,admin,{kind:'student',schoolId,classId:group.id,name}));
 const teacher={id:'docente',role:'docente',name:'Docente de teste',schoolIds:[schoolId],assignments:[{classId:group.id,subject:group.subject}]};
 const record=careRecord(s,teacher,{classId:group.id,date:'2026-06-10',time:'09:00',place:'Pátio',facts:'Relato coletivo',
  children:children.map((p,i)=>({studentId:p.id,role:i?'Testemunha':'Principal',note:'Síntese individual '+(i+1)})),
  type:'Observação cotidiana',category:'Participação',priority:'Rotina',status:'Aberto',pendingStatus:'Sem pendência',mirror:'Pendente'});
 return {s,admin,teacher,schoolId,group,other,children,record};
}

// Capture os controles gerados pelo mesmo roteador de formulários usado na tela.
function captureView(state,user,schoolId,route,id,save=()=>{}){
 const values={},choices={},forms={};
 const input=(_label,name,value='')=>{values[name]=value;return '';};
 const blank=()=>'';
 const views=educationViews({
  state:()=>state,user:()=>user,schoolId:()=>schoolId,management:()=>false,esc:String,
  layout:blank,head:blank,hidden:blank,stamp:blank,table:blank,exports:blank,empty:blank,
  today:()=>'2026-06-10',yr:()=>2026,sorted:items=>[...items].sort((a,b)=>a.name.localeCompare(b.name)),
  sel:(_label,name,options,value)=>{choices[name]=options;values[name]=value;return '';},
  inp:input,area:input,form:(name,body)=>{forms[name]=body;return body;},save
 });
 const original=globalThis.document;
 try{globalThis.document={querySelector:()=>null};views.routes[route](id);}
 finally{if(original===undefined)delete globalThis.document;else globalThis.document=original;}
 return {views,values,choices,forms};
}

test('uma revisão conserva a criança transferida e o histórico individual revela apenas sua síntese',async()=>{
 const {s,admin,teacher,schoolId,group,other,children,record}=earlyClass();
 const [transferred,second]=children;
 roster(s,admin,{...transferred,kind:'student',classId:other.id});
 const view=visibleState(s,teacher,schoolId).state;
 assert.ok(!view.students.some(p=>p.id===transferred.id));
 let revised;
 const {views,values,choices,forms}=captureView(view,teacher,schoolId,'care',record.id,(_route,v)=>{revised=careRecord(s,teacher,v);});
 const selected=[...forms['edu-care'].matchAll(/name="children" value="([^"]+)" checked/g)].map(m=>m[1]);
 assert.deepEqual(selected.sort(),children.map(p=>p.id).sort());
 assert.ok(choices.reportStudent.some(p=>p.id===transferred.id&&p.name.includes(transferred.id)));
 const formData=new FormData();
 for(const id of selected)formData.append('children',id);
 await views.submit('edu-care',null,formData,{...record,...values,facts:'Informação coletiva revisada'});
 assert.deepEqual(revised.children.find(p=>p.studentId===transferred.id),record.children[0]);
 assert.deepEqual(revised.children.find(p=>p.studentId===second.id),record.children[1]);
 const after=visibleState(s,teacher,schoolId).state;
 const newForm=captureView(after,teacher,schoolId,'care');
 assert.ok(!newForm.forms['edu-care'].includes(transferred.id));
 const report=careDocument(after,{classId:group.id,mode:'individual',studentId:transferred.id,from:'2026-01-01',to:'2026-12-31',coded:false});
 assert.equal(report.rows.length,1);
 assert.match(JSON.stringify(report),/Síntese individual 1/);
 for(const value of [second.id,second.name,'Síntese individual 2','Informação coletiva revisada',transferred.name]){
  assert.ok(!JSON.stringify(report).includes(value),value);
 }
});

test('a cronologia identifica cada revisão e o cancelamento sem incluí-lo nos demais relatórios',()=>{
 const {s,teacher,group,record}=earlyClass();
 const edited=careRecord(s,teacher,{...record,mirror:'Registrada',mirrorRef:'Livro da turma, folha 12'});
 careRecord(s,teacher,{...edited,status:'Cancelado',cancellation:'Duplicidade conferida'});
 const range={classId:group.id,from:'2026-06-01',to:'2026-06-30'};
 const {columns,rows}=careDocument(s,{...range,mode:'timeline'});
 const data=rows.map(row=>Object.fromEntries(columns.map((c,i)=>[c,row[i]])));
 assert.deepEqual(data.map(x=>x.Revisão),[1,2,3]);
 assert.equal(data[0].Responsável,teacher.name);
 assert.equal(data[1]['Correspondência institucional'],'Registrada · Livro da turma, folha 12');
 assert.equal(data[2].Situação,'Cancelado');
 assert.equal(data[2]['Motivo de cancelamento'],'Duplicidade conferida');
 assert.equal(careDocument(s,{...range,mode:'all'}).rows.length,0);
 assert.equal(careDocument(s,{...range,mode:'timeline',from:'2026-07-01',to:'2026-07-31'}).rows.length,0);
});

test('o PIE preserva o estudante após mudança de turma e oferece o campo de assinatura do modelo',()=>{
 const s=firstState('Escola de teste','demo'),admin=owner({name:'Gestão'}),group=s.classes[0],student=s.students.find(p=>p.classId===group.id);
 const teacher={id:'autor',name:'Docente',role:'docente',schoolIds:[group.schoolId],assignments:[{classId:group.id,subject:group.subject}]};
 const plan=studyPlan(s,teacher,{classId:group.id,studentId:student.id,subject:group.subject,year:group.year,targetYear:group.year+1,periods:[1],status:'Rascunho'});
 roster(s,admin,{...student,kind:'student',classId:s.classes[1].id});
 const view=visibleState(s,teacher,group.schoolId).state;
 assert.ok(!view.students.some(p=>p.id===student.id));
 const {choices}=captureView(view,teacher,group.schoolId,'plans',plan.id);
 assert.deepEqual(choices.studentId,[{id:student.id,name:student.name}]);
 const doc=planDocument(view,{id:plan.id});
 assert.equal(doc.plan.signs.at(-1),'Coordenação pedagógica');
 assert.match(doc.lines.join(' '),/calendário do próximo período letivo/);
 assert.equal(planDocument(view,{id:plan.id,signer:'Direção'}).plan.signs.at(-1),'Direção');
});
