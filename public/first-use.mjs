// SPDX-License-Identifier: AGPL-3.0-or-later
import {managementFunctions} from './work-areas.mjs';
import {stages,gradeLevels} from './school-stages.mjs';

const roles=[['docente','Professor(a)'],['estudante','Estudante'],['admin','Administrador da instalação'],...managementFunctions.map(x=>[x,x]),['rede','Secretaria de Educação']];
const options=entries=>entries.map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
export function useFields(setup) {
 const field='<label>'+(setup?'Como você pretende usar o Mosaico?':'Entrar como')+
 '<select name="'+(setup?'firstUse" required':'openAs"')+'><option value="">'+
 (setup?'Escolha o tipo de uso':'Minhas funções disponíveis')+'</option>'+options(roles)+'</select></label>';
 if(!setup)return field+'<small>Somente as funções vinculadas à sua conta permitem acesso.</small>';
 return field+'<p class="hint" id="use-info"></p>'+
 '<fieldset id="start-class" hidden disabled><legend>Primeira turma</legend>'+
 '<label>Turma<input name="firstClass" required maxlength="120" placeholder="Ex.: 1002"></label>'+
 '<label>Componente curricular<input name="firstSubject" maxlength="100" required placeholder="Ex.: Sociologia"></label>'+
 '<label>Etapa<select name="firstStage">'+options([['regular',stages.regular],...Object.entries(stages).filter(([k])=>k!=="regular")])+'</select></label>'+
 '<label id="level-row">Ano ou série<select name="firstLevel"></select></label></fieldset>'+
 '<fieldset id="start-student" hidden disabled><legend>Conta exclusiva do estudante</legend>'+
 '<label>Nome do estudante<input name="learnerName" required maxlength="120"></label>'+
 '<label>Acesso do estudante<input name="learnerLogin" required minlength="3" maxlength="60" autocapitalize="none" autocomplete="off" pattern="[-A-Za-z0-9._]{3,60}"></label>'+
 '<label>Senha do estudante<input name="learnerPassword" type="password" autocomplete="new-password" minlength="10" maxlength="256" required></label>'+
 '<label>Repita a senha do estudante<input name="learnerRepeat" type="password" autocomplete="new-password" minlength="10" maxlength="256" required></label></fieldset>';
}
export function wireFirstUse(f) {
 if(!f)return;
 const fields=f.elements;
 function levels(){
  const stage=fields.firstStage.value, values=gradeLevels(stage);
  fields.firstLevel.innerHTML=options(values.map(n=>[n,n+(stage==='medio'?'ª série':'º ano')]));
  fields.firstLevel.disabled=!values.length;
  f.querySelector('#level-row').hidden=!values.length;
 }
 function toggle(){
  const use=fields.firstUse.value;
  const student=use==='estudante';
  const info=student?'O espaço é local. Crie uma conta de administração para o responsável e uma senha separada para o estudante. Para acessar uma escola existente, use o acesso fornecido por ela.':
    use==='admin'?'Você gerenciará este espaço, seus cadastros e permissões.':
    'A conta principal administra esta instalação. A função escolhida ficará vinculada a ela. Use Trocar função para alternar.';
  f.querySelector('#use-info').textContent=info;
  for(const [id,show] of [['start-class',(use==='docente'||student)&&fields.initialData.value==='empty'],['start-student',student]]){
   const group=f.querySelector('#'+id);group.hidden=group.disabled=!show;
  }
  f.querySelector('#owner-label').textContent=student?'Acesso administrativo do responsável':'Dados da conta principal';
 }
 fields.firstUse.onchange=fields.initialData.onchange=toggle;fields.firstStage.onchange=levels;
 toggle();levels();
}
