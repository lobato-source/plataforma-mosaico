// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import test from 'node:test';
import {inflateSync} from 'node:zlib';
import JSZip from '../public/vendor/jszip.min.cjs';
import PDFLib from '../app/vendor/pdf-lib.cjs';
import {exportData,exportFile} from '../app/exports.mjs';
import {projectUrl,qrPng} from '../app/report-qr.mjs';
import {reportAssets} from '../app/report-layout.mjs';

const sampleMark='data:image/png;base64,'+qrPng('https://example.org/teste').toString('base64');
const author={userId:'docente-teste',name:'Docente fictício',role:'Docente',at:'2026-12-08T12:00:00Z',image:sampleMark};
function fixture(signatures=[]) {
  return {
    schools:[{id:'A',name:'Unidade de teste'}],students:[],classes:[],
    reports:[{id:'rel-teste',schoolId:'A',createdAt:'2026-12-08T11:00:00Z',from:'2026-12-01',to:'2026-12-08',
      subject:'Filosofia',summary:'Revisão dos conceitos da aula.',signatures,
      snapshot:{schoolName:'Escola da emissão',studentName:'Estudante fictício',registration:'001',className:'1002',
        incidents:[{date:'2026-12-02',subject:'Filosofia',kind:'Ausência de caderno',description:'',action:''}],
        pending:[],present:3,absences:1,justified:0,pendingJustifications:0}}]
  };
}

test('QR em PNG é gerado offline para uma URL, com quatro módulos brancos em volta',()=>{
  const bytes=qrPng(), other=qrPng('https://example.org/a');
  assert.deepEqual([...bytes.subarray(0,8)],[137,80,78,71,13,10,26,10]);
  assert.notDeepEqual(bytes,other);
  assert.equal(projectUrl,'https://lobato-source.github.io/mosaico-site/');
  const size=bytes.readUInt32BE(16);
  const idat=bytes.indexOf(Buffer.from('IDAT')), length=bytes.readUInt32BE(idat-4);
  const pixels=inflateSync(bytes.subarray(idat+4,idat+4+length));
  for(let row=0;row<size;row++){
    const data=pixels.subarray(row*(size+1)+1,(row+1)*(size+1));
    assert.ok(data.subarray(0,24).every(x=>x===255));
    assert.ok(data.subarray(size-24).every(x=>x===255));
    if(row<24||row>=size-24)assert.ok(data.every(x=>x===255));
  }
  assert.equal(pixels[(size+1)*24+25],0);
});

test('PDF e Word levam a marca do autor, QR público e a imagem da assinatura registrada',async()=>{
  const doc=exportData(fixture([author]),{role:'docente'},{kind:'report',id:'rel-teste',documentSignature:{...author,name:'Outro'}});
  assert.equal(doc.school,'Escola da emissão');assert.equal(doc.signatures.length,1);
  assert.equal(doc.signatures[0].name,'Docente fictício');
  const pdf=await PDFLib.PDFDocument.load((await exportFile(doc,'pdf')).bytes);
  assert.equal(pdf.getPageCount(),1);assert.ok(pdf.getPage(0).node.Annots().size()>=1);
  const zip=await JSZip.loadAsync((await exportFile(doc,'docx')).bytes);
  const body=await zip.file('word/document.xml').async('string');
  const footer=await zip.file('word/footer1.xml').async('string');
  assert.match(body,/Intercorrências do período \(1\)/);
  assert.match(body,/Ausência de caderno/);assert.match(body,/Providência: Não informada/);
  assert.match(body,/Assinado eletronicamente por Docente fictício/);assert.doesNotMatch(body,/Outro/);
  assert.match(footer,/Rodolfo Lobato/);
  assert.ok((await zip.file('word/_rels/footer1.xml.rels').async('string')).includes(projectUrl));
  assert.deepEqual(await zip.file('word/media/site.png').async('nodebuffer'),qrPng());
  assert.deepEqual(await zip.file('word/media/autor.png').async('nodebuffer'),reportAssets().wolf);
  assert.deepEqual(await zip.file('word/media/assinatura-1.png').async('nodebuffer'),Buffer.from(sampleMark.split(',')[1],'base64'));
});
test('documentos antigos assinados conservam autoria e documentos avulsos usam somente a assinatura solicitada',async()=>{
  const old={...author};delete old.image;
  const doc=exportData(fixture([old]),{role:'docente'},{kind:'report',id:'rel-teste'});
  const prior=await JSZip.loadAsync((await exportFile(doc,'docx')).bytes);
  assert.equal(prior.file('word/media/assinatura-1.png'),null);
  assert.match(await prior.file('word/document.xml').async('string'),/Assinado eletronicamente por Docente fictício/);
  const state={schools:[{id:'A',name:'Escola'}],bulletins:[]}, u={role:'gestao'};
  assert.equal(exportData(state,u,{kind:'bulletins'}).signatures,undefined);
  assert.deepEqual(exportData(state,u,{kind:'bulletins',documentSignature:author}).signatures,[author]);
});
