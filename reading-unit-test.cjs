const assert=require('node:assert/strict'),R=require('./formal/reading-core.js');
const sentence='I review the data before making a decision.';
const example={sentence,translation:'我在做决定前查看数据。',structure:[{part:'I review the data',role:'主句',meaning:'我查看数据'},{part:'before making a decision.',role:'时间状语',meaning:'做决定之前'}],grammar:[{title:'before + doing',explanation:'表示在做某事之前'}],vocabulary:[{term:'review',meaning:'查看',example:'We review the report.'}],collocations:[{term:'make a decision',meaning:'做决定',example:'We need to make a decision.'}],pattern:{form:'I ... before doing ...',meaning:'在做某事之前先做另一件事',example:'I read the report before calling the client.'}};
assert.deepEqual(R.words("I don't re-check."),['I',"don't",'re-check']);
assert.deepEqual(R.parse(JSON.stringify(example),sentence),example);
assert.deepEqual(R.parse('```json\n'+JSON.stringify(example)+'\n```',sentence),example);
assert.throws(()=>R.parse(JSON.stringify(example),'Other sentence.'),/不一致/);
assert.throws(()=>R.parse(JSON.stringify({...example,structure:[example.structure[0]]}),sentence),/未完整/);
assert.throws(()=>R.parse('hello',sentence),/格式/);
assert(R.request(sentence,['review'],'我的尝试').includes('review'));
assert(R.request(sentence,['review'],'我的尝试').includes('我的尝试'));
console.log('PASS: word tokens, contextual AI request, strict JSON validation, sentence isolation, complete phrase structure');

const cues=[{text:'Earlier thought. In the morning'},{text:'we review the data'},{text:'before deciding. Then we act.'}];
assert.deepEqual(R.readingUnit(cues,1),{text:'In the morning we review the data before deciding.',joined:true});
assert.deepEqual(R.readingUnit([{text:'First sentence.'},{text:'Second sentence.'}],1),{text:'Second sentence.',joined:false});
