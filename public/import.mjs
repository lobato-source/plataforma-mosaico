import {readOds} from './odf.mjs';
export async function readListText(file){
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(bytes[0]===255&&bytes[1]===254)return new TextDecoder('utf-16le').decode(bytes);
 if(bytes[0]===254&&bytes[1]===255)return new TextDecoder('utf-16be').decode(bytes);
 try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
 catch{return new TextDecoder('windows-1252').decode(bytes);}
}
export function parseDelimited(text,sourceLines=[]) {
 text=text.replace(/^\uFEFF/,'');
 const head=text.split(/[\r\n]/,1)[0], delimiter=head.includes('\t')?'\t':head.includes(';')?';':',';
 const rows=[];let row=[],value='',quoted=false,line=1,start=1;
 function finish(){row.push(value);if(row.some(cell=>cell.trim())){rows.push(row);sourceLines.push(start);}row=[];value='';}
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(ch==='"'){if(quoted&&text[i+1]==='"'){value+='"';i++;}else quoted=!quoted;}
  else if(ch===delimiter&&!quoted){row.push(value);value='';}
  else if(ch==='\r'||ch==='\n'){
   const br=ch==='\r'&&text[i+1]==='\n'?'\r\n':ch;
   if(quoted)value+=br;else finish();
   i+=br.length-1;line++;if(!quoted)start=line;
  }else value+=ch;
 }
 if(quoted)throw Error('Há aspas abertas no arquivo. Confira o CSV.');
 finish();return rows;
}
export async function readWorkbook(file){
 if(file.size>10*1024*1024)throw new Error('Use um arquivo de até 10 MB.');
 if(/\.ods$/i.test(file.name))return readOds(file);
 if(!/\.xlsx$/i.test(file.name)){const sourceLines=[];return [{name:'Lista',rows:parseDelimited(await readListText(file),sourceLines),sourceLines}];}
 if(!globalThis.JSZip)throw new Error('O leitor Excel não carregou. Reabra a página ou utilize CSV.');
 const zip=await globalThis.JSZip.loadAsync(await file.arrayBuffer());
 const entries=Object.values(zip.files);if(entries.length>2500||entries.reduce((n,f)=>n+(f._data?.uncompressedSize||0),0)>25000000)throw new Error('O arquivo Excel é muito grande. Exporte apenas a lista de estudantes.');
 const xml=async path=>{const f=zip.file(path);if(!f)throw new Error('Estrutura Excel inválida.');const doc=new DOMParser().parseFromString(await f.async('string'),'application/xml');if(doc.querySelector('parsererror'))throw new Error('Não foi possível ler este arquivo Excel.');return doc;};
 const shared=zip.file('xl/sharedStrings.xml')?[...(await xml('xl/sharedStrings.xml')).getElementsByTagName('si')].map(s=>[...s.getElementsByTagName('t')].map(t=>t.textContent).join('')):[];
 const styles=zip.file('xl/styles.xml')?await xml('xl/styles.xml'):null;
 const formats=new Map(Array.from(styles?.getElementsByTagName('numFmt')||[],e=>[e.getAttribute('numFmtId'),e.getAttribute('formatCode')]));
 const xfs=Array.from(styles?.getElementsByTagName('cellXfs')[0]?.children||[]);
 const zeroWidths=xfs.map(x=>{const pattern=formats.get(x.getAttribute('numFmtId'))||'';return /^0{2,40}$/.test(pattern)?pattern.length:0;});
 const book=await xml('xl/workbook.xml'),relationships=await xml('xl/_rels/workbook.xml.rels');
 const rels=Object.fromEntries([...relationships.getElementsByTagName('Relationship')].filter(r=>r.getAttribute('TargetMode')!=='External').map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
 const sheets=[];
 const sheetElements=[...book.getElementsByTagName('sheet')];if(sheetElements.length>40)throw new Error('Use um arquivo com até 40 abas.');
 for(const sheet of sheetElements){
  const target=rels[sheet.getAttribute('r:id')];if(!target)continue;const path=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'');if(path.includes('..'))throw new Error('Referência de planilha inválida.');
  const doc=await xml(path),rows=[],sourceLines=[];
  const rowElements=[...doc.getElementsByTagName('row')];if(rowElements.length>1001)throw new Error('Use até 1.000 linhas de dados, além do cabeçalho, por aba.');
  for(const r of rowElements){
   const cells=[];for(const c of r.getElementsByTagName('c')){const col=(c.getAttribute('r')||'A').replace(/\d/g,'');let idx=0;for(const ch of col)idx=idx*26+ch.charCodeAt(0)-64;if(idx>60)throw new Error('Use até 60 colunas por aba.');let value=c.getElementsByTagName('v')[0]?.textContent||'';const width=zeroWidths[Number(c.getAttribute('s'))]||0;if(width&&(!c.hasAttribute('t')||c.getAttribute('t')==='n')&&/^\d+$/.test(value))value=value.padStart(width,'0');if(c.getAttribute('t')==='s')value=shared[Number(value)]||'';if(c.getAttribute('t')==='inlineStr')value=[...c.getElementsByTagName('t')].map(t=>t.textContent).join('');cells[idx-1]=value;}if(cells.some(value=>String(value).trim())){rows.push(cells);sourceLines.push(Number(r.getAttribute('r'))||rows.length);}
  }sheets.push({name:sheet.getAttribute('name'),rows,sourceLines});
 }return sheets;
}
