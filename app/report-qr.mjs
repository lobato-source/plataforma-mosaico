// SPDX-License-Identifier: AGPL-3.0-or-later
import {deflateSync} from 'node:zlib';
import qrcode from './vendor/qr-generator.mjs';

export const projectUrl = 'https://lobato-source.github.io/mosaico-site/';

function pngChunk(name, data) {
  const body = Buffer.concat([Buffer.from(name), data]);
  let crc = 0xffffffff;
  for (const byte of body) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  const size = Buffer.alloc(4), check = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  check.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([size, body, check]);
}

// Grava PNG de 8 bits sem uma dependência nativa no Windows; os quatro módulos brancos são parte do símbolo.
export function qrPng(address = projectUrl) {
  const qr = qrcode(0, 'M');
  qr.addData(new URL(address).href, 'Byte');
  qr.make();
  const quiet = 4, scale = 6, count = qr.getModuleCount();
  const size = (count + 2 * quiet) * scale;
  const scan = Buffer.alloc((size + 1) * size, 255);
  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / scale) - quiet, start = y * (size + 1);
    scan[start] = 0;
    if (row < 0 || row >= count) continue;
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) scan.fill(0, start + 1 + (col + quiet) * scale, start + 1 + (col + quiet + 1) * scale);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // Escala de cinza, uma amostra por pixel.
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(scan)), pngChunk('IEND', Buffer.alloc(0))]);
}
