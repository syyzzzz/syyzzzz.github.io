import {demo,prompt as briefPrompt,validateVocal,parseReply,subtitles,breath,delivery} from './vocal.mjs';
const $=id=>document.getElementById(id),audio=$('sound'),seek=$('seek'),tell=s=>$('status').textContent=s;
let plan=structuredClone(demo),run=false,frame,previous,position=0,selected=-1,src,ready=false;
function element(parent,type,text=''){
 const n=document.createElement(type);n.textContent=text;parent.append(n);return n
}
function refresh(){
 const i=plan.phrases.findLastIndex(x=>x.time<=position);
 seek.value=position;
 $('time').textContent=position.toFixed(1)+' / '+plan.duration+'s';
 if(i===selected)return;
 selected=i;const p=plan.phrases[i];$('current').replaceChildren();
 element($('current'),'strong',p.delivery+' · '+p.energy+'/5'+(p.breath==='none'?'':' · breathe '+p.breath));
 element($('current'),'div',p.note);
 Array.from($('bars').children).forEach((b,k)=>b.classList.toggle('hot',i===k));
 Array.from($('sheet').children).forEach((b,k)=>b.classList.toggle('active',i===k));
}
function stop(){run=false;cancelAnimationFrame(frame);audio.pause();$('play').textContent='▶ Rehearse'}
function jump(t){position=Math.min(t,plan.duration);if(ready)audio.currentTime=Math.min(position,audio.duration);refresh()}
function step(t){
 if(!run)return;
 position=Math.min(plan.duration,ready?audio.currentTime:position+Math.max(0,t-previous)/1000);previous=t;refresh();
 if(position>=plan.duration||ready&&audio.ended)stop();else frame=requestAnimationFrame(step)
}
$('play').onclick=async()=>{
 if(run)return stop();
 if(!check())return;
 if(position>=plan.duration||ready&&position>=audio.duration)jump(0);
 run=true;$('play').textContent='Ⅱ Pause';
 if(ready)try{await audio.play()}catch{stop();tell('Playback unavailable. Try a different file.');return}
 previous=performance.now();step(previous)
};
seek.oninput=()=>jump(+seek.value);
$('audio').onchange=e=>{
 stop();ready=false;if(src)URL.revokeObjectURL(src);const f=e.target.files[0];audio.removeAttribute('src');audio.load();
 if(!f){$('audioStatus').textContent='Silent preview';return}
 $('audioStatus').textContent='Loading local file…';
 audio.onloadedmetadata=()=>{
 if(!Number.isFinite(audio.duration)||audio.duration<2||audio.duration>7200){$('audioStatus').textContent='Use 2–7200 seconds of audio. Preview is silent.';return}
 ready=true;const duration=Math.floor(audio.duration*1000)/1000;
 $('seconds').value=duration;updatePrompt();jump(0);
 $('audioStatus').textContent='Audio · '+duration+'s. Rehearsal stops at the shorter duration. Generate a new plan to match your file.'
 };
 audio.onerror=()=>{ready=false;$('audioStatus').textContent='Cannot play this format. Try WAV or MP3.'};
 audio.src=src=URL.createObjectURL(f)
};
function bars(){
 $('bars').replaceChildren();seek.max=plan.duration;
 plan.phrases.forEach((p,i)=>{
 const btn=element($('bars'),'button');btn.style.flex=(plan.phrases[i+1]?.time??plan.duration)-p.time+' 1 0';btn.style.height=p.energy*20+'%';
 btn.title=p.time+'s · '+p.delivery;btn.ariaLabel=btn.title;btn.onclick=()=>jump(p.time)
 });selected=-1;refresh()
}
function check(){
 try{
 const phrases=Array.from($('sheet').children,row=>Object.fromEntries(Array.from(row.querySelectorAll('select,input,textarea'),f=>[f.name,['energy','time'].includes(f.name)?(f.value===''?NaN:Number(f.value)):f.value])));
 plan=validateVocal({duration:plan.duration,phrases});tell('');bars();return true;
 }catch(e){tell(e.message);return false}
}
function render(data,source){
 stop();plan=structuredClone(data);$('source').textContent=source;$('seconds').value=plan.duration;updatePrompt();
 $('sheet').replaceChildren();
 plan.phrases.forEach((p,i)=>{
 const row=element($('sheet'),'div');
 for(const [key,label,choices] of [['time','Start (s)'],['delivery','Delivery',delivery],['energy','Energy',[1,2,3,4,5]],['breath','Breath',breath],['note','Direction']]){
 const field=element(row,'label',label),f=element(field,choices?'select':key==='note'?'textarea':'input');
 if(choices)for(const s of choices)f.add(new Option(s,s));
 if(key==='time'){f.type='number';f.step='any';f.readOnly=!i}
 if(key==='note')f.maxLength=100;
 f.name=key;f.value=p[key];f.oninput=()=>{stop();$('source').textContent='EDITED TAKE';check()}
 }
 });position=0;bars();jump(0);tell('')
}
function updatePrompt(){
 try{$('prompt').value=briefPrompt($('brief').value,+$('seconds').value)}
 catch(e){$('prompt').value='';tell(e.message)}
}
$('brief').oninput=$('seconds').oninput=updatePrompt;
$('copy').onclick=async()=>{
 updatePrompt();if(!$('prompt').value)return;
 try{await navigator.clipboard.writeText($('prompt').value);$('copy').textContent='Copied ✓';setTimeout(()=>$('copy').textContent='1  Copy prompt',2000)}
 catch{$('manual').open=true;$('prompt').select();tell('Copy the selected text, then paste it in Grok.')}
};
function load(text,seconds){
 try{render(parseReply(text,seconds),'IMPORTED TAKE');$('take').scrollIntoView({block:'center'})}catch(e){tell(e.message)}
}
$('apply').onclick=()=>load($('reply').value,+$('seconds').value);
$('import').onchange=async e=>{const f=e.target.files[0];if(f){if(f.size>100000)return tell('Choose a JSON file under 100 KB.');load(await f.text());e.target.value=''}};
function save(type){
 if(!check())return;
 const a=document.createElement('a');a.download='vocal-take.'+type;a.href=URL.createObjectURL(new Blob([type==='srt'?subtitles(plan):JSON.stringify(plan,null,2)],{type:type==='srt'?'text/plain':'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
$('json').onclick=()=>save('json');$('srt').onclick=()=>save('srt');
$('reset').onclick=()=>{if($('source').textContent!=='HAND-WRITTEN EXAMPLE'&&!confirm('Replace this take with the example?'))return;render(demo,'HAND-WRITTEN EXAMPLE')};
render(demo,'HAND-WRITTEN EXAMPLE');
export function useTake(data){render(validateVocal(data),'LOCAL PLAN')}
export {stop as stopRehearsal}
