// SPDX-License-Identifier: AGPL-3.0-or-later
import {assert, text, seed} from './domain.mjs';
import {migrate, extraLists} from './institution.mjs';

export function accessName(value) {
 const login=text(value,'Nome de acesso',60,true).toLowerCase();
 assert(/^[a-z0-9._-]{3,60}$/.test(login),'Use de 3 a 60 letras sem acento, números, ponto, traço ou sublinhado.');
 return login;
}

export function firstState(school, initialData='empty') {
 assert(['empty','demo'].includes(initialData),'Escolha começar sem registros ou com exemplos fictícios.');
 const state=migrate(seed(),{school});
 if(initialData==='empty') {
  for(const key of ['classes','students','lessons','boards','responses','subjects',...extraLists])state[key]=[];
  state.academicCalendars=[];
 }
 state.settings.notice=initialData==='demo'?'Exemplos fictícios para conhecer as ferramentas.':'Espaço local. Cadastre suas turmas e configure os períodos letivos.';
 return state;
}
