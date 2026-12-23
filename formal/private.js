'use strict';
(async()=>{
 const id=new URLSearchParams(location.search).get('lesson'),$=s=>document.getElementById(s);
 function run(){const s=document.createElement('script');s.src='app.js?v=integrated1';s.onerror=()=>{$('play').disabled=false;$('play').textContent='重新加载';$('play').onclick=()=>location.reload()};document.body.append(s)}
 if($('learn')){
  window.COURSE_CATALOG=[];
  if(!id?.startsWith('personal-')){
   const selected=await window.selectedLesson;
   if(selected?.id===(id||'challenger')&&selected?.segments?.length){
    window.COURSE_CATALOG=[selected];return run();
   }
   const fallback=document.createElement('script');
   fallback.src='catalog.js';fallback.onload=run;
   fallback.onerror=()=>{ $('empty').hidden=false;$('empty').textContent='课程加载失败，请检查连接后刷新。'; };
   document.body.append(fallback);return;
  }
 }
 function action(op,arg){
  return new Promise((resolve,reject)=>{
   const req=indexedDB.open('loki-personal-v1',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('lessons',{keyPath:'id'});
   req.onerror=()=>reject(req.error);
   req.onsuccess=()=>{
    const db=req.result,tx=db.transaction('lessons',op==='add'||op==='delete'?'readwrite':'readonly');
    const s=tx.objectStore('lessons'),r=arg===undefined?s[op]():s[op](arg);
    tx.oncomplete=()=>{db.close();resolve(r.result)};
    tx.onabort=()=>reject(tx.error)
   }
  })
 }
 if($('learn')){
  try{
   window.personalOrder=await action('getAllKeys');
   const c=await action('get',id);
   if(c){c.audioUrl=URL.createObjectURL(c.blob);c.sourceUrl='';c.mediaType=c.mediaType||(MediaTools.isVideo(c.blob)?'video':'audio');window.COURSE_CATALOG.push(c)}
  }catch{}
  return run()
 }
 const status=$('importStatus');
 const timeLabel=t=>Math.floor(t/60)+'分'+String(Math.floor(t%60)).padStart(2,'0')+'秒';
 const render=async()=>{
  $('mine').replaceChildren();
  for(const c of await action('getAll')){
   const div=document.createElement('div'),a=document.createElement('a'),b=document.createElement('button');
   a.href='index.html?lesson='+c.id+'&start=1';a.textContent=c.title+' · '+(c.mediaType==='video'?'视频':'音频')+' · '+timeLabel(c.duration)+' · '+c.segmentCount+' 段 · 去练习 →';
   b.textContent='移除';b.onclick=async()=>{
    if(!confirm('将移除这篇的本地原声和文字。请先保存原始文件和进度备份。'))return;
    await action('delete',c.id);await render()
   };
   const saveSrt=document.createElement('button');saveSrt.textContent='下载 SRT';saveSrt.onclick=()=>{
    const url=URL.createObjectURL(new Blob([MediaTools.toSrt(c.segments)],{type:'application/x-subrip;charset=utf-8'})),link=document.createElement('a');
    link.href=url;link.download=c.title+'.srt';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
   };
   const coach=document.createElement('a');coach.href='coach.html?lesson='+encodeURIComponent(c.id);coach.textContent='精听 + 口语练习 →';
   div.append(a,document.createElement('br'),coach,document.createElement('br'),saveSrt,b);$('mine').append(div);
  }
 };
 $('own').onsubmit=async e=>{
  e.preventDefault();const f=new FormData(e.target),file=f.get('audio'),subs=f.get('subs'),t=f.get('text').trim();
  const submit=e.target.querySelector('button');submit.disabled=true;
  try{
   if(!file?.size||file.size>100*1024*1024||subs.size>2000000)throw Error('媒体需小于 100 MB，字幕需小于 2 MB。');
   const title=f.get('title').trim();if(!title)throw Error('请填写名称。');
   const video=MediaTools.isVideo(file);
   status.textContent='正在读取素材…';
   const {duration,hasVideo}=await MediaTools.metadata(file,video,true);
   const mediaType=hasVideo?'video':'audio';
   status.textContent='已读取 '+Math.floor(duration/60)+' 分 '+Math.round(duration%60)+' 秒 · '+(hasVideo?'视频':'音频');
   const automatic=!subs.size&&!t;
   const segments=subs.size?MediaTools.parse(await subs.text(),duration):t?[{start:0,end:duration,text:t}]:await MediaTools.transcribe(file,video,duration,msg=>status.textContent=msg);
   status.textContent='已读取 '+timeLabel(duration)+'，正在保存 '+segments.length+' 段…';
   const id='personal-'+Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
   await action('add',{id,personal:true,fullAudio:id,title,level:f.get('difficulty'),segments,segmentCount:segments.length,duration,blob:file,mediaType,source:automatic?'个人导入 · 机器生成字幕，请复听核对':'个人导入 · 文字请自行核对'});
   status.textContent=automatic?'已导入 '+timeLabel(duration)+'，自动生成 '+segments.length+' 段字幕并保存。可直接练习或下载 SRT，机器字幕可能有误。':'已保存。点击下方标题开始听写。';e.target.reset();await render()
  }catch(err){status.textContent=err instanceof Error?err.message:'无法保存，请检查浏览器存储空间和隐私设置。'}finally{submit.disabled=false;}
 };
 try{await render()}catch{status.textContent='当前浏览器不支持本地素材保存。'}
})();

