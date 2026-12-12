// SPDX-License-Identifier: AGPL-3.0-or-later
import JSZip from '../public/vendor/jszip.min.cjs';
import {footerCredit, reportAssets, signatureImage, signatureText, unsignedBody} from './report-layout.mjs';
import {projectUrl} from './report-qr.mjs';

const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packages = 'http://schemas.openxmlformats.org/package/2006/relationships';
const ns = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="'+office+'" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
const esc = value => String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
function rel(id,kind,target,external=false) {
  return '<Relationship Id="'+id+'" Type="'+office+'/'+kind+'" Target="'+esc(target)+'"'+(external?' TargetMode="External"':'')+'/>';
}
function rels(items) {return declaration+'<Relationships xmlns="'+packages+'">'+items.join('')+'</Relationships>';}
function styleRun(text,bold=false,color='19303D',size=21){
  return '<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>'+(bold?'<w:b/>':'')+
    '<w:color w:val="'+color+'"/><w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+esc(text)+'</w:t></w:r>';
}
function p(content,pr='') {return '<w:p><w:pPr>'+pr+'</w:pPr>'+content+'</w:p>';}
const gap='<w:spacing w:after="50"/>';
function heading(label,alert=false) {
  const color=alert?'824108':'075B5C', fill=alert?'FAF0DC':'E6EFED';
  return p(styleRun(label,true,color,22),'<w:keepNext/><w:pBdr><w:left w:val="single" w:sz="15" w:space="5" w:color="'+color+'"/></w:pBdr><w:shd w:val="clear" w:fill="'+fill+'"/><w:spacing w:before="120" w:after="70"/><w:ind w:left="120"/>');
}
function drawing(rid,label,width,height,id) {
  const cx=Math.round(width*12700),cy=Math.round(height*12700); // Pontos tipográficos → EMUs do Word.
  return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+id+'" name="'+esc(label)+'" descr="'+esc(label)+'"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="'+esc(label)+'"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="'+rid+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
}
function table(rows,widths,{border=false,header=false}={}) {
  if (!rows.length) return '';
  const bounds=border?'<w:tblBorders><w:top w:val="single" w:sz="5" w:color="9AB9B4"/><w:bottom w:val="single" w:sz="5" w:color="9AB9B4"/><w:insideH w:val="single" w:sz="3" w:color="D9E4E1"/></w:tblBorders>':'';
  const margins='<w:tblCellMar><w:top w:w="35" w:type="dxa"/><w:left w:w="45" w:type="dxa"/><w:bottom w:w="35" w:type="dxa"/><w:right w:w="45" w:type="dxa"/></w:tblCellMar>';
  return '<w:tbl><w:tblPr><w:tblW w:w="'+widths.reduce((a,b)=>a+b,0)+'" w:type="dxa"/>'+bounds+'<w:tblLayout w:type="fixed"/>'+margins+'</w:tblPr><w:tblGrid>'+widths.map(n=>'<w:gridCol w:w="'+n+'"/>').join('')+'</w:tblGrid>'+rows.map((cells,i)=>'<w:tr>'+(header&&i===0?'<w:trPr><w:tblHeader/></w:trPr>':'')+cells.map((cell,j)=>'<w:tc><w:tcPr><w:tcW w:w="'+widths[j]+'" w:type="dxa"/>'+(header&&i===0?'<w:shd w:val="clear" w:fill="E6EFED"/>':'')+'<w:vAlign w:val="center"/></w:tcPr>'+cell+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>';
}
function inlineUrl(rid,label,size=18) {
  return '<w:hyperlink r:id="'+rid+'">'+styleRun(label,false,'006A70',size)+'</w:hyperlink>';
}
const fieldPage='<w:fldSimple w:instr="PAGE"><w:r><w:t>1</w:t></w:r></w:fldSimple>';
export async function illustratedWord(d) {
  const z=new JSZip(), assets=reportAssets(), bodyRels=[rel('footer','footer','footer1.xml'),rel('brand','image','media/mosaico.png')];
  const footerRels=[rel('wolf','image','media/autor.png'),rel('qr','image','media/site.png'),rel('site','hyperlink',projectUrl,true)];
  z.file('word/media/mosaico.png',assets.brand); z.file('word/media/autor.png',assets.wolf); z.file('word/media/site.png',assets.qr);
  let linkIndex=0, drawingIndex=8;
  function textParagraph(value,{bold=false,color='19303D',size=21,props=gap}={}) {
    return String(value??'').split(/\r?\n/).map(line=>p(line.split(/(https?:\/\/[^\s]+)/g).map(part=>{
      if (!/^https?:\/\//i.test(part)) return styleRun(part,bold,color,size);
      const rid='link'+(++linkIndex);bodyRels.push(rel(rid,'hyperlink',part,true));
      return inlineUrl(rid,part,size);
    }).join(''),props)).join('');
  }
  function dataRows(data) {
    if (!data.columns.length || !data.rows.length) return '';
    // Muitos campos longos da ata ou das rotinas infantis continuariam ilegíveis em nove colunas A4.
    if (data.columns.length > 5) return data.rows.map(row=>row.map((value,j)=>value!==''&&value!=null?
      textParagraph(data.columns[j]+': '+value,{bold:j===0,size:20,props:j===0?'<w:keepNext/><w:spacing w:before="120" w:after="35"/>':gap}):'').join('')).join('');
    const widths=data.columns.map(()=>Math.floor(10150/data.columns.length));
    return table([data.columns,...data.rows].map((row,i)=>row.map(v=>textParagraph(v,{bold:i===0,size:19}))),widths,{border:true,header:true});
  }
  const body=[table([[textParagraph(d.school||'Mosaico',{bold:true,size:22,color:'075B5C'}),p(drawing('brand','Mosaico',69,23,1),'<w:jc w:val="right"/>')]], [8000,2150]),
    textParagraph(d.title,{bold:true,size:38,props:'<w:keepNext/><w:spacing w:before="170" w:after="155"/>'})];
  if (d.reportDetails) {
    const r=d.reportDetails;
    body.push(textParagraph(r.meta1,{bold:true}),textParagraph(r.meta2),textParagraph(r.meta3),heading('Frequência'),textParagraph(r.frequency));
    if (r.summary) body.push(heading('Síntese'),textParagraph(r.summary));
    body.push(heading('Intercorrências do período ('+r.incidents.length+')',true));
    if (!r.incidents.length) body.push(textParagraph('Sem intercorrências no período selecionado.'));
    for (const entry of r.incidents) {
      body.push(textParagraph(entry.heading,{bold:true,color:'824108',props:'<w:keepNext/><w:spacing w:before="80" w:after="35"/>'}));
      if (entry.description) body.push(textParagraph(entry.description));
      if (entry.justification) body.push(textParagraph('Justificativa: '+entry.justification));
      body.push(textParagraph('Providência: '+(entry.action||'Não informada')));
    }
    if (r.pending) body.push(heading('Acompanhamentos pendentes'),textParagraph(r.pending));
    body.push(textParagraph(r.contact,{size:18,color:'536366'}));
  } else {
    body.push(...unsignedBody(d).map(t=>textParagraph(t)),dataRows(d));
  }
  if (d.signatures?.length) {
    body.push(heading('Assinaturas'));
    d.signatures.forEach((entry,i)=>{
      const sig=signatureImage(entry);
      if (sig) {
        const name='assinatura-'+(i+1)+'.png',rid='sign'+(i+1),scale=Math.min(130/sig.w,42/sig.h);
        z.file('word/media/'+name,sig.bytes);bodyRels.push(rel(rid,'image','media/'+name));
        body.push(p(drawing(rid,'Assinatura de '+entry.name,sig.w*scale,sig.h*scale,++drawingIndex),'<w:keepNext/>'));
      }
      body.push(textParagraph(signatureText(entry,d.recordId),{size:19}));
    });
  } else if (d.kind==='report'||d.kind==='council') body.push(textParagraph('Documento ainda sem assinatura.',{size:18}));
  if (d.annex) body.push(heading(d.annex.title),...d.annex.lines.map(t=>textParagraph(t)),dataRows(d.annex));
  const footer=table([[p(drawing('wolf','Marca de Rodolfo Lobato',28,28,3)),p(styleRun('Mosaico · AlcateIA',true,'19303D',16))+p(styleRun(footerCredit,false,'495A60',14)),p(styleRun('Página ',false,'495A60',15)+fieldPage,'<w:jc w:val="right"/>')+p(inlineUrl('site',projectUrl.replace(/^https:\/\//,''),14),'<w:jc w:val="right"/>'),p(drawing('qr','QR para a página pública do Mosaico',49,49,4),'<w:jc w:val="right"/>')]], [690,5220,3180,1060]);
  z.file('word/footer1.xml',declaration+'<w:ftr '+ns+'>'+footer+'<w:p><w:pPr><w:spacing w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p></w:ftr>');
  z.file('word/_rels/footer1.xml.rels',rels(footerRels));
  z.file('[Content_Types].xml',declaration+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>');
  z.file('_rels/.rels',rels([rel('doc','officeDocument','word/document.xml')]));
  z.file('word/_rels/document.xml.rels',rels(bodyRels));
  z.file('word/document.xml',declaration+'<w:document '+ns+'><w:body>'+body.join('')+'<w:sectPr><w:footerReference w:type="default" r:id="footer"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="850" w:bottom="1580" w:left="870" w:right="870" w:header="470" w:footer="310"/></w:sectPr></w:body></w:document>');
  return z.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
}
