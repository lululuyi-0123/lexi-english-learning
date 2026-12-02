import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';
import {createCanvas} from '@napi-rs/canvas';
import {recognizeImage} from './ocr';

export type ImportCandidate={type:'vocabulary'|'phrase'|'sentence'|'grammar';english:string;chinese:string;phonetic?:string;partOfSpeech?:string;explanation?:string;acceptedAnswers:string[];origin:'document'|'dictionary'|'pending';page?:number;duplicate?:boolean;existingId?:string};
type PositionedText={str:string;x:number;y:number};
export type ParsedPdf={text:string;pageCount:number;pageStats:{page:number;characters:number;itemCount:number;method:'text'|'ocr'}[];tableCandidates:ImportCandidate[]};

export function cleanImportText(text:string){return text.normalize('NFKC').replace(/[\u00a0\u2007\u202f]/g,' ').replace(/\u00ad/g,'').replace(/\r\n?/g,'\n').replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').trim()}
const hasChinese=(s:string)=>/[\u3400-\u9fff]/u.test(s);
const normalizeMeaning=(s:string)=>cleanImportText(s).replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/gu,'$1').replace(/\s+([；，、。])/g,'$1');
function validEnglish(s:string){return /^[A-Za-z][A-Za-z'’ -]{1,85}$/.test(s)&&/[A-Za-z]{2}/.test(s)&&!['word','meaning','no','page'].includes(s.toLowerCase())}
function candidate(english:string,chinese:string,origin:ImportCandidate['origin']='document',type?:ImportCandidate['type']):ImportCandidate{return {type:type||(/[.!?]$/.test(english)||english.split(/\s+/).length>=6?'sentence':english.includes(' ')?'phrase':'vocabulary'),english:english.trim(),chinese:normalizeMeaning(chinese),acceptedAnswers:[english.trim()],origin}}

export function extractTableCandidates(items:PositionedText[],page:number):ImportCandidate[]{
  const headers=items.filter(i=>/^word$/i.test(i.str.trim())).map(word=>{
    const no=items.filter(i=>/^no\.?$/i.test(i.str.trim())&&Math.abs(i.y-word.y)<3&&i.x<word.x).sort((a,b)=>b.x-a.x)[0];
    const meaning=items.filter(i=>/^meaning$/i.test(i.str.trim())&&Math.abs(i.y-word.y)<3&&i.x>word.x).sort((a,b)=>a.x-b.x)[0];
    return no&&meaning?{noX:no.x,wordX:word.x,meaningX:meaning.x,y:word.y}:null;
  }).filter((h):h is {noX:number;wordX:number;meaningX:number;y:number}=>!!h).sort((a,b)=>a.noX-b.noX);
  const output:ImportCandidate[]=[];
  for(let column=0;column<headers.length;column++){
    const h=headers[column],endX=headers[column+1]?headers[column+1].noX-4:Infinity;
    const numbers=items.filter(i=>/^\d{1,4}$/.test(i.str.trim())&&Math.abs(i.x-h.noX)<15&&i.y<h.y-9&&i.y>25).sort((a,b)=>b.y-a.y);
    for(let index=0;index<numbers.length;index++){
      const current=numbers[index],upper=index?((numbers[index-1].y+current.y)/2):(h.y-4),lower=index+1<numbers.length?((current.y+numbers[index+1].y)/2):25;
      const cell=items.filter(i=>i.y<upper&&i.y>=lower&&i.x>=h.wordX-2&&i.x<endX&&i.str.trim());
      const wordCell=cell.filter(i=>i.x<h.meaningX-3);
      const firstY=Math.max(...wordCell.filter(i=>/[A-Za-z]{2}/.test(i.str)&&!i.str.includes('/')).map(i=>i.y));
      if(!Number.isFinite(firstY))continue;
      const english=wordCell.filter(i=>Math.abs(i.y-firstY)<2).sort((a,b)=>a.x-b.x).map(i=>i.str).join(' ').replace(/\s+/g,' ').trim();
      if(!validEnglish(english))continue;
      const meaning=cell.filter(i=>i.x>=h.meaningX-2).sort((a,b)=>b.y-a.y||a.x-b.x).map(i=>i.str).join(' ');
      if(!hasChinese(meaning))continue;
      const row=candidate(english,meaning);row.page=page;
      const phonetic=wordCell.filter(i=>i.y<firstY-2).sort((a,b)=>b.y-a.y||a.x-b.x).map(i=>i.str).join('').trim();
      if(phonetic&&phonetic.length<100)row.phonetic=phonetic;
      const pos=meaning.match(/\b(?:n|v|vt|vi|adj|adv|prep|pron|conj|num)\./gi);if(pos)row.partOfSpeech=[...new Set(pos)].join(' / ');
      output.push(row);
    }
  }
  return output;
}

function layoutLines(items:PositionedText[]){
  const rows=new Map<number,PositionedText[]>();
  for(const item of items){if(!item.str.trim())continue;const y=Math.round(item.y/3)*3;rows.set(y,[...(rows.get(y)||[]),item])}
  return [...rows.entries()].sort((a,b)=>b[0]-a[0]).map(([,row])=>row.sort((a,b)=>a.x-b.x).map(i=>i.str).join(' ').replace(/\s+/g,' ').trim()).filter(Boolean);
}

export async function parsePdf(buffer:Buffer):Promise<ParsedPdf>{
  const doc=await getDocument({data:new Uint8Array(buffer),useSystemFonts:true}).promise;
  const pageStats:ParsedPdf['pageStats']=[],tableCandidates:ImportCandidate[]=[],pageText:string[]=[];
  for(let page=1;page<=doc.numPages;page++){
    const pdfPage=await doc.getPage(page),content=await pdfPage.getTextContent();
    const items=content.items.filter((i:any)=>typeof i.str==='string').map((i:any)=>({str:i.str as string,x:i.transform[4] as number,y:i.transform[5] as number}));
    let text=layoutLines(items).join('\n'),method:'text'|'ocr'='text';
    if(text.replace(/[^A-Za-z\u3400-\u9fff]/g,'').length<20){
      const viewport=pdfPage.getViewport({scale:2}),canvas=createCanvas(Math.ceil(viewport.width),Math.ceil(viewport.height));
      await pdfPage.render({canvasContext:canvas.getContext('2d') as any,canvas:canvas as any,viewport}).promise;
      text=await recognizeImage(canvas.toBuffer('image/png'));method='ocr';
    }
    pageText.push(`--- 第 ${page} 页 ---\n${text}`);
    pageStats.push({page,characters:method==='text'?items.reduce((n,i)=>n+i.str.length,0):text.length,itemCount:items.length,method});
    if(method==='text')tableCandidates.push(...extractTableCandidates(items,page));
  }
  return {text:pageText.join('\n'),pageCount:doc.numPages,pageStats,tableCandidates};
}

export function extractTextCandidates(text:string):ImportCandidate[]{
  const lines=cleanImportText(text).split('\n').map(x=>x.trim()).filter(Boolean);
  const output:ImportCandidate[]=[];
  const proseStopWords=new Set('about after again also among and are because been before being between both but can could does each from had has have here into its more most much must only other over some such than that the their them there these they this those through under very was were what when where which while with would your'.split(' '));
  for(const original of lines){
    const line=original.replace(/^\s*(?:\d{1,4}[.)、．]?|[-•])\s+/,'').trim();
    if(!line||/^--- 第 \d+ 页 ---$/.test(line)||/^(?:No\.?\s+)?Word\s+Meaning/i.test(line)||/^(?:English|Word|单词)\s*[,，\t]\s*(?:中文|Chinese|Meaning|释义)$/iu.test(line))continue;
    const grammar=line.match(/^(?:Grammar|语法)\s*[:：]\s*([A-Za-z][A-Za-z'’ -]{1,80})\s*[—–:：-]\s*(.+[\u3400-\u9fff].*)$/iu);
    if(grammar){output.push(candidate(grammar[1],grammar[2],'document','grammar'));continue}
    const bilingual=line.match(/^([A-Za-z][A-Za-z'’ -]{1,110}?)(?:\s*\/(?:[^/\n]{1,60})\/)?\s*(?:[：:—–\-\t,，]|\s+(?=(?:n|v|vt|vi|adj|adv)\.\s*[\u3400-\u9fff])|\s+(?=[\u3400-\u9fff]))\s*((?:[\s\S]*[\u3400-\u9fff][\s\S]*))$/u);
    if(bilingual&&validEnglish(bilingual[1].trim())){output.push(candidate(bilingual[1],bilingual[2]));continue}
    const englishDefinition=line.match(/^([A-Za-z][A-Za-z'’ -]{1,85}?)\s+[—–:-]\s+([A-Za-z].{2,200})$/u);
    if(englishDefinition&&validEnglish(englishDefinition[1])){const row=candidate(englishDefinition[1],'','pending');row.explanation=englishDefinition[2];output.push(row);continue}
    if(validEnglish(line)&&line.split(/\s+/).length<=5){output.push(candidate(line,'','pending'));continue}
    if(/^[A-Za-z]/.test(line)&&line.split(/\s+/).length>=6){
      for(const sentence of line.match(/[^.!?]+[.!?]*/g)||[]){const cleaned=sentence.trim();if(cleaned.split(/\s+/).length>=5&&cleaned.length<=350)output.push(candidate(cleaned,'','pending','sentence'))}
      for(const word of line.match(/\b[A-Za-z][A-Za-z'’-]{2,35}\b/g)||[])if(!proseStopWords.has(word.toLowerCase())&&validEnglish(word))output.push(candidate(word,'','pending','vocabulary'));
    }
  }
  if(!output.length&&/[A-Za-z]{2}/.test(text)){
    for(const word of text.match(/\b[A-Za-z][A-Za-z'’-]{1,35}\b/g)||[])if(validEnglish(word))output.push(candidate(word,'','pending','vocabulary'));
  }
  const seen=new Set<string>();return output.filter(row=>{const key=`${row.type}:${row.english.toLowerCase()}:${row.chinese}`;if(seen.has(key))return false;seen.add(key);return true}).slice(0,1000);
}
