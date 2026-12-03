// SPDX-License-Identifier: AGPL-3.0-or-later
import {stages,classSeries} from '../public/school-stages.mjs';
import fs from 'node:fs';
import JSZip from '../public/vendor/jszip.min.cjs';
import PDFLib from './vendor/pdf-lib.cjs';
import {amendmentType} from '../public/record-editing.mjs';
import {embeddedFont} from './embedded-fonts.mjs';
import {assert,now} from './domain.mjs';
import {careDocument,planDocument,planPdf} from './pedagogical-exports.mjs';
import {gradeTotal} from './school.mjs';
import {norm} from './institution.mjs';
import {followupIndex} from './followup-class.mjs';
import {periodLabel,lessonPeriod} from '../public/periods.mjs';
const {PDFDocument,rgb,PDFName,PDFString}=PDFLib;
const xml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const date=v=>v?String(v).slice(0,10).split('-').reverse().join('/'):'';
export const fileName=v=>String(v).normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[^a-zA-Z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,180);
const footer='Mosaico · AlcateIA | Rodolfo Lobato · Desenvolvimento e Suporte';
const amendmentCollections=new Set(['reports','councils','studyPlans','secondCalls','careRecords','incidents']);
function amendmentDocument(kind,record,school){
 const label=amendmentType(kind,record);
 assert(label&&record.amendments?.length,'Este registro não possui adendos.',404);
 const time=item=>new Date(item.at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
 return {kind:'amendments',title:'Adendos · '+label,school,filename:fileName('Adendos_'+record.id),document:true,
  lines:['Registro original '+record.id+' · revisão '+record.revision,'Cada adendo identifica a autoria da correção. As assinaturas do documento original correspondem à revisão indicada.'],
  columns:['Adendo','Data e hora (Brasília)','Autoria e função','Retificação'],
  rows:record.amendments.map((a,i)=>[i+1,time(a),a.author+' · '+a.role,a.note])};
}
function attachAmendments(doc,kind,record){
 if(!record?.amendments?.length)return doc;
 const annex=amendmentDocument(kind,record,doc.school);
 doc.annex=annex;
 doc.lines.push(annex.title,...annex.lines,...annex.rows.map(([n,date,author,note])=>n+'. '+date+' · '+author+' — '+note));
 return doc;
}
export function exportData(s,u,v){
 if(['early-report','study-plan'].includes(v.kind)){
  assert(['admin','gestao','docente'].includes(u.role),'Exportação reservada à equipe escolar.',403);
  const doc=v.kind==='study-plan'?planDocument(s,v):careDocument(s,v);
  doc.filename=fileName(doc.filename);return v.kind==='study-plan'?attachAmendments(doc,'studyPlans',s.studyPlans.find(x=>x.id===v.id)):doc;
 }
 const school=s.schools.find(x=>x.id===v.schoolId)||s.schools[0];let title='',columns=[],rows=[],lines=[],filename='';
 const name=id=>s.students.find(p=>p.id===id)?.name||'Estudante';const cls=id=>s.classes.find(c=>c.id===id)?.name||'';
 if(v.kind==='amendments'){
  assert(['admin','gestao','docente'].includes(u.role),'Consulta de adendos reservada à equipe escolar.',403);
  assert(amendmentCollections.has(v.collection),'Tipo de registro inválido.');
  const record=s[v.collection].find(item=>item.id===v.id);
  assert(record,'Registro não encontrado neste acesso.',404);
  return amendmentDocument(v.collection,record,school?.name||'Mosaico');
 }
 if(v.kind==='students'){
  assert(u.role!=='estudante'&&u.role!=='rede','Exportação indisponível neste perfil.',403);title='Estudantes por turma';columns=['Matrícula','Estudante','Turma','Situação','Etapa','Ano ou série de escolaridade','Ano letivo'];rows=s.students.filter(p=>!v.classId||p.classId===v.classId).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(p=>{const c=s.classes.find(g=>g.id===p.classId);return [p.registration,p.name,c?.name||'',p.status,stages[c?.stage||'regular'],classSeries(c),c?.year||''];});
 }else if(v.kind==='grades'){
  assert(u.role!=='rede','Exportação indisponível neste perfil.',403);title='Notas e faltas por período letivo';columns=['Matrícula','Estudante','Turma','Disciplina','Ano','Período (número)','Período letivo','Nota final','Faltas','Origem das faltas','Oferta de recuperação','Estratégia','Devolutiva / novo plano'];rows=s.grades.filter(g=>(!v.classId||g.classId===v.classId)&&(!v.trimester||g.trimester===+v.trimester)&&(!v.year||g.year===+v.year)&&(!v.subject||g.subject===v.subject)).map(g=>{
   const lessons=new Set(s.lessons.filter(l=>l.classId===g.classId&&l.subject===g.subject&&l.trimester===g.trimester&&+l.date.slice(0,4)===g.year).map(l=>l.id));const abs=s.attendance.filter(a=>a.studentId===g.studentId&&lessons.has(a.lessonId)).flatMap(a=>a.statuses).filter(x=>x!=='P').length;
   return [s.students.find(p=>p.id===g.studentId)?.registration,name(g.studentId),cls(g.classId),g.subject,g.year,g.trimester,periodLabel(s,g.schoolId,g.year,g.trimester),gradeTotal(g)??'',g.importedAbsences??abs,g.importedAbsences==null?'Chamadas registradas':'Consolidado importado',g.recoveryDate||'',g.recoveryStrategy||'',g.recoveryNext||''];}).sort((a,b)=>String(a[1]).localeCompare(String(b[1]),'pt-BR'));
  lines.push('Falta justificada permanece contabilizada como falta. Confira a regra institucional antes do lançamento oficial. Consolidado importado substitui a contagem das chamadas deste período; não é somado a ela.');
 }else if(v.kind==='contents'){
  title='Conteúdos das aulas';columns=['Data','Turma','Disciplina','Período letivo','Aula','Objetivos','Conteúdo','Links','Arquivos da aula'];rows=s.lessons.filter(l=>(!v.classId||l.classId===v.classId)&&(!v.trimester||l.trimester===+v.trimester)&&(!v.year||+l.date.slice(0,4)===+v.year)&&(!v.query||norm(l.title+' '+l.subject).includes(norm(v.query)))).sort((a,b)=>a.date.localeCompare(b.date)).map(l=>[date(l.date),cls(l.classId),l.subject,lessonPeriod(s,l),l.title,l.objectives,l.content,l.links.map(x=>x.label+' | '+x.url).join('\n'),(l.materials||[]).map(m=>m.name).join('\n')]);
 }else if(v.kind==='network'){
  assert(['admin','rede'].includes(u.role),'Indicadores reservados à rede.',403);title='Panorama da rede';columns=['Escola','Turmas','Estudantes ativos','Aulas'];rows=(s.metrics||[]).map(x=>[x.school,x.classes,x.students,x.lessons]);
 }else if(v.kind==='report'){
  const r=s.reports.find(x=>x.id===v.id);assert(r,'Relatório não encontrado ou não autorizado.',404);const p=r.snapshot;
  title='Relatório individual · '+p.studentName;filename=[p.studentName,r.subject,p.className,r.createdAt.slice(0,10)].join('_');
  lines=[p.schoolName,`Estudante: ${p.studentName} | Matrícula: ${p.registration||'não informada'}`,`Turma: ${p.className} | Disciplina(s): ${r.subject}`,`Período: ${date(r.from)} a ${date(r.to)}${r.trimester?' | '+(p.periodLabel||periodLabel(s,r.schoolId,r.year,r.trimester)):''}`,`Frequência nos tempos registrados: ${p.present} presenças; ${p.absences} faltas, sendo ${p.justified} justificadas e ${p.pendingJustifications} justificativas pendentes.`,r.summary].filter(Boolean);
  columns=['Data / Disciplina','Intercorrência e contexto','Providência'];rows=p.incidents.map(x=>[date(x.date)+' · '+x.subject,x.kind+': '+x.description+(x.justification?' Justificativa: '+x.justification:''),x.action||'Não informada']);
  if(!rows.length)lines.push('Sem intercorrências no período selecionado.');
  if(p.pending.length)lines.push('Encaminhamentos anteriores ainda pendentes: '+p.pending.map(x=>x.description+' · '+x.responsible+(x.deadline?' · '+date(x.deadline):'')).join('; '));
  lines.push('O(a) professor(a) está à disposição dos pais/responsáveis para esclarecimentos pelos canais da escola.');
  lines.push(...signatureLines(r));
 }else if(v.kind==='council'){
  const c=s.councils.find(x=>x.id===v.id);assert(c,'Conselho não encontrado ou não autorizado.',404);title='Conselho de classe · '+cls(c.classId);lines=[`Data: ${date(c.date)} | Ano: ${c.year} | ${periodLabel(s,c.schoolId,c.year,c.trimester)} | ${c.status}`,c.summary,...signatureLines(c)];const hasNotes=c.entries.some(entry=>entry.observations);
  columns=['Estudante','Avanços','Dificuldades','Encaminhamento','Responsável / Prazo','Situação',...(hasNotes?['Observações']:[])];
  rows=c.entries.map(x=>[x.studentName||name(x.studentId),x.strengths,x.difficulties,x.actions,x.responsible+(x.deadline?' · '+date(x.deadline):''),x.status,...(hasNotes?[x.observations||'']:[])]);
 }else if(v.kind==='requests'){
  title='Solicitações de conversa';columns=['Estudante','Turma','Período letivo','Motivo','Situação','Retorno'];const tracking=followupIndex(s);rows=s.requests.filter(x=>!v.classId||tracking.resolve(x)===v.classId).map(x=>[x.studentName||name(x.studentId),cls(tracking.resolve(x)),periodLabel(s,x.schoolId,x.year,x.trimester),x.reason,x.status,x.notes]);
 }else if(v.kind==='bulletins'){
  title='Mural escolar';columns=['Data','Título','Informações'];rows=s.bulletins.map(x=>[date(x.date),x.title,x.body]);
 }else assert(false,'Tipo de exportação inválido.');
 const doc={kind:v.kind,title,school:school?.name||'Mosaico',columns,rows,lines,document:['report','council'].includes(v.kind),filename:fileName(filename||title+'_'+(v.classId?cls(v.classId)+'_':'')+now().slice(0,10))};
 const collection={report:'reports',council:'councils'}[v.kind];
 return collection?attachAmendments(doc,collection,s[collection].find(x=>x.id===v.id)):doc;
}
function signatureLines(r){return r.signatures.length?r.signatures.map(x=>`Assinado eletronicamente por ${x.name} · ${x.role} · ${new Date(x.at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})} (Brasília). Registro ${r.id}.`):['Documento ainda sem assinatura.'];}
export async function pdfFile(d){
 const doc=await PDFDocument.create();doc.setTitle(d.title);doc.setAuthor('Mosaico · AlcateIA');const font=await embeddedFont(doc,'Regular'),bold=await embeddedFont(doc,'Bold');const logo=await doc.embedPng(fs.readFileSync(new URL('../public/assets/mosaico-transparente.png',import.meta.url)));let p,y;const pages=[];
 const clean=t=>[...String(t??'').replace(/[–—]/g,'-')].map(c=>{try{font.encodeText(c);return c;}catch{return c==='\n'?'\n':'?';}}).join('');
 const add=()=>{p=doc.addPage([595.28,841.89]);pages.push(p);p.drawImage(logo,{x:453,y:790,...logo.scaleToFit(100,40)});y=786;draw(d.school,9,bold,395);y=Math.min(y-8,755);};
 const draw=(text,size=9,f=font,width=515)=>{const originalUrls=String(text??'').match(/https?:\/\/[^\s]+/g)||[];for(const para of clean(text).split('\n')){let line='';const words=para.split(/\s+/).flatMap(w=>w.length>65?w.match(/.{1,60}/g):[w]);const emit=()=>{if(y<58)add();p.drawText(line,{x:40,y,size,font:f,color:rgb(.09,.21,.28)});for(const m of line.matchAll(/https?:\/\/[^\s]+/g)){const url=m[0],x=40+f.widthOfTextAtSize(line.slice(0,m.index),size);const a=doc.context.register(doc.context.obj({Type:'Annot',Subtype:'Link',Rect:[x,y-2,x+f.widthOfTextAtSize(url,size),y+size],Border:[0,0,0],A:{Type:'Action',S:'URI',URI:PDFString.of(originalUrls.find(u=>u.startsWith(url))||url)}}));let list=p.node.Annots();if(!list){list=doc.context.obj([]);p.node.set(PDFName.of('Annots'),list);}list.push(a);}y-=size+4;};for(const w of words){if(line&&f.widthOfTextAtSize(line+' '+w,size)>width){emit();line='';}line+=(line?' ':'')+w;}emit();}};
 add();draw(d.title,14,bold);y-=5;for(const l of d.lines)draw(l);y-=7;
 for(const row of d.rows){if(d.kind==='report')draw(row[0]+' | '+row[1]+' | Providência: '+row[2],9);else for(let i=0;i<d.columns.length;i++)if(row[i]!==''&&row[i]!=null)draw(d.columns[i]+': '+row[i],8.5);y-=5;}
 pages.forEach((page,i)=>{page.drawText(footer,{x:40,y:28,size:7,font});page.drawText(`${i+1}/${pages.length}`,{x:520,y:28,size:7,font});});return Buffer.from(await doc.save());
}
function csvFile(d){const cell=v=>{let t=String(v??'');if(/^[=+@\-\t\r]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"';};return Buffer.from('\uFEFF'+[...(d.document?d.lines.map(l=>[l]):[]),d.columns,...d.rows].map(r=>r.map(cell).join(';')).join('\r\n'),'utf8');}
async function xlsxFile(d){const z=new JSZip(),ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';const col=n=>{let r='';for(n++;n;n=Math.floor((n-1)/26))r=String.fromCharCode(65+(n-1)%26)+r;return r;};const cell=(v,i,n)=>typeof v==='number'?`<c r="${col(i)}${n}"><v>${v}</v></c>`:`<c r="${col(i)}${n}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
 z.file('[Content_Types].xml','<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
 z.file('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
 z.file('xl/workbook.xml',`<workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Mosaico" sheetId="1" r:id="rId1"/></sheets></workbook>`);
 z.file('xl/_rels/workbook.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>');
 z.file('xl/worksheets/sheet1.xml',`<worksheet xmlns="${ns}"><sheetData>${[...(d.document?d.lines.map(l=>[l]):[]),d.columns,...d.rows].map((r,i)=>`<row r="${i+1}">${r.map((v,j)=>cell(v,j,i+1)).join('')}</row>`).join('')}</sheetData></worksheet>`);return z.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
}
async function docxFile(d){const z=new JSZip(),w='http://schemas.openxmlformats.org/wordprocessingml/2006/main';const p=t=>`<w:p><w:r><w:t xml:space="preserve">${xml(t)}</w:t></w:r></w:p>`;let rels=[],num=0;const paragraph=t=>{const parts=String(t).split(/(https?:\/\/[^\s]+)/g);return '<w:p>'+parts.map(t=>{if(/^https?:\/\//.test(t)){const rid='link'+(++num);rels.push(`<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${xml(t)}" TargetMode="External"/>`);return `<w:hyperlink r:id="${rid}"><w:r><w:rPr><w:color w:val="087F83"/><w:u w:val="single"/></w:rPr><w:t>${xml(t)}</w:t></w:r></w:hyperlink>`;}return `<w:r><w:t xml:space="preserve">${xml(t)}</w:t></w:r>`;}).join('')+'</w:p>';};
 const body=[d.school,d.title,...d.lines].map(paragraph).join('')+`<w:tbl><w:tblPr><w:tblBorders><w:bottom w:val="single" w:sz="4"/><w:insideH w:val="single" w:sz="4"/></w:tblBorders></w:tblPr>${[d.columns,...d.rows].map(r=>'<w:tr>'+r.map(x=>'<w:tc>'+String(x??'').split('\n').map(paragraph).join('')+'</w:tc>').join('')+'</w:tr>').join('')}</w:tbl>`+p(footer);
 z.file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');z.file('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');z.file('word/document.xml',`<w:document xmlns:w="${w}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="850" w:bottom="850" w:left="850" w:right="850"/></w:sectPr></w:body></w:document>`);z.file('word/_rels/document.xml.rels',`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`);return z.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
}
async function planWithAnnex(plan){
 const source=await planPdf(plan);
 if(!plan.annex)return source;
 const result=await PDFDocument.load(source);
 const annex=await PDFDocument.load(await pdfFile(plan.annex));
 const pages=await result.copyPages(annex,annex.getPageIndices());
 for(const page of pages)result.addPage(page);
 return Buffer.from(await result.save());
}
export async function exportFile(d,format){assert(['pdf','xlsx','docx','csv'].includes(format),'Formato de exportação inválido.');const builders={pdf:d.kind==='study-plan'?planWithAnnex:pdfFile,xlsx:xlsxFile,docx:docxFile,csv:csvFile},types={pdf:'application/pdf',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',csv:'text/csv; charset=utf-8'};return {bytes:await builders[format](d),type:types[format],filename:d.filename+'.'+format};}
export async function zipReports(s,u,v){assert(Array.isArray(v.ids)&&v.ids.length>=1&&v.ids.length<=50,'Selecione de 1 a 50 relatórios.');const z=new JSZip();for(const id of v.ids){const r=exportData(s,u,{...v,kind:'report',id}),f=await exportFile(r,v.format||'pdf');z.file(f.filename.replace(/\.([^.]+)$/,`_${id.slice(0,8)}.$1`),f.bytes);}return {bytes:await z.generateAsync({type:'nodebuffer',compression:'DEFLATE'}),type:'application/zip',filename:'Mosaico_Relatorios_'+now().slice(0,10)+'.zip'};}
