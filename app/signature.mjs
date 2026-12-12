// SPDX-License-Identifier: AGPL-3.0-or-later
import PDFLib from './vendor/pdf-lib.cjs';
import {signatureImage} from './report-layout.mjs';
import {assert,now} from './domain.mjs';
import {recordAudit,roles} from './institution.mjs';
import {inflateSync,crc32} from 'node:zlib';

export function ownSignature(store,user){
 return store.get('signature:'+user.id)||{image:'',revision:0};
}
export async function saveSignature(store,user,input){
 const image=input.image;
 if(image!==''){
  const pic=signatureImage({image}),bad='Escolha uma imagem PNG ou JPEG válida no editor de assinatura.';
  assert(pic&&pic.w<=560&&pic.h<=180&&'data:image/png;base64,'+pic.bytes.toString('base64')===image,bad);
  const b=pic.bytes;
  try{
   const chunks=[];
   let i=8,ended=false;
   while(i+12<=b.length){
    const length=b.readUInt32BE(i),type=b.toString('ascii',i+4,i+8),end=i+length+8;
    assert(end+4<=b.length&&crc32(b.subarray(i+4,end))===b.readUInt32BE(end),bad);
    if(type==='IHDR')assert(i===8&&length===13&&b[24]===8&&[2,6].includes(b[25])&&!b[28],bad);
    else if(type==='IDAT')chunks.push(b.subarray(i+8,end));
    else if(type==='IEND'){ended=end+4===b.length;break;}
    else assert(['sRGB','pHYs','gAMA','cHRM','cICP'].includes(type),bad);
    i=end+4;
   }
   const expected=(pic.w*(b[25]===6?4:3)+1)*pic.h;
   assert(ended&&inflateSync(Buffer.concat(chunks),{maxOutputLength:expected}).length===expected,bad);
   const pdf=await PDFLib.PDFDocument.create();await pdf.embedPng(b);
  }catch{assert(false,bad);}
 }
 return store.update(s=>{
  const current=ownSignature(store,user);
  assert(current.revision===input.revision,'A assinatura mudou em outra janela. Recarregue antes de salvar.',409);
  const data={image,revision:current.revision+1};
  store.set('signature:'+user.id,data);
  recordAudit(s,user,image?'Assinatura gráfica atualizada':'Assinatura gráfica removida',user.id);
  return data;
 });
}
export function issueSignature(store,user){
 return {image:ownSignature(store,user).image,name:user.name,userId:user.id,role:user.function||roles[user.role],at:now()};
}
