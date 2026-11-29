export function parseDelimited(text){
 text=text.replace(/^\uFEFF/,'');const head=text.split(/\r?\n/)[0],delimiter=head.includes('\t')?'\t':head.includes(';')?';':',';
 const rows=[];let row=[],value='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){value+='"';i++;}else quoted=!quoted;}else if(c===delimiter&&!quoted){row.push(value);value='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(value);if(row.some(x=>x.trim()))rows.push(row);row=[];value='';}else value+=c;}
 if(quoted)throw new Error('Há aspas abertas no arquivo. Confira o CSV.');row.push(value);if(row.some(x=>x.trim()))rows.push(row);return rows;
}
export async function readWorkbook(file){
 if(file.size>10*1024*1024)throw new Error('Use um arquivo de até 10 MB.');
 if(!/\.xlsx$/i.test(file.name))return [{name:'Lista',rows:parseDelimited(await file.text())}];
 if(!globalThis.JSZip)throw new Error('O leitor Excel não carregou. Reabra a página ou utilize CSV.');
 const zip=await globalThis.JSZip.loadAsync(await file.arrayBuffer());
 const entries=Object.values(zip.files);if(entries.length>2500||entries.reduce((n,f)=>n+(f._data?.uncompressedSize||0),0)>25000000)throw new Error('O arquivo Excel é muito grande. Exporte apenas a lista de estudantes.');
 const xml=async path=>{const f=zip.file(path);if(!f)throw new Error('Estrutura Excel inválida.');const doc=new DOMParser().parseFromString(await f.async('string'),'application/xml');if(doc.querySelector('parsererror'))throw new Error('Não foi possível ler este arquivo Excel.');return doc;};
 const shared=zip.file('xl/sharedStrings.xml')?[...(await xml('xl/sharedStrings.xml')).getElementsByTagName('si')].map(s=>[...s.getElementsByTagName('t')].map(t=>t.textContent).join('')):[];
 const book=await xml('xl/workbook.xml'),relationships=await xml('xl/_rels/workbook.xml.rels');
 const rels=Object.fromEntries([...relationships.getElementsByTagName('Relationship')].filter(r=>r.getAttribute('TargetMode')!=='External').map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
 const sheets=[];
 const sheetElements=[...book.getElementsByTagName('sheet')];if(sheetElements.length>40)throw new Error('Use um arquivo com até 40 abas.');
 for(const sheet of sheetElements){
  const target=rels[sheet.getAttribute('r:id')];if(!target)continue;const path=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'');if(path.includes('..'))throw new Error('Referência de planilha inválida.');
  const doc=await xml(path),rows=[];
  const rowElements=[...doc.getElementsByTagName('row')];if(rowElements.length>1001)throw new Error('Use até 1.000 linhas de dados, além do cabeçalho, por aba.');
  for(const r of rowElements){
   const cells=[];for(const c of r.getElementsByTagName('c')){const col=(c.getAttribute('r')||'A').replace(/\d/g,'');let idx=0;for(const ch of col)idx=idx*26+ch.charCodeAt(0)-64;if(idx>60)throw new Error('Use até 60 colunas por aba.');let value=c.getElementsByTagName('v')[0]?.textContent||'';if(c.getAttribute('t')==='s')value=shared[Number(value)]||'';if(c.getAttribute('t')==='inlineStr')value=[...c.getElementsByTagName('t')].map(t=>t.textContent).join('');cells[idx-1]=value;}rows.push(cells);
  }sheets.push({name:sheet.getAttribute('name'),rows});
 }return sheets;
}
