'use strict';
(() => {
const params=new URLSearchParams(location.search);
const lessonId=params.get('lesson')||'challenger';
const lesson=window.COURSE_CATALOG?.find(c=>c.id===lessonId);
const $ = id => document.getElementById(id);
if (!lesson?.segments?.length) {
 $('empty').hidden=false;$('empty').textContent='没有找到这篇课，请从「选课」重新打开。';$('learn').hidden=true;return;
}
const challenger=lesson.id==='challenger';
document.title=lesson.title+' · 听写练习室';
const home='library.html?from='+encodeURIComponent(lesson.id);
$('courseHome').href=home;
$('courseLibrary').href=home+'#courses';
const order=lesson.personal ? window.personalOrder : window.lessonOrder;
const pos=order.indexOf(lesson.id);
if(pos>=0 && order.length>1){
 for(const [id,step] of [['previousLesson',-1],['nextLesson',1]]){
  const link=$(id);
  link.href='index.html?lesson='+encodeURIComponent(order[(pos+step+order.length)%order.length])+'&start=1';
  link.hidden=false;
 }
 $('lessonPosition').textContent=(pos+1)+' / '+order.length;
}
$('courseSchedule').href='../studio/index.html?plan=formal&lesson='+encodeURIComponent(lesson.id);
$('alternatives').querySelector('a').href=$('courseLibrary').href;
$('alternatives').querySelector('a').textContent='重新选课';
$('alternatives').querySelector('p').textContent='试试更短或更熟悉的题材。这篇的进度会保留。';
if(lesson.dictionaryUrl)$('dictionary').querySelector('a').href=lesson.dictionaryUrl;

const lines = lesson.segments;
const courseID = JSON.stringify([lesson.fullAudio, ...lines.map(s => [s.start, s.end, s.text])]);
const storage = 'formal-language-lesson:' + (challenger ? lesson.fullAudio : lesson.id);
const phases = ['intro','dictation','confirm','study','imitate','recite','retell','done'];
const names = ['整篇初听','分段听写','整篇听写确认','精读理解','逐段跟读','整篇同速背诵','自主复述','本篇已完成'];
const modes = ['blind','compare','rewrite'];
const localDate = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'); };
const freshRow = () => ({plays:0,mode:'blind',attempts:[],draft:'',rewriteStart:0,accepted:false,marked:false,flagDate:'',study:'',studyOK:false,imitationOK:false,reviewDate:'',reviews:[]});
const fresh = () => ({version:1,courseID,phase:'intro',index:0,rows:lines.map(freshRow),gist:'',retelling:'',recitalNote:'',recited:false});
let state = fresh(), view='learn', reviewIndex=null, reviewShown=false, reviewDraft='';
const indexOK = i => Number.isInteger(i) && i>=0 && i<lines.length;
function valid(v) {
  if(lessonId==='ls-147956'&&v?.courseID===courseID.replace('comfortable after a while','comfortable after while'))v.courseID=courseID;
  if (v?.version!==1 || v.courseID!==courseID || !phases.includes(v.phase) || !indexOK(v.index) || !Array.isArray(v.rows) || v.rows.length!==lines.length) return false;
  const strings = ['gist','retelling','recitalNote'];
  if (!strings.every(k=>typeof v[k]==='string') || typeof v.recited!=='boolean') return false;
  if (!v.rows.every(x=> x && ['draft','study','reviewDate','flagDate'].every(k=>typeof x[k]==='string') && ['accepted','marked','studyOK','imitationOK'].every(k=>typeof x[k]==='boolean') && modes.includes(x.mode) && Number.isSafeInteger(x.plays) && x.plays>=0 && Number.isSafeInteger(x.rewriteStart) && x.rewriteStart>=0 && x.rewriteStart<=x.plays && Array.isArray(x.attempts) && x.attempts.every(a=>a&&typeof a.text==='string'&&typeof a.time==='string') && Array.isArray(x.reviews) && x.reviews.every(a=>a&&typeof a.text==='string'&&typeof a.date==='string'))) return false;
  const p=phases.indexOf(v.phase);
  return (p<2||v.rows.every(x=>x.accepted)) && (p<4||v.rows.every(x=>x.studyOK)) && (p<5||v.rows.every(x=>x.imitationOK)) && (p<6||v.recited||v.skippedRecite===true);
}
function message(text) { $('message').textContent=text; }
try { const data=JSON.parse(localStorage.getItem(storage)); if(valid(data))state=data; } catch {}
function save(){ state.touched=Date.now();try{ localStorage.setItem(storage, JSON.stringify(state)); }catch{message('浏览器未能自动保存，请在关闭前导出课程备份。');} }
function updateLegacyChecks(){
 if(state.checkVersion===1)return;
 state.rows.forEach((x,i)=>{
  if(!x.marked){
   const missed=x.attempts.find(a=>{const r=DictationCheck.compare(a.text,lines[i].text);return !r.matches&&!r.uncompared;});
   if(missed){x.marked=true;x.flagDate=localDate();}
  }
  const last=x.reviews.at(-1);
  if(last&&last.matches===undefined){
   const result=DictationCheck.compare(last.text,lines[i].text);
   if(!result.uncompared){last.matches=result.matches;x.needsRetry=!result.matches;}
  }
 });
 state.checkVersion=1;save();
}
function resumeOnNewDay(){
 updateLegacyChecks();
 const x=state.rows[state.index];
 if(state.phase==='dictation'&&x.mode==='compare'&&x.comparedOn&&x.comparedOn!==localDate()){
  x.mode='rewrite';x.rewriteStart=x.plays;save();
 }
}
resumeOnNewDay();
const batch=Number(params.get('batch')), firstIndex=state.index;

const planHint=document.createElement('p');
planHint.style.cssText='font-size:14px;color:var(--accent);margin:8px 0';
$('learn').prepend(planHint);
const row = () => state.rows[state.index];
const currentPhase = () => phases.indexOf(state.phase);
const video=lesson.mediaType==='video';
if(video){
 for(const id of ['audio','recallAudio']){
  const old=$(id),player=document.createElement('video');
  player.id=id;player.preload='metadata';player.playsInline=true;player.controls=id==='recallAudio';
  player.className='lessonVideo';old.replaceWith(player);
 }
 $('deck').classList.add('videoDeck');
}
const audio = $('audio');
if(audio.getAttribute('src')!==lesson.audioUrl)audio.src=lesson.audioUrl;
$('learn').dataset.illustrated=String(challenger);
$('course').textContent=lesson.title;
$('sourceLine').textContent=typeof lesson.source==='string'?lesson.source:lesson.source?.title||'课程出处见随包素材说明。';

const sourceLink=document.createElement('a');sourceLink.href=lesson.sourceUrl;sourceLink.textContent='素材来源与校对';sourceLink.hidden=!!lesson.personal;sourceLink.target='_blank';sourceLink.rel='noopener';$('sourceLine').append(' · ',sourceLink);
let run=null, frame=0, audioScope='', playGeneration=0;
function range() {
 const i = view==='review'?reviewIndex:state.index;
 const segment = view==='review'||['dictation','study','imitate'].includes(state.phase);
 return segment && indexOK(i) ? {start:lines[i].start,end:lines[i].end,index:i} : {start:0,end:Number.isFinite(audio.duration)?audio.duration:lines.at(-1).end,index:null};
}
function fmt(seconds){seconds=Math.max(0,Math.floor(seconds||0));return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');}
const wave=$('wave'), waveContext=wave.getContext('2d');
let waveKey='', waveBars=[], lastWavePixel=-1;
function drawWave(r){
 const width=wave.clientWidth,height=wave.clientHeight, data=lesson.wave;
 if(!width||!height||!data||!waveContext)return;
 const density=Math.min(2,devicePixelRatio||1), key=[width,height,density,r.start,r.end].join('/');
 const progress=Math.round(width*Math.max(0,Math.min(1,(audio.currentTime-r.start)/(r.end-r.start))));
 if(key!==waveKey){
  waveKey=key;lastWavePixel=-1;wave.width=Math.round(width*density);wave.height=Math.round(height*density);
  waveContext.setTransform(density,0,0,density,0,0);
  const count=Math.max(1,Math.floor(width/5)), start=r.start*40, span=(r.end-r.start)*40;
  waveBars=Array.from({length:count},(_,i)=>{
   const left=Math.floor(start+span*i/count),right=Math.max(left+1,Math.floor(start+span*(i+1)/count));
   let power=0,samples=0;for(let j=left;j<Math.min(data.length,right);j++){power+=data[j]*data[j];samples++;}
   return Math.max(2,Math.min(height-2,height*Math.sqrt(power/Math.max(1,samples))/26));
  });
 }
 if(lastWavePixel===progress)return;
 lastWavePixel=progress;waveContext.clearRect(0,0,width,height);
 const colors=getComputedStyle(wave), on=colors.getPropertyValue('--screen')||colors.getPropertyValue('--accent'),off=colors.getPropertyValue('--wave');waveBars.forEach((h,i)=>{const x=i*width/waveBars.length;waveContext.fillStyle=x<=progress?on:off;waveContext.fillRect(x,Math.round((height-h)/2),Math.max(2,width/waveBars.length-2),h);});
}
new ResizeObserver(()=>clock()).observe(wave);
window.addEventListener('roomtheme',()=>{lastWavePixel=-1;clock()});
function clock(){const r=range();drawWave(r);$('clock').textContent=fmt(Math.min(r.end-r.start,Math.max(0,audio.currentTime-r.start)))+' / '+fmt(r.end-r.start);}
const hint=document.createElement('small');
hint.setAttribute('role','status');hint.id='audioHint';$('deck').append(hint);
let loadTimer;
function statusAudio(text=''){clearTimeout(loadTimer);hint.textContent=text;}
function buffering(){
 statusAudio('正在加载原声…');
 loadTimer=setTimeout(()=>{if(run){stopAudio();$('play').textContent='重新播放';hint.textContent='加载超时，请检查网络后重试。';}},15000);
}
function stopAudio(){statusAudio();playGeneration++;cancelAnimationFrame(frame);audio.pause();run=null;$('play').textContent='播放原声';}
function resetRange(){stopAudio();const r=range();if(audio.readyState)audio.currentTime=r.start;clock();}
function showCount(){const r=range();$('rangeName').textContent=r.index===null?'整篇原声':'第 '+(r.index+1)+' 段原声';$('plays').textContent=r.index===null?'':'已听 '+state.rows[r.index].plays+' 遍';}
function finishRun(){
 if(!run || run.done)return;
 run.done=true;
 const i=run.index;
 if(indexOK(i)&&run.countable){state.rows[i].plays++;save();showCount();}
 stopAudio();
 if($('loop').checked)startAudio(true);
}
function checkClock(){clock();if(run&&!audio.paused&&audio.currentTime>=run.end-.015)finishRun();}
function tick(){cancelAnimationFrame(frame);checkClock();if(run&&!audio.paused)frame=requestAnimationFrame(tick);}
async function startAudio(restart=false, fromCatalog=false){
 if(!audio.paused && !restart && !run?.auto){
  playGeneration++;audio.pause();cancelAnimationFrame(frame);statusAudio();$('play').textContent='继续播放';return;
 }
 const gen=++playGeneration;
 try{
  if(audio.error||audio.networkState===3)audio.load();
  const r=range();
  if(restart || !run || run.auto || run.index!==r.index || run.done || audio.currentTime>=r.end-.015){
   audio.pause();run={...r,done:false,countable:true,auto:fromCatalog};
   if(audio.readyState && Math.abs(audio.currentTime-r.start)>.001)audio.currentTime=r.start;
  }
  audio.playbackRate=Number($('rate').value);
  $('play').textContent='暂停';buffering();
  // Call play in the touch gesture itself, even with preload disabled by WebKit.
  await audio.play();
  if(gen!==playGeneration||!run)return;
  run.auto=false;statusAudio();tick();
 }catch(error){if(gen===playGeneration){
  stopAudio();$('play').textContent='播放本段';
  hint.textContent=error.name==='NotAllowedError'?'请点播放。若仍无声，可用系统浏览器打开。':'未能播放，请检查网络或音频文件，再点播放。';
 }}
}
audio.onseeking=()=>{if(run&&Math.abs(audio.currentTime-run.start)>.18)run.countable=false;};
audio.onloadedmetadata=()=>{
 const r=run||range();
 if(run&&run.index===null&&Number.isFinite(audio.duration))run.end=audio.duration;
 if(Math.abs(audio.currentTime-r.start)>.001)audio.currentTime=r.start;
 clock();
};
audio.onwaiting=()=>{if(run&&!audio.paused)buffering();};
audio.onplaying=()=>{if(run){statusAudio();$('play').textContent='暂停';tick();}};
audio.onpause=()=>{if(run&&audio.paused&&!audio.ended){statusAudio();$('play').textContent='继续播放';}};
audio.onended=()=>{if(run)finishRun();};
audio.ontimeupdate=checkClock;
audio.onerror=()=>{stopAudio();hint.textContent='原声加载失败，点播放重试。';};
$('play').disabled=$('restart').disabled=false;
$('play').onclick=()=>startAudio();$('restart').onclick=()=>startAudio(true);
const syncRate=bindPace($('rate'),audio,params.get('pace'));
const syncRecallRate=bindPace($('recallRate'),$('recallAudio'),params.get('pace'));
StudyTime.start({enabled:()=>view==='learn'||view==='review',playing:()=>[audio,$('recallAudio'),$('voice')].some(p=>!p.paused&&!p.ended&&p.readyState>=2)});
function addText(parent, tag, text, cls=''){const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;parent.append(el);return el;}
function btn(parent,text,fn){const el=addText(parent,'button',text);el.onclick=fn;return el;}
function norm(s){return s.toLowerCase().replace(/[’‘]/g,"'").replace(/[^\p{L}\p{N}']/gu,'');}
function diff(container, from, to) {
 const a=from.trim().split(/\s+/).filter(Boolean), b=to.trim().split(/\s+/).filter(Boolean);
 if(a.length*b.length>30000){addText(container,'p',to,'entry');return;}
 const matrix=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
 for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)matrix[i][j]=norm(a[i])===norm(b[j])?1+matrix[i+1][j+1]:Math.max(matrix[i+1][j],matrix[i][j+1]);
 const p=document.createElement('p');p.className='changes';
 let i=0,j=0;
 while(i<a.length||j<b.length){
  if(i<a.length&&j<b.length&&norm(a[i])===norm(b[j]))p.append(document.createTextNode(b[j++]+' ')),i++;
  else if(i<a.length&&(j===b.length||matrix[i+1][j]>=matrix[i][j+1]))addText(p,'del',a[i++]+' ');
  else addText(p,'ins',b[j++]+' ');
 }
 container.append(p);
}
let coachControl;
function explainCheck(box, typed, expected, result) {
 coachControl?.abort();coachControl=new AbortController();box._coachSignal=coachControl.signal;

 const title = result.uncompared ? '本次需要手动核对' : result.matches ? '用词与原文一致' : (result.blankOnly ? '本次整段留空' : '听写与原文有差异');
 if(result.uncompared)addText(box,'h3',title);
 addText(box,'p','你的听写　'+(typed.trim() || '（整段留空）'),'entry');
 if(result.uncompared){addText(box,'p','这份输入超过单段核对范围，请对照本段原文或缩短后重新提交。');return;}
 const explain=()=>coaching(box,result,expected,view==='review'?reviewIndex:state.index,lesson,stopAudio,typed);
 if (result.blankOnly) {
  explain();return;
 } else {
  let gapNumber=1;
  for(const g of result.gaps){
   const count=g.count||1;
   const label=count>1?'第 '+gapNumber+'–'+(gapNumber+count-1)+' 个空合起来':'第 '+gapNumber+' 个空';
   addText(box,'p',label+'　'+(g.expected||'请结合上下文核对')+(g.uncertain?'（参考片段，位置有歧义）':''),'entry');
   gapNumber+=count;
  }
  if(result.missing.length>8){
   const details=document.createElement('details');addText(details,'summary','还有 '+result.missing.length+' 个漏写的词');addText(details,'p',result.missing.join(' · '),'entry');box.append(details);
  }else if(result.missing.length)addText(box,'p','漏写　'+result.missing.join(' · '),'entry');
  result.substitutions.forEach(v=>addText(box,'p','你写了 '+v.typed+'，原文是 '+v.expected,'entry'));
  if(result.extra.length)addText(box,'p','多写　'+result.extra.join(' · '),'entry');explain();
 }
}
function insertBlank(input){
 const start=input.selectionStart??input.value.length, end=input.selectionEnd??start;
 input.setRangeText(' ___ ',start,end,'end');input.dispatchEvent(new Event('input'));input.focus();
}
$('insertGap').onclick=()=>insertBlank($('draft'));
$('fromHere').onclick=()=>{
 const index=lines.findIndex(line=>line.end>audio.currentTime);
 go('dictation',index<0?lines.length-1:index);startAudio(true);
};
audio.addEventListener('timeupdate',()=>{$('fromHere').hidden=state.phase!=='intro'||audio.currentTime<=0;});
function renderHistory(){
 const log=$('log');log.replaceChildren();
 state.rows.forEach((x,i)=>{
  if(!x.attempts.length&&!x.draft&&!x.study)return;
  const details=document.createElement('details');addText(details,'summary','第 '+(i+1)+' 段 · '+x.plays+' 遍'+(x.accepted?' · 已确认':''));
  x.attempts.forEach((a,k)=>addText(details,'p',(k?'重写 '+k:'初稿')+'　'+(a.text||'（留白）'),'entry'));
  const last=x.attempts.at(-1);
  if(x.attempts.length>1){addText(details,'strong','初稿与最近一次重写的变化');diff(details,x.attempts[0].text,last.text);}
  if(x.study)addText(details,'p','精读笔记　'+x.study,'entry');
  if(x.reviews.length)addText(details,'p','最近复习　'+x.reviews.at(-1).date+'　'+x.reviews.at(-1).text,'entry');
  log.append(details);
 });
 if(!log.childElementCount)log.textContent='第一次提交听写后，这里会保存练习记录。';
}
$('history').ontoggle=()=>{if($('history').open)renderHistory();};
function flagged(i){const x=state.rows[i];x.marked=true;if(!x.flagDate)x.flagDate=localDate();}
function syncFlag(){const x=row();$('flag').textContent=x.marked?'已记入错句本':'记入错句本';$('flag').hidden=state.phase!=='dictation'&&state.phase!=='study'&&state.phase!=='imitate';$('flag').disabled=x.marked;}
$('flag').onclick=()=>{flagged(state.index);save();syncFlag();};
function isDue(x){return x.marked&&(x.needsRetry===true||(x.reviewDate||x.flagDate)<localDate());}
function updateDue(){
 const due=state.rows.filter(isDue).length;
 $('reviewTab').textContent=due?'错句复习 · '+due:'错句复习';
 $('duePanel').hidden=view!=='learn'||due===0;
 $('dueText').textContent='今天有 '+due+' 段错句待复习';
}
function startReview(i){
 if(recording||recordPending){message('请先结束并保存录音。');return;}
 tab('review');reviewIndex=i;reviewShown=false;reviewDraft=state.rows[i].reviewDraft||'';
 reviewOne();startAudio(true);
}
$('dueStart').onclick=()=>{const i=state.rows.findIndex(isDue);if(i>=0)startReview(i);};
$('openSaved').onclick=()=>startReview(state.index);
function revealInViewport(el){
 el.focus({preventScroll:true});
 el.scrollIntoView({block:'nearest',behavior:'instant'});
 if(el.getBoundingClientRect().top<0)el.scrollIntoView({block:'start',behavior:'instant'});
}
const pocket=matchMedia('(max-width:900px), (pointer:coarse)');
function toolsFor(input,gap,submit){
 const tools=document.createElement('div');tools.className='writingTools';
 input.before(tools);
 const again=btn(tools,'重播',()=>startAudio(true));
 again.className='repeatSegment';again.hidden=true;
 function place(){
  again.hidden=!pocket.matches;
  if(pocket.matches){
   tools.append(gap,submit);
  }else if(input.id==='reviewDraft'){input.after(gap,submit)}
  else{input.before(gap);$('mainActions').prepend(submit)}
 }
 tools.place=place;
 return tools;
}
const draftTools=toolsFor($('draft'),$('insertGap'),$('primary'));
function layoutWriting(){
 const active=state.phase==='dictation'&&row().mode!=='compare';
 draftTools.hidden=!active;
 if(active)draftTools.place();
 const reviewTools=$('reviewRows').querySelector('.writingTools');
 if(reviewTools)reviewTools.place();
}
pocket.addEventListener('change',layoutWriting);
function alignTyping(){
 const input=document.activeElement;
 if(!pocket.matches||!['draft','reviewDraft'].includes(input?.id))return;
 const tools=input.previousElementSibling;
 if(!tools?.matches('.writingTools:not([hidden])'))return;
 const vp=window.visualViewport,top=vp?.offsetTop||0,height=vp?.height||innerHeight;
 const y=tools.getBoundingClientRect().top, bottom=input.getBoundingClientRect().bottom;
 if(y<top+8||bottom>top+height-54){
  const target=top+Math.max(8,(height-54-(bottom-y))/2);
  window.scrollBy({top:y-target,behavior:'instant'});
 }
}
window.visualViewport?.addEventListener('resize',()=>requestAnimationFrame(alignTyping));
document.addEventListener('focusin',()=>setTimeout(alignTyping,360));
let gistOpen=!!state.gist;
$('gistToggle').onclick=()=>{gistOpen=!gistOpen;render();if(gistOpen)$('draft').focus();};
const recall=$('recallBox'),sourceText=lines.map(x=>x.text).join('\n');
let recallMode,heard=false;
function refreshRecall(){
 $('recallTools').hidden=!Recall.ready(state);
 if(!$('recallTools').hidden){
  const date=Recall.due(state);
  $('recallInfo').textContent='全部听写已过关 · '+(date<=localDate()?'今天可以再听写一次':'下次复习 '+date.slice(5));
 }
 $('skipRecite').hidden=state.phase!=='recite';
}
function openRecall(mode){
 if(!Recall.ready(state)||recording||recordPending)return;
 stopAudio();$('voice').pause();
 recallMode=mode;
 const blind=mode==='challenge';
 $('recallTitle').textContent=blind?'终极挑战':'整篇复听';
 $('recallPrompt').textContent=blind?'先试着背一遍，再凭记忆写下全文。交卷后才能看到原文。':'播放原声，重新听写全文。可以反复播放，不会覆盖过关记录。';
 const player=$('recallAudio');
 player.pause();player.hidden=blind;$('recallSetting').hidden=blind;syncRecallRate();heard=false;
 if(!blind){player.src=lesson.audioUrl;player.onplaying=()=>heard=true}
 else {player.removeAttribute('src');player.load()}
 $('recallDraft').value=state[mode+'Draft']||'';
 $('recallResult').replaceChildren();
 $('recallWrite').hidden=false;$('againRecall').hidden=true;
 if(!recall.open)recall.showModal();
 recall.scrollTop=0;
}
$('recallDraft').oninput=()=>{state[recallMode+'Draft']=$('recallDraft').value;save()};
$('leaveRecall').onclick=()=>recall.close();
recall.onclose=()=>{syncRate();$('recallAudio').pause();$('recallResult').replaceChildren()};
$('againRecall').onclick=()=>openRecall(recallMode);
$('challenge').onclick=()=>openRecall('challenge');
$('listenAgain').onclick=()=>openRecall('listen');
$('skipRecite').onclick=()=>{if(state.phase==='recite'&&!recording&&!recordPending){state.skippedRecite=true;go('retell')}};
$('sendRecall').onclick=()=>{
 if(!Recall.ready(state))return;
 const input=$('recallDraft').value.trim(),prompt=$('recallPrompt');
 if(recallMode==='listen'&&!heard){prompt.textContent='请先播放原声，再提交听写。';return}
 if(!/[\p{L}\p{N}]/u.test(input)){prompt.textContent='请先写下记得的英文，再交卷核对。';return}
 const result=DictationCheck.compare(input.replace(/\[\s*(空|blank)\s*\]|【\s*空\s*】|_+|\.{3,}|…|\?+/giu,' '),sourceText,true);
 if(result.uncompared||result.blankOnly){prompt.textContent='无法自动核对，请检查是否误贴了其他内容。';return}
 $('recallAudio').pause();$('recallWrite').hidden=true;
 const out=$('recallResult'),{substitutions,missing,extra}=result;
 const errors=substitutions.length+missing.length+extra.length;
 addText(out,'h3',errors?'共 '+errors+' 处差异':'全文正确');
 addText(out,'p','错写 '+substitutions.length+' 词　漏写 '+missing.length+' 词　多写 '+extra.length+' 词');
 if(substitutions.length)addText(out,'p','错写（你的答案 → 原文）\n'+substitutions.map(x=>x.typed+' → '+x.expected).join(' · '));
 if(extra.length)addText(out,'p','多写　'+extra.join(' · '));
 addText(out,'h3','原文'+(result.positions.length?' · 黄色为错写或漏写':''));
 const original=document.createElement('p');out.append(original);
 let cursor=0;
 for(const [a,b] of result.positions){
  original.append(sourceText.slice(cursor,a));addText(original,'mark',sourceText.slice(a,b));cursor=b;
 }
 original.append(sourceText.slice(cursor));
 addText(out,'h3','你的默写');addText(out,'p',input);
 if(recallMode==='listen'){
  if(state.lastListen!==localDate())state.listenRound=errors?0:Math.min(4,(state.listenRound||0)+1);
  state.lastListen=localDate();
 }
 state[recallMode+'Draft']='';
 state[recallMode+'Result']={date:localDate(),errors,text:input};
 save();refreshRecall();$('againRecall').hidden=false;recall.scrollTop=0;
};

function render(){
 refreshRecall();
 coachControl?.abort();
 planHint.hidden=!(batch>0&&state.phase==='dictation');
 if(!planHint.hidden){
 const goal=params.get('goal');
 const focus=goal==='跟读表达'?'核对后模仿停顿和重音':goal==='长句突破'?'留意主句和从句的连接':'先留空，再核对漏词';
 planHint.textContent=state.index>=firstIndex+batch?'本轮目标已到，可休息或继续。':focus+' · 本轮建议练到第 '+Math.min(firstIndex+batch,lines.length)+' 段';
 }
 updateDue();
 const x=row(),s=state.phase,i=state.index,n=lines.length,p=currentPhase();
 const scope=[view,s,i,x.mode,reviewIndex].join('/');
 if(scope!==audioScope){resetRange();audioScope=scope;$('fullText').open=false;}
 $('context').textContent=['dictation','study','imitate'].includes(s)?'第 '+(i+1)+' / '+n+' 段':'共 '+n+' 段';
 $('progress').style.width=(100*(p+(p===7?1:0))/8)+'%';
 let title=names[p],guide='',action='',label='',value='',ref=false;
 if(s==='intro'){title=lesson.title;guide='开始后会播放第 1 段。想先听大意，也可以试听整篇。';label='试听笔记（选填）';value=state.gist;action='开始听写第 1 段';}
 if(s==='dictation'){
  if(x.mode==='blind'){title='盲听听写';guide='写下听到的英文，没听清的位置点「插入留空」。整段留白也可以提交。';label='我的第一稿';action='提交听写，看原文';}
  if(x.mode==='compare'){title='核对原文';guide='对照下面的词和原文，再合上原文听写一遍。';ref=true;action='收起原文，重新听写';}
  if(x.mode==='rewrite'){title='重听再默写';guide='把刚才没听清的词再写一次。随时可以核对，完整听过一遍后可以确认过关。';label='我的重写稿';action='提交重写，看原文';}
  value=x.draft;
 }
 if(s==='confirm'){guide='整篇 '+n+' 段都已核对、重听并重写。需要时再听全篇，确认可以开始查词和理解。';action='整篇听写完全 OK，进入精读';}
 if(s==='study'){guide='自己查词，梳理句子关系。用自己的话解释这一段，记下最难的一处。';ref=true;label='词义、句意与疑问';value=x.study;action='这一段理解 OK';}
 if(s==='imitate'){guide='先听原声，再逐句跟读。对照停顿、连读和重音，满意后确认这一段。';ref=true;action='这一段跟读 OK';}
 if(s==='recite'){guide='合起原文，按原声的节奏背完整篇。录一遍，再和完整原声对听，留意停顿与速度。';label='同速背诵自评（可留空）';value=state.recitalNote;action='整篇背诵 OK';}
 if(s==='retell'){guide='保留讲话的意思和顺序，用自己的话再讲一次。可以录下复述，也可以写下要点。';label='我的复述要点';value=state.retelling;action='复述完成，结课';}
 if(s==='done'){guide='已完成整篇听写、理解、跟读、同速背诵与复述。打开本课记录可以对照每句的初稿与重写稿。';action='去复习错句';}
 const intro=s==='intro', checking=s==='dictation'&&x.mode==='compare';
 $('learn').dataset.phase=s;
 $('introActions').hidden=!intro;$('archive').hidden=!intro||!challenger;
 const home=intro?$('introActions'):checking?$('refActions'):$('mainActions');
 if($('primary').parentElement!==home)home.prepend($('primary'));
 if(checking)$('refActions').append($('pass'));
 $('insertGap').hidden=s!=='dictation'||checking;
 $('pass').hidden=!checking||!x.mayPass;
 $('reveal').textContent='听不出来，看原文';
 $('draft').placeholder=s==='dictation'?'没听清的地方用 ___ 占位':'';
 if(audio.paused && !run)$('play').textContent=['dictation','study','imitate'].includes(s)?'播放本段':'播放整篇原声';
 $('course').textContent=intro?'英语 · 整篇精听':lesson.title;
 $('learn').classList.toggle('writing',s==='dictation'&&!checking);
 $('learn').classList.toggle('checking',checking);
 $('stage').textContent=title;$('guide').textContent=guide;$('primary').textContent=action;
 $('reveal').hidden=s!=='dictation'||checking;syncFlag();
 if(s==='dictation')$('flag').hidden=!checking||x.marked;
 $('ref').hidden=!ref;$('transcript').textContent=ref?lines[i].text:'';
 const cmp=$('comparison');cmp.replaceChildren();cmp.hidden=s!=='dictation'||x.mode!=='compare';
 if(!cmp.hidden){
  const typed=x.attempts.at(-1)?.text||'';
  const result=DictationCheck.compare(typed,lines[i].text);
  const verdict=result.matches?'用词与原文一致':result.blankOnly?'本次整段留空':result.uncompared?'本段需手动核对':'有空缺或用词差异';
  $('checkedStatus').textContent=verdict+(x.marked?' · 已收入错句本':' · 已保存');
  const last=x.reviews.at(-1);
  const reviewed=last?.matches && (last.attemptNumber===x.attempts.length || (last.attemptNumber==null&&last.date>=x.comparedOn));
  $('checkedStatus').classList.toggle('reviewOK',!!reviewed);
  if(reviewed)$('checkedStatus').textContent='复习已写对 · 下方保留原听写记录';
  $('openSaved').textContent=reviewed?'再练一次':'立即复习';
  $('openSaved').hidden=!x.marked;
  explainCheck(cmp,typed,lines[i].text,result);
  if(lines[i].note)addText(cmp,'small',lines[i].note);
  if(x.mayPass)$('primary').textContent='再听再写一次';
  else if(x.attempts.length>1)addText(cmp,'small','已核对。要确认过关，请收起原文，完整重听本段并提交重写。');
 }
 $('checkedStatus').hidden=!checking; if(!checking)$('openSaved').hidden=true;
 $('dictionary').hidden=s!=='study'||!lesson.dictionaryUrl;$('gistToggle').hidden=!intro;$('gistToggle').textContent=gistOpen?'收起试听笔记':state.gist?'查看试听笔记':'添加试听笔记';$('gistToggle').setAttribute('aria-expanded',String(gistOpen));$('editor').hidden=!label||(intro&&!gistOpen);$('label').textContent=label;$('draft').value=value;
 $('alternatives').hidden=s!=='intro';
 $('fullText').hidden=!['study','imitate','done'].includes(s);
 $('revisit').hidden=s!=='confirm'; 
 if(s==='confirm'){
  const list=$('revisitRows');list.replaceChildren();
  state.rows.forEach((v,j)=>btn(list,'第 '+(j+1)+' 段',()=>{
   v.accepted=false;v.mode='blind';v.draft='';$('revisit').open=false;go('dictation',j);
  }));
 }$('voicePanel').hidden=!['recite','retell','done'].includes(s);
 if(!$('voicePanel').hidden)renderVoices();
 if($('history').open)renderHistory();
 layoutWriting();showCount();clock();
}
$('draft').oninput=e=>{
 const v=e.target.value;
 if(state.phase==='intro')state.gist=v;
 if(state.phase==='dictation')row().draft=v;
 if(state.phase==='study')row().study=v;
 if(state.phase==='recite')state.recitalNote=v;
 if(state.phase==='retell')state.retelling=v;
 save();
};
function go(phase,index=0){state.phase=phase;state.index=index;save();render();}
function submitAttempt(mark=false){
 $('draft').blur();
 const x=row(),result=DictationCheck.compare(x.draft,lines[state.index].text);
 x.mayPass=(lesson.personal&&result.matches&&!!x.draft.trim()) || (x.mode==='rewrite' && x.plays>x.rewriteStart && !!x.draft.trim() && !result.blankOnly);
 if(!result.matches&&!result.uncompared)flagged(state.index);
 x.attempts.push({plays:x.plays,text:x.draft,time:new Date().toISOString()});x.draft='';
 if(mark)flagged(state.index);x.mode='compare';x.comparedOn=localDate();save();render();revealInViewport($('ref'));
}
$('reveal').onclick=()=>{message('');submitAttempt(true);};
$('primary').onclick=()=>{
 message('');const x=row(),s=state.phase,i=state.index,last=i===lines.length-1;
 if(recording||recordPending){message('请先结束并保存录音。');return;}
 if(s==='intro'){go('dictation');startAudio(true);return;}
 if(s==='dictation'){
  if(x.mode==='blind')return submitAttempt();
  if(x.mode==='compare'){x.mode='rewrite';x.rewriteStart=x.plays;save();render();startAudio(true);return;}
  return submitAttempt();
 }
 if(s==='confirm')return go('study');
 if(s==='study'){x.studyOK=true;return last?go('imitate'):go('study',i+1);}
 if(s==='imitate'){x.imitationOK=true;return last?go('recite'):go('imitate',i+1);}
 if(s==='recite'){state.recited=true;return go('retell');}
 if(s==='retell')return go('done');
 tab('review');
};

$('pass').onclick=()=>{
 const x=row();if(state.phase!=='dictation'||x.mode!=='compare'||!x.mayPass)return;
 x.acceptedOn=localDate();x.accepted=true;x.mayPass=false;const next=state.rows.findIndex(r=>!r.accepted);
 return next<0?go('confirm'):go('dictation',next);
};
const deckAnchor=$('deck').nextElementSibling;
function tab(name){
 coachControl?.abort();
 if(recording||recordPending){message('请先结束并保存录音。');return;}
 stopAudio();$('deck').hidden=false;message('');view=name;reviewIndex=null;reviewShown=false;
 $('learn').insertBefore($('deck'),deckAnchor);
 for(const id of ['learn','review','tools'])$(id).hidden=name!==id;
 for(const [id,target] of [['learnTab','learn'],['reviewTab','review'],['toolsTab','tools']]){
  if(name===target)$(id).setAttribute('aria-current','page');else $(id).removeAttribute('aria-current');
 }
 updateDue();if(name==='review')reviewList();if(name==='learn')render();
}
$('learnTab').onclick=()=>tab('learn');$('reviewTab').onclick=()=>tab('review');$('toolsTab').onclick=()=>tab('tools');$('return').onclick=()=>tab('learn');
function reviewList(){
 coachControl?.abort();
 const container=$('reviewRows');$('learn').insertBefore($('deck'),deckAnchor);container.replaceChildren();$('return').hidden=false;
 const marked=state.rows.map((x,i)=>({x,i})).filter(({x})=>x.marked);
 const due=isDue;
 const pending=marked.filter(({x})=>due(x)).length;
 $('reviewSummary').textContent=marked.length?'已记 '+marked.length+' 段 · '+(pending?'今天待复习 '+pending+' 段':marked.some(({x})=>!x.reviewDate)?'明天开始提醒，现在就能练':'今天已复习完'):'还没有错句。听写时提交留空、漏词或写错的答案，练习室会自动把那一段收进来。';
 marked.sort((a,b)=>Number(due(b.x))-Number(due(a.x))).forEach(({x,i})=>{
  const card=document.createElement('article');addText(card,'h2','第 '+(i+1)+' 段');
  addText(card,'small',x.needsRetry?'上次仍有差异，待重练':due(x)?'今天待复习':(x.reviewDate===localDate()?'今天已复习':'新错句'));
  btn(card,(x.reviews.at(-1)?.matches&&!due(x)?'再听一次 · 第 ':'立即复习第 ')+(i+1)+' 段',()=>startReview(i));container.append(card);
 });
}
function reviewOne(){
 coachControl?.abort();
 const container=$('reviewRows');
 $('learn').insertBefore($('deck'),deckAnchor);container.replaceChildren();
 const x=state.rows[reviewIndex];$('reviewSummary').textContent='第 '+(reviewIndex+1)+' 段 · 错句重听';$('deck').hidden=reviewShown;
 container.append($('deck'));resetRange();showCount();
 if(!reviewShown){
  const label=addText(container,'label','再写一次，听不清可留空');label.htmlFor='reviewDraft';const input=document.createElement('textarea');input.id='reviewDraft';input.placeholder='写下这次听到的英文';input.value=reviewDraft;
  input.oninput=()=>{reviewDraft=input.value;x.reviewDraft=reviewDraft;save();};container.append(input);
  const gap=btn(container,'插入留空 ___',()=>insertBlank(input));
  const submit=btn(container,'提交复习，看原文',()=>{
   input.blur();const result=DictationCheck.compare(reviewDraft,lines[reviewIndex].text);
   x.reviews.push({attemptNumber:x.attempts.length,date:localDate(),text:reviewDraft,matches:result.matches});
   x.needsRetry=!result.matches;x.reviewDate=localDate();x.reviewDraft='';save();
   reviewShown=true;reviewOne();
  });submit.id='reviewSubmit';toolsFor(input,gap,submit).place();
 }else{
  const result=DictationCheck.compare(reviewDraft,lines[reviewIndex].text);
  const verdict=addText(container,'h2',result.matches?'这次写对了 · 已完成今天的复习':'这段还要再练 · 已保留在待复习里');
  verdict.tabIndex=-1;updateDue();
  const retry=btn(container,'收起原文，再听写一次',()=>{reviewShown=false;reviewDraft='';reviewOne();startAudio(true);});retry.id='reviewRetry';
  btn(container,result.matches?'完成，回错句列表':'稍后再练，回列表',()=>{reviewIndex=null;stopAudio();reviewList();});
  explainCheck(container,reviewDraft,lines[reviewIndex].text,result);
  addText(container,'h2','本段原文');addText(container,'blockquote',lines[reviewIndex].text);
  revealInViewport(verdict);
 }
}
let dbPromise;
function database(){
 if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
  const req=indexedDB.open('shang-formal-voices',1);req.onupgradeneeded=()=>req.result.createObjectStore('takes');
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
 return dbPromise;
}
const voiceKey=kind=>storage+' / '+kind;
async function voiceRead(kind){
 const db=await database();return new Promise((resolve,reject)=>{
  const req=db.transaction('takes').objectStore('takes').get(voiceKey(kind));req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
}
async function voiceWrite(entries){
 const db=await database();return new Promise((resolve,reject)=>{
  const tx=db.transaction('takes','readwrite'),store=tx.objectStore('takes');
  for(const [kind,blob] of entries){if(blob)store.put(blob,voiceKey(kind));else store.delete(voiceKey(kind));}
  tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 });
}
const takes=['recite','retell'];let recording=null,recordPending=false,voiceToken=0,voiceUrl='',visibleBlob=null;
const takeKind=()=>state.phase==='done'?$('take').value:state.phase;
const kindName=k=>k==='recite'?'整篇背诵':'自主复述';
function download(name,blob){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);}
function ext(blob){return blob.type.includes('mp4')?'m4a':blob.type.includes('ogg')?'ogg':'webm';}
async function renderVoices(){
 const token=++voiceToken,kind=takeKind();
 $('takeChoice').hidden=state.phase!=='done';$('recordTitle').textContent=kindName(kind)+'录音';
 $('record').hidden=!!recording||recordPending;$('stopRecord').hidden=!recording;
 if(recording||recordPending)return;
 if(voiceUrl){URL.revokeObjectURL(voiceUrl);voiceUrl='';}
 visibleBlob=null;$('voice').hidden=true;$('voice').removeAttribute('src');$('exportVoice').hidden=true;
 try{
  const blob=await voiceRead(kind);if(token!==voiceToken)return;
  $('voiceMsg').textContent=blob?'已保存在此浏览器，可与原声对听或导出。':'可以录下本关的完整输出，稍后与原声对听。';
  $('record').textContent=blob?'重新录制':'开始录音';
  if(blob){
   const duration=state.recordSeconds?.[kind];
   if(Number.isFinite(duration))$('voiceMsg').textContent='我的录音 '+fmt(duration)+' · 完整原声 '+fmt(Number.isFinite(audio.duration)?audio.duration:lines.at(-1).end)+'。点击两条音轨分别对听。';
   visibleBlob=blob;voiceUrl=URL.createObjectURL(blob);$('voice').src=voiceUrl;$('voice').hidden=false;$('exportVoice').hidden=false;}
 }catch{$('voiceMsg').textContent='本浏览器的录音存储不可用。可以使用系统录音机，或录好后直接导出。';}
}
$('take').onchange=renderVoices;
$('voice').onplay=()=>stopAudio();
audio.onplay=()=>{ $('voice').pause(); };
$('record').onclick=async()=>{
 if(recordPending||recording)return;
 const kind=takeKind();if(visibleBlob&&!confirm('保存新录音后会替换本关已有的录音。继续录制？'))return;
 stopAudio();$('voice').pause();recordPending=true;$('record').disabled=true;
 let stream;
 try{
  stream=await navigator.mediaDevices.getUserMedia({audio:true});
  const r=new MediaRecorder(stream);recording=r;const chunks=[];const startedAt=performance.now();
  r.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
  r.onstop=async()=>{
   stream.getTracks().forEach(t=>t.stop());recordPending=true;recording=null;
   const blob=new Blob(chunks,{type:r.mimeType||chunks[0]?.type||'audio/webm'});
   try{if(!blob.size)throw Error('empty');await voiceWrite([[kind,blob]]);state.recordSeconds??={};state.recordSeconds[kind]=Math.max(1,Math.round((performance.now()-startedAt)/1000));save();}
   catch{if(blob.size){download(kindName(kind)+'.'+ext(blob),blob);message('浏览器未保存录音，已导出音频文件。');}else message('未收到录音数据，请重新录制。');}
   recordPending=false;$('record').disabled=false;renderVoices();
  };
  r.start();$('voiceMsg').textContent='正在录音，点「停止并保存」后可回听。';
  $('record').hidden=true;$('stopRecord').hidden=false;$('take').disabled=true;
 }catch{stream?.getTracks().forEach(t=>t.stop());recording=null;message('当前浏览器未开放麦克风，可以使用系统录音机练习。');}
 finally{recordPending=false;$('record').disabled=false;}
};
$('stopRecord').onclick=()=>{if(recording?.state==='recording'){recording.stop();$('stopRecord').hidden=true;$('take').disabled=false;}};
$('exportVoice').onclick=()=>{if(visibleBlob)download(kindName(takeKind())+'.'+ext(visibleBlob),visibleBlob);};
function encoded(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(blob);});}
function decoded(data){
 if(typeof data!=='string'||!/^data:audio\/[\w.+-]+(?:;[^,]*)?;base64,[a-zA-Z0-9+/=\r\n]*$/.test(data))throw Error('invalid recording');
 const comma=data.indexOf(','),bytes=Uint8Array.from(atob(data.slice(comma+1)),c=>c.charCodeAt(0));return new Blob([bytes],{type:data.slice(5,comma).split(';')[0]});
}
$('backup').onclick=async()=>{
 $('backup').disabled=true;
 try{
  const voices={};let accessed=true;
  for(const k of takes){let blob;try{blob=await voiceRead(k);}catch{accessed=false;break;}if(blob)voices[k]=await encoded(blob);}
  download(lesson.id+'-整篇精听-'+localDate()+'.json',new Blob([JSON.stringify({data:state,voices},null,2)],{type:'application/json'}));
  message(accessed?'已导出课程备份。':'已导出文字进度。此浏览器无法读取已存录音。');
 }catch{message('备份生成失败，请重试。');}finally{$('backup').disabled=false;}
};
$('restore').onchange=async e=>{
 try{
  const file=e.target.files[0];if(!file)return;
  const pack=JSON.parse(await file.text());
  if(!valid(pack.data)||!pack.voices||typeof pack.voices!=='object'||Array.isArray(pack.voices)||!Object.keys(pack.voices).every(k=>takes.includes(k)))throw Error('invalid');
  const entries=takes.map(k=>[k,pack.voices[k]?decoded(pack.voices[k]):null]);
  if(!confirm('用备份中的本课进度和录音替换本机记录？'))return;
  await voiceWrite(entries);
  state=pack.data;resumeOnNewDay();save();tab('learn');message('已从备份恢复当前关。');
 }catch{message('恢复失败，请使用这门课程导出的完整 JSON，并确保浏览器允许本地存储。');}
 finally{e.target.value='';}
};
window.addEventListener('storage',e=>{if(e.key!==storage||!e.newValue||recording||recordPending)return;try{const v=JSON.parse(e.newValue);if(valid(v)){state=v;tab('learn');}}catch{}});
window.addEventListener('pagehide',()=>{if(recording?.state==='recording')recording.stop();});
$('fullText').ontoggle=()=>{
 const el=$('paragraphs');el.replaceChildren();
 if(!$('fullText').open||$('fullText').hidden)return;
 lines.forEach((line,k)=>addText(el,'p',(k+1)+'. '+line.text,'entry'));
};
if ('scrollRestoration' in history)history.scrollRestoration='manual';
if(params.get('start')==='1' && state.phase==='intro' && !location.hash){state.phase='dictation';save();}
render();
if(params.get('start')==='1' && state.phase==='dictation' && row().mode!=='compare' && !location.hash && performance.getEntriesByType('navigation')[0]?.type==='navigate'){
 if(!navigator.maxTouchPoints && !('ontouchstart' in window) && matchMedia('(min-width: 901px) and (hover:hover)').matches)startAudio(true,true);
 else $('play').textContent='播放本段';
}
if(location.hash==='#listen-again')openRecall('listen');
if(location.hash==='#backup')tab('tools');
if(location.hash==='#review')tab('review');
let openedDay=localDate();
function refreshDay(){
 if(openedDay===localDate())return;
 openedDay=localDate();resumeOnNewDay();
 if(view==='learn'){render();if(state.rows.some(isDue))window.scrollTo(0,0);}
 else if(view==='review'&&reviewIndex===null)reviewList();
 updateDue();
}
window.addEventListener('pageshow',()=>{refreshDay();if(view==='learn'&&state.rows.some(isDue))window.scrollTo(0,0);});
window.addEventListener('focus',refreshDay);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDay();});
})();

