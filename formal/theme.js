(()=>{
 const themes={press:'朱印',night:'夜航',deck:'银橙'},root=document.documentElement,key='loki.room.theme',base=document.currentScript.src;
 let mode=new URLSearchParams(location.search).get('theme');
 try{mode=mode||localStorage.getItem(key)}catch{}
 if(!Object.hasOwn(themes,mode))mode='press';
 root.dataset.theme=mode;
 function paint(next){
  mode=next;root.dataset.theme=mode;
  const img=document.querySelector('#tape img');
  if(img)img.src=new URL('tape-'+mode+'.svg',base).href;
  const picker=document.getElementById('roomTheme');
  if(picker)picker.value=mode;
  try{localStorage.setItem(key,mode)}catch{}
  dispatchEvent(new Event('roomtheme'));
 }
 document.addEventListener('DOMContentLoaded',()=>{
  const anchor=document.querySelector('header .brand');
  const label=document.createElement('label');label.className='themePick';
  const select=document.createElement('select');select.id='roomTheme';select.setAttribute('aria-label','切换练习室主题');
  for(const [k,v] of Object.entries(themes))select.add(new Option(v,k));
  label.append(select);anchor.after(label);
  select.onchange=()=>{paint(select.value);try{const u=new URL(location.href);u.searchParams.set('theme',mode);history.replaceState(history.state,'',u)}catch{}};
  paint(mode);
  document.addEventListener('click',e=>{
   const a=e.target.closest('a[href]');if(!a||a.getAttribute('href').startsWith('#'))return;
   const u=new URL(a.href);
   if((location.protocol==='file:'||location.search.includes('theme='))&&u.origin===location.origin&&/\/(index|library)\.html$/.test(u.pathname)){u.searchParams.set('theme',mode);a.href=u.href}
  },true);
 });
 window.addEventListener('storage',e=>{if(e.key===key&&Object.hasOwn(themes,e.newValue))paint(e.newValue)});
})();
