// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {firstState} from '../app/onboarding.mjs';
import {owner,makeBackup,readBackup} from '../app/institution.mjs';
import {importRows} from '../app/imports.mjs';
import {mappedRows,studentSheets,fileClass,suggestMapping} from '../public/student-import.mjs';

const admin=owner({name:'Pessoa de teste'});
function fixture(){
 const state=firstState('Escola de exemplo','empty');
 return {state,spec:{kind:'students',schoolId:state.schools[0].id,rows:[],classTargets:[]}};
}
const commit=(state,spec)=>importRows(state,admin,{...spec,fingerprint:importRows(state,admin,spec).fingerprint},true);

test('modelo CSV em Windows-1252 e linhas curtas criam uma turma ausente em transação',async()=>{
 const source='Nome;Matrícula;Turma;Situação;Responsável;Contato\r\nLúcia Exemplo;00078;T42\r\nJoão Exemplo;00079;T42\r\n';
 const sh=await studentSheets(new File([Buffer.from(source,'latin1')],'T42.csv'));
 const {state,spec}=fixture();
 spec.rows=mappedRows(sh).map(r=>r.values);spec.classTargets=[{source:'T42',name:'T42',year:2026}];
 const result=importRows(state,admin,spec);
 assert.deepEqual([result.errors,result.ready,state.classes.length],[0,2,0]);
 assert.equal(spec.rows[0].name,'Lúcia Exemplo');assert.equal(spec.rows[0].registration,'00078');
 assert.throws(()=>importRows(state,admin,{...spec,rows:spec.rows.slice(1),fingerprint:result.fingerprint},true),/conferência/);
 const saved=commit(state,spec);
 assert.equal(saved.groups[0].name,'T42');assert.equal(state.students.length,2);
 const revision=state.students[0].revision;
 assert.equal(commit(state,spec).skipped,2);assert.equal(state.students[0].revision,revision);
 const next={...spec,rows:[{...spec.rows[0],name:'Outra Pessoa'}]};
 assert.equal(importRows(state,admin,next).errors,1);assert.equal(state.students[0].name,'Lúcia Exemplo');
});
test('origem de arquivo Excel, cabeçalhos separados e nome de destino livre',()=>{
 const {state,spec}=fixture();
 const headers=['Matrícula',undefined,undefined,'Nome Aluno'];
 const sh={file:'Turma Norte (2).xlsx',sheet:'Filipeta',headers,mapping:suggestMapping(headers),defaultGroup:fileClass('Turma Norte (2).xlsx'),lines:[2],records:[['000025',undefined,undefined,'Pessoa fictícia']]};
 spec.rows=mappedRows([sh]).map(r=>r.values);assert.equal(spec.rows[0].className,'Turma Norte');
 spec.classTargets=[{source:'Turma Norte',name:'Verde',year:2026}];commit(state,spec);
 const id=state.classes[0].id;
 const other={...spec,rows:[{name:'Outra pessoa',registration:'00443',className:'Norte'}],classTargets:[{source:'Norte',id}]};
 assert.equal(commit(state,other).ready,1);
 assert.equal(state.classes.length,1);assert.ok(state.students.every(p=>p.classId===id));
 assert.equal(importRows(state,admin,{...other,classTargets:[{source:'Norte',id:'inexistente'}]}).errors,1);
 assert.equal(importRows(state,admin,{...spec,rows:[...spec.rows,...spec.rows]}).errors,1);
 const changed={...spec,classTargets:[{source:'Turma Norte',name:'Azul',year:2026}]};
 assert.equal(importRows(state,admin,changed).errors,1);
 assert.throws(()=>commit(state,changed),/erros/);assert.equal(state.classes.length,1);
});
test('listas TXT preservam origem com linhas vazias e múltiplas turmas são restauráveis',async()=>{
 const {state,spec}=fixture();
 const sh=await studentSheets(new File(['Nome\r\n\r\nEstudante de exemplo\r\n'],'Turma 1(1).txt'));
 const list=mappedRows(sh);assert.match(list[0].origin,/linha 3$/);assert.equal(list[0].values.className,'Turma 1');
 spec.rows=Array.from({length:52},(_,i)=>({name:'Estudante fictício '+i,registration:String(i+1),className:'Grupo '+i}));
 spec.classTargets=spec.rows.map(r=>({source:r.className,name:r.className,year:2026}));
 assert.equal(commit(state,spec).ready,52);
 assert.equal(readBackup(makeBackup(state,{name:'Pessoa',school:'Teste'})).state.classes.length,52);
});
