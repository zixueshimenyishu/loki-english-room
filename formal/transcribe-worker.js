// First use downloads the library and model; uploaded media never leaves the browser.
self.onmessage=async({data})=>{
 try{
  const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1');
  env.allowLocalModels=false;
  env.useBrowserCache=true;
  const status=text=>self.postMessage({type:'status',text});
  const model=await pipeline('automatic-speech-recognition','Xenova/whisper-tiny.en',{
   device:'wasm',dtype:'q8',progress_callback:p=>{
    if(p.status==='progress')status('正在下载识别模型 '+Math.round(p.progress||0)+'% · '+(p.file||''));
   }
  });
  status('模型已就绪，正在识别英文并生成时间戳…');
  try{
   const chunks=[],sampleRate=16000,windowSize=30*sampleRate;
   // Let Whisper handle overlapping windows within each 2-minute unit.
   const batchSize=4*windowSize, overlap=5*sampleRate;
   for(let offset=0;offset<data.pcm.length;offset+=batchSize){
    const end=Math.min(data.pcm.length,offset+batchSize),from=Math.max(0,offset-overlap),to=Math.min(data.pcm.length,end+overlap);
    status('正在识别第 '+(Math.floor(offset/batchSize)+1)+' / '+Math.ceil(data.pcm.length/batchSize)+' 批 · '+Math.round(offset/data.pcm.length*100)+'%');
    const output=await model(data.pcm.subarray(from,to),{
     return_timestamps:'word',chunk_length_s:30,stride_length_s:5
    });
    const shift=from/sampleRate;
    for(const c of output.chunks||[]){
     if(c.timestamp?.[0]==null)continue;
     const start=c.timestamp[0]+shift,finish=c.timestamp[1]==null?null:c.timestamp[1]+shift;
     // Keep only words owned by this batch; overlap provides boundary context.
     if(start>=offset/sampleRate && start<end/sampleRate)chunks.push({text:c.text,timestamp:[start,finish]});
    }
   }
   status('音轨已完整处理，正在合并全部字幕…');
   self.postMessage({type:'result',chunks,processedSamples:data.pcm.length});
  }finally{await model.dispose();}
 }catch(e){self.postMessage({type:'error',text:'识别失败：'+(e?.message||'未知错误')+'。可重试或使用已有字幕。'})}
};

