import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';

const url=process.argv[2]||'http://127.0.0.1:4173/lexi-english-learning/';
const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'}:{})});
const errors=[];const api=[];const broken=[];
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}});
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>{if(new URL(request.url()).pathname.startsWith('/api'))api.push(request.url())});
  page.on('response',response=>{if(response.status()>=400)broken.push(`${response.status()} ${response.url()}`)});
  const response=await page.goto(url,{waitUntil:'networkidle'});
  if(!response?.ok())throw Error(`HTML ${response?.status()}`);
  await page.getByText('静态展示版').waitFor();
  await page.getByText('此页面没有连接 Express 服务和 PostgreSQL', {exact:false}).waitFor();
  if(await page.getByRole('button',{name:'登录'}).count())throw Error('Static page misleadingly exposes login');
  const title=await page.title();
  await page.getByRole('button',{name:'切换主题'}).click();
  if(await page.locator('html').getAttribute('data-theme')!=='dark')throw Error('Theme toggle failed');
  await mkdir('.cache/pages-preview',{recursive:true});
  await page.screenshot({path:'.cache/pages-preview/desktop.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'.cache/pages-preview/mobile.png',fullPage:true});
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  if(overflow)throw Error('Mobile horizontal overflow');
  if(errors.length||api.length||broken.length)throw Error(JSON.stringify({errors,api,broken}));
  console.log(JSON.stringify({url,status:response.status(),title,desktop:true,mobile:true,theme:true,apiCalls:0,errors:0,broken:0}));
}finally{await browser.close()}
