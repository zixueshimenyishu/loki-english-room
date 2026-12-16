const assert=require('assert'),fs=require('fs');
for(const path of process.argv.slice(2)){
 const dir=require('path').resolve(path)+'/';global.window={};require(dir+'formal/catalog.js');let {compare}=require(dir+'formal/check.js'),count=0;
 const first=window.COURSE_CATALOG.find(c=>c.id==='anna-new-neighbors').segments[0].text;
 assert.equal(first,'Hey, Pete! Who’s your friend?');
 assert(compare('Hey Pete, who is your friend?',first).matches);
 assert(compare(first,'Hey Pete, who is your friend?').matches);
 for(const wrong of ['Hey pig who is your friend','Hey Pete who has your friend','Hey Pete who is ___ friend'])assert(!compare(wrong,first).matches);
 for(let c of window.COURSE_CATALOG){
 assert(fs.existsSync(dir+'formal/'+c.audioUrl));assert.equal(window.COURSE_CATALOG.length,30);
 for(let s of c.segments){assert(compare(s.text,s.text).matches,s.text);count++}
 if(c.id==='challenger'){let s=c.segments[0].text;for(let gap of ['___','...'])assert.equal(compare(s.replace('have led me to',gap),s).gaps[0].expected,'have led me to')}
 }
 assert(!compare('The gym is ... what?', 'The gym is across from … what?').matches); console.log(dir,count)
}
