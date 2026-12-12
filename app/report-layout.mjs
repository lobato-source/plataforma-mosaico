// SPDX-License-Identifier: AGPL-3.0-or-later
import fs from 'node:fs';
import PDFLib from './vendor/pdf-lib.cjs';
import {embeddedFont} from './embedded-fonts.mjs';
import {projectUrl, qrPng} from './report-qr.mjs';

const {PDFDocument, PDFName, PDFString, rgb} = PDFLib;
const ink = rgb(.09,.19,.24), muted = rgb(.27,.35,.38), teal = rgb(.02,.38,.38);
const mist = rgb(.89,.93,.92), gold = rgb(.61,.30,.08), sand = rgb(.98,.94,.86);
const margin = 43, bottom = 84, width = 595.28, height = 841.89, inner = width - 2 * margin;
export const footerCredit = 'Rodolfo Lobato · Desenvolvimento e Suporte';
let assets;
export function reportAssets() {
  return assets ??= {
    brand: fs.readFileSync(new URL('../public/assets/mosaico-transparente.png', import.meta.url)),
    wolf: fs.readFileSync(new URL('../public/assets/rodolfo-lobo-transparente.png', import.meta.url)),
    qr: qrPng()
  };
}
export function signatureImage(s) {
  if (!s?.image || typeof s.image !== 'string' || s.image.length > 219000 ||
      !s.image.startsWith('data:image/png;base64,iVBORw0KGgo')) return null;
  const bytes = Buffer.from(s.image.slice('data:image/png;base64,'.length), 'base64');
  if (bytes.length < 33 || bytes.length > 160 * 1024) return null;
  const w = bytes.readUInt32BE(16), h = bytes.readUInt32BE(20);
  if (!w || !h || w > 8192 || h > 8192 || w*h > 16000000) return null;
  return {bytes, w, h};
}

function stampTime(value) {
  const time = new Date(value);
  return Number.isFinite(time.getTime()) ? time.toLocaleString('pt-BR', {timeZone: 'America/Sao_Paulo'}) + ' (Brasília)' : '';
}
export function signatureText(s, recordId) {
  return ['Assinado eletronicamente por ' + s.name, s.role, stampTime(s.at)].filter(Boolean).join(' · ') +
    (recordId ? '. Registro ' + recordId + '.' : '.');
}

// A lista usada no PDF/Word deixa a assinatura registrada junto da rubrica correspondente.
export function unsignedBody(d) {
  const result = [];
  for (const line of d.lines) {
    if (d.annex && line === d.annex.title) break;
    if (line !== 'Documento ainda sem assinatura.' && !String(line).startsWith('Assinado eletronicamente por ')) result.push(line);
  }
  return result;
}

function addPdfLink(doc, page, url, rect) {
  if (!/^https?:\/\//i.test(url)) return;
  const annotation = doc.context.register(doc.context.obj({Type:'Annot', Subtype:'Link', Rect:rect, Border:[0,0,0],
    A:{Type:'Action', S:'URI', URI:PDFString.of(url)}}));
  let list = page.node.Annots();
  if (!list) {list = doc.context.obj([]); page.node.set(PDFName.of('Annots'), list);}
  list.push(annotation);
}

export async function documentFooters(pdf, pages, font) {
  const a = reportAssets();
  const wolf = await pdf.embedPng(a.wolf), qr = await pdf.embedPng(a.qr);
  const address = projectUrl.replace(/^https:\/\//, '');
  for (const [idx, page] of pages.entries()) {
    const right = page.getWidth() - margin;
    page.drawLine({start:{x:margin,y:70},end:{x:right,y:70},thickness:.65,color:mist});
    page.drawImage(wolf, {x:margin,y:31,...wolf.scaleToFit(31,30)});
    page.drawText('Mosaico · AlcateIA', {x:margin+39,y:49,font,size:8,color:ink});
    page.drawText(footerCredit, {x:margin+39,y:36,font,size:7,color:muted});
    const size = 49, qx = right - size, tx = qx - 7;
    page.drawImage(qr, {x:qx,y:15,width:size,height:size});
    const pageNumber = 'Página '+(idx+1)+' de '+pages.length;
    page.drawText(pageNumber, {x:tx-font.widthOfTextAtSize(pageNumber,8),y:49,font,size:8,color:muted});
    page.drawText(address, {x:tx-font.widthOfTextAtSize(address,7.5),y:35,font,size:7.5,color:teal});
    addPdfLink(pdf,page,projectUrl,[tx-font.widthOfTextAtSize(address,7.5),18,right,64]);
  }
}

export async function illustratedPdf(d) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(d.title); pdf.setAuthor('Mosaico · AlcateIA'); pdf.setSubject(d.school || 'Mosaico');
  const font = await embeddedFont(pdf,'Regular'), bold = await embeddedFont(pdf,'Bold');
  const logo = await pdf.embedPng(reportAssets().brand);
  const mapped = new Map();
  function safe(value) {
    return Array.from(String(value ?? '').replace(/\r\n?/g,'\n'), char => {
      if (char === '\n') return char;
      if (char === '\t') return ' ';
      if (!mapped.has(char)) {
        try {font.encodeText(char); mapped.set(char,char);}
        catch {mapped.set(char,'?');}
      }
      return mapped.get(char);
    }).join('');
  }
  function wrap(text, face, size, max) {
    const out = [];
    for (const para of safe(text).split('\n')) {
      let line = '';
      for (const word of para.split(/\s+/).filter(Boolean)) {
        if (line && face.widthOfTextAtSize(line+' '+word,size) <= max) {line += ' '+word; continue;}
        if (line) out.push(line);
        line = '';
        if (face.widthOfTextAtSize(word,size) <= max) {line = word; continue;}
        for (const ch of word) {
          if (line && face.widthOfTextAtSize(line+ch,size) > max) {out.push(line); line='';}
          line += ch;
        }
      }
      out.push(line);
    }
    return out;
  }
  let page, y;
  const pages = [];
  function newPage() {
    page = pdf.addPage([width,height]); pages.push(page); y = height-45;
    const dims = logo.scaleToFit(80,27);
    page.drawImage(logo,{x:width-margin-dims.width,y:y-15,...dims});
    const schoolLines = wrap(d.school || 'Mosaico',bold,11,inner-100);
    for (const line of schoolLines) {page.drawText(line,{x:margin,y,font:bold,size:11,color:ink}); y-=14;}
    y = Math.min(y-2,height-76);
    page.drawLine({start:{x:margin,y},end:{x:width-margin,y},color:teal,thickness:1.2});
    y-=26;
  }
  function room(n) {if (y-n < bottom) newPage();}
  function paragraph(text,{size=10,face=font,color=ink,indent=0,gap=4,leading=size+4}={}) {
    if (text === '' || text == null) return;
    const lines = wrap(text,face,size,inner-indent), links = String(text).match(/https?:\/\/[^\s]+/g) || [];
    for (const line of lines) {
      room(leading);
      page.drawText(line,{x:margin+indent,y,size,font:face,color});
      for (const match of line.matchAll(/https?:\/\/[^\s]+/g)) {
        const x=margin+indent+face.widthOfTextAtSize(line.slice(0,match.index),size);
        addPdfLink(pdf,page,links.find(l=>l.startsWith(match[0]))||match[0],[x,y-2,x+face.widthOfTextAtSize(match[0],size),y+size]);
      }
      y-=leading;
    }
    y-=gap;
  }
  function heading(label, incident=false) {
    room(55);
    y-=4;
    page.drawRectangle({x:margin,y:y-5,width:inner,height:20,color:incident?sand:mist});
    page.drawRectangle({x:margin,y:y-5,width:3,height:20,color:incident?gold:teal});
    page.drawText(label,{x:margin+9,y,font:bold,size:10,color:incident?gold:teal});
    y-=23;
  }
  function rows(data) {
    for (const row of data.rows) {
      room(29);
      row.forEach((value,i) => {
        if (value !== '' && value != null) paragraph(data.columns[i]+': '+value,{size:9.5,gap:1});
      });
      y-=3;
      if (y>bottom+8) page.drawLine({start:{x:margin,y},end:{x:width-margin,y},color:mist,thickness:.5});
      y-=9;
    }
  }
  newPage();
  paragraph(d.title,{size:19,face:bold,leading:23,gap:10});
  if (d.reportDetails) {
    const r = d.reportDetails;
    paragraph(r.meta1,{face:bold}); paragraph(r.meta2); paragraph(r.meta3);
    heading('Frequência');
    paragraph(r.frequency);
    if (r.summary) {heading('Síntese'); paragraph(r.summary);}
    heading('Intercorrências do período ('+r.incidents.length+')',true);
    if (!r.incidents.length) paragraph('Sem intercorrências no período selecionado.');
    for (const entry of r.incidents) {
      room(41);
      paragraph(entry.heading,{face:bold,size:10,color:gold,gap:2});
      if (entry.description) paragraph(entry.description,{indent:10,gap:2});
      if (entry.justification) paragraph('Justificativa: '+entry.justification,{indent:10,gap:2});
      paragraph('Providência: '+(entry.action||'Não informada'),{indent:10,gap:6});
    }
    if (r.pending) {heading('Acompanhamentos pendentes'); paragraph(r.pending);}
    paragraph(r.contact,{size:9,color:muted});
  } else {
    for (const item of unsignedBody(d)) paragraph(item);
    if (d.rows.length) {heading('Registros'); rows(d);}
  }
  if (d.signatures?.length) {
    heading('Assinaturas');
    for (const signature of d.signatures) {
      const image = signatureImage(signature);
      if (image) {
        const pic = await pdf.embedPng(image.bytes);
        const dims = pic.scaleToFit(130,42); room(dims.height+40);
        page.drawImage(pic,{x:margin,y:y-dims.height+3,...dims}); y-=dims.height+5;
      }
      paragraph(signatureText(signature,d.recordId),{size:9});
    }
  } else if (d.kind==='report' || d.kind==='council') paragraph('Documento ainda sem assinatura.',{size:9,color:muted});
  if (d.annex) {
    heading(d.annex.title);
    for (const item of d.annex.lines) paragraph(item);
    rows(d.annex);
  }
  await documentFooters(pdf,pages,font);
  return Buffer.from(await pdf.save());
}
