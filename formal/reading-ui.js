'use strict';
(function(root){
 const $=s=>document.getElementById(s);let context,job;
 const node=(tag,value,cls)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;if(cls)e.className=cls;return e};
 const status=msg=>$('readingStatus').textContent=msg;
 function renderWords(){const {sentence,record}=context,wrap=$('readingWords');wrap.replaceChildren();const selected=record.selected||[];for(const word of ReadingCore.words(sentence)){const b=node('button',word,'reading-word');b.type='button';b.setAttribute('aria-pressed',String(selected.includes(word.toLowerCase())));b.onclick=()=>{const w=word.toLowerCase();record.selected=selected.includes(w)?selected.filter(x=>x!==w):[...selected,w];context.save();renderWords()};wrap.append(b)}$('readingSelected').textContent=(record.selected||[]).length?'已标记：'+record.selected.join('、'):'尚未标记生词';}
 function entry(parent,title,meaning,example){const d=node('div',undefined,'reading-entry');d.append(node('strong',title),node('p',meaning));if(example)d.append(node('p',example,'reading-example'));parent.append(d)}
 function renderExplanation(){const {record}=context,e=record.explanation,area=$('readingResult');area.hidden=!e;$('readingEmpty').hidden=!!e;$('readingAnswer').hidden=true;$('toggleTranslation').textContent='查看参考翻译';if(!e)return;$('readingAnswer').textContent=e.translation;const structure=$('readingStructure');structure.replaceChildren();for(const x of e.structure)entry(structure,x.part,x.role+' · '+x.meaning);for(const [id,rows,keys] of [['readingGrammar',e.grammar,['title','explanation']],['readingVocabulary',e.vocabulary,['term','meaning','example']],['readingCollocations',e.collocations,['term','meaning','example']]]){const dest=$(id);dest.replaceChildren();if(!rows.length)dest.append(node('p','本句无需要单独说明的项目。','muted'));for(const x of rows)entry(dest,x[keys[0]],x[keys[1]],x[keys[2]])}const pattern=$('readingPattern');pattern.replaceChildren();entry(pattern,e.pattern.form,e.pattern.meaning,e.pattern.example)}
 function show(unit,record,save){if(job){job.controller.abort();job=null;}$('autoReadingStatus').textContent='';$('autoReading').disabled=false;$('cancelReading').hidden=true;const sentence=unit.text;context={sentence,record,save};record.source=sentence;$('readingSource').textContent=sentence;$('readingContext').textContent=unit.joined?'听写片段跨越句子边界，已按相邻字幕标点拼接精读文本；请与原音核对。':'精读文本来自当前字幕；机器断句可能不准确。';record.selected=Array.isArray(record.selected)?record.selected:[];$('readingAttempt').value=record.attempt||'';$('readingImport').value='';$('readingSelfCheck').value=record.selfCheck||'';status('');renderWords();renderExplanation()}
 $('readingAttempt').oninput=()=>{if(context){context.record.attempt=$('readingAttempt').value;context.save()}};
 $('readingSelfCheck').onchange=()=>{if(context){context.record.selfCheck=$('readingSelfCheck').value;context.save()}};
 $('copyReading').onclick=async()=>{if(!context)return;const prompt=ReadingCore.request(context.sentence,context.record.selected,context.record.attempt||'');try{await navigator.clipboard.writeText(prompt);status('已复制精读请求。打开 ChatGPT 粘贴发送，再把返回的 JSON 粘贴到下方。')}catch{ const el=$('readingImport');el.value=prompt;el.focus();el.select();status('无法自动复制，请复制选中的请求，发送后以返回的 JSON 替换它。')}};
 $('importReading').onclick=()=>{if(!context)return;try{const result=ReadingCore.parse($('readingImport').value,context.sentence);context.record.explanation=result;context.save();$('readingImport').value='';renderExplanation();status('已保存本句讲解。参考翻译默认隐藏，可以先尝试理解。')}catch(e){status(e.message)}};
 const aiStatus=msg=>$('autoReadingStatus').textContent=msg;
 $('autoReading').onclick=async()=>{
 if(!context||job)return;
 if(context.record.explanation){aiStatus('本句已保存讲解，无需重复调用模型。');return;}
 if(!$('aiConsent').checked){$('aiSettings').open=true;aiStatus('请先阅读说明并勾选同意，防止意外费用。');return;}
 const current=context,controller=new AbortController();job={controller};
 $('autoReading').disabled=true;$('cancelReading').hidden=false;aiStatus('正在生成本句讲解…');
 try{
 const response=await fetch('/api/reading-ai',{method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,body:JSON.stringify({sentence:current.sentence,selected:current.record.selected||[],translation:current.record.attempt||'',sessionKey:$('aiKey').value.trim(),consent:true})});
 let result;try{result=await response.json()}catch{throw Error('当前部署尚未启用 AI 接口，请使用手动讲解。')}
 if(!response.ok||!result.ok){if(response.status===400||response.status===401||response.status===402)$('aiSettings').open=true;throw Error(result.message||'AI 暂不可用。');}
 if(context!==current||controller.signal.aborted)return;
 current.record.explanation=ReadingCore.parse(JSON.stringify(result.explanation),current.sentence);current.record.aiUsage=result.usage;current.save();renderExplanation();aiStatus('已保存 AI 讲解 · 输入 '+result.usage.prompt_tokens+' / 输出 '+result.usage.completion_tokens+' tokens。');
 }catch(e){if(context===current&&!controller.signal.aborted)aiStatus(e.message||'AI 讲解失败，请手动重试。');}
 finally{if(job?.controller===controller){job=null;$('autoReading').disabled=false;$('cancelReading').hidden=true;}}
 };
 $('cancelReading').onclick=()=>{if(!job)return;job.controller.abort();job=null;$('autoReading').disabled=false;$('cancelReading').hidden=true;aiStatus('已取消等待；服务端已经发起的请求可能仍产生费用。');};
 $('toggleTranslation').onclick=()=>{const el=$('readingAnswer');el.hidden=!el.hidden;$('toggleTranslation').textContent=el.hidden?'查看参考翻译':'隐藏参考翻译'};
 root.ReadingUI={show};
})(window);
