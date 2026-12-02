import {describe,it,expect} from 'vitest';
import {extractTableCandidates,extractTextCandidates,parsePdf} from './import-parser';
import {PDFDocument} from 'pdf-lib';
import fs from 'node:fs/promises';

describe('offline import candidates',()=>{
  it('preserves both columns in a numbered word/meaning table',()=>{
    const at=(str:string,x:number,y:number)=>({str,x,y});
    const items=[at('No.',10,100),at('Word',35,100),at('Meaning',100,100),at('No.',250,100),at('Word',275,100),at('Meaning',340,100),at('1',10,80),at('artisan',35,85),at('n. 工匠',100,84),at('2',250,80),at('sole',275,85),at('adj. 唯一的',340,84)];
    expect(extractTableCandidates(items,1).map(row=>[row.english,row.chinese])).toEqual([['artisan','n. 工匠'],['sole','adj. 唯一的']]);
  });
  it('keeps bilingual pairs, English lists, phrases, sentences and grammar without AI',()=>{
    expect(extractTextCandidates('accomplish — 完成\nacademic writing：学术写作')).toMatchObject([{english:'accomplish',chinese:'完成'},{english:'academic writing',type:'phrase'}]);
    expect(extractTextCandidates('artisan\nsole')).toHaveLength(2);
    expect(extractTextCandidates('take into account\nmake progress').map(row=>row.type)).toEqual(['phrase','phrase']);
    expect(extractTextCandidates('Practice makes progress when you write every day.').some(row=>row.type==='sentence')).toBe(true);
    expect(extractTextCandidates('The artisan carefully shaped the clay before the kiln was heated.').some(row=>row.english==='artisan'&&row.type==='vocabulary')).toBe(true);
    expect(extractTextCandidates('artisan - a skilled craft worker')[0]).toMatchObject({english:'artisan',explanation:'a skilled craft worker'});
    expect(extractTextCandidates('Grammar: present perfect — 表示过去动作对现在的影响').some(row=>row.type==='grammar')).toBe(true);
    expect(extractTextCandidates('artisan,工匠').map(row=>row.chinese)).toEqual(['工匠']);
  });
  it('uses offline OCR when a PDF page has no text layer',async()=>{
    const pdf=await PDFDocument.create(),page=pdf.addPage([720,180]);
    const png=await pdf.embedPng(await fs.readFile('tests/fixtures/ocr-sample.png'));
    page.drawImage(png,{x:20,y:20,width:680,height:140});
    const parsed=await parsePdf(Buffer.from(await pdf.save()));
    expect(parsed.pageStats[0].method).toBe('ocr');
    expect(parsed.text.toLowerCase()).toContain('accomplish');
  },60000);
});
