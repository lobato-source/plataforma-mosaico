// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as nextTurn} from 'node:timers/promises';
import {isolateSignature, signatureImageInfo, signatureView} from '../public/signature-view.mjs';

test('assinatura identifica PNG e JPEG pelas dimensões do conteúdo e recusa arquivos inválidos', () => {
  const png = Buffer.alloc(24);
  Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex').copy(png);
  png.writeUInt32BE(700, 16); png.writeUInt32BE(150, 20);
  assert.deepEqual(signatureImageInfo(png), {type:'image/png', width:700, height:150});
  const jpeg = Buffer.from('ffd8ffe000040001ffc2000b08009602bc01011100', 'hex');
  assert.deepEqual(signatureImageInfo(jpeg), {type:'image/jpeg', width:700, height:150});
  assert.throws(() => signatureImageInfo(Buffer.from('<svg/>')), /PNG ou JPEG/);
  assert.throws(() => signatureImageInfo(jpeg.subarray(0, 12)), /PNG ou JPEG/);
  png.writeUInt32BE(16000, 16); png.writeUInt32BE(14000, 20);
  assert.throws(() => signatureImageInfo(png), /Recorte a foto/);
});

test('assinatura recorta só o traço e retira fundo branco, papel cinza e área transparente', () => {
  for (const background of [[255,255,255,255], [206,205,200,255], [0,0,0,0]]) {
    const w = 30, h = 20;
    const pixels = new Uint8ClampedArray(w*h*4);
    for (let i = 0; i < pixels.length; i+=4) pixels.set(background, i);
    for (let x = 6; x <= 18; x++) pixels.set([0,32,70,238], (w*8+x)*4);
    pixels.set([4,37,56,255], (w*12+19)*4);
    assert.deepEqual(isolateSignature(pixels,w,h), {left:6,top:8,width:14,height:5});
    assert.equal(pixels[3],0);
    assert.ok(pixels[(w*8+12)*4+3] > 200);
  }
  for (const fill of [0,255]) assert.throws(() => isolateSignature(new Uint8ClampedArray(4*8*8).fill(fill),8,8), /sem traço/);
});

function mount(t, api) {
  const controls = new Map(), dirty = [], notices = [];
  const elem = key => {
    if (!controls.has(key)) controls.set(key, {hidden:false, disabled:false, textContent:'', src:'', value:'',
      getAttribute(k) { return this[k]; }, setAttribute(k,v) { this[k]=v; }, removeAttribute(k) { delete this[k]; }});
    return controls.get(key);
  };
  const canvas = elem('canvas');
  canvas.getContext = () => ({clearRect() {}});
  const root = {isConnected:true,querySelector(selector) {return elem(selector.match(/data-sig="([^"]+)"/)?.[1] || selector);}};
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {configurable:true,value:{getElementById:() => root}});
  t.after(() => { if (oldDocument) Object.defineProperty(globalThis, 'document',oldDocument); else delete globalThis.document; });
  signatureView({
    api, layout(markup) {assert.match(markup,/canvas/);assert.match(markup,/type="file"/);assert.match(markup,/aria-live="polite"/);},
    head:() => '', setDirty:v=>dirty.push(v), say:m=>notices.push(m)
  });
  return {root,elem,dirty,notices};
}
test('remover assinatura pede confirmação, usa a revisão lida e preserva a versão salva ao descartar',async t=>{
  const posted = [];
  const image='data:image/png;base64,YWJj';
  const {elem,dirty,notices} = mount(t,async(path,body)=>{
    assert.equal(path,'my-signature');
    if (body === undefined) return {image,revision:8};
    posted.push(body);
    return {image:body.image,revision:9};
  });
  await nextTurn();
  assert.equal(elem('img').src,image);
  elem('remove').onclick();
  assert.equal(posted.length,0);
  assert.equal(dirty.at(-1),true);
  assert.equal(elem('save').textContent,'Confirmar remoção');
  elem('discard').onclick();
  assert.equal(dirty.at(-1),false);
  assert.equal(elem('img').src,image);
  elem('remove').onclick();
  await elem('save').onclick();
  assert.deepEqual(posted,[{image:'',revision:8}]);
  assert.equal(dirty.at(-1),false);
  assert.equal(elem('img').hidden,true);
  assert.match(notices.at(-1),/removida/);
});

test('janela com assinatura antiga conserva rascunho até descartar e carregar a versão concorrente',async t=>{
  const data = (rev)=>({image:'data:image/png;base64,'+String(rev),revision:rev});
  let reads = 0;
  const {elem,dirty} = mount(t,async(path,body)=>{
    if (!body) return data(++reads);
    throw Object.assign(new Error('Versão mudou'),{status:409});
  });
  await nextTurn();
  elem('remove').onclick();
  await elem('save').onclick();
  assert.equal(dirty.at(-1),true);
  assert.equal(elem('save').disabled,true);
  assert.equal(elem('retry').hidden,false);
  assert.match(elem('state').textContent,/Outra janela/);
  await elem('retry').onclick();
  assert.equal(elem('img').src,data(2).image);
  assert.equal(dirty.at(-1),false);
  assert.equal(elem('retry').hidden,true);
});
