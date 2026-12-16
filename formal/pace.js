window.bindPace=function(select,player,suggestion='1',key='loki.practice.speed'){
 const rates=['0.5','0.75','0.9','1','1.25','1.5','1.75','2'];
 select.replaceChildren(...rates.map(v=>new Option(v+'×',v)));
 const read=()=>{try{return localStorage.getItem(key)}catch{}};
 function apply(){
  const rate=Number(select.value);
  player.defaultPlaybackRate=rate;
  player.playbackRate=rate;
  player.preservesPitch=true;
 }
 function sync(){
  const value=read();
  select.value=rates.includes(value)?value:rates.includes(suggestion)?suggestion:'1';
  apply();
 }
 select.onchange=()=>{apply();try{localStorage.setItem(key,select.value)}catch{}};
 player.addEventListener('loadedmetadata',apply);
 player.addEventListener('play',apply);
 window.addEventListener('pageshow',sync);
 sync();
 return sync;
};
