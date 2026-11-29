export async function readFileText(file){
 if(!file||file.size>10*1024*1024)throw Error('Selecione um arquivo de até 10 MB.');
 const ext=file.name.split('.').pop().toLowerCase();
 if(ext==='pdf'){
  const pdfjs=await import('/vendor/pdfjs/pdf.mjs');pdfjs.GlobalWorkerOptions.workerSrc='/vendor/pdfjs/pdf.worker.mjs';
  let task,doc;try{task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,useSystemFonts:false,disableFontFace:true});doc=await task.promise;if(doc.numPages>60)throw Error('Selecione um PDF de até 60 páginas.');
   const pages=[];for(let i=1;i<=doc.numPages;i++){const p=await doc.getPage(i),c=await p.getTextContent();let lines=[],line='',lastY;for(const x of c.items){if(!('str'in x))continue;const y=Math.round(x.transform[5]);if(lastY!==undefined&&Math.abs(y-lastY)>3&&line){lines.push(line);line='';}line+=(line?' ':'')+x.str;lastY=y;if(x.hasEOL){lines.push(line);line='';lastY=undefined;}}if(line)lines.push(line);pages.push(lines.join('\n'));if(pages.join('').length>100000)throw Error('Texto muito extenso. Separe o arquivo em partes.');}
   const text=pages.join('\n\n');if(text.trim().length<20)throw Error('Este PDF parece digitalizado como imagem. Não há OCR local nesta versão. Use uma versão com texto selecionável ou transcreva os dados para conferência.');return text;
  }finally{if(doc)await doc.destroy();else if(task)await task.destroy();}
 }
 if(ext==='odt'){const {readOdt}=await import('./odf.mjs');return readOdt(file);}
 if(ext==='docx'){const zip=await window.JSZip.loadAsync(file);if(Object.values(zip.files).reduce((n,f)=>n+(f._data?.uncompressedSize||0),0)>25000000)throw Error('Documento muito grande. Separe em partes.');const xml=await zip.file('word/document.xml')?.async('string');if(!xml)throw Error('DOCX inválido.');const d=new DOMParser().parseFromString(xml,'application/xml');if(d.querySelector('parsererror'))throw Error('Não foi possível ler este DOCX.');const text=[...d.getElementsByTagName('w:p')].map(p=>[...p.getElementsByTagName('w:t')].map(t=>t.textContent).join('')).join('\n');if(text.length>100000)throw Error('Texto muito extenso. Separe o documento em partes.');return text;}
 if(['xlsx','ods'].includes(ext)){const {readWorkbook}=await import('/import.mjs');const tabs=await readWorkbook(file);const text=tabs.map(s=>s.name+'\n'+s.rows.map(r=>r.join(' | ')).join('\n')).join('\n\n');if(text.length>100000)throw Error('Texto muito extenso. Separe a planilha em partes.');return text;}
 if(!['txt','md','csv','json'].includes(ext))throw Error('Use PDF, DOCX, ODT, XLSX, ODS, TXT, MD, CSV ou JSON.');
 const {readListText}=await import('./import.mjs');const text=await readListText(file);if(text.length>100000)throw Error('Texto muito extenso. Limite: 100.000 caracteres.');return text;
}
