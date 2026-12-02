import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import JSZip from 'jszip';
import ExcelJS from 'exceljs';
import {PDFDocument,StandardFonts} from 'pdf-lib';
import {PrismaClient} from '@prisma/client';

const root=process.env.LEXI_TEST_URL||'http://localhost:3001/api';
const db=new PrismaClient();
const email=`lexi.import.regression.${crypto.randomBytes(5).toString('hex')}@example.test`;
let userId='',cookie='';
async function post(path,body){const response=await fetch(root+path,{method:'POST',headers:body instanceof FormData?{Cookie:cookie}:{Cookie:cookie,'Content-Type':'application/json'},body:body instanceof FormData?body:JSON.stringify(body)});const result=await response.json();assert.equal(response.status,200,`${path}: ${JSON.stringify(result)}`);return result}
async function previewFile(name,bytes,mime){const data=new FormData();data.append('file',new File([bytes],name,{type:mime}));return post('/import/preview',data)}
async function previewText(text){const data=new FormData();data.append('text',text);return post('/import/preview',data)}
function expectCandidate(result,english,type){assert.ok(result.candidates.some(row=>row.english.toLowerCase()===english.toLowerCase()&&(!type||row.type===type)),`${result.diagnostic.format}: ${english} missing`);assert.equal(result.diagnostic.finalCandidates,result.candidates.length)}
async function textPdf(lines){const doc=await PDFDocument.create(),page=doc.addPage([612,792]),font=await doc.embedFont(StandardFonts.Helvetica);lines.forEach((line,index)=>page.drawText(line,{x:40,y:740-index*22,size:12,font}));return Buffer.from(await doc.save({useObjectStreams:false}))}
async function scanPdf(){const doc=await PDFDocument.create(),page=doc.addPage([720,180]);const image=await doc.embedPng(await fs.readFile('tests/fixtures/ocr-sample.png'));page.drawImage(image,{x:20,y:20,width:680,height:140});return Buffer.from(await doc.save())}
async function docx(){const zip=new JSZip();zip.file('[Content_Types].xml','<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');zip.file('_rels/.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');zip.file('word/document.xml','<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>artisan — 工匠</w:t></w:r></w:p></w:body></w:document>');return zip.generateAsync({type:'nodebuffer'})}
try{
  const response=await fetch(root+'/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:'LocalRegression-2026!',name:'Import Regression'})});const user=await response.json();assert.equal(response.status,200);userId=user.id;cookie=response.headers.get('set-cookie').split(';')[0];
  const plainPdf=await previewFile('plain.pdf',await textPdf(['artisan - a skilled craft worker','The artisan carefully shaped the clay before the kiln was heated.']),'application/pdf');expectCandidate(plainPdf,'artisan','vocabulary');assert.equal(plainPdf.diagnostic.pageCount,1);console.log('PASS ordinary text PDF');
  const scanned=await previewFile('scan.pdf',await scanPdf(),'application/pdf');expectCandidate(scanned,'accomplish');assert.equal(scanned.diagnostic.pageStats[0].method,'ocr');console.log('PASS scanned PDF OCR');
  const mixedPdf=await previewFile('bilingual-scan.pdf',await scanPdf(),'application/pdf');assert.ok(mixedPdf.candidates.some(row=>row.english.toLowerCase()==='accomplish'&&row.chinese.includes('完成')));console.log('PASS bilingual PDF pairing');
  const word=await previewFile('notes.docx',await docx(),'application/vnd.openxmlformats-officedocument.wordprocessingml.document');assert.ok(word.candidates.some(row=>row.english==='artisan'&&row.chinese==='工匠'));console.log('PASS DOCX pairing');
  const sheet=new ExcelJS.Workbook();const words=sheet.addWorksheet('Words');words.addRows([['English','中文'],['artisan','工匠'],['academic writing','学术写作']]);const excel=await previewFile('words.xlsx',Buffer.from(await sheet.xlsx.writeBuffer()),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');assert.ok(excel.candidates.some(row=>row.english==='artisan'&&row.chinese==='工匠'));assert.equal(excel.candidates.length,2);console.log('PASS XLSX pairing without header noise');
  const txt=await previewFile('words.txt',Buffer.from('artisan — 工匠\nacademic writing — 学术写作'),'text/plain');expectCandidate(txt,'academic writing','phrase');console.log('PASS TXT pairing');
  const image=await previewFile('study.png',await fs.readFile('tests/fixtures/ocr-sample.png'),'image/png');assert.ok(image.candidates.some(row=>row.english.toLowerCase()==='accomplish'&&row.chinese.includes('完成')));console.log('PASS image OCR pairing');
  for(const [label,body,english,type] of [['word list','artisan\nsole','artisan','vocabulary'],['phrase list','take into account\nmake progress','take into account','phrase'],['mixed text','artisan — 工匠\nmake progress — 取得进步','make progress','phrase'],['article','The artisan carefully shaped the clay before the kiln was heated.','artisan','vocabulary']]){expectCandidate(await previewText(body),english,type);console.log(`PASS pasted ${label}`)}
  if(process.env.LEXI_PRIVATE_PDF){const privatePdf=await previewFile('private-vocabulary.pdf',await fs.readFile(process.env.LEXI_PRIVATE_PDF),'application/pdf');assert.ok(privatePdf.diagnostic.pageCount>1);assert.ok(privatePdf.candidates.length>0);assert.equal(privatePdf.candidates.length,privatePdf.diagnostic.tableRows);assert.ok(privatePdf.candidates.every(row=>/^[A-Za-z]/.test(row.english)&&/[\u3400-\u9fff]/u.test(row.chinese)));console.log(`PASS private real PDF: ${privatePdf.diagnostic.pageCount} pages, ${privatePdf.diagnostic.rawCharacters} characters, ${privatePdf.candidates.length} paired candidates`)}
  console.log('IMPORT E2E COMPLETE');
}finally{if(userId)await db.user.delete({where:{id:userId}}).catch(()=>{});await db.$disconnect()}
