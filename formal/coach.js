'use strict';
function coaching(box,result,ref,index,course,stop){
 if(result.matches||result.uncompared)return;
 const detail=document.createElement('details');box.append(detail);
 function add(tag,t){const n=document.createElement(tag);n.textContent=t;detail.append(n);return n}
 add('summary','我还是没听懂，给我讲讲');
 const target=result.gaps.find(g=>!g.uncertain)?.expected||result.substitutions[0]?.expected||result.missing[0]||'';
 const weak=/\b(the|a|to|of|have|are|for|at|and|in|is|can|from|an|was|has|do|did|but)\b/i.exec(target);
 if(target&&!result.blankOnly)add('strong','重点再听　'+target);
 if(/have led me to/i.test(ref))add('p','have led me to change 意思是“促使我改变”。主语是 the events of earlier today。先听 led 的尾音，再听 me 和较轻的 to，最后接上 change。');
 else if(/people in washington/i.test(ref))add('p','work out 在这里指锻炼。把 People in Washington 当作主语，后半句听 like to work out。');
 else if(/without sounding impolite/i.test(ref))add('p','without sounding impolite 意思是“不显得失礼”。注意 without 后面接 sounding，别漏掉词尾。');
 else if(/who.s your friend/i.test(ref))add('p','Who’s 是 Who is 的缩写，意思是“你的朋友是谁”。先听 who’s 和 your 之间的衔接，再听重读的 friend。');
 else if(weak)add('p','先留意 '+weak[0]+'。这类短词在句中可能读得轻，先抓前后两个重音，再听中间有没有短促的音节。');
 else if(result.substitutions.length)add('p','比较你写的 '+result.substitutions[0].typed+' 和原文 '+result.substitutions[0].expected+'。先核对首音、尾音和单复数，再确认拼写。');
 else add('p','先听出重读的名词或动作，再按停顿分小组复述。每次只补一组，最后盖住原文重写。');
 const s=course.segments[index],low=ref.toLowerCase(),offset=target?low.indexOf(target.toLowerCase()):-1;
 const clip=offset>=0&&!result.blankOnly&&target.length<ref.length*.65;
 let begin=s.start,finish=s.end;
 if(clip){
  const token=x=>x.trim()?x.trim().split(/\s+/).length:0, i=token(ref.slice(0,offset)),j=i+token(target),w=token(ref),bounds=course.cues?.[index];
  begin=Math.max(begin,(bounds?.[i]??s.start+(s.end-s.start)*i/w)-.52);
  finish=Math.min(finish,(bounds?.[j]??s.start+(s.end-s.start)*j/w)+.52)
 }
 const a=new Audio();a.preload='none';a.src=course.audioUrl;
 function halt(){a.pause()}
 document.addEventListener('play',e=>{if(e.target!==a)halt()},{capture:true,signal:box._coachSignal});
 box._coachSignal?.addEventListener('abort',halt);
 detail.ontoggle=()=>{if(!detail.open)halt()};
 function play(label,from,to,rate){
  const b=add('button',label);
  b.onclick=async()=>{stop();halt();a.ontimeupdate=()=>{if(a.currentTime>=to)halt()};a.currentTime=from;a.playbackRate=rate;try{await a.play()}catch{b.textContent='请重试播放'}}
 }
 if(clip)play('慢听疑难处（约）',begin,finish,.75);
 play('整段 0.75×',s.start,s.end,.75);play('整段原速',s.start,s.end,1);
 const hint=add('p','');hint.hidden=true;
 add('button','再练一次').onclick=()=>{hint.hidden=false;hint.textContent=clip?ref.slice(0,offset)+' ___ '+ref.slice(offset+target.length):'试着合上原文，再写一遍。'};
 add('small','以上是练习提示。需要逐句翻译或语法解释，可复制下面的问题给 WorkBuddy，可能使用模型额度。');
 const q=add('textarea','');q.hidden=true;q.readOnly=true;add('button','展开提问文字').onclick=()=>{q.hidden=!q.hidden;if(!q.hidden)q.select()};q.value='请解释这句英语的意思、结构和可能的弱读，给一个类似例句让我听写，先别给答案。原句：'+ref+'。想练的部分：'+(target||'整段');q.onclick=()=>q.select()
}
