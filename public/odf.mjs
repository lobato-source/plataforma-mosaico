// SPDX-License-Identifier: AGPL-3.0-or-later
const tableNs='urn:oasis:names:tc:opendocument:xmlns:table:1.0';
const textNs='urn:oasis:names:tc:opendocument:xmlns:text:1.0';

async function content(file) {
  const zip=await globalThis.JSZip.loadAsync(await file.arrayBuffer());
  const entry=zip.file('content.xml');
  if(!entry || entry._data.uncompressedSize>25_000_000)throw Error('O documento OpenDocument está incompleto ou é muito grande.');
  const doc=new DOMParser().parseFromString(await entry.async('string'),'application/xml');
  if(doc.querySelector('parsererror'))throw Error('Não foi possível ler o documento OpenDocument.');
  return doc;
}
function paragraphText(el) {
  const pieces=[];
  function visit(node) {
    if(node.nodeType===3){pieces.push(node.nodeValue);return;}
    if(node.namespaceURI===textNs){
      if(node.localName==='s'){pieces.push(' '.repeat(Math.min(250,Number(node.getAttributeNS(textNs,'c'))||1)));return;}
      if(node.localName==='tab'){pieces.push('\t');return;}
      if(node.localName==='line-break'){pieces.push('\n');return;}
    }
    for(const child of node.childNodes)visit(child);
  }
  visit(el);
  return pieces.join('');
}
export async function readOdt(file) {
  const doc=await content(file);
  const body=doc.getElementsByTagNameNS('*','body')[0]?.getElementsByTagNameNS('*','text')[0];
  if(!body)throw Error('O arquivo não contém um documento de texto ODT.');
  const paragraphs=[...body.getElementsByTagNameNS(textNs,'*')].filter(el=>['p','h'].includes(el.localName));
  const text=paragraphs.map(paragraphText).join('\n');
  if(text.length>100_000)throw Error('Texto muito extenso. Separe o documento em partes.');
  return text;
}
export async function readOds(file) {
  const doc=await content(file);
  const sheet=doc.getElementsByTagNameNS('*','spreadsheet')[0];
  if(!sheet)throw Error('O arquivo não contém uma planilha ODS.');
  const tables=[...sheet.children].filter(el=>el.localName==='table'&&el.namespaceURI===tableNs);
  if(!tables.length||tables.length>40)throw Error('Selecione uma planilha com uma a 40 abas.');
  return tables.map(table=>{
    const rows=[],sourceLines=[];let line=1;
    for(const row of table.getElementsByTagNameNS(tableNs,'table-row')){
      const cells=[];let col=0;
      for(const cell of row.children){
        if(!['table-cell','covered-table-cell'].includes(cell.localName))continue;
        const repeats=Number(cell.getAttributeNS(tableNs,'number-columns-repeated'))||1;
        if(!Number.isSafeInteger(repeats)||repeats<1)throw Error('Repetição de coluna inválida na planilha.');
        const value=[...cell.getElementsByTagNameNS(textNs,'p')].map(paragraphText).join('\n').trim();
        if(value){
          if(col+repeats>60)throw Error('Use até 60 colunas de dados por aba.');
          for(let n=0;n<repeats;n++)cells[col+n]=value;
        }
        col+=repeats;
      }
      const repeats=Number(row.getAttributeNS(tableNs,'number-rows-repeated'))||1;
      if(!Number.isSafeInteger(repeats)||repeats<1)throw Error('Repetição de linha inválida na planilha.');
      if(!cells.length){line+=repeats;continue;}
      if(rows.length+repeats>1001)throw Error('Use até 1.000 linhas de dados por aba.');
      for(let n=0;n<repeats;n++){rows.push(cells);sourceLines.push(line++);}
    }
    return {name:table.getAttributeNS(tableNs,'name'),rows,sourceLines};
  });
}
