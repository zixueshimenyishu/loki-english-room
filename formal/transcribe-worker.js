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
   const batchSize=4*windowSize;
   for(let offset=0;offset<data.pcm.length;offset+=batchSize){
    status('正在识别英文 '+Math.round(offset/data.pcm.length*100)+'%');
    const output=await model(data.pcm.subarray(offset,Math.min(data.pcm.length,offset+batchSize)),{
     return_timestamps:'word',chunk_length_s:30,stride_length_s:5
    });
    const shift=offset/sampleRate;
    for(const c of output.chunks||[])chunks.push({text:c.text,timestamp:c.timestamp.map(t=>t==null?null:t+shift)});
   }
   self.postMessage({type:'result',chunks});
  }finally{await model.dispose();}
 }catch(e){self.postMessage({type:'error',text:'识别失败：'+(e?.message||'未知错误')+'。可重试或使用已有字幕。'})}
};
