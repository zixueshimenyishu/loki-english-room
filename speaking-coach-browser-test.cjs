const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
(async()=>{
 const server=spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
 try{
 browser=await chromium.launch({...process.env.COACH_CHROMIUM?{executablePath:process.env.COACH_CHROMIUM}:{},headless:true,args:['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});
 const context=await browser.newContext({permissions:['microphone'],viewport:{width:390,height:844}});
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/formal/coach.html');await page.getByText('暂无本地素材').waitFor();
 const audio=await page.evaluate(async()=>{
  const sr=16000,n=sr*4,buf=new ArrayBuffer(44+n*2),v=new DataView(buf);
  const write=(i,s)=>[...s].forEach((x,j)=>v.setUint8(i+j,x.charCodeAt(0)));
  write(0,'RIFF');v.setUint32(4,36+n*2,true);write(8,'WAVE');write(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);write(36,'data');v.setUint32(40,n*2,true);for(let i=0;i<n;i++){const t=i/sr;const x=(t>.6&&t<1)?0:Math.sin(2*Math.PI*220*t)*.35;v.setInt16(44+i*2,x*32767,true)}
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('loki-personal-v1',1);r.onsuccess=()=>resolve(r.result);r.onerror=reject});
  const blob=new Blob([buf],{type:'audio/wav'}),tx=db.transaction('lessons','readwrite');tx.objectStore('lessons').put({id:'personal-test',title:'测试音频',segments:[{start:0,end:2,text:'Pick it up.'},{start:2,end:4,text:'Make a decision.'}],duration:4,mediaType:'audio',blob});await new Promise(r=>tx.oncomplete=r);db.close();return Array.from(new Uint8Array(buf));
 });
 await page.reload();await page.getByText('第 1 / 2 句').waitFor();assert.equal(await page.locator('#answer').isVisible(),false);
 await page.locator('#draft').fill('Pick up');await page.locator('#check').click();assert.match(await page.locator('#comparison').textContent(),/it/);
 await page.locator('#listen').click();await page.waitForTimeout(350);assert.equal(await page.locator('#sourceAudio').evaluate(e=>e.paused),false);
 await page.locator('#pause').click();await page.locator('#recordFile').setInputFiles({name:'sample.wav',mimeType:'audio/wav',buffer:Buffer.from(audio)});
 await page.getByText('波形已生成，可以播放').waitFor();assert.match(await page.locator('#timing').textContent(),/原音 2.00s；跟读 4.00s/);assert.ok(await page.locator('#originalWave').evaluate(c=>c.width>0&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(x=>x)));
 await page.locator('#record').click();await page.getByText('录音中，请读出这句话').waitFor();await page.waitForTimeout(650);await page.locator('#stop').click();await page.getByText('波形已生成，可以播放').waitFor();
 await page.locator('#knowledge').fill('pick it up：捡起来');await page.locator('#saveNote').click();assert.match(await page.locator('#knowledgeList').textContent(),/pick it up/);
 await page.locator('#next').click();await page.getByText('第 2 / 2 句').waitFor();await page.reload();await page.getByText('第 2 / 2 句').waitFor();assert.equal(await page.locator('#answer').isVisible(),false);await page.locator('#prev').click();await page.getByText('第 1 / 2 句').waitFor();assert.equal(await page.locator('#answer').isVisible(),true);assert.match(await page.locator('#knowledgeList').textContent(),/pick it up/);
 assert.equal(errors.length,0,errors.join('\n'));console.log('PASS: empty state, real local waveform, playback, mic recording, dictation diff, notes, progress resume, mobile layout, no page errors');
 }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
