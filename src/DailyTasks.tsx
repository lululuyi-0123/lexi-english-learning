import {useEffect,useState} from 'react';
import {ChevronRight,Clock3} from 'lucide-react';

type Task={id:string;kind:string;status:string;item?:{english:string;chinese:string}|null};
const labels:Record<string,string>={review:'到期复习',weak:'薄弱巩固',new:'学习新知识',dictation:'英文听写',test:'综合测试'};
export default function DailyTasks({go}:{go:(page:string)=>void}){
  const[data,setData]=useState<{goal:{minutes:number;completedMinutes:number};tasks:Task[]}|null>(null);
  const[error,setError]=useState('');
  const load=()=>fetch('/api/daily',{credentials:'include'}).then(r=>r.json()).then(setData).catch(()=>setError('今日任务暂时无法加载'));
  useEffect(()=>{load()},[]);
  async function change(id:string,status:'skipped'|'deferred'){const response=await fetch('/api/daily/tasks/'+id,{method:'PATCH',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({status})});if(!response.ok){setError('任务更新失败');return}load()}
  if(!data)return null;
  const completed=data.tasks.filter(t=>t.status==='completed').length;
  return <section className="daily-section"><div className="section-title"><h2>今日任务</h2><span>DAILY TASKS · {completed}/{data.tasks.length}</span></div><div className="daily-card"><div className="daily-summary"><Clock3 size={17}/><span>已学习 {data.goal.completedMinutes} / {data.goal.minutes} 分钟</span><div className="progress"><div style={{width:Math.min(100,data.goal.completedMinutes/data.goal.minutes*100)+'%'}}/></div></div>{data.tasks.length?data.tasks.map(task=><div className="daily-row" key={task.id}><span className={'task-check '+task.status}>{task.status==='completed'?'✓':''}</span><div><strong>{labels[task.kind]||task.kind}</strong><small>{task.item?.chinese||'完成一组综合测试'}</small></div><span className="task-status">{task.status==='completed'?'已完成':task.status==='skipped'?'已跳过':'待完成'}</span>{task.status==='pending'&&<div className="task-actions"><button onClick={()=>go(task.kind==='test'?'tests':'practice')}>开始 <ChevronRight size={14}/></button><button onClick={()=>change(task.id,'skipped')}>跳过</button><button onClick={()=>change(task.id,'deferred')}>顺延</button></div>}</div>):<p className="daily-empty">知识库中还没有可安排的任务。</p>}{error&&<div className="notice error">{error}</div>}</div></section>
}
