(()=>{
 const {levels,topics,read,plan,key}=window.Room, box=document.querySelector('#personal'),form=box.querySelector('form'),out=box.querySelector('output'),edit=box.querySelector('details');
 const el=(tag,text)=>{let n=document.createElement(tag);n.textContent=text;return n};
 for(let l of levels)form.level.add(new Option(l+' · '+({起步:'只抓得住短句',基础:'慢速能听懂',进阶:'能跟上大意',挑战:'想练原速长句'})[l],l));
 for(let t of topics){
  let label=el('label',t),check=document.createElement('input');check.type='checkbox';check.name='like';check.value=t;label.prepend(check);form.querySelector('.likes').append(label);
  form.avoid.add(new Option(t,t))
 }
 function display(p,save){
  out.replaceChildren();edit.open=!p&&save; edit.querySelector('summary').textContent=p?'调整我的计划':'制定练习计划';
  if(!p)return;
  form.level.value=p.level;form.minutes.value=p.minutes;form.goal.value=p.goal;
  for(let i of form.querySelectorAll('[name=like]'))i.checked=p.likes.includes(i.value);
  for(let i of form.avoid.options)i.selected=p.avoid.includes(i.value);
  if(save)edit.open=false;
  const items=plan(p),chosen=items.slice(0,3);
  out.append(el('h2','我的练习计划'));
  out.append(el('strong',p.level+' · 每天 '+p.minutes+' 分钟 · '+p.goal));
  if(p.likes.length&&!items.some(i=>i.hit.length))out.append(el('p','暂无匹配主题，以下按难度推荐。'));
  if(!items.length){out.append(el('p','排除的主题过多，请调整计划。'));edit.open=true}
  const more=el('details','');more.className='planMore';
  more.append(el('summary','计划管理'));
  chosen.forEach(({c,hit,count,rate,resume,done},i)=>{
   const a=el('a',(i+1)+'　'+c.title+' ↗');
   a.href='index.html?'+new URLSearchParams({lesson:c.id,start:1,pace:rate,batch:count,mins:p.minutes,goal:p.goal});
   const row=el('div','');row.append(a,el('small',[done?'已完成，可复练':resume?'接着练':c.level,hit.join(' / ')||'按难度搭配',rate+'×', '建议 '+count+' 段'].join(' · ')));out.append(row)
  });
  
  if(chosen.length){
   const start=el('a','开始今天的练习 →');
   start.id='startPlan';start.href=out.querySelector('a').href;out.append(start);
  }
  if(save)try{localStorage.setItem(key,JSON.stringify(p));history.replaceState(null,'',location.pathname+location.hash);window.dispatchEvent(new Event('roomchange'))}catch{out.append(el('p','本次计划仅在当前页面有效。'))}
  const change=el('div','');
  for(const step of [-1,1]){
   const next=levels[levels.indexOf(p.level)+step];if(!next)continue;
   const b=el('button',step<0?'太难了，降一档':'太简单了，升一档');b.type='button';b.onclick=()=>display({...p,level:next},true);change.append(b)
  }
  more.append(change);
  const reset=el('button','清除计划，保留听写记录');reset.type='button';reset.onclick=()=>{try{localStorage.removeItem(key);history.replaceState(null,'',location.pathname);window.dispatchEvent(new Event('roomchange'))}catch{}form.reset();display(null,false);location.hash='home'};more.append(reset);out.append(more)
 }
 form.onsubmit=e=>{e.preventDefault();const v=new FormData(form);display({level:v.get('level'),minutes:+v.get('minutes'),goal:v.get('goal'),likes:v.getAll('like'),avoid:v.getAll('avoid')},true);window.dispatchEvent(new Event('roomchange'))};
 window.Room.applyPlan=p=>display(p,true);
 const p=read();display(p,!!p&&new URLSearchParams(location.search).has('level'));
})();
