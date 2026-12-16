/* Shared calendar for optional whole-lesson reviews, in local dates. */
window.Recall={
 ready:s=>!!s?.rows?.length&&s.rows.every(x=>x.accepted===true),
 due(s){
  if(!this.ready(s))return '';
  const last=[s.lastListen,...s.rows.map(x=>x.acceptedOn)].filter(Boolean).sort().pop();
  const d=last?new Date(last+'T12:00:00'):new Date(s.touched||0);
  d.setDate(d.getDate()+[1,3,7,14,30][Math.min(4,s.listenRound||0)]);
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 }
};
