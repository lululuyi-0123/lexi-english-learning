import 'dotenv/config';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {chromium} from 'playwright';
import {PrismaClient} from '@prisma/client';

const file=process.env.LEXI_PRIVATE_PDF;
if(!file)throw Error('Set LEXI_PRIVATE_PDF');
const out=path.resolve('.cache/import-diagnostics');await fs.mkdir(out,{recursive:true});
const db=new PrismaClient();let userId='';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();
const errors=[],responses=[],httpErrors=[];
page.on('console',message=>{if(message.type()==='error')errors.push({text:message.text(),url:message.location().url})});
page.on('pageerror',error=>errors.push(error.message));
page.on('response',response=>{if(response.url().includes('/api/import/preview'))responses.push({status:response.status(),url:response.url()});if(response.status()>=400)httpErrors.push({status:response.status(),url:response.url()})});
try{
  const register=await context.request.post('http://localhost:3001/api/auth/register',{data:{email:`lexi.import.browser.${crypto.randomBytes(5).toString('hex')}@example.test`,password:'DisposableBrowserTest-2026!',name:'Browser Import Test'}});assert.equal(register.status(),200);userId=(await register.json()).id;
  await page.goto('http://localhost:5173/');
  await page.getByRole('button',{name:'知识库 Library'}).click();
  await page.getByRole('button',{name:'导入资料'}).first().click();
  await page.locator('label.upload-zone input[type=file]').setInputFiles(file);
  await page.getByRole('button',{name:'预览提取结果'}).click();
  await page.getByText('解析完成').waitFor({timeout:60000});
  const summary=await page.locator('.import-status').innerText();
  const visibleCandidates=await page.locator('.import-row').count();
  const firstWords=await page.locator('.import-row input[aria-label="英文内容"]').evaluateAll(inputs=>inputs.map(input=>input.value));
  await page.getByText('查看解析过程与原始文本').click();
  const rawTextVisible=(await page.locator('.import-diagnostics pre').innerText()).length>1000;
  await page.screenshot({path:path.join(out,'browser-import-preview.png'),fullPage:true});
  const result={summary,visibleCandidates,firstWords:firstWords.slice(0,10),rawTextVisible,responses,httpErrors,consoleErrors:errors};
  await fs.writeFile(path.join(out,'browser-import-check.json'),JSON.stringify(result,null,2));
  assert.match(summary,/候选 400 条/);assert.equal(visibleCandidates,30);assert.ok(rawTextVisible);assert.ok(responses.some(x=>x.status===200));assert.ok(httpErrors.every(x=>!x.url.includes('/api/')));
  console.log(JSON.stringify(result,null,2));
}finally{await browser.close();if(userId)await db.user.delete({where:{id:userId}}).catch(()=>{});await db.$disconnect()}
