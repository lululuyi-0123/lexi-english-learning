import {useEffect,useState} from 'react';
import {ArrowUpRight,BookOpen,Database,FileText,Keyboard,LockKeyhole,Moon,Sun} from 'lucide-react';
import './static-preview.css';

const repository='https://github.com/lululuyi-0123/lexi-english-learning';

export default function StaticPreview(){
  const[theme,setTheme]=useState(()=>localStorage.getItem('lexi-theme')||'light');
  useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('lexi-theme',theme)},[theme]);
  return <div className="preview-page">
    <header className="preview-top"><a className="preview-brand" href={import.meta.env.BASE_URL} aria-label="LEXI 首页"><span>L</span><strong>LEXI</strong></a><div><span className="preview-status"><i/> 静态展示版</span><button className="preview-theme" aria-label="切换主题" onClick={()=>setTheme(theme==='light'?'dark':'light')}>{theme==='light'?<Moon size={17}/>:<Sun size={17}/>}</button><a className="preview-link" href={repository} target="_blank" rel="noreferrer">查看源码 <ArrowUpRight size={16}/></a></div></header>
    <main className="preview-main"><div className="preview-eyebrow">PERSONAL LANGUAGE OS / PUBLIC PREVIEW</div><h1>让每一次输入，<br/>都成为积累。</h1><p className="preview-intro">LEXI 将个人英语资料、知识整理、默写与听写练习放在同一个工作空间。这里展示项目的设计和功能范围。</p><div className="preview-callout"><LockKeyhole size={19}/><div><strong>当前为 GitHub Pages 静态展示</strong><p>此页面没有连接 Express 服务和 PostgreSQL。注册、登录、资料导入、练习与学习记录目前不能在公网使用。请在本地运行完整应用；这里不会展示虚构的学习数据，也不会收集你的输入。</p></div></div><section className="preview-features" aria-label="项目模块"><article><FileText size={21}/><span>01 / IMPORT</span><h2>整理你的资料</h2><p>PDF、Word、表格、图片与粘贴文本，经解析后由你确认再入库。</p></article><article><BookOpen size={21}/><span>02 / LIBRARY</span><h2>建立个人知识库</h2><p>按单词、短语、句子和语法管理，并保留来源、专题与标签。</p></article><article><Keyboard size={21}/><span>03 / PRACTICE</span><h2>专注地练习</h2><p>中文默写、英文听写、提示、错题与可恢复的长时间练习会话。</p></article></section><div className="preview-footer"><div><Database size={18}/><span>完整应用需要 Node.js、PostgreSQL 与文件存储。</span></div><a href={repository+'#readme'} target="_blank" rel="noreferrer">阅读本地启动说明 <ArrowUpRight size={15}/></a></div></main>
  </div>;
}
