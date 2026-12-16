'use strict';
(()=>{
const $=id=>document.getElementById(id), all=window.COURSE_CATALOG;
const day=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const ago=n=>{const d=new Date();d.setDate(d.getDate()-n);return day(d)};
const today=ago(0),lastWeek=ago(6),before=ago(13);
const link=(name,url)=>{const a=document.createElement('a');a.href=url;a.textContent=name;return a};
const text=(node,tag,s)=>{const t=document.createElement(tag);t.textContent=s;node.append(t);return t};
const info=c=>c.level+' · '+c.segmentCount+' 段 · '+Math.floor(c.duration/60)+':'+String(Math.floor(c.duration%60)).padStart(2,'0');
function showPage(){
 const page=location.hash;
 const courses=page==='#courses',personal=page==='#personal',home=!courses&&!personal;
 $('today').hidden=$('recallDue').hidden=!home;
 $('goHome').hidden=home;
 $('personal').hidden=!personal;
 $('courses').hidden=!courses;
 $('courses').open=courses;
 document.querySelector('header .choose').hidden=courses;
 if(!courses)$('preview').pause();
 if(personal&&!$('personal').querySelector('output').children.length)document.querySelector('#personal > details').open=true;
 window.scrollTo(0,0);
}
window.addEventListener('hashchange',showPage);
$('courses').querySelector('summary').onclick=e=>{e.preventDefault();location.hash='home'};
function summary(){
 const revisit=[];
 const weeks=[0,1].map(()=>({first:0,hit:0,repeat:0,correct:0,plays:0,measured:0,missing:0,words:0})),due=[],active=[];
 const week=d=>d<before||d>today?null:weeks[d>=lastWeek?0:1];
 let completed=0, submitted=0,reviewed=0;
 for(const c of all){
  try{
   const s=JSON.parse(localStorage.getItem('formal-language-lesson:'+(c.id==='challenger'?c.fullAudio:c.id)));
   if(!s||s.rows.length!==c.segmentCount)continue;
   const scheduled=Recall.due(s);
   if(scheduled&&scheduled<=today)revisit.push({c,scheduled});
   if(s.phase!=='intro'&&s.phase!=='done')active.push({s,c});
   s.rows.forEach((x,i)=>{
    if(x.marked&&(x.needsRetry||(x.reviewDate||x.flagDate)<today))due.push({c,i});
    if(x.acceptedOn===today)completed++;
    const a=x.attempts[0];
    if(a){
     const d=day(new Date(a.time)),w=week(d);
     if(d===today)submitted++;
     if(w){
      const ref=c.segments[i].text,r=DictationCheck.compare(a.text,ref);
      if(!r.uncompared){
       w.first++;w.hit+=Number(r.matches);
       if(Number.isFinite(a.plays)){w.plays+=a.plays;w.measured++}
       w.words+=ref.trim().split(/\s+/).length;
       w.missing+=r.missing.length+r.gaps.reduce((n,g)=>n+(g.expected?g.expected.trim().split(/\s+/).length:0),0);
      }
     }
    }
    for(const v of x.reviews){if(v.date===today)reviewed++;const w=week(v.date);if(w){w.repeat++;if(v.matches)w.correct++}}
   })
  }catch{}
 }
 const queue=$('recallDue');queue.replaceChildren();
 if(revisit.length){
  revisit.sort((a,b)=>a.scheduled.localeCompare(b.scheduled));
  text(queue,'strong','隔段时间，再听一次 · '+revisit.length+' 篇待复习');
  const item=revisit[0].c;
  queue.append(link(item.title+' · 重新听写 →','index.html?lesson='+encodeURIComponent(item.id)+'#listen-again'));
 }
 active.sort((a,b)=>(b.s.touched||0)-(a.s.touched||0));
 const p=Room.read(),plan=p?Room.plan(p).find(i=>!i.done):null;
 const current=p?active.find(a=>a.c.id===plan?.c.id):active[0];
 const report=$('report');report.replaceChildren();
 const pct=(a,b)=>b?Math.round(100*a/b)+'%':'—';
 text(report,'h3','我的精听周报 · '+lastWeek+' 至 '+today);
 for(const [i,w] of weeks.entries()){
  text(report,'strong',i?'之前七天':'最近七天');
  text(report,'p','首次整段写对 '+w.hit+' / '+w.first+'（'+pct(w.hit,w.first)+'） · 初次提交前平均完整播放 '+(w.measured?(w.plays/w.measured).toFixed(1):'—')+' 遍 · 每百词约漏 '+(w.words?(w.missing*100/w.words).toFixed(1):'—')+' 词 · 复习写对 '+w.correct+' / '+w.repeat+'（'+pct(w.correct,w.repeat)+'）');
 }
 text(report,'small','按当前浏览器记录统计，破折号表示无样本。重写不算首次，复习按提交次数计算。');
 const testButton=$('beginTest'),actions=$('homeActions'),list=$('tasks');list.replaceChildren();actions.replaceChildren();
 const title=$('heading'),welcome=$('welcome'),edition=document.querySelector('#today .edition');
 $('hint').hidden=true;
 if(p){
  edition.textContent='我的练习计划';
  title.textContent=plan?.c.title||'查看我的练习计划';
  const passed=current?.s.rows.filter(x=>x.accepted).length||0;
  welcome.textContent=p.level+' · 每天 '+p.minutes+' 分钟 · '+p.goal;
  if(plan){
   text(list,'p','本篇已过关 '+passed+' / '+plan.c.segmentCount+' 段');
   const url='index.html?'+new URLSearchParams({lesson:plan.c.id,start:1,pace:plan.rate,batch:plan.count,mins:p.minutes,goal:p.goal});
   const start=link(current?'继续今天的练习':'开始今天的练习',url);
   start.className='cta';actions.append(start);
  }
  const view=link('查看完整计划','#personal');view.id='viewPlan';actions.append(view);
  testButton.textContent='重新测听力';$('personal').append(testButton);
  $('tape').href='#personal';
 }else{
  edition.textContent='英语精听';
  title.textContent='今天想怎么练？';
  welcome.textContent='听 3 段原声，选听感就能生成计划。';
  testButton.textContent='测测听力，生成计划';
  actions.append(testButton,link('直接选课，自由练习','#courses'));
  $('tape').href='#courses';
  if(current)list.append(link('继续上次的练习 · '+current.c.title,'index.html?lesson='+current.c.id+'&start=1'));

 }
 if(due.length)list.append(link('复习错句 · '+due.length+' 段','index.html?lesson='+due[0].c.id+'#review'));
}
 summary();showPage();
 const intro=$('intro');
 function guide(){
  const start=$('homeActions').firstElementChild;
  const go=intro.querySelector('[value=go]');
  go.hidden=!start;
  if(start)go.textContent=start.textContent.replace(/^▶\s*/,'');
  intro.returnValue='';
  intro.showModal();
 }
 $('showIntro').onclick=guide;
 intro.onclose=()=>{if(intro.returnValue==='go')($('homeActions').firstElementChild)?.click()};

 window.addEventListener('roomchange',summary);window.addEventListener('pageshow',summary);window.addEventListener('storage',summary);
$('downloadReport').onclick=()=>download('精听周报.txt',$('report').innerText);
function download(name,t){const u=URL.createObjectURL(new Blob([t],{type:'text/plain;charset=utf-8'})),a=link('',u);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)}
$('feedbackSave').onclick=()=>download('练习反馈.txt',day(new Date())+'\n'+$('feedback').value);
const test=$('placement'),audio=$('sample'),sample=[['gym-directions',2],['asking-about-work',4],['challenger',0]];
let k=0,row,plays,results=[],end=0;
const topics=['日常对话','职场交流','演讲长句'];
function progress(checked){
 $('step').textContent='第 '+(k+1)+' 题 · '+(checked?'核对答案':topics[k]);
 $('steps').replaceChildren();
 topics.forEach((_,i)=>text($('steps'),'span',(i<k||i===k&&checked?'✓ ':'')+'第 '+(i+1)+' 题').className=i<k||i===k&&checked?'done':i===k?'now':'');
 $('prompt').textContent=checked?'可以重听原声，对照下面的答案。':'听完选一个感受就好，不用打字。';
 if((k||checked)&&!matchMedia('(prefers-reduced-motion: reduce)').matches)$('quiz').animate([{opacity:.35,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:260});
}
bindPace($('sampleRate'),audio,'1','loki.test.speed');
let pausedAt=null,frameId;
function stopAtEnd(){
 if(audio.currentTime>=end){pausedAt=null;audio.pause()}
 else if(!audio.paused)frameId=requestAnimationFrame(stopAtEnd);
}
function paintPlayer(){
 const playing=!audio.paused;
 $('symbol').setAttribute('d',playing?'M13 12H18V28H13Z M22 12H27V28H22Z':'M16 11L29 20L16 29Z');
 $('playText').textContent=playing?'暂停':pausedAt!==null?'继续播放':plays?'重新播放':'播放第 '+(k+1)+' 题';
}
audio.onpause=audio.onplay=paintPlayer;
let writing=false;
function mode(write){
 writing=write;
 $('responseMode').hidden=false;
 $('useWriting').setAttribute('aria-pressed',String(write));
 $('useFeeling').setAttribute('aria-pressed',String(!write));
 $('selfRate').hidden=write;
 $('testWrite').hidden=!write;
 $('testNext').hidden=!write;
 $('prompt').textContent=write?'写下听到的英文，提交后核对原文。':'听完选一个感受就好，不用打字。';
 test.scrollTop=0;
}
$('useWriting').onclick=()=>mode(true);
$('useFeeling').onclick=()=>mode(false);
const ratings=[...document.querySelectorAll('#selfRate [data-feel]')];
for(const button of ratings)button.onclick=()=>{
 if(!plays||writing||button.disabled)return;
 audio.pause();
 results.push({score:Number(button.dataset.feel),self:true});
 if(++k<sample.length)next();else finishTest();
};
function next(){
 const [id,i]=sample[k];const c=all.find(v=>v.id===id);row=c.segments[i];plays=0;pausedAt=null;
 progress(false);paintPlayer();
 $('answer').rows=k===2?9:5;
 $('answer').style.height=k===2?'clamp(212px,34dvh,300px)':'';
 $('step').focus();
 $('answer').value='';$('sampleCount').textContent=Math.ceil(row.end-row.start)+' 秒';$('listen').disabled=false;$('testNext').disabled=true;audio.onloadedmetadata=()=>{audio.currentTime=row.start};audio.onerror=()=>{$('sampleCount').textContent='无法播放，请检查网络或完整解压后再试。'};audio.src=c.audioUrl;end=row.end;$('feedback').hidden=true;for(const b of ratings)b.disabled=true;mode(writing);$('testNext').textContent='提交并核对';test.scrollTop=0;
}
audio.addEventListener('playing',()=>{cancelAnimationFrame(frameId);stopAtEnd()});
audio.ontimeupdate=()=>{if(audio.currentTime>=end&&!audio.paused){pausedAt=null;audio.pause()}};
async function playSample(restart){
 if(!restart&&!audio.paused){pausedAt=audio.currentTime;audio.pause();return}
 const resume=!restart&&pausedAt!==null;
 try{
  if(audio.error)audio.load();
  if(audio.readyState)audio.currentTime=resume?pausedAt:row.start;
  pausedAt=null;$('sampleCount').textContent='加载中…';
  await audio.play();
  $('testNext').disabled=false;for(const b of ratings)b.disabled=false;
  if(!resume)plays++;
  $('sampleCount').textContent='播放 '+plays+' 次';
 }catch{$('sampleCount').textContent='请重试播放'}
}
$('listen').onclick=()=>playSample(false);
$('replaySample').onclick=()=>playSample(true);
$('manualPlan').onclick=()=>{test.close();location.hash='personal';showPage();document.querySelector('#personal > details').open=true};
$('beginTest').onclick=()=>{$('placement').querySelector('form button').textContent='退出测试';writing=false;k=0;results=[];$('quiz').hidden=false;$('grade').replaceChildren();test.showModal();next()};
test.addEventListener('close',()=>audio.pause());
$('testGap').onclick=()=>{
 const input=$('answer');input.setRangeText(' ___ ',input.selectionStart,input.selectionEnd,'end');input.focus();
};
$('testNext').onclick=()=>{
 if(!$('feedback').hidden){
  audio.pause();
  if(++k<sample.length)return next();
  return finishTest();
 }
 pausedAt=null;audio.pause();paintPlayer();if(!plays){$('sampleCount').textContent='请先播放这一段';return}
 if(!/[\p{L}\p{N}]/u.test($('answer').value)){mode(false);$('prompt').textContent='没写也没关系，选一下刚才的听感。';return}
 const r=DictationCheck.compare($('answer').value,row.text),n=row.text.split(/\s+/).length;
 const penalty=r.blankOnly||r.uncompared?n:r.missing.length+r.extra.length+r.substitutions.length+r.gaps.reduce((a,b)=>a+(b.expected||'_').split(/\s+/).length,0);
 const score=Math.max(0,1-penalty/n-Math.min(.2,(plays-1)*.04));
 results.push({score,plays,matches:r.matches});
 $('responseMode').hidden=true;progress(true);
 const box=$('feedback');
 box.replaceChildren();
 $('testWrite').hidden=true;
 box.hidden=false;
 text(box,'h3',r.matches?'✓ 听写正确':r.blankOnly?'这题留空了':r.uncompared?'请对照原文核对':'听写有差异');
 text(box,'small','你的听写');text(box,'p',$('answer').value.trim()||'未填写');
 text(box,'small','原文');text(box,'p',row.text);
 for(const x of r.substitutions)text(box,'div','写错了　'+x.typed+' → '+x.expected);
 if(r.missing.length)text(box,'div','漏写了　'+r.missing.join(' · '));
 if(r.extra.length)text(box,'div','多写了　'+r.extra.join(' · '));
 if(!r.blankOnly)for(const gap of r.gaps)text(box,'div','留空处　'+(gap.expected||'请对照原文'));
 $('testNext').textContent=k===sample.length-1?'查看测试结果 →':'进入第 '+(k+2)+' 题 · '+topics[k+1]+' →';
 box.focus();test.scrollTop=0;
};
function finishTest(){
 test.scrollTop=0;
 $('quiz').hidden=true;const total=results.reduce((a,b)=>a+b.score,0)/3,level=Room.levels[total<.3?0:total<.56?1:total<.81?2:3];
 const grade=$('grade'),existing=Room.read();
 const plan={level,minutes:existing?.minutes||20,goal:existing?.goal||'听准细节',likes:existing?.likes||[],avoid:existing?.avoid||[]};
 test.querySelector('form button').textContent='关闭';
 text(grade,'small','✓ 已完成 3 题');
 text(grade,'h2','建议从「'+level+'」开始');
 const written=results.filter(r=>!r.self);
 text(grade,'p',written.length===0?'根据你对三段原声的听感推荐，之后可以调整难度。':(written.length<3?'听感自评 '+(3-written.length)+' 题。':'')+'听写 '+written.length+' 题，其中 '+written.filter(r=>r.matches).length+' 题完全正确。');
 text(grade,'p','每天 '+plan.minutes+' 分钟 · '+plan.goal+(existing?'，沿用你的时间和偏好。':'，之后可以调整。'));
 const generate=text(grade,'button','生成并查看完整计划 →');
 generate.id='generatePlan';generate.focus();
 generate.onclick=()=>{
  test.close();
  Room.applyPlan(plan);
  location.hash='personal';showPage();
  const section=$('personal');
  section.focus({preventScroll:true});
  window.scrollTo(0,0);
 };
}
})();
