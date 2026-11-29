// SPDX-License-Identifier: AGPL-3.0-or-later
import fs from 'node:fs';
import path from 'node:path';
import {assert} from './domain.mjs';
import {makeBackup, readBackup} from './institution.mjs';
import {decodeMaterial, materialIndex, readMaterial, verifyMaterial} from './lesson-files.mjs';
import {maxMaterialBytes} from '../public/material-types.mjs';

// The portable copy is newline-delimited JSON. One record at a time keeps the
// total size of the school's original files independent of the request-body limit.
export function writePortableCopy(target, state, profile, db, files) {
  const fd = fs.openSync(target, 'wx', 0o600);
  try {
    fs.writeFileSync(fd, JSON.stringify(makeBackup(state, profile)) + '\n');
    for (const [hash, size] of files) {
      const bytes = readMaterial(db, hash);
      assert(bytes.length === size, 'Tamanho do arquivo armazenado divergente.');
      fs.writeFileSync(fd, JSON.stringify({hash, data:bytes.toString('base64')}) + '\n');
    }
  } finally {
    fs.closeSync(fd);
  }
}

function parseRecord(bytes) {
  try { return JSON.parse(bytes.toString('utf8')); }
  catch { assert(false, 'O formato da cópia do Mosaico é inválido.'); }
}

export async function stagePortableCopy(request, directory) {
  let backup, missing;
  let chunks = [], length = 0;
  function acceptLine() {
    assert(length, 'Há uma linha vazia na cópia.');
    const record = parseRecord(Buffer.concat(chunks, length));
    chunks = [];
    length = 0;
    if (!backup) {
      backup = readBackup(record);
      missing = materialIndex(backup.state);
      return;
    }
    assert(record && missing.has(record.hash), 'A cópia contém um arquivo inesperado ou repetido.');
    const bytes = decodeMaterial(record.data, missing.get(record.hash));
    verifyMaterial(record.hash, bytes);
    fs.writeFileSync(path.join(directory, record.hash), bytes, {flag:'wx', mode:0o600});
    missing.delete(record.hash);
  }
  for await (const chunk of request) {
    let start = 0;
    while (start < chunk.length) {
      const end = chunk.indexOf(10, start);
      const part = chunk.subarray(start, end < 0 ? chunk.length : end);
      chunks.push(part);
      length += part.length;
      const limit = backup ? Math.ceil(maxMaterialBytes / 3) * 4 + 160 : 256 * 1024 * 1024;
      assert(length <= limit, 'Registro maior que o limite de leitura da cópia.', 413);
      if (end < 0) break;
      acceptLine();
      start = end + 1;
    }
  }
  if (length) acceptLine();
  assert(backup && missing.size === 0, 'A cópia está incompleta. Um ou mais materiais de aula estão ausentes.');
  return backup;
}
