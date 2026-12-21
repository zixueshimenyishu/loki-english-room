'use strict';
(function(root){
 const KEY='loki-study-time-v1';
 function day(t=Date.now()){const d=new Date(t);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
 function read(){
  try{const x=JSON.parse(localStorage.getItem(KEY)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{}}catch{return {}}
 }
 function totals(data,now=Date.now()){
  const today=day(now);const d=new Date(now);d.setDate(d.getDate()-6);const since=day(d.getTime());
  let all=0,week=0,current=0;
  for(const [key,value] of Object.entries(data)){if(!/^\d{4}-\d{2}-\d{2}$/.test(key)||!Number.isFinite(value)||value<0)continue;all+=value;if(key>=since&&key<=today)week+=value;if(key===today)current+=value;}
  return {today:current,week,total:all};
 }
 function format(ms){const s=Math.floor(ms/1000);return (s>=3600?Math.floor(s/3600)+' 小时 ':'')+Math.floor(s/60)%60+' 分 '+s%60+' 秒'}
 function paint(){const t=totals(read());for(const [id,value] of Object.entries(t)){const el=document.querySelector('[data-study="'+id+'"]');if(el)el.textContent=format(value)}}
 function add(from,to){
  if(to<=from)return;
  const data=read();let cursor=from;
  while(cursor<to){const d=new Date(cursor);d.setHours(24,0,0,0);const end=Math.min(to,d.getTime());const k=day(cursor);data[k]=(Number.isFinite(data[k])?data[k]:0)+end-cursor;cursor=end;}
  try{localStorage.setItem(KEY,JSON.stringify(data))}catch{const warning=document.querySelector('[data-study-warning]');if(warning)warning.textContent='学习时间无法保存：浏览器存储不可用。';}
 }
 function start({enabled,playing}){
  let last=Date.now(),lastAction=0,wasActive=false;
  const active=()=>!document.hidden&&document.hasFocus()&&enabled()&&(playing()||lastAction>0&&Date.now()-lastAction<60000);
  const tick=()=>{
   const now=Date.now();if(wasActive&&now-last<=5000)add(last,now);
   last=now;wasActive=active();paint();
  };
  const interact=()=>{tick();lastAction=Date.now();wasActive=active();};
  const reset=()=>{tick();wasActive=active();};
  ['pointerdown','keydown','input'].forEach(e=>document.addEventListener(e,interact,{passive:true}));
  document.addEventListener('playing',interact,true);
  document.addEventListener('visibilitychange',reset);
  window.addEventListener('focus',reset);window.addEventListener('blur',reset);
  window.addEventListener('pagehide',()=>{tick();wasActive=false});
  window.addEventListener('pageshow',()=>{last=Date.now();lastAction=0;wasActive=false;paint()});
  setInterval(tick,1000);paint();
 }
 const api={start,paint,totals,format,day,KEY};
 if(typeof module!=='undefined')module.exports=api;else{root.StudyTime=api;document.addEventListener('DOMContentLoaded',paint);window.addEventListener('storage',e=>{if(e.key===KEY)paint()});window.addEventListener('pageshow',paint)}
})(typeof window==='undefined'?globalThis:window);
