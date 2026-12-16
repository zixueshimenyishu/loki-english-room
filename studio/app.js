'use strict';
const $=id=>document.getElementById(id);
const segments=COURSES.flatMap(course=>course.segments);
const byId=new Map(segments.map(segment=>[segment.id,segment]));
const formalPlan = new URLSearchParams(location.search).get('plan') === 'formal';
const planLesson=new URLSearchParams(location.search).get('lesson');
const formalTarget='../formal/index.html'+(planLesson?'?lesson='+encodeURIComponent(planLesson):'');
const reminderPath = formalPlan ? formalTarget : './index.html';
const reminderUrl = new URL(reminderPath, location.href).href;
const storage='shang-language-studio-v1';
const stages=['盲听听写','核对原文','重听再默写','精读理解','跟读模仿','脱稿背诵','本段完成'];
const instructions=['听写过程中可以随时提交。没听清的词可以写 ? 或 ___，也可以留空。提交后原文和差异会显示在播放器下方。','对照两份文字，记下漏听或听错的位置。','重新听写后随时提交核对。','自己查词，再用自己的话解释这段的意思。','逐句跟读，比较停顿、重音和节奏。','合起原文背诵，听原声核对速度，再用自己的话讲一遍。','可以回看笔记，或继续下一段。'];
const actions=['提交听写，查看原文','隐藏原文，重听重写','提交重写，查看原文','理解 OK，开始跟读','跟读 OK，试着背诵','背诵 OK，完成','继续下一段'];
function localDay(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
const fresh=()=>({step:0,plays:0,marked:false,notes:Array(7).fill(''),previous:''});
let state={version:1,current:segments[0].id,items:{},plan:{start:localDay(),time:'',minutes:60,days:30}};
function valid(v){return v?.version===1&&byId.has(v.current)&&v.items&&typeof v.items==='object'&&Object.entries(v.items).every(([k,x])=>byId.has(k)&&Number.isInteger(x?.step)&&x.step>=0&&x.step<=6&&Number.isInteger(x.plays)&&x.plays>=0&&typeof x.previous==='string'&&(x.reviewDraft===undefined||typeof x.reviewDraft==='string')&&[x.submissions,x.reviewAttempts].every(list=>list===undefined||(Array.isArray(list)&&list.every(a=>a&&typeof a.text==='string'&&typeof a.date==='string'&&typeof a.matches==='boolean')))&&typeof x.marked==='boolean'&&Array.isArray(x.notes)&&x.notes.length===7&&x.notes.every(n=>typeof n==='string'))&&/^\d{4}-\d{2}-\d{2}$/.test(v.plan?.start)&&/^(|([01]\d|2[0-3]):[0-5]\d)$/.test(v.plan.time)&&Number.isInteger(v.plan.minutes)&&v.plan.minutes>=1&&v.plan.minutes<=360&&Number.isInteger(v.plan.days)&&v.plan.days>=1&&v.plan.days<=365}
try{const v=JSON.parse(localStorage.getItem(storage));if(valid(v))state=v}catch{}
const item=()=>state.items[state.current]??=fresh();
function save(){try{localStorage.setItem(storage,JSON.stringify(state));return true}catch{$('msg').textContent='浏览器未保存，请导出进度。';return false}}
function tab(name){for(const section of document.querySelectorAll('main section'))section.hidden=section.id!==name;for(const b of document.querySelectorAll('[data-tab]')){const current=b.dataset.tab===name;b.classList.toggle('active',current);if(current)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}if(name!=='learn')$('audio').pause();if(name!=='review')$('reviewAudio').pause();if(name==='library'||name==='review')lists()}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
function updateNavigation(course){
 const list=formalPlan?window.COURSE_CATALOG:COURSES;
 const pos=formalPlan?list.findIndex(c=>c.id===(planLesson||'challenger')):list.indexOf(course);
 const home='../formal/library.html'+(formalPlan&&planLesson?'?from='+encodeURIComponent(planLesson):'');
 $('courseHome').href=home;
 $('courseLibrary').href=home+'#courses';
 if(!formalPlan)$('courseLibrary').onclick=e=>{e.preventDefault();tab('library')};
 if(pos<0||list.length<2)return;
 $('lessonPosition').textContent=(pos+1)+' / '+list.length;
 for(const [id,delta] of [['previousLesson',-1],['nextLesson',1]]){
  const next=list[(pos+delta+list.length)%list.length],link=$(id);
  link.hidden=false;
  if(formalPlan)link.href='../formal/index.html?lesson='+encodeURIComponent(next.id)+'&start=1';
  else {link.href='#learn';link.onclick=e=>{e.preventDefault();select(next.segments[0].id)}}
 }
}
function render(){const seg=byId.get(state.current),course=COURSES.find(c=>c.segments.includes(seg)),x=item(),i=x.step;updateNavigation(course);
$('where').textContent=course.title+'　·　第 '+(course.segments.indexOf(seg)+1)+' / '+course.segments.length+' 段';
$('stage').textContent=(seg.whole&&i===5?'整篇背诵与复述':stages[i]);$('tip').textContent=instructions[i];if($('audio').getAttribute('src')!==seg.audio){$('audio').src=seg.audio;$('audio').playbackRate=Number($('speed').value)}
$('paper').hidden=![1,3,4].includes(i);$('original').textContent=$('paper').hidden?'':seg.text;$('previous').textContent=x.previous;
$('draft').value=x.notes[i];$('caption').textContent=['我的听写','核对笔记','重新默写','词义与句意','跟读笔记','背诵与复述','回顾'][i];
$('advance').textContent=readyToAdvance(x)?'听写完全 OK，进入精读':actions[i];$('retry').hidden=!readyToAdvance(x);
$('feedback').replaceChildren();if(i===1)showFeedback($('feedback'),x.previous,seg.text);$('mark').textContent=x.marked?'移出错句本':'加入错句本';$('count').textContent='完整听过 '+x.plays+' 遍';$('recording').hidden=![4,5].includes(i)}
function select(id){const target=byId.get(id), course=COURSES.find(c=>c.segments.includes(target));if(target.whole&&course.segments.some(s=>!s.whole&&state.items[s.id]?.step!==6)){alert("请先逐段完成本课，再进行整篇背诵。");return}stopRecording();state.current=id;if(target.whole&&item().step===0)item().step=5;save();render();tab('learn')}
function showFeedback(container,typed,original){
 const result=window.DictationCheck.compare(typed,original);
 const line=text=>{const p=document.createElement('p');p.textContent=text;container.append(p)};
 if(result.matches){line('听写与原文一致。');return result;}
 if(result.uncompared){line('输入篇幅超过本段可逐词核对的范围，请对照原文或按段提交。');return result;}
 if(result.blankOnly){line('本次整段留白，可以对照上方原文重听。');return result;}
 result.gaps.forEach((gap,index)=>line('第 '+(index+1)+' 处空缺'+(gap.uncertain?'（请结合上下文核对）　':'　')+(gap.expected||'暂时无法定位')));
 if(result.missing.length)line('漏听　'+result.missing.join(' '));
 if(result.extra.length)line('多写　'+result.extra.join(' '));
 for(const sub of result.substitutions)line('写了「'+sub.typed+'」，原声是「'+sub.expected+'」。');
 return result;
}
function readyToAdvance(x){return x.step===1&&x.lastSubmission==='rewrite'&&x.previous.trim().length>0}
function change(n){
 const x=item();
 if(n===1){
  x.previous=x.notes[x.step];x.lastSubmission=x.step===2?'rewrite':'blind';
  const result=window.DictationCheck.compare(x.previous,byId.get(state.current).text);
  if(!result.matches)x.marked=true;
  x.submissions??=[];x.submissions.push({date:new Date().toISOString(),text:x.previous,matches:result.matches});
 }
 if(n===2){$('audio').pause();$('audio').currentTime=0;if(x.lastSubmission)x.notes[2]='';}
 x.step=n;save();render()
}
$('advance').onclick=()=>{if(readyToAdvance(item()))return change(3);if(item().step===2)return change(1);if(item().step<6)return change(item().step+1);const next=segments.findIndex(s=>s.id===state.current)+1;if(next<segments.length)select(segments[next].id);else tab('library')};
$('retry').onclick=()=>change(2);$('draft').oninput=e=>{item().notes[item().step]=e.target.value;save()};
$('mark').onclick=()=>{item().marked=!item().marked;save();render()};bindPace($('speed'),$('audio'));
let playedFromStart=false;
$('audio').onplay=()=>{if($('audio').currentTime<0.25)playedFromStart=true};$('audio').onseeking=()=>{playedFromStart=$('audio').currentTime<0.25};
$('audio').onended=()=>{if(playedFromStart)item().plays++;playedFromStart=false;save();render();if($('loop').checked){$('audio').currentTime=0;$('audio').play().catch(()=>{})}};
function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;return b}
function lists(){$('courses').replaceChildren();$('cards').replaceChildren();let done=0,marked=0;for(const course of COURSES){const a=document.createElement('article'),h=document.createElement('h3');h.textContent=course.title;a.append(h);for(const [index,s] of course.segments.entries()){const x=state.items[s.id];if(x?.step===6)done++;a.append(button((s.whole?'整篇复述':(index+1))+(x?.step===6?' ✓':''),()=>select(s.id)));if(x?.marked){marked++;$('cards').append(button(course.title+' · 第 '+(index+1)+' 段',()=>openReview(s,course.title+' · 第 '+(index+1)+' 段')))}}$('courses').append(a)}$('totals').textContent=COURSES.length+' 课 · '+segments.length+' 段 · 已完成 '+done+' 段';if(!marked)$('cards').textContent='听写时出现的空缺、漏词、错词会自动记入这里，也可以手动收藏。';if(!state.items[reviewId]?.marked){$('reviewExercise').hidden=true;reviewId=null;}}
let reviewId=null;
function openReview(seg,title){
 reviewId=seg.id;const x=state.items[seg.id];
 $('reviewExercise').hidden=false;$('reviewTitle').textContent=title;$('reviewAudio').src=seg.audio;
 $('reviewDraft').value=x.reviewDraft||'';$('reviewHistory').open=false;$('reviewAnswer').hidden=true;
 $('reviewText').textContent='';$('reviewFeedback').replaceChildren();renderReviewHistory();
}
function renderReviewHistory(){
 const box=$('reviewAttempts');box.replaceChildren();
 const x=state.items[reviewId];
 for(const attempt of x.reviewAttempts||[]){
  const p=document.createElement('p');
  p.textContent=attempt.date.slice(0,10)+' · '+(attempt.matches?'核对一致':'待重练')+' · '+(attempt.text||'（留白）');
  box.append(p);
 }
 if(!box.childElementCount)box.textContent='还没有提交过复习听写。';
}
$('reviewDraft').oninput=()=>{const x=state.items[reviewId];x.reviewDraft=$('reviewDraft').value;save();};
$('reviewCheck').onclick=()=>{
 const seg=byId.get(reviewId),x=state.items[reviewId],text=$('reviewDraft').value;
 $('reviewAnswer').hidden=false;$('reviewText').textContent=seg.text;$('reviewFeedback').replaceChildren();
 const result=showFeedback($('reviewFeedback'),text,seg.text);
 x.reviewDraft=text;x.reviewAttempts??=[];x.reviewAttempts.push({date:new Date().toISOString(),text,matches:result.matches});save();renderReviewHistory();
};
$('reviewAgain').onclick=()=>{
 const x=state.items[reviewId];x.reviewDraft='';save();$('reviewDraft').value='';
 $('reviewAnswer').hidden=true;$('reviewHistory').open=false;$('reviewAudio').pause();$('reviewAudio').currentTime=0;$('reviewDraft').focus();
};
let recorder,voiceUrl,recordSession=0;
function stopRecording(){recordSession++;if(recorder?.state==='recording')recorder.stop();if(voiceUrl)URL.revokeObjectURL(voiceUrl);$('voice').hidden=true;$('voice').removeAttribute('src');$('record').textContent='录一遍'}
$('record').onclick=async()=>{if(recorder?.state==='recording'){recorder.stop();return}const token=++recordSession;let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:true});if(token!==recordSession){stream.getTracks().forEach(t=>t.stop());return}const r=new MediaRecorder(stream),parts=[];recorder=r;r.ondataavailable=e=>parts.push(e.data);r.onstop=()=>{stream.getTracks().forEach(t=>t.stop());if(token!==recordSession)return;if(voiceUrl)URL.revokeObjectURL(voiceUrl);voiceUrl=URL.createObjectURL(new Blob(parts,{type:r.mimeType}));$('voice').src=voiceUrl;$('voice').hidden=false;$('record').textContent='再录一遍'};r.start();$('record').textContent='结束录音'}catch{stream?.getTracks().forEach(t=>t.stop());$('msg').textContent='当前浏览器未开放麦克风，可使用系统录音机对听。'}};
function download(name,body,type){const url=URL.createObjectURL(new Blob([body],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
let previewOffset=0;
function showWindow(){
 const time=$('time').value, minutes=Number($('minutes').value), line=$('dailyWindow');
 line.hidden=!time||!Number.isInteger(minutes)||minutes<1||minutes>360;
 if(line.hidden)return;
 const [h,m]=time.split(':').map(Number),end=h*60+m+minutes;
 const hh=String(Math.floor(end/60)%24).padStart(2,'0'),mm=String(end%60).padStart(2,'0');
 line.textContent='每天 '+time+' — '+(end>=1440?'次日 ':'')+hh+':'+mm+' · '+minutes+' 分钟';
}
function statusPlan(text){
 $('planStatus').textContent=text;$('planStatus').hidden=!text;
}
function previewPlan(){
 showWindow();
 const start=new Date($('start').value+'T12:00:00'),days=Number($('days').value);
 const grid=$('dateGrid');grid.replaceChildren();
 if(Number.isNaN(start.getTime())||!Number.isInteger(days)||days<1||days>365){
  $('monthName').textContent='练习日期';$('monthName').removeAttribute('aria-label');$('rangeLabel').textContent='填写开始日期和天数后可预览练习日。';
  $('monthPrev').disabled=true;$('monthNext').disabled=true;return;
 }
 const end=new Date(start);end.setDate(start.getDate()+days-1);
 const last=(end.getFullYear()-start.getFullYear())*12+end.getMonth()-start.getMonth();
 previewOffset=Math.min(last,Math.max(0,previewOffset));
 const month=new Date(start.getFullYear(),start.getMonth()+previewOffset,1,12);
 const monthHeading=$('monthName');
 const number=document.createElement('span');number.className='month-number';number.textContent=String(month.getMonth()+1).padStart(2,'0');
 const year=document.createElement('span');year.className='month-year';year.textContent='月 / '+month.getFullYear();
 monthHeading.replaceChildren(number,year);
 monthHeading.setAttribute('aria-label',month.getFullYear()+' 年 '+(month.getMonth()+1)+' 月');
 $('monthPrev').disabled=previewOffset===0;$('monthNext').disabled=previewOffset===last;
 const lead=(month.getDay()+6)%7;
 for(let i=0;i<lead;i++)grid.append(document.createElement('span'));
 const length=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
 for(let day=1;day<=length;day++){
  const d=new Date(month.getFullYear(),month.getMonth(),day,12),cell=document.createElement('span');cell.textContent=day;
  if(d>=start&&d<=end)cell.className='in-range';
  if(d.getTime()===start.getTime()||d.getTime()===end.getTime())cell.classList.add('boundary');
  grid.append(cell);
 }
 const dateLabel=d=>(d.getMonth()+1)+' 月 '+d.getDate()+' 日';
 $('rangeLabel').textContent=dateLabel(start)+' — '+(start.getFullYear()!==end.getFullYear()?end.getFullYear()+' 年 ':'')+dateLabel(end)+' · 共 '+days+' 天';
}
$('monthPrev').onclick=()=>{previewOffset--;previewPlan()};
$('monthNext').onclick=()=>{previewOffset++;previewPlan()};
for(const id of ['start','days','minutes','time'])$(id).oninput=()=>{
 if(id==='start'||id==='days')previewOffset=0;
 previewPlan();statusPlan('有尚未保存的更改。');
};
function planFields(){for(const key of ['start','time','minutes','days'])$(key).value=state.plan[key];previewOffset=0;previewPlan()}
function readPlan(){if(!$('schedule').reportValidity())return false;state.plan={start:$('start').value,time:$('time').value,minutes:+$('minutes').value,days:+$('days').value};return save()}
$('schedule').onsubmit=e=>{e.preventDefault();if(readPlan())statusPlan('已保存到此浏览器。需要每天提醒时，请导出并导入日历。');else if($('schedule').checkValidity())statusPlan('浏览器无法保存，请检查本地存储设置。')};
$('calendar').onclick=()=>{if(!$('schedule').reportValidity())return;const saved=readPlan();const p=state.plan,stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Language Studio//ZH','BEGIN:VEVENT','UID:shang-'+(formalPlan?'formal-'+(planLesson||'challenger')+'-':'')+p.start+'-'+p.time.replace(':','')+'@learning.local','DTSTAMP:'+stamp,'DTSTART:'+p.start.replaceAll('-','')+'T'+p.time.replace(':','')+'00','DURATION:PT'+p.minutes+'M','RRULE:FREQ=DAILY;COUNT='+p.days,'SUMMARY:打开听写练习室 · 继续当前关','URL:'+reminderUrl,'DESCRIPTION:打开 '+(formalPlan?'formal':'studio')+'/index.html 继续当前关。','BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:继续今天的听写','END:VALARM','END:VEVENT','END:VCALENDAR'];download('每日练习.ics',lines.join('\r\n')+'\r\n','text/calendar');statusPlan((saved?'':'本机未保存计划。')+'已生成「每日练习.ics」。打开文件，选日历并确认导入后，提醒才会生效。')};
$('backup').onclick=()=>download('听写练习进度.json',JSON.stringify(state,null,2),'application/json');
$('restore').onchange=async e=>{try{const v=JSON.parse(await e.target.files[0].text());if(!valid(v))throw Error();if(!confirm('用备份中的学习记录替换当前记录？'))return;stopRecording();state=v;save();render();planFields();$('msg').textContent='已恢复学习进度。'}catch{$('msg').textContent='备份与本课程不匹配，当前进度已保留。'}finally{e.target.value=''}};
planFields();render();tab(formalPlan ? 'plan' : 'learn');
if (formalPlan) {
  const nav=document.querySelector('header nav');
  nav.setAttribute('aria-label','正式课导航');
  const links=[['选课','../formal/library.html'+(planLesson?'?from='+encodeURIComponent(planLesson):'')],['当前关',formalTarget],['错句复习',formalTarget+'#review'],['练习提醒',location.search],['备份',formalTarget+'#backup']];
  links.shift();
  $('formalBackup').href=formalTarget+'#backup';
  nav.replaceChildren(...links.map(([title,href])=>{
   const link=document.createElement('a');link.textContent=title;link.href=href;
   if(title==='练习提醒'){link.classList.add('active');link.setAttribute('aria-current','page');}
   return link;
  }));
  $('planIntro').textContent='为整篇正式课安排每天的练习时间。';
  $('calendar-help').textContent='导入 .ics 文件并开启通知。提醒会链接到当前正式课。';
  $('backupTitle').textContent='正式课进度备份';
  $('backupHelp').textContent='在正式课中导出或恢复听写稿、笔记与录音。';
  $('backupActions').hidden=true;$('formalBackup').hidden=false;
}

let messageTimer;
new MutationObserver(()=>{
 clearTimeout(messageTimer);
 if($('msg').textContent)messageTimer=setTimeout(()=>{$('msg').textContent='';},6000);
}).observe($('msg'),{childList:true});
