// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {planSeries,planTextFields,suggestPlan} from '../public/plan-suggestions.mjs';
import {wirePlanSuggestions} from '../public/education-views.mjs';
import {firstState} from '../app/onboarding.mjs';
import {owner,visibleState,makeBackup,readBackup} from '../app/institution.mjs';
import {studyPlan} from '../app/education.mjs';
import {planDocument} from '../app/pedagogical-exports.mjs';

test('Série, componente e objetivo local orientam propostas diferentes, sem diagnóstico presumido',()=>{
 const propostas=planSeries.slice(-3).map(series=>suggestPlan({series,subject:'Sociologia'}));
 assert.equal(new Set(propostas.map(p=>p.goals)).size,3);
 const p=propostas[1],fil=suggestPlan({series:'2ª série do Ensino Médio',subject:'Filosofia'});
 assert.notEqual(p.goals,fil.goals);
 assert.match(p.goals,/desigualdade/);
 assert.match(fil.goals,/ética/);
 assert.match(p.diagnosis,/verificar/);
 const primeiro=suggestPlan({series:planSeries[0],subject:'Matemática'}),nono=suggestPlan({series:planSeries[8],subject:'Matemática'});
 assert.notEqual(primeiro.methodology,nono.methodology);
 const local=suggestPlan({series:'Módulo multisseriado de EJA',subject:'Oficina local',reference:'Comparar dados da comunidade.',periods:['Etapa modular B']});
 assert.equal(local.goals,'Comparar dados da comunidade.');
 assert.match(local.schedule,/Etapa modular B/);
 assert.match(local.source,/informado pela escola/);
 assert.match(suggestPlan({series:'2º ano EJA do Ensino Médio',subject:'Sociologia'}).source,/Modelo aberto/);
});

function draft(values={}){
 const fields=Object.fromEntries(['series','subject','curriculumObjective','suggestionSource',...planTextFields].map(k=>[k,{value:values[k]||'',focus(){this.focused=true;}}]));
 const button={},out={},source={};
 return {fields,button,out,source,form:{
   elements:fields,
   querySelector:key=>({'[data-fill-plan]':button,'[data-plan-feedback]':out,'[data-plan-source]':source})[key],
   querySelectorAll:()=>[{value:'3'}]
 }};
}

test('Botão mantém a autoria, atualiza só as sugestões intocadas e não sobrescreve um plano reaberto',()=>{
 const {form,fields,button,out,source}=draft({subject:'Sociologia',diagnosis:'Observação redigida pela professora.'});
 let dirty=false;
 wirePlanSuggestions(form,[{number:3,label:'3º trimestre'}],value=>{dirty=value;});
 button.onclick();
 assert.ok(fields.series.focused);
 assert.equal(dirty,false);
 fields.series.value='1ª série do Ensino Médio';button.onclick();
 assert.equal(dirty,true);assert.match(fields.goals.value,/senso comum/);
 assert.match(fields.schedule.value,/3º trimestre/);
 assert.equal(fields.diagnosis.value,'Observação redigida pela professora.');
 fields.methodology.value='Comparar os dois relatos escolhidos pela turma.';
 fields.series.value='2ª série do Ensino Médio';button.onclick();
 assert.match(fields.goals.value,/desigualdade/);
 assert.equal(fields.methodology.value,'Comparar os dois relatos escolhidos pela turma.');
 assert.equal(fields.suggestionSource.value,source.textContent);
 fields.curriculumObjective.value='Investigar as relações entre memória e território.';
 button.onclick();assert.equal(fields.goals.value,fields.curriculumObjective.value);
 assert.match(source.textContent,/memória e território/);
 assert.doesNotMatch(source.textContent.split('Campos sugeridos:').at(-1),/metodologia/);
 const saved=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]));
 const next=draft(saved);wirePlanSuggestions(next.form,[],()=>assert.fail('um plano salvo não deve mudar sem intervenção'));
 next.fields.series.value='3ª série do Ensino Médio';next.button.onclick();
 assert.match(next.out.textContent,/apague o texto/);assert.equal(next.fields.goals.value,saved.goals);
 assert.ok(out.textContent);
});

test('Plano confirmado guarda texto docente, objetivo local e histórico da sugestão na base e na cópia',()=>{
 const school='Escola de exemplo',s=firstState(school,'demo'),u=owner({name:'Docente de exemplo'});
 const c=s.classes[0],student=s.students.find(p=>p.classId===c.id);
 const reference='Confrontar duas memórias sobre a formação do bairro.';
 const proposal=suggestPlan({series:'2ª série do Ensino Médio',subject:c.subject,reference});
 const initial=studyPlan(s,u,{...proposal,schoolId:c.schoolId,classId:c.id,studentId:student.id,year:c.year,subject:c.subject,series:'2ª série do Ensino Médio',targetYear:c.year+1,status:'Rascunho',curriculumObjective:reference,suggestionSource:proposal.source});
 const revision=studyPlan(s,u,{id:initial.id,revision:initial.revision,schoolId:c.schoolId,classId:c.id,studentId:student.id,year:c.year,subject:c.subject,series:initial.series,targetYear:initial.targetYear,status:initial.status,...proposal,goals:'Apresentar o contraste entre os relatos recolhidos em aula.'});
 assert.equal(revision.history[0].suggestionSource,proposal.source);
 assert.equal(revision.history.length,2);assert.equal(revision.history[1].suggestionSource,undefined);
 const restored=readBackup(makeBackup(s,{name:'Docente',school})).state;
 const view=visibleState(restored,u,c.schoolId).state;
 const found=planDocument(view,{id:initial.id}).plan.p;
 assert.equal(found.goals,revision.goals);
 assert.equal(found.curriculumObjective,reference);
 assert.equal(found.suggestionSource,proposal.source);
});
