import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {PrismaClient} from '@prisma/client';

const db=new PrismaClient(),browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}),context=await browser.newContext({viewport:{width:1366,height:768}}),page=await context.newPage();
const out=path.resolve('.cache/practice-interaction');await fs.mkdir(out,{recursive:true});let userId='';
try{
  const email=`lexi.repro.${crypto.randomBytes(5).toString('hex')}@example.test`,password='PracticeRepro-2026!';
  const register=await context.request.post('http://localhost:3001/api/auth/register',{data:{email,password,name:'Practice Repro'}});assert.equal(register.status(),200);userId=(await register.json()).id;
  const long='在阅读和写作中表示逐步完成一项复杂任务；也可以描述经过反复尝试而达到预期目标；在不同语境下还可以强调完成过程中的努力与结果。';
  for(let i=0;i<8;i++){const response=await context.request.post('http://localhost:3001/api/items',{data:{type:'vocabulary',english:`sample${i}`,chinese:i===0?long:`例子${i}`}});assert.equal(response.status(),200)}
  await page.goto('http://localhost:5173');await page.getByRole('button',{name:'练习中心 Practice'}).click();await page.getByRole('button',{name:'开始新的练习'}).click();await page.locator('#practice-answer').waitFor();
  const prompt=await page.locator('.practice-prompt').evaluate(element=>({scrollHeight:element.scrollHeight,clientHeight:element.clientHeight,overflow:getComputedStyle(element).overflowY}));
  await page.getByRole('button',{name:'查看答案'}).click();await page.getByRole('button',{name:'首字母'}).click();await page.waitForTimeout(100);const focus=await page.evaluate(()=>({activeTag:document.activeElement?.tagName,activeText:document.activeElement?.textContent?.trim(),disabled:document.querySelector('#practice-answer')?.disabled}));
  const session=await db.practiceSession.findFirst({where:{userId},orderBy:{startedAt:'desc'}});await page.keyboard.press('Enter');await page.waitForTimeout(150);const after=await db.practiceSession.findUnique({where:{id:session.id}});
  await page.screenshot({path:path.join(out,'before-fix.png')});await fs.writeFile(path.join(out,'before-fix.json'),JSON.stringify({prompt,focus,progressAfterEnter:after.currentIndex},null,2));
  console.log(JSON.stringify({prompt,focus,progressAfterEnter:after.currentIndex}));
}finally{await browser.close();if(userId)await db.user.delete({where:{id:userId}}).catch(()=>{});await db.$disconnect()}
