import 'dotenv/config';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {PrismaClient} from '@prisma/client';

const db=new PrismaClient();
const web=process.env.LEXI_TEST_WEB||'http://localhost:5173';
const api=process.env.LEXI_TEST_API||'http://localhost:3001';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const context=await browser.newContext({viewport:{width:1366,height:768}});
const page=await context.newPage();
const output=path.resolve('.cache/practice-regression');
await fs.mkdir(output,{recursive:true});
const findings=[];
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
let userId='';
try{
  const email=`lexi.practice.${crypto.randomBytes(6).toString('hex')}@example.test`;
  const registration=await context.request.post(api+'/api/auth/register',{data:{email,password:'PracticeRegression-2026!',name:'Practice Regression'}});
  assert.equal(registration.status(),200,await registration.text());
  userId=(await registration.json()).id;
  const meanings=[
    '在阅读和写作中表示逐步完成一项复杂任务；也可以描述经过反复尝试而达到预期目标；在不同语境下还可以强调完成过程中的努力与结果。',
    '短释义',
    '一、完成；二、实现；三、达成',
    '仔细研究或分析某个主题，以便了解它的原因、过程和结果。',
    '提高；改善',
    '解释；说明',
    '建立；创建',
    '比较；对照'
  ];
  for(let i=0;i<meanings.length;i++){
    const response=await context.request.post(api+'/api/items',{data:{type:'vocabulary',english:`sample${i}`,chinese:meanings[i],phonetic:'/ˈsæmpəl/',partOfSpeech:'v.',example:`This is sample${i}.`}});
    assert.equal(response.status(),200,await response.text());
  }
  await page.goto(web);
  await page.getByRole('button',{name:'练习中心 Practice'}).click();
  await page.getByRole('button',{name:'开始新的练习'}).click();
  const answer=page.locator('#practice-answer');
  await answer.waitFor();
  const session=await db.practiceSession.findFirstOrThrow({where:{userId},orderBy:{startedAt:'desc'}});
  const longPrompt=await page.locator('.practice-prompt').evaluate(el=>({text:el.querySelector('h2')?.textContent,scrollHeight:el.scrollHeight,clientHeight:el.clientHeight,overflow:getComputedStyle(el).overflowY}));
  assert.equal(longPrompt.text,meanings[0]);
  assert.ok(longPrompt.scrollHeight<=longPrompt.clientHeight+1,JSON.stringify(longPrompt));
  await page.screenshot({path:path.join(output,'long-definition.png')});
  findings.push({name:'long-definition',...longPrompt});

  await answer.fill('sam');
  await page.getByRole('button',{name:'首字母'}).click();
  assert.equal(await answer.inputValue(),'sam');
  await page.waitForFunction(()=>document.activeElement?.id==='practice-answer');
  assert.equal(await answer.evaluate(el=>document.activeElement===el),true);
  await answer.fill('sampl');
  await page.locator('.practice-focus').click({position:{x:10,y:10}});
  await answer.click();
  await answer.fill('sample0');
  await page.waitForFunction(()=>document.querySelector('.practice-footer-stats')?.textContent?.includes('已完成 1'));
  let state=await db.practiceSession.findUniqueOrThrow({where:{id:session.id}});
  assert.equal(state.currentIndex,1);
  assert.equal(state.questionHistory[session.questionIds[0]].input,'sample0');
  assert.deepEqual(state.questionHistory[session.questionIds[0]].hints,['first']);
  await page.screenshot({path:path.join(output,'normal-recall.png')});
  findings.push({name:'focus-hint-correct',currentIndex:state.currentIndex});

  await page.getByRole('button',{name:'字母数量'}).click();
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelector('.practice-footer-stats')?.textContent?.includes('已完成 2'));
  state=await db.practiceSession.findUniqueOrThrow({where:{id:session.id}});
  assert.equal(state.currentIndex,2);
  assert.deepEqual(state.questionHistory[session.questionIds[1]].hints,['length']);
  const beforeReview=await db.answerAttempt.count({where:{sessionId:session.id}});
  await page.getByRole('button',{name:'上一题'}).click();
  await page.waitForFunction(()=>document.querySelector('.practice-hints button:nth-child(2)')?.classList.contains('selected'));
  assert.equal(await answer.inputValue(),'');
  assert.equal(await page.getByRole('button',{name:'字母数量'}).getAttribute('class'),'selected');
  assert.equal(await answer.getAttribute('readonly'),'');
  await page.keyboard.press('Enter');
  assert.equal((await db.practiceSession.findUniqueOrThrow({where:{id:session.id}})).currentIndex,2);
  assert.equal(await db.answerAttempt.count({where:{sessionId:session.id}}),beforeReview);
  await page.getByRole('button',{name:'上一题'}).click();
  assert.equal(await answer.inputValue(),'');
  await page.getByRole('button',{name:'上一题'}).click();
  assert.equal(await answer.inputValue(),'sample0');
  await page.waitForTimeout(700);
  assert.equal(await answer.inputValue(),'sample0');
  assert.equal((await db.practiceSession.findUniqueOrThrow({where:{id:session.id}})).currentIndex,2);
  await page.screenshot({path:path.join(output,'previous-question.png')});
  findings.push({name:'history-navigation',attempts:beforeReview,currentIndex:2});

  await page.getByRole('button',{name:'再次练习'}).click();
  await answer.fill('sample0');
  await page.waitForTimeout(200);
  assert.equal((await db.practiceSession.findUniqueOrThrow({where:{id:session.id}})).currentIndex,2);
  assert.equal(await db.answerAttempt.count({where:{sessionId:session.id}}),beforeReview+1);
  await page.getByRole('button',{name:'下一题'}).click();
  await page.getByRole('button',{name:'下一题'}).click();

  for(const hint of ['首字母','字母数量','音标','词性','例句']){
    await answer.fill('sam');
    await page.getByRole('button',{name:hint}).click();
    assert.equal(await answer.inputValue(),'sam');
    assert.equal(await answer.isEnabled(),true);
    await page.waitForFunction(()=>document.activeElement?.id==='practice-answer');
    assert.equal(await answer.evaluate(el=>document.activeElement===el),true);
  }
  await page.screenshot({path:path.join(output,'multiple-hints.png')});
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelector('.practice-footer-stats')?.textContent?.includes('已完成 3'));
  state=await db.practiceSession.findUniqueOrThrow({where:{id:session.id}});
  assert.equal(state.currentIndex,3);
  assert.equal(state.questionHistory[session.questionIds[2]].hints.length,5);
  findings.push({name:'all-hints-enter',currentIndex:3});

  await page.getByRole('button',{name:'查看答案'}).click();
  await page.getByRole('button',{name:'首字母'}).click();
  await answer.fill('still editable');
  await page.screenshot({path:path.join(output,'revealed-answer.png')});
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelector('.practice-footer-stats')?.textContent?.includes('已完成 4'));
  state=await db.practiceSession.findUniqueOrThrow({where:{id:session.id}});
  assert.equal(state.questionHistory[session.questionIds[3]].result,'revealed');
  assert.deepEqual(state.questionHistory[session.questionIds[3]].hints,['first']);
  findings.push({name:'reveal-hint-enter',currentIndex:4});

  await page.getByTitle('打开 AI 助手').click();
  await page.locator('.ai-panel .chat-input textarea').fill('Testing focus isolation');
  await page.locator('.ai-panel .chat-input textarea').press('Enter');
  await page.waitForTimeout(150);
  assert.equal((await db.practiceSession.findUniqueOrThrow({where:{id:session.id}})).currentIndex,4);
  await page.screenshot({path:path.join(output,'practice-ai-split.png')});
  findings.push({name:'ai-focus-isolation',currentIndex:4});

  await page.locator('.ai-panel .ai-title button.iconbtn').click();
  await page.getByRole('button',{name:'知识库 Library'}).click();
  await page.getByRole('button',{name:'练习中心 Practice'}).click();
  await page.locator('.practice-resume button').first().click();
  await page.locator('#practice-answer').waitFor();
  assert.equal((await db.practiceSession.findUniqueOrThrow({where:{id:session.id}})).currentIndex,4);
  await page.getByRole('button',{name:'上一题'}).click();
  await page.waitForFunction(()=>document.querySelector('#practice-answer')?.value==='still editable');
  await page.keyboard.press('Enter');
  await page.reload();
  await page.getByRole('button',{name:'练习中心 Practice'}).click();
  await page.locator('.practice-resume button').first().click();
  await answer.waitFor();
  assert.equal((await db.practiceSession.findUniqueOrThrow({where:{id:session.id}})).currentIndex,4);
  findings.push({name:'leave-reload-resume',currentIndex:4});

  for(const [width,height] of [[1366,768],[1440,900],[1920,1080],[390,844]]){
    await page.setViewportSize({width,height});
    const layout=await page.evaluate(()=>{const main=document.querySelector('.content main'),input=document.querySelector('#practice-answer'),prompt=document.querySelector('.practice-prompt');return {mainScroll:main.scrollHeight>main.clientHeight+2,inputTop:Math.round(input.getBoundingClientRect().top),promptScroll:prompt.scrollHeight>prompt.clientHeight+2,horizontalScroll:document.documentElement.scrollWidth>innerWidth+2}});
    await page.screenshot({path:path.join(output,`layout-${width}x${height}.png`)});
    if(width>760){assert.equal(layout.mainScroll,false,`${width}x${height}: ${JSON.stringify(layout)}`);assert.equal(layout.horizontalScroll,false)}
    findings.push({name:`layout-${width}x${height}`,...layout});
  }
  assert.deepEqual(errors,[]);
  await fs.writeFile(path.join(output,'results.json'),JSON.stringify({findings,errors},null,2));
  console.log(JSON.stringify({passed:findings.length,findings,errors}));
}finally{
  await browser.close();
  if(userId)await db.user.delete({where:{id:userId}}).catch(()=>{});
  await db.$disconnect();
}
