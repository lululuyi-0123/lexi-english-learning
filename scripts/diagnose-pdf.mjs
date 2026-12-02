import fs from 'node:fs/promises';
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';

const file=process.argv[2];
if(!file)throw Error('Usage: node scripts/diagnose-pdf.mjs <file.pdf>');
const doc=await getDocument({data:new Uint8Array(await fs.readFile(file)),useSystemFonts:true}).promise;
const pages=[];
for(let pageNumber=1;pageNumber<=doc.numPages;pageNumber++){
  const content=await(await doc.getPage(pageNumber)).getTextContent();
  const items=content.items.filter(item=>'str'in item);
  pages.push({page:pageNumber,items:items.length,chars:items.reduce((n,item)=>n+item.str.length,0),headers:items.filter(item=>/^(No\.|Word|Meaning)$/.test(item.str.trim())).map(item=>({text:item.str,x:Math.round(item.transform[4]),y:Math.round(item.transform[5])})),numberColumns:[50,305].map(x=>items.filter(item=>/^\d{1,4}$/.test(item.str.trim())&&Math.abs(item.transform[4]-x)<16).length),sample:items.slice(0,pageNumber===1?80:5).map(item=>({text:item.str,x:Math.round(item.transform[4]),y:Math.round(item.transform[5]),hasEOL:item.hasEOL}))});
}
console.log(JSON.stringify({pageCount:doc.numPages,pages},null,2));
