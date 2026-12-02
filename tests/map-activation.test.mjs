// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {mapEditor} from '../public/map-editor.mjs';

// Minimal DOM controls for exercising the handlers attached by the editor.
function mount(t, role) {
 const elements = new Map();
 let focus, selectedText, scrolled, dirty = false;
 function query(selector) {
  if (!elements.has(selector)) elements.set(selector, {
   querySelector: query,
   querySelectorAll: () => [],
   focus() { focus = selector; },
   select() { selectedText = selector; },
   scrollIntoView() { scrolled = selector; }
  });
  return elements.get(selector);
 }
 const previous = globalThis.document;
 globalThis.document = {querySelector: query};
 t.after(() => { if (previous) globalThis.document = previous; else delete globalThis.document; });
 const nodes = [
  {id:'tema', parent:'', label:'Tema central', note:'', color:'#174D5B'},
  {id:'ramo', parent:'tema', label:'Cultura', note:'Anotação de teste', color:'#174D5B'}
 ];
 const map = {id:'mapa', authorId:'autora', classId:'turma', subject:'Sociologia', nodes};
 mapEditor({
  state: () => ({mindMaps:[map], lessons:[], classes:[{id:'turma',subject:'Sociologia'}], subjects:[]}),
  user: () => ({id:'leitora',role,assignments:[{classId:'turma',subject:'Sociologia'}]}),
  schoolId: () => 'escola', layout() {}, head: () => '', opts: () => '', esc: String,
  ctx: {setDirty(value) { dirty = value; }}
 }, map.id);
 function activate(id, key) {
  const event = {target:{closest: () => ({dataset:{node:id}})},key,preventDefault(){}};
  const canvas = query('#map-canvas');
  if (key) canvas.onkeydown(event); else canvas.onclick(event);
 }
 return {query, activate, state: () => ({focus,selectedText,scrolled,dirty})};
}

test('o clique no tema já selecionado e Enter ou Espaço em um ramo ativam a edição', t => {
 const screen = mount(t, 'admin');
 assert.equal(screen.state().focus, undefined);
 screen.activate('tema');
 assert.deepEqual(screen.state(), {focus:'#node-label',selectedText:'#node-label',scrolled:'#node-label',dirty:false});
 screen.query('#node-label').oninput({target:{value:'Sociologia'}});
 assert.match(screen.query('#map-canvas').innerHTML, /aria-label="Sociologia"/);
 for (const key of ['Enter',' ']) {
  screen.activate('ramo', key);
  assert.match(screen.query('#map-properties').innerHTML, /value="Cultura"/);
  assert.equal(screen.state().focus, '#node-label');
 }
});

test('consulta exibe o detalhe do tópico e conserva as permissões', t => {
 const screen = mount(t, 'docente');
 screen.activate('tema');
 assert.equal(screen.state().focus, '#node-heading');
 assert.match(screen.query('#map-properties').innerHTML, /Sem anotação/);
 screen.activate('ramo','Enter');
 const detail = screen.query('#map-properties').innerHTML;
 assert.match(detail, /Anotação de teste/);
 assert.doesNotMatch(detail, /<input|<textarea/);
 assert.equal(screen.state().dirty, false);
});
