// SPDX-License-Identifier: AGPL-3.0-or-later
import {assert} from './domain.mjs';
import {validDate} from './institution.mjs';
import {planBlocks,careFields} from '../public/education-rules.mjs';
import PDFLib from './vendor/pdf-lib.cjs';
import {embeddedFont} from './embedded-fonts.mjs';
import {documentFooters,signatureImage,signatureText} from './report-layout.mjs';

const formatDate=v=>v?String(v).slice(0,10).split('-').reverse().join('/'):'';
export function planDocument(s,request){
 const p=s.studyPlans.find(x=>x.id===request.id);
 assert(p,'Plano não encontrado neste acesso.',404);
 const scheduleNote='Confira o calendário do próximo período letivo ao definir os prazos de execução.';
 const blocks=[['Aprendizagens ainda não consolidadas',p.diagnosis],...Object.entries(planBlocks).map(([key,label],i)=>[
  (i+1)+'. '+label,key==='schedule'?[p[key],scheduleNote].filter(Boolean).join('\n'):p[key]
 ])];
 const identification=[['Unidade escolar',p.schoolName],['Estudante',p.studentName],['Série / turma',[p.series,p.className].filter(Boolean).join(' / ')],
  ['Componente curricular',p.subject],['Docente',p.teacher],['Períodos de recomposição',p.periodNames.join(', ')],['Ano de origem / execução',p.year+' / '+p.targetYear]];
 const placeDate=[p.city,formatDate(p.planDate)].filter(Boolean).join(', ');
 const title='Plano Individual de Estudos';
 const signs=['Docente','Estudante',request.signer==='Direção'?'Direção':'Coordenação pedagógica'];
 return {kind:'study-plan',title,school:p.schoolName,filename:'PIE_'+p.targetYear+'_'+p.studentName+'_'+p.subject,document:true,plan:{p,identification,blocks,placeDate,signs},
  columns:[],rows:[],lines:['Progressão parcial · '+p.targetYear,...identification.map(([k,v])=>k+': '+v),...blocks.map(([k,v])=>k+'\n'+(v||'—')),placeDate,
   signs.map(label=>label+' _____________________').join('   '),
   'Situação: '+p.status,...(p.delivered?['Entrega: '+formatDate(p.delivered)]:[]),...(p.formal?['Formalização: '+formatDate(p.formal)]:[]),...(p.finished?['Conclusão: '+formatDate(p.finished)]:[]),...(p.outcome?['Acompanhamento: '+p.outcome]:[])]};
}
export async function planPdf(d){
 const doc=await PDFLib.PDFDocument.create();doc.setTitle(d.title);doc.setAuthor('Mosaico');
 const regular=await embeddedFont(doc,'Regular'),bold=await embeddedFont(doc,'Bold');
 const {p,identification,blocks,placeDate,signs}=d.plan;
 const width=595.28,height=841.89,margin=43;
 let page,y;
 const pages=[];
 function newPage(){
  page=doc.addPage([width,height]);pages.push(page);y=height-51;
  if(pages.length>1){page.drawText('PIE · '+p.targetYear+' · continuação',{x:margin,y,size:10,font:bold});y-=25;}
 }
 function enough(n){if(y-n<83)newPage();}
 function paragraph(str,font=regular,size=11){
  for(const line of String(str||'—').split('\n')){
   let text='';
   const words=line.split(/\s+/).flatMap(word=>word.length>60?word.match(/.{1,55}/gu):[word]);
   for(const word of words){const test=text?text+' '+word:word;if(text&&font.widthOfTextAtSize(test,size)>width-2*margin){enough(15);page.drawText(text,{x:margin,y,size,font});y-=15;text=word;}else text=test;}
   enough(15);page.drawText(text,{x:margin,y,size,font});y-=15;
  }
 }
 newPage();paragraph('PROGRESSÃO PARCIAL · '+p.targetYear,bold,12);y-=4;paragraph(d.title,bold,19);y-=15;
 for(const [k,v] of identification)paragraph(k+': '+(v||'—'));
 y-=12;
 for(const [k,v] of blocks){enough(53);paragraph(k,bold,11);paragraph(v);y-=12;}
 if(p.delivered||p.formal||p.finished||p.outcome){enough(48);paragraph('Acompanhamento',bold,11);paragraph([p.delivered&&'Entrega: '+formatDate(p.delivered),p.formal&&'Formalização: '+formatDate(p.formal),p.finished&&'Conclusão: '+formatDate(p.finished)].filter(Boolean).join('   '));if(p.outcome)paragraph(p.outcome);y-=10;}
 enough(100);paragraph(placeDate);y-=36;
 signs.forEach((sign,i)=>{const x=margin+i*174;page.drawLine({start:{x,y},end:{x:x+154,y},thickness:.55});page.drawText(sign,{x:x+(154-regular.widthOfTextAtSize(sign,8))/2,y:y-15,size:8,font:regular});});
 y-=35;
 paragraph('Situação do plano: '+p.status,regular,9);
 for(const signature of d.signatures||[]){
  const image=signatureImage(signature);
  if(image){const mark=await doc.embedPng(image.bytes),dims=mark.scaleToFit(125,38);enough(dims.height+36);page.drawImage(mark,{x:margin,y:y-dims.height,...dims});y-=dims.height+12;}
  paragraph(signatureText(signature),regular,9);
 }
 await documentFooters(doc,pages,regular);
 return Buffer.from(await doc.save());
}
export function careDocument(s,v){
 const group=s.classes.find(c=>c.id===v.classId&&['creche','pre'].includes(c.stage));assert(group,'Turma não disponível.',404);
 const from=validDate(v.from),to=validDate(v.to);assert(from<=to,'Confira as datas do relatório.');
 const titles={all:'Registros da turma',individual:'Histórico individual',pending:'Pendências',health:'Acidentes, lesões e saúde',contacts:'Comunicações',timeline:'Cronologia de acompanhamento',categories:'Resumo por categoria'};
 assert(Object.hasOwn(titles,v.mode),'Tipo de relatório inválido.');
 const names=new Map(s.students.map(p=>[p.id,p.socialName||p.name]));
 const identity=id=>v.coded===false&&names.has(id)?names.get(id):'Criança '+id;
 const individual=v.mode==='individual';
 if(individual)assert(s.students.some(k=>k.id===v.studentId&&(k.classId===group.id||k.history?.some(p=>p.classId===group.id)))||s.careRecords.some(r=>r.classId===group.id&&r.children.some(p=>p.studentId===v.studentId)),'Escolha uma criança da turma.');
 let list=s.careRecords.filter(r=>r.classId===group.id&&r.date>=from&&r.date<=to&&(v.mode==='timeline'||r.status!=='Cancelado'));
 if(individual)list=list.filter(r=>r.children.some(x=>x.studentId===v.studentId));
 if(v.mode==='pending')list=list.filter(r=>r.pendingStatus==='Pendente');
 if(v.mode==='health')list=list.filter(r=>['Acidente ou queda','Lesão ou marca observada','Alteração de saúde observada'].includes(r.category));
 if(v.mode==='contacts')list=list.filter(r=>r.communication||r.type==='Comunicação ou providência');
 list.sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 const lines=[group.name+' · '+formatDate(from)+' a '+formatDate(to)];
 if(individual)lines.push(identity(v.studentId));
 let rows,columns;
 if(v.mode==='categories'){
  const counts=new Map();for(const r of list)counts.set(r.category,(counts.get(r.category)||0)+1);
  columns=['Categoria','Total de registros'];rows=[...counts].sort((a,b)=>a[0].localeCompare(b[0],'pt-BR'));
 }else if(v.mode==='timeline'){
  lines.push('O período se refere à data do acontecimento. As revisões aparecem pela data de registro, inclusive correções e cancelamentos posteriores.');
  columns=['Revisão registrada (UTC)','Data e hora do acontecimento','Registro','Revisão','Responsável','Crianças e participação','Situação','Correspondência institucional','Motivo de cancelamento'];
  const versions=list.flatMap(record=>[...(record.versions||[]),record]);
  versions.sort((a,b)=>a.updatedAt.localeCompare(b.updatedAt)||a.id.localeCompare(b.id)||a.revision-b.revision);
  rows=versions.map(r=>[
   formatDate(r.updatedAt)+' '+r.updatedAt.slice(11,19),formatDate(r.date)+' '+r.time,r.id,r.revision,r.updatedBy||r.author,
   r.children.map(p=>identity(p.studentId)+' ('+p.role+')').join(', '),r.status,
   [r.mirror,r.mirrorRef].filter(Boolean).join(' · '),r.cancellation||''
  ]);
 }else if(individual){
  columns=['Data e hora','Categoria','Participação','Síntese individual','Situação'];
  rows=list.map(r=>{const child=r.children.find(x=>x.studentId===v.studentId);
   return [formatDate(r.date)+' '+r.time,r.category,child.role,child.note||'Síntese individual não preenchida',r.status];});
 }else{
  columns=['Data e hora','Categoria','Crianças e participação','Situação','Registro'];
  rows=list.map(r=>[formatDate(r.date)+' '+r.time,r.category,r.children.map(x=>identity(x.studentId)+' ('+x.role+')').join(', '),r.status,
   [...Object.entries(careFields).filter(([k])=>r[k]).map(([k,label])=>label+': '+r[k]),r.due?'Prazo: '+formatDate(r.due):''].filter(Boolean).join('\n')]);
 }
 if(!rows.length)lines.push('Nenhum registro para o filtro escolhido.');
 return {kind:'early-report',school:s.schools.find(x=>x.id===group.schoolId).name,title:'Educação infantil · '+titles[v.mode],document:true,lines,columns,rows,filename:'Educacao_infantil_'+titles[v.mode]+'_'+from+'_'+to};
}
