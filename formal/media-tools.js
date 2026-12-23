'use strict';
(function(root){
 const MAX_DURATION=3600,MAX_SEGMENTS=2500;
 function isVideo(file){return /^video\//i.test(file.type)||/\.(mp4|m4v|mov|webm|ogv|mkv)$/i.test(file.name||'')&&!/^audio\//i.test(file.type)}
 function stamp(t){
  const ms=Math.round(t*1000),pad=(n,w=2)=>String(n).padStart(w,'0');
  return [pad(Math.floor(ms/3600000)),pad(Math.floor(ms/60000)%60),pad(Math.floor(ms/1000)%60)].join(':')+','+pad(ms%1000,3);
 }
 function toSrt(segments){return segments.map((s,i)=>(i+1)+'\n'+stamp(s.start)+' --> '+stamp(s.end)+'\n'+s.text+'\n').join('\n')}
 function parse(t,duration){
  const rows=[],sec=v=>v.replace(',','.').split(':').reduce((s,n)=>s*60+Number(n),0);
  for(const block of t.trim().replace(/\r/g,'').split(/\n[ \t]*\n/)){
   if(!block.includes('-->'))continue;
   const lines=block.split('\n'),i=lines.findIndex(l=>l.includes('-->'));
   const parts=lines[i].trim().split(/\s*-->\s*/);
   const start=sec(parts[0]),end=sec(parts[1].split(/\s/)[0]),text=lines.slice(i+1).join(' ').replace(/<[^>]+>/g,'').trim();
   const boundedEnd=Math.min(duration,end);
   if(!text||text.length>1500||!(start>=(rows.at(-1)?.end||0)&&boundedEnd>start&&end<=duration+.1))throw Error('请检查字幕第 '+(rows.length+1)+' 条的文字、起止时间或重叠。');
   rows.push({start,end:boundedEnd,text});
  }
  if(!rows.length||rows.length>MAX_SEGMENTS)throw Error('需要 1–2500 条带时间码的 SRT 或 VTT 字幕。');
  return rows;
 }
 // Convert word-level Whisper timestamps to short, non-overlapping dictation cues.
 function groupWords(chunks,duration){
  const rows=[];let group=[],prev=0;
  function flush(){
   if(!group.length)return;
   const a=group[0],b=group.at(-1),text=group.map(w=>w.text).join(' ').replace(/\s+([,.;:!?])/g,'$1').trim();
   const start=Math.max(prev,Math.floor(a.start*1000)/1000),end=Math.min(Math.floor(duration*1000)/1000,Math.floor(b.end*1000)/1000);
   if(text&&end>start){rows.push({start,end,text});prev=end;}
   group=[];
  }
  for(const c of chunks||[]){
   const text=String(c.text||'').trim(),start=Number(c.timestamp?.[0]),rawEnd=c.timestamp?.[1];
   if(!text||c.timestamp?.[0]==null||!Number.isFinite(start)||start<0||start>=duration)continue;
   const end=rawEnd==null?Math.min(duration,start+.5):Math.min(duration,Number(rawEnd));
   if(!Number.isFinite(end)||end<=start)continue;
   if(group.length&&(start-group.at(-1).end>1.1||group.length>=16||end-group[0].start>9))flush();
   group.push({text,start,end});
   if(/[.!?;]["'’”)]?$/.test(text)&&group.length>=3)flush();
  }
  flush();
  if(!rows.length)throw Error('没有识别到可用的英文语音，请换一段清晰材料或提供字幕。');
  if(rows.length>MAX_SEGMENTS)throw Error('识别出的片段超过 2500 段，请拆分素材后再导入。');
  return rows;
 }
 function metadata(file,video,details=false){
  const u=URL.createObjectURL(file),el=document.createElement(video?'video':'audio');
  return new Promise((resolve,reject)=>{
   let done=false;
   const finish=(err)=>{if(done)return;done=true;clearTimeout(timer);const duration=el.duration,hasVideo=video&&el.videoWidth>0&&el.videoHeight>0;el.onloadedmetadata=el.onerror=null;el.removeAttribute('src');el.load();URL.revokeObjectURL(u);
    if(err)reject(err);else if(!Number.isFinite(duration)||duration<=0)reject(Error('无法读取素材时长。'));else resolve(details?{duration,hasVideo}:duration)};
   const timer=setTimeout(()=>finish(Error('读取媒体信息超时。')),20000);
   el.preload='metadata';el.onloadedmetadata=()=>finish();el.onerror=()=>finish(Error('当前浏览器无法播放该媒体，请换 MP3、WAV 或 MP4（H.264/AAC）。'));el.src=u;
  });
 }
 async function decode(file){
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!Context)throw Error('当前浏览器不支持本地音频解码。');
  const context=new Context();
  try{
   const audio=await context.decodeAudioData(await file.arrayBuffer());
   const offline=new OfflineAudioContext(1,Math.ceil(audio.duration*16000),16000);
   const source=offline.createBufferSource();source.buffer=audio;source.connect(offline.destination);source.start();
   return (await offline.startRendering()).getChannelData(0);
  }finally{await context.close();}
 }
 // Some browsers cannot decode an MP4 container directly with decodeAudioData.
 // Capture the decoded audio track locally while the original media plays at 1x.
 async function capture(file,video,duration,status){
  const Context=window.AudioContext||window.webkitAudioContext;
  const context=new Context({sampleRate:16000}),el=document.createElement(video?'video':'audio');
  const u=URL.createObjectURL(file);el.playsInline=true;el.preload='auto';el.src=u;
  // Silence output after capturing samples; never mute the input itself.
  const source=context.createMediaElementSource(el),processor=context.createScriptProcessor(4096,1,1),gain=context.createGain();
  gain.gain.value=0;source.connect(processor);processor.connect(gain);gain.connect(context.destination);
  const pieces=[];let n=0;
  processor.onaudioprocess=e=>{if(!el.paused&&!el.seeking&&el.readyState>=2){const b=new Float32Array(e.inputBuffer.getChannelData(0));pieces.push(b);n+=b.length;}};
  try{
   await context.resume();
   status('正在本地提取视频声音（按原速，需要与视频时长接近的时间）。请保持本页打开。');
   await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('提取超时，请改用 MP3 音轨或手动字幕。')),(duration+60)*1000);
    const finish=(err)=>{clearTimeout(timer);if(err)reject(err);else resolve()};
    el.onended=()=>finish();el.onerror=()=>finish(Error('无法提取音轨。'));
    el.ontimeupdate=()=>status('正在本地提取声音 '+Math.min(100,Math.round(el.currentTime/duration*100))+'%（请保持本页打开）');
    el.play().catch(()=>finish(Error('浏览器拦截了媒体提取。请使用支持该格式的浏览器，或提供字幕。')));
   });
   if(!n)throw Error('未读取到音轨。');
   const data=new Float32Array(n);let i=0;for(const b of pieces){data.set(b,i);i+=b.length;}
   if(context.sampleRate===16000)return data;
   const offline=new OfflineAudioContext(1,Math.ceil(n*16000/context.sampleRate),16000),buffer=offline.createBuffer(1,n,context.sampleRate);
   buffer.copyToChannel(data,0);const resample=offline.createBufferSource();resample.buffer=buffer;resample.connect(offline.destination);resample.start();
   return (await offline.startRendering()).getChannelData(0);
  }finally{el.pause();el.removeAttribute('src');el.load();processor.disconnect();source.disconnect();gain.disconnect();URL.revokeObjectURL(u);await context.close();}
 }
 async function transcribe(file,video,duration,status){
  if(duration>MAX_DURATION)throw Error('自动字幕暂支持 60 分钟以内的素材，请先拆分，或上传已有字幕。');
  if(location.protocol==='file:')throw Error('自动字幕需要通过本地网页服务器或 HTTPS 打开；请按 README 启动，或提供字幕。');
  let pcm;status('正在本地读取音轨…');
  try{pcm=await decode(file)}catch(err){if(!video)throw Error('当前浏览器无法解码此音频，请换 MP3 或 WAV。');pcm=await capture(file,video,duration,status)}
  if(!pcm.length||!pcm.some(x=>Math.abs(x)>.001))throw Error('音轨为空或没有可识别的声音。');
  if(Math.abs(pcm.length/16000-duration)>Math.max(2,duration*.015))throw Error('提取的音轨时长与原文件不符，未保存不完整的字幕。请重试或转换成 MP3。');
  status('正在加载本地识别模型，首次需联网下载…');
  if(!window.Worker)throw Error('当前浏览器不支持后台识别，请提供字幕。');
  return new Promise((resolve,reject)=>{
   const worker=new Worker(new URL('transcribe-worker.js?v=integrated1',location.href),{type:'module'});
   let timer;
   const finish=(err,rows)=>{clearTimeout(timer);worker.terminate();if(err)reject(err);else resolve(rows)};
   const deadline=()=>{clearTimeout(timer);timer=setTimeout(()=>finish(Error('转写长时间无响应，请重试或使用手动字幕。')),10*60*1000)};
   worker.onerror=()=>finish(Error('识别模型无法加载，请检查网络，或使用手动字幕。'));
   worker.onmessage=e=>{
    const m=e.data;deadline();
    if(m.type==='status')status(m.text);
    if(m.type==='error')finish(Error(m.text));
    if(m.type==='result'){try{if(m.processedSamples!==expectedSamples)throw Error('转写没有覆盖完整音轨，请重试。');finish(null,groupWords(m.chunks,duration))}catch(err){finish(err)}}
   };
   const expectedSamples=pcm.length;deadline();worker.postMessage({pcm},[pcm.buffer]);
  });
 }
 const api={MAX_DURATION,MAX_SEGMENTS,isVideo,stamp,toSrt,parse,groupWords,metadata,transcribe};
 if(typeof module!=='undefined')module.exports=api;else root.MediaTools=api;
})(typeof window==='undefined'?globalThis:window);

