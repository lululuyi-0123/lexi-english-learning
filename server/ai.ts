import type {PrismaClient} from '@prisma/client';

type Message={role:'system'|'user'|'assistant';content:string};
type Provider={name:string;baseUrl:string;model:string;key:string};
const providers=():Provider[]=>[
  {name:'qwen',baseUrl:process.env.QWEN_BASE_URL||'https://dashscope.aliyuncs.com/compatible-mode/v1',model:process.env.QWEN_MODEL||'',key:process.env.QWEN_API_KEY||''},
  {name:'deepseek',baseUrl:process.env.DEEPSEEK_BASE_URL||'https://api.deepseek.com',model:process.env.DEEPSEEK_MODEL||'',key:process.env.DEEPSEEK_API_KEY||''},
  {name:'gemini',baseUrl:process.env.GEMINI_BASE_URL||'https://generativelanguage.googleapis.com/v1beta/openai',model:process.env.GEMINI_MODEL||'',key:process.env.GEMINI_API_KEY||''},
  {name:'custom',baseUrl:process.env.CUSTOM_AI_BASE_URL||process.env.AI_BASE_URL||'',model:process.env.CUSTOM_AI_MODEL||process.env.AI_MODEL||'',key:process.env.CUSTOM_AI_API_KEY||process.env.AI_API_KEY||''}
];
export function aiStatus(){return {liveEnabled:process.env.AI_LIVE_ENABLED==='true',primary:process.env.AI_PRIMARY_PROVIDER||'qwen',fallback:process.env.AI_FALLBACK_PROVIDER||'',fallbackAuthorized:process.env.AI_FALLBACK_AUTHORIZED==='true',dailyRequestLimit:Number(process.env.AI_DAILY_REQUEST_LIMIT||0),dailyTokenLimit:Number(process.env.AI_DAILY_TOKEN_LIMIT||0),providers:providers().map(({name,model,key})=>({name,model,configured:!!key&&!!model}))}}
export function providerPlan(){const all=providers();const primary=all.find(x=>x.name===(process.env.AI_PRIMARY_PROVIDER||'qwen'));const fallback=process.env.AI_FALLBACK_AUTHORIZED==='true'?all.find(x=>x.name===process.env.AI_FALLBACK_PROVIDER):undefined;return [primary,fallback].filter((x):x is Provider=>!!x&&!!x.key&&!!x.model&&!!x.baseUrl).map(x=>x.name)}
function dayStart(){const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const get=(type:string)=>parts.find(p=>p.type===type)!.value;return new Date(Date.parse(`${get('year')}-${get('month')}-${get('day')}T00:00:00+08:00`))}
async function reserve(db:PrismaClient,userId:string,provider:string,purpose:string,tokens:number){const limit=Number(process.env.AI_DAILY_REQUEST_LIMIT||0),tokenLimit=Number(process.env.AI_DAILY_TOKEN_LIMIT||0);if(limit<=0||tokenLimit<=0)throw Error('AI 每日调用与 Token 上限尚未授权');return db.$transaction(async tx=>{await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;const logs=await tx.aIUsageLog.findMany({where:{userId,createdAt:{gte:dayStart()}},select:{reservedTokens:true}});if(logs.length>=limit||logs.reduce((n,x)=>n+x.reservedTokens,0)+tokens>tokenLimit)throw Error('今日 AI 安全额度已用完');return tx.aIUsageLog.create({data:{userId,provider,purpose,status:'reserved',reservedTokens:tokens}})})}
export async function callAI(db:PrismaClient,userId:string,purpose:string,messages:Message[],maxOutputOverride?:number){
  if(process.env.AI_LIVE_ENABLED!=='true')throw Error('AI 尚未启用。请先在服务器配置密钥、每日上限和 AI_LIVE_ENABLED。');
  const selected=providerPlan().map(name=>providers().find(x=>x.name===name)!);
  if(!selected.length)throw Error('没有已配置且授权的 AI 模型');
  const maxOutput=Math.max(1,Math.min(1000,maxOutputOverride||Number(process.env.AI_MAX_OUTPUT_TOKENS||500)));
  const reservedTokens=messages.reduce((n,m)=>n+m.content.length*2,0)+maxOutput;
  let lastError='AI 服务暂时不可用';
  for(const provider of selected){for(let attempt=0;attempt<2;attempt++){
    const log=await reserve(db,userId,provider.name,purpose,reservedTokens);
    try{const response=await fetch(provider.baseUrl.replace(/\/$/,'')+'/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+provider.key,'Content-Type':'application/json'},body:JSON.stringify({model:provider.model,messages,max_tokens:maxOutput}),signal:AbortSignal.timeout(20000)});
      if(!response.ok){lastError=`${provider.name} 返回 ${response.status}`;await db.aIUsageLog.update({where:{id:log.id},data:{status:'failed'}});if(response.status<500&&response.status!==429)break;continue}
      const body:any=await response.json();const content=String(body.choices?.[0]?.message?.content||'');if(!content)throw Error('模型返回空内容');await db.aIUsageLog.update({where:{id:log.id},data:{status:'success',inputTokens:Number(body.usage?.prompt_tokens||0),outputTokens:Number(body.usage?.completion_tokens||0)}});return {content,provider:provider.name};
    }catch(error:any){lastError=error.message||lastError;await db.aIUsageLog.update({where:{id:log.id},data:{status:'failed'}})}
  }}
  throw Error(lastError+'；不会切换到未授权的服务');
}
