'use strict';
(async()=>{
 const id=new URLSearchParams(location.search).get('lesson'),$=s=>document.getElementById(s);
 function run(){const s=document.createElement('script');s.src='app.js?v=1216s1';s.onerror=()=>{$('play').disabled=false;$('play').textContent='重新加载';$('play').onclick=()=>location.reload()};document.body.append(s)}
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
   if(c){c.audioUrl=URL.createObjectURL(c.blob);c.sourceUrl='';window.COURSE_CATALOG.push(c)}
  }catch{}
  return run()
 }
 const status=$('importStatus');
 const render=async()=>{
  $('mine').replaceChildren();
  for(const c of await action('getAll')){
   const div=document.createElement('div'),a=document.createElement('a'),b=document.createElement('button');
   a.href='index.html?lesson='+c.id+'&start=1';a.textContent=c.title+' · '+c.segmentCount+' 段 · 去练习 →';
   b.textContent='移除';b.onclick=async()=>{
    if(!confirm('将移除这篇的本地原声和文字。请先保存原始文件和进度备份。'))return;
    await action('delete',c.id);await render()
   };
   div.append(a,b);$('mine').append(div);
  }
 };
 function parse(t,duration){
  const timeline=[],sec=v=>v.replace(',','.').split(':').reduce((s,n)=>s*60+Number(n),0);
  for(const block of t.trim().replace(/\r/g,'').split(/\n[ \t]*\n/)){
   if(!block.includes('-->'))continue;
   const lines=block.split('\n'),i=lines.findIndex(l=>l.includes('-->'));
   const parts=lines[i].trim().split(/\s*-->\s*/);
   const start=sec(parts[0]),end=sec(parts[1].split(/\s/)[0]),text=lines.slice(i+1).join(' ').replace(/<[^>]+>/g,'').trim();
   if(!text||text.length>1500||!(start>=(timeline.at(-1)?.end||0)&&end>start&&end<=duration+.1))throw Error('请检查字幕第 '+(timeline.length+1)+' 条的文字、起止时间或重叠。');
   timeline.push({start,end:Math.min(duration,end),text})
  }
  if(!timeline.length||timeline.length>500)throw Error('需要 1–500 条带时间码的 SRT 或 VTT 字幕。');
  return timeline
 }
 $('own').onsubmit=async e=>{
  e.preventDefault();const f=new FormData(e.target),file=f.get('audio'),subs=f.get('subs'),t=f.get('text').trim();
  const submit=e.target.querySelector('button');submit.disabled=true;
  const u=URL.createObjectURL(file);
  try{
   if(!file.size||file.size>100*1024*1024||subs.size>2000000)throw Error('音频需小于 100 MB，字幕需小于 2 MB。');
   const a=new Audio();await new Promise((ok,no)=>{a.onloadedmetadata=ok;a.onerror=()=>no(Error('当前浏览器无法解码该录音，请换 MP3。'));a.src=u});
   const duration=a.duration;if(!Number.isFinite(duration)||duration<=0)throw Error('无法读取录音时长。');
   if(!subs.size&&!t)throw Error('请填写原文或选择字幕文件。');
   const segments=subs.size?parse(await subs.text(),duration):[{start:0,end:duration,text:t}];
   const title=f.get('title').trim();if(!title)throw Error('请填写名称。');
   const id='personal-'+Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
   await action('add',{id,personal:true,fullAudio:id,title,level:f.get('difficulty'),segments,segmentCount:segments.length,duration,blob:file,source:'个人导入 · 文字请自行核对'});
   status.textContent='已保存。点击下方标题开始听写。';e.target.reset();await render()
  }catch(err){status.textContent=err.name==='Error'?err.message:'无法保存，请检查浏览器存储空间和隐私设置。'}finally{submit.disabled=false;URL.revokeObjectURL(u)}
 };
 try{await render()}catch{status.textContent='当前浏览器不支持本地素材保存。'}
})();
