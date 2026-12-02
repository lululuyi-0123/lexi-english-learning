import path from 'node:path';
import mammoth from 'mammoth';
import JSZip from 'jszip';
import ExcelJS from 'exceljs';
import type {PrismaClient} from '@prisma/client';
import {recognizeImage} from './ocr';
import {parsePdf,extractTextCandidates,cleanImportText,type ImportCandidate} from './import-parser';
import {normalize} from './logic';

export function decodeUploadName(name:string){const decoded=Buffer.from(name,'latin1').toString('utf8');return decoded.includes('\uFFFD')?name:decoded}
export async function parseImportFile(file:Express.Multer.File){
  const ext=path.extname(file.originalname).toLowerCase();
  if(ext==='.pdf'){const result=await parsePdf(file.buffer);return {...result,format:'pdf'}}
  if(ext==='.txt')return {text:file.buffer.toString('utf8'),pageCount:null,pageStats:[],tableCandidates:[] as ImportCandidate[],format:'txt'};
  if(ext==='.docx')return {text:(await mammoth.extractRawText({buffer:file.buffer})).value,pageCount:null,pageStats:[],tableCandidates:[] as ImportCandidate[],format:'docx'};
  if(ext==='.xlsx'){
    const book=new ExcelJS.Workbook();await book.xlsx.load(file.buffer as any);
    const quote=(value:string)=>/[",\r\n]/.test(value)?`"${value.replaceAll('"','""')}"`:value;
    const sheets:string[]=[];
    book.eachSheet(sheet=>{const rows:string[]=[];sheet.eachRow(row=>{const cells:string[]=[];row.eachCell({includeEmpty:true},(cell,column)=>{cells[column-1]=quote(cell.text||'')});rows.push(cells.join(','))});sheets.push(rows.join('\n'))});
    return {text:sheets.join('\n'),pageCount:null,pageStats:[],tableCandidates:[] as ImportCandidate[],format:'xlsx'};
  }
  if(ext==='.pptx'){const zip=await JSZip.loadAsync(file.buffer);const slides=Object.keys(zip.files).filter(name=>/^ppt\/slides\/slide\d+\.xml$/.test(name));return {text:(await Promise.all(slides.map(async name=>(await zip.file(name)!.async('string')).match(/<a:t>[^<]*<\/a:t>/g)?.map(x=>x.slice(5,-6)).join(' ')||''))).join('\n'),pageCount:slides.length,pageStats:[],tableCandidates:[] as ImportCandidate[],format:'pptx'}}
  if(['.png','.jpg','.jpeg'].includes(ext))return {text:await recognizeImage(file.buffer),pageCount:null,pageStats:[],tableCandidates:[] as ImportCandidate[],format:'image'};
  throw Error('不支持的文件类型');
}
export async function prepareImportPreview(db:PrismaClient,userId:string,parsed:{text:string;pageCount?:number|null;pageStats?:unknown[];tableCandidates?:ImportCandidate[];format?:string}){
  const original=parsed.text||'',cleaned=cleanImportText(original);
  const structured=parsed.tableCandidates||[];
  const rawCandidates=structured.length?structured:extractTextCandidates(cleaned);
  const keys=[...new Set(rawCandidates.map(row=>row.english.toLowerCase()))];
  const dictionary=keys.length?await db.dictionaryEntry.findMany({where:{key:{in:keys}},select:{key:true,translation:true,phonetic:true,partOfSpeech:true}}):[];
  const dictionaryByKey=new Map(dictionary.map(entry=>[entry.key,entry]));
  const candidates=rawCandidates.map(row=>{
    const found=dictionaryByKey.get(row.english.toLowerCase());
    if(row.chinese||!found)return row;
    return {...row,chinese:found.translation.replace(/\n/g,'；').slice(0,500),phonetic:row.phonetic||found.phonetic||undefined,partOfSpeech:row.partOfSpeech||found.partOfSpeech||undefined,origin:'dictionary' as const};
  });
  const existing=keys.length?await db.knowledgeItem.findMany({where:{userId,normalizedKey:{in:rawCandidates.map(row=>normalize(row.english))}},select:{id:true,type:true,normalizedKey:true,chinese:true}}):[];
  const existingByKey=new Map(existing.map(item=>[`${item.type}:${item.normalizedKey}:${item.chinese.toLowerCase()}`,item.id]));
  for(const row of candidates){const id=existingByKey.get(`${row.type}:${normalize(row.english)}:${row.chinese.toLowerCase()}`);if(id){row.duplicate=true;row.existingId=id}}
  const counts={vocabulary:0,phrase:0,sentence:0,grammar:0};for(const row of candidates)counts[row.type]++;
  const diagnostic={format:parsed.format||'text',pageCount:parsed.pageCount||0,pageStats:parsed.pageStats||[],rawCharacters:original.length,cleanCharacters:cleaned.length,tableRows:structured.length,candidateCounts:counts,dictionaryEntries:await db.dictionaryEntry.count(),dictionaryMatched:dictionary.length,dictionaryFilled:candidates.filter(row=>row.origin==='dictionary').length,pendingMeaning:candidates.filter(row=>!row.chinese).length,duplicates:candidates.filter(row=>row.duplicate).length,filtered:0,filteredReasons:[] as string[],finalCandidates:candidates.length,reason:candidates.length?'':(!/[A-Za-z]{2}/.test(cleaned)?'文档没有提取到可识别的英文；若是扫描件，请检查 OCR 识别文本。':'读取到了英文，但未形成有效候选；请查看原始解析文本或直接粘贴内容。')};
  return {text:original,candidates,diagnostic};
}
