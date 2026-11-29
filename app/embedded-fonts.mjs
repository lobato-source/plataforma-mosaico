// Embed the bundled Liberation Sans fonts with WinAnsi encoding.
// All metrics come from the same bundled TTF, so layout does not depend on OS fonts.
import fs from 'node:fs';
import PDFLib from './vendor/pdf-lib.cjs';
const {StandardFonts,PDFName}=PDFLib;
export async function embeddedFont(doc,face){
 const meta=JSON.parse(fs.readFileSync(new URL('./vendor/fonts/'+face+'.json',import.meta.url)));
 const bytes=fs.readFileSync(new URL('./vendor/fonts/LiberationSans-'+face+'.ttf',import.meta.url));
 const font=await doc.embedFont(face==='Bold'?StandardFonts.HelveticaBold:StandardFonts.Helvetica);
 const embedder=font.embedder;
 font.widthOfTextAtSize=(text,size)=>{
  const encoded=embedder.encodeText(text).asBytes();return [...encoded].reduce((sum,code)=>sum+meta.widths[code],0)*size/1000;
 };
 let descriptor;
 embedder.embedIntoContext=async(context,ref)=>{
  if(!descriptor){const fontFile=context.register(context.flateStream(bytes,{Length1:bytes.length}));descriptor=context.register(context.obj({Type:'FontDescriptor',FontName:meta.name,Flags:32,FontBBox:meta.bbox,ItalicAngle:0,Ascent:meta.ascent,Descent:meta.descent,CapHeight:meta.capHeight,StemV:face==='Bold'?120:80,FontFile2:fontFile}));}
  context.assign(ref,context.obj({Type:'Font',Subtype:'TrueType',BaseFont:meta.name,Encoding:'WinAnsiEncoding',FirstChar:0,LastChar:255,Widths:meta.widths,FontDescriptor:descriptor}));return ref;
 };
 return font;
}
