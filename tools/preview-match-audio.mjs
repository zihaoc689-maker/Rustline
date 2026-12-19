// Stand-alone, offline A/B listening page using the very same PCM as the game.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const source=new URL('../assets/audio/',import.meta.url);
const catalog=JSON.parse(readFileSync(new URL('manifest.json',source),'utf8'));
const cues=[
 ['menu','开局','部署出发','电台接通，军鼓和短号接力上行。','#f1c276'],
 ['victory','胜利','凯旋号角','明亮的大调铜管，鼓点推向最后的长音。','#8cdeba'],
 ['defeat','失败','撤离战场','低沉的号声逐级下行，弦乐与鼓声渐远。','#ef9e88'],
 ['ceasefire','中性','无线电收线','平局或全程未选边时，尾音落在空五度。','#93bcdc']
];
const play='<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M5 2 18 10 5 18Z" class="play"/><path d="M4 3h4v14H4zm8 0h4v14h-4z" class="pause"/></svg>';
function wave(bytes){
 const n=(bytes.length-44)/2,bars=[];
 for(let i=0;i<126;i++){
  let amp=0,count=0;
  for(let j=Math.floor(n*i/126);j<Math.floor(n*(i+1)/126);j++){
   const sample=bytes.readInt16LE(44+j*2)/32768;
   amp+=sample*sample;count++;
  }
  const h=Math.min(29,Math.max(1,Math.round(56*Math.sqrt(amp/count)**.72)));
  bars.push('M'+(4*i+1)+','+(30-h)+'v'+2*h);
 }
 return '<svg viewBox="0 0 504 60" preserveAspectRatio="none" aria-hidden="true"><path d="'+bars.join('')+'" stroke="currentColor" stroke-width="2.4"/></svg>';
}
const cards=cues.map(([key,kind,title,desc,color],index)=>{
 const item=catalog.assets[key],bytes=readFileSync(new URL(item.file,source));
 if(createHash('sha256').update(bytes).digest('hex')!==item.sha256)throw Error('Invalid cue '+key);
 const bars=wave(bytes);
 return `<article style="--color:${color}" data-kind="${kind}">
  <button type="button" class="toggle" aria-label="播放${kind}音效">${play}</button>
  <div class="cue"><small>0${index+1}　${kind}</small><h2>${title}</h2><p>${desc}</p></div>
  <div class="wave">${bars}<div class="filled">${bars}</div><input type="range" min="0" max="1000" value="0" aria-label="${kind}试听进度"></div>
  <div class="times"><output>0.00</output><span>${item.duration.toFixed(2)} s</span></div>
  <audio preload="metadata" src="data:audio/wav;base64,${bytes.toString('base64')}"></audio>
 </article>`;
}).join('\n');
const html=`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>铁锈前线 · 战场音效试听</title>
<style>
*{box-sizing:border-box}body{background:#0d161f;color:#e9edea;margin:0;font:15px/1.5 "Microsoft YaHei UI",system-ui,sans-serif;min-height:100vh;display:grid;place-items:center}
main{width:min(980px,94vw);padding:clamp(15px,5vh,60px) 0}
header{display:flex;justify-content:space-between;align-items:end;gap:12px;padding-bottom:24px;border-bottom:1px solid #334854}
mark{background:none;color:#fac378;font:700 12px/1.5 Consolas,monospace;letter-spacing:3px}
mark:before{content:"";display:inline-block;width:6px;height:12px;background:currentColor;box-shadow:10px 0,20px 0;transform:skewX(-18deg);margin:0 32px 0 2px;vertical-align:-1px}
h1{font-size:clamp(24px,3.8vw,36px);letter-spacing:.06em;color:#fff1d7;margin:6px 0 0}
h2{font-size:18px;letter-spacing:.08em;margin:3px 0}p{margin:0;font-size:13px;color:#a6bbc7}
article{background:linear-gradient(105deg,#1a2b39,#142431);display:grid;grid-template-columns:54px minmax(270px,30%) 1fr 58px;gap:24px;align-items:center;padding:19px 26px;margin-top:12px;border:1px solid #344a59;border-left:3px solid var(--color);border-radius:4px}
article[data-state=playing]{background:#1d3343;border-color:var(--color)}
small{color:var(--color);font:700 12px Consolas,monospace;letter-spacing:.14em}
button{cursor:pointer;color:var(--color);background:#13212b;border:1px solid currentColor;display:grid;place-items:center;width:48px;height:48px;border-radius:50%}
button:hover,[data-state=playing] button{background:var(--color);color:#10202b}
button:focus-visible,.wave:focus-within{outline:2px solid #fff;outline-offset:5px}
.pause,[data-state=playing] .play{display:none}[data-state=playing] .pause{display:block}
.wave{position:relative;color:#506c7c;height:60px}.wave>*,.wave svg{position:absolute;inset:0;width:100%;height:100%;margin:0}
.wave input{opacity:0;cursor:pointer}.filled{color:var(--color);clip-path:inset(0 var(--right,100%) 0 0)}
.times{text-align:right;font:14px/1.7 Consolas,monospace;color:#92adbb}
output{display:block;color:var(--color);font-size:16px}
label{display:flex;align-items:center;gap:12px;color:#e1dccb;font-size:13px;white-space:nowrap}
#level{width:110px;cursor:pointer;accent-color:#ebbd78}
footer{display:flex;gap:16px;justify-content:space-between;flex-wrap:wrap;margin-top:20px;color:#94aebb;font-size:12px}
footer span{color:#c9d7de;font-family:Consolas,monospace}
@media(max-width:760px){
 header{align-items:start;flex-direction:column;padding-bottom:12px}
 article{padding:13px 16px;grid-template-columns:44px 1fr 48px;gap:6px 14px}
 button{width:42px;height:42px}.wave{grid-row:2;grid-column:1/-1;height:44px}
 h2{margin:0;font-size:16px}.times{font-size:12px}p{font-size:12px}
}
</style></head><body><main>
<header><div><mark>RUSTLINE　/　2.93</mark><h1>战场音效试听</h1></div>
<label>试听音量<input id="level" type="range" min="0" max="100" value="65"><span id="pct">65%</span></label></header>
${cards}
<footer><p>按 1–4 选择音效，点击波形可跳转。试听音量独立于游戏设置。</p><span>PCM　44.1 kHz　16 bit</span></footer></main>
<script>
const rows=Array.from(document.querySelectorAll('article')),volume=document.getElementById('level');
function mix(){document.getElementById('pct').textContent=volume.value+'%';for(const a of document.querySelectorAll('audio'))a.volume=volume.value/100}
volume.oninput=mix;mix();
for(const row of rows){
 const audio=row.querySelector('audio'),btn=row.querySelector('button'),seek=row.querySelector('.wave input'),output=row.querySelector('output');
 const state=()=>{
  row.dataset.state=audio.paused?'paused':'playing';
  btn.setAttribute('aria-label',(audio.paused?'播放':'暂停')+row.dataset.kind+'音效');
 };
 const show=()=>{
  const pct=audio.duration?audio.currentTime/audio.duration:0;
  seek.value=Math.round(pct*1000);
  output.textContent=audio.currentTime.toFixed(2);
  row.style.setProperty('--right',(100-pct*100)+'%');
 };
 const frame=()=>{show();if(!audio.paused)requestAnimationFrame(frame)};
 audio.onplay=()=>{state();frame()};audio.onpause=()=>{state();show()};
 audio.onended=()=>{state();show()};
 btn.onclick=()=>{
  if(!audio.paused){audio.pause();return}
  for(const other of rows)if(other!==row){const previous=other.querySelector('audio');previous.pause();previous.currentTime=0}
  if(audio.ended)audio.currentTime=0;
  audio.play().catch(()=>{output.textContent='重试';state()});
 };
 audio.onseeked=show;
 seek.oninput=()=>{if(audio.duration){audio.currentTime=audio.duration*seek.value/1000;show()}};
}
window.addEventListener('keydown',e=>{if(!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&/^[1-4]$/.test(e.key))rows[Number(e.key)-1].querySelector('button').click()});
</script></body></html>`;
const directory=new URL('../../output/',import.meta.url);
mkdirSync(directory,{recursive:true});
writeFileSync(new URL('铁锈前线_v2.93_战场音效试听.html',directory),html);

