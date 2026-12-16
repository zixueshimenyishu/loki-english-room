'use strict';
(()=>{
 const levels=['起步','基础','进阶','挑战'],courses=window.COURSE_CATALOG, topics=[...new Set(courses.flatMap(c=>c.interests))];
 const key='loki-room-v2', q=new URLSearchParams(location.search);
 function clean(p){
  if(!p||!levels.includes(p.level)||!Number.isInteger(+p.minutes)||+p.minutes<5||+p.minutes>180)return null;
  const pick=a=>topics.filter(t=>Array.isArray(a)&&a.includes(t));
  return {level:p.level,minutes:+p.minutes,likes:pick(p.likes),avoid:pick(p.avoid),goal:['听准细节','跟读表达','长句突破'].includes(p.goal)?p.goal:'听准细节'};
 }
 function read(){
  if(q.has('level'))return clean({level:q.get('level'),minutes:q.get('minutes'),likes:q.getAll('like'),avoid:q.getAll('avoid'),goal:q.get('goal')});
  try{return clean(JSON.parse(localStorage.getItem(key)))}catch{return null}
 }
 function plan(p){
  let rank=levels.indexOf(p.level);
  return courses.filter(c=>!c.interests.some(t=>p.avoid.includes(t))).map(c=>{
   const delta=levels.indexOf(c.level)-rank,hit=c.interests.filter(t=>p.likes.includes(t));
   let done=false,resume=false;
   try{const state=JSON.parse(localStorage.getItem('formal-language-lesson:'+(c.id==='challenger'?c.fullAudio:c.id)));done=state?.phase==='done';resume=!!state&&!done&&state.phase!=='intro'}catch{}
   const cost=Math.abs(delta)*6+(delta>0?2:0)-(hit.length?10:0)+(p.goal==='长句突破'?-c.meanWords/8:p.goal==='跟读表达'?c.wpm/65:c.meanWords/12)+c.segmentCount/(p.minutes*3)+(done?100:resume?-3:0);
   const rate=delta>0||c.wpm>[105,135,155,185][rank]?(rank===0?0.75:0.9):1;
   const count=Math.max(1,Math.min(c.segmentCount,Math.floor(p.minutes/Math.max(3,c.meanWords/3+(p.goal==='跟读表达'?3:1)+Math.max(delta,0)))));
   return {c,cost,hit,rate,count,done,resume};
  }).sort((a,b)=>a.cost-b.cost);
 }
 window.Room={levels,topics,read,plan,key};
})();
