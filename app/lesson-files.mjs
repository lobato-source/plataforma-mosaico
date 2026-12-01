// SPDX-License-Identifier: AGPL-3.0-or-later
import {createHash} from 'node:crypto';
import {assert} from './domain.mjs';
import {maxMaterials, maxMaterialBytes, materialExtensions, extensionOf} from '../public/material-types.mjs';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const hashPattern = /^[a-f0-9]{64}$/;

function validName(name) {
  assert(typeof name === 'string' && name.isWellFormed() && name.trim() && name.length <= 180 &&
    !/[\x00-\x1f\x7f\\/]/.test(name) && name.includes('.') &&
    materialExtensions.includes(extensionOf(name)), 'Nome ou formato do material inválido.');
}

export function decodeMaterial(data, size) {
  assert(Number.isSafeInteger(size) && size > 0 && size <= maxMaterialBytes &&
    typeof data === 'string' && data.length === 4 * Math.ceil(size / 3), 'Arquivo vazio, incompleto ou maior que 10 MB.');
  const bytes = Buffer.from(data, 'base64');
  assert(bytes.length === size && bytes.toString('base64') === data, 'Não foi possível ler o arquivo inteiro.');
  return bytes;
}

function* materialOwners(state) {
  yield* state.lessons;yield* state.managementRecords||[];
  for(const entry of state.careRecords||[]){yield entry;yield* entry.versions||[];}
}
export function materialIndex(state) {
  const files = new Map();
  for (const lesson of materialOwners(state)) {
    if (lesson.materials === undefined) continue;
    assert(Array.isArray(lesson.materials) && lesson.materials.length <= maxMaterials, 'Lista de materiais inválida.');
    const used = new Set();
    for (const item of lesson.materials) {
      assert(item && hashPattern.test(item.hash) && !used.has(item.hash), 'Identificador de material inválido ou repetido.');
      validName(item.name);
      assert(Number.isSafeInteger(item.size) && item.size > 0 && item.size <= maxMaterialBytes &&
        (!files.has(item.hash) || files.get(item.hash) === item.size), 'Tamanho do material inválido.');
      used.add(item.hash);
      files.set(item.hash, item.size);
    }
  }
  return files;
}

// Called inside the same transaction that saves the lesson and checks its revision.
export function saveMaterials(db, previous, submitted) {
  if (submitted === undefined) return previous;
  assert(Array.isArray(submitted) && submitted.length <= maxMaterials, 'Use até cinco arquivos por registro.');
  const used = new Set();
  return submitted.map(item => {
    assert(item && typeof item === 'object', 'Material inválido.');
    let material;
    if (item.data === undefined) {
      material = previous.find(file => file.hash === item.hash);
      assert(material, 'Este material não pertence ao registro.');
    } else {
      validName(item.name);
      const bytes = decodeMaterial(item.data, item.size);
      const hash = digest(bytes);
      db.prepare('INSERT OR IGNORE INTO lesson_files(hash, bytes) VALUES(?, ?)').run(hash, bytes);
      material = {hash, name:item.name, size:bytes.length};
    }
    assert(!used.has(material.hash), 'O mesmo arquivo foi selecionado mais de uma vez.');
    used.add(material.hash);
    return material;
  });
}

export function pruneMaterials(db, previous, state) {
  for (const {hash} of previous) {
    if (!materialIndex(state).has(hash)) {
      db.prepare('DELETE FROM lesson_files WHERE hash = ?').run(hash);
    }
  }
}

export function readMaterial(db, hash) {
  const row = db.prepare('SELECT bytes FROM lesson_files WHERE hash = ?').get(hash);
  assert(row, 'O arquivo deste material não está disponível.', 404);
  return Buffer.from(row.bytes);
}

export function verifyMaterial(hash, bytes) {
  assert(digest(bytes) === hash, 'Um dos arquivos da cópia está incompleto ou foi alterado.');
}
