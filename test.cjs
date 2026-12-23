const assert=require('node:assert/strict'),{compare}=require('./formal/check.js');
assert(compare("Who's your friend?", "Who is your friend?").matches);
assert(!compare("Hey pig","Hey Pete").matches);
assert.equal(compare("We ___ back.","We will come back.").gaps[0].expected,"will come");

const M=require('./formal/media-tools.js'),T=require('./formal/study-time.js');
assert(M.isVideo({name:'clip.mp4',type:'video/mp4'}));
assert(!M.isVideo({name:'voice.m4a',type:'audio/mp4'}));
const segments=M.groupWords([{text:'Hello',timestamp:[0,.4]},{text:'my',timestamp:[.5,.6]},{text:'friend.',timestamp:[.6,1]},{text:'Good',timestamp:[2.2,2.4]},{text:'morning!',timestamp:[2.4,3]}],3);
assert.deepEqual(segments,[{start:0,end:1,text:'Hello my friend.'},{start:2.2,end:3,text:'Good morning!'}]);
assert.deepEqual(M.parse(M.toSrt(segments),3),segments);
assert.throws(()=>M.parse('1\n00:00:00,000 --> 00:00:10,000\nHi',3));
assert.throws(()=>M.groupWords([],3));
// Simulate 30 minutes of word timestamps including the first and last sentence.
const longChunks=Array.from({length:600},(_,i)=>[{text:'Time',timestamp:[i*3,i*3+.3]},{text:'to',timestamp:[i*3+.4,i*3+.6]},{text:'practice.',timestamp:[i*3+.7,i*3+1.2]}]).flat();
const long=M.groupWords(longChunks,1800);
assert.equal(long.length,600);
assert.equal(long[0].start,0);
assert.ok(long.at(-1).end>1798);
assert.deepEqual(M.parse(M.toSrt(long),1800),long);
assert.ok(compare('Time practice','Time to practice.').missing.includes('to'));
const now=new Date(2026,11,21,12).getTime();
assert.deepEqual(T.totals({'2026-12-21':60000,'2026-12-15':120000,'2026-12-14':180000},now),{today:60000,week:180000,total:360000});
assert.equal(T.format(3661000),'1 小时 1 分 1 秒');
const {buildCoachPrompt}=require('./formal/coach.js');
const prompt=buildCoachPrompt('I come from China.','from','I come ___ China.');
assert(prompt.includes('英文原句：I come from China.'));
assert(prompt.includes('重点：from'));
assert(prompt.includes('我的听写：I come ___ China.'));
assert(prompt.includes('暂时不公布答案'));
console.log('Dictation, media subtitles, learning time and ChatGPT coach tests passed.');

assert.equal(M.MAX_DURATION,3600);
const longChunks2=Array.from({length:900},(_,i)=>({text:'Test.',timestamp:[i*2,i*2+.5]}));
const longCues=M.groupWords(longChunks2,1800);
assert.equal(longCues.length,900);
assert.equal(longCues[0].start,0);
assert.equal(longCues.at(-1).end,1798.5);
assert.deepEqual(M.parse(M.toSrt(longCues),1800),longCues);
console.log('30-minute subtitle timeline test passed.');
// Verify the worker consumes the whole recording, including the final short batch.
// The ASR engine is mocked: this measures segmentation/offsets, not speech accuracy.
async function testWorker(){
 const vm=require('node:vm'),fs=require('node:fs'),calls=[],messages=[];
 const mockModel=async(pcm)=>{
  calls.push(pcm.length);
  const length=pcm.length/16000;
  return {chunks:[{text:'first',timestamp:[.1,.5]},{text:'middle',timestamp:[length/2,length/2+.5]},{text:'last',timestamp:[length-1,length-.5]}]};
 };
 mockModel.dispose=async()=>{};
 const ctx={self:{postMessage:m=>messages.push(m)},mock:{pipeline:async()=>mockModel,env:{}}};
 const code=fs.readFileSync(require('node:path').join(__dirname,'formal/transcribe-worker.js'),'utf8').replace("await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1')",'mock');
 vm.runInNewContext(code,ctx);
 const pcm=new Float32Array(1801*16000);
 await ctx.self.onmessage({data:{pcm}});
 const result=messages.find(x=>x.type==='result');
 assert(result,JSON.stringify(messages.at(-1)));
 assert.equal(calls.length,16);
 assert.equal(result.processedSamples,pcm.length);
 assert(result.chunks.at(-1).timestamp[0]>1799);
 assert(result.chunks.every((c,i)=>i===0||c.timestamp[0]>=result.chunks[i-1].timestamp[0]));
 assert(!messages.some(x=>x.type==='error'));
 console.log('All 16 long-media batches and final timestamps verified with mocked ASR.');
}
testWorker().catch(e=>{console.error(e);process.exitCode=1});
