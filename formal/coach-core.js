'use strict';
(function(root){
function candidateLinks(t){const words=t.match(/[A-Za-z]+(?:['’][A-Za-z]+)?/g)||[];const out=[];for(let i=0;i<words.length-1;i++){const a=words[i],b=words[i+1];if(/[bcdfghjklmnpqrstvwxyz]$/i.test(a)&&/^[aeiou]/i.test(b)&&!/[wy]$/i.test(a))out.push(a+'‿'+b)}return out}
function samples(buffer,start=0,end=buffer.duration){const rate=buffer.sampleRate,a=Math.max(0,Math.floor(start*rate)),b=Math.min(buffer.length,Math.ceil(end*rate));const mono=new Float32Array(Math.max(0,b-a));for(let ch=0;ch<buffer.numberOfChannels;ch++){const data=buffer.getChannelData(ch);for(let i=a;i<b;i++)mono[i-a]+=data[i]/buffer.numberOfChannels}return {data:mono,rate,duration:mono.length/rate}}
function pauses(a){if(!a?.data.length)return [];const width=Math.max(1,Math.round(a.rate*.025)),rms=[];for(let i=0;i<a.data.length;i+=width){let sq=0,n=Math.min(width,a.data.length-i);for(let j=0;j<n;j++)sq+=a.data[i+j]**2;rms.push(Math.sqrt(sq/n))}const top=Math.max(...rms);if(top<.0001)return [];const threshold=top*.055;let first=rms.findIndex(x=>x>threshold),last=rms.findLastIndex(x=>x>threshold),out=[];for(let i=first+1;i<last;){if(rms[i]>threshold){i++;continue}const start=i;while(i<last&&rms[i]<=threshold)i++;if((i-start)*width/a.rate>=.20)out.push([start*width/a.rate,i*width/a.rate])}return out}

const api={candidateLinks,samples,pauses};
if(typeof module!=='undefined')module.exports=api;else root.CoachCore=api;
})(typeof window==='undefined'?globalThis:window);
