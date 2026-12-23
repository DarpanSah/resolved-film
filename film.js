'use strict';
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const clamp=x=>Math.max(0,Math.min(1,x));
function options(group,select){
 const buttons=all(group+' button');
 buttons.forEach((b,i)=>b.onclick=()=>{
  buttons.forEach(el=>el.setAttribute('aria-pressed',el===b));
  select(i);
 });
}
options('.topics',i=>all('.notes>*').forEach((el,n)=>el.hidden=i!==n));
const statusLine=$('#status');
fetch('timings.json',{cache:'no-store'}).then(r=>r.json()).then(init).catch(e=>{
 statusLine.textContent='Open this page through a local web server to load timings.json.';
 console.error(e);
});
async function init(data){
 const {frames,audio,card,montage,phone}=data;
 const duration=frames.at(-1).end;
 const stage=$('#stage'), scene=$('#scene'), progress=$('#progress'),player=$('#player');
 let t=0, playing=false, muted=false,ready=false,clock=0,raf,active=0,variant='social',caption='';
 const clockText=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0');
 progress.max=duration;
 const end=()=>'<div class="card"><strong>'+data.headline+'</strong><p>'+(variant==='social'?icon('wa'):'')+data[variant]+'</p>'+$('.brand').outerHTML+'</div>';
 const notification='<div class="lock">'+phone.time+'<div class="notice"><div class="sender">'+icon('wa')+'<b>RedEye Air</b><i>now</i></div><b>'+phone.message[0]+'</b><br>'+phone.message.slice(1).join('<br>')+'</div></div>';
 const pictures=f=>f.images.map(src=>'<img draggable="false" src="'+src+'" alt="">').join('');
 function shot(f){
  if(f.id===8)return end();
  if(f.id===7)return '<div class="montage">'+pictures(f)+'</div>';
  return '<div class="layer">'+pictures(f)+(f.id===6?notification:'')+'</div>';
 }
 const soundIcon='<svg viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 8v4m4-8v12m4-15v18m4-14v10m4-7v4"/></svg>';
 frames.forEach(f=>{
  const row=document.createElement('article');
  const dialogue=f.sound.includes('HE:');
  const sound=f.sound.replace(/(S?HE:)/g,'<b>$1</b>').replace(' SHE:', ' SHE:').replace(/ (?=<b>)/g,'<br>');
  row.innerHTML='<button class="still" aria-label="Play from frame '+f.id+'">'+shot(f)+'</button><div><div class="meta">0'+f.id+' &nbsp; / &nbsp; '+f.start.toFixed(1)+' to '+f.end.toFixed(1)+' s</div><h3>'+f.shot+'</h3><p>'+f.action+'</p><div class="track">'+soundIcon+'<div class="'+(dialogue?'dialogue':'')+'">'+sound+'</div></div></div>';
  row.querySelector('button').onclick=()=>{seek(f.start);start();focusFilm()};
  $('#frames').append(row);
 });
 function focusFilm(){player.scrollIntoView({block:'center',behavior:'instant'})}
 options('.switch',i=>{
  variant=i?'internal':'social';
  $('.still .card').outerHTML=end();
  if(active===8){active=0;draw()}
 });
 function draw(){
  const f=frames.find(x=>t<x.end)||frames.at(-1);
  const p=clamp((t-f.start)/(f.end-f.start));
  if(active!==f.id){
   active=f.id;scene.innerHTML=shot(f);
  }
  const layer=scene.querySelector('.layer');
  if(layer){
   if(active===5){
    layer.style.transformOrigin='70% 81%';
    layer.style.transform='translate('+(-14*p)+'%,'+(-19*p)+'%) scale('+(1+.78*p)+')';
   }else if(active!==2&&active!==3){
    layer.style.transform='scale('+(1+.024*p)+')';
   }
  }else if(active===7){
   [...scene.querySelectorAll('img')].forEach((img,i)=>{
    img.style.opacity=1-clamp((t-montage.fadeStarts[i])/montage.fadeDuration);
    img.classList.toggle('solo',i===3&&t>=montage.airportFull);
   });
  }else scene.firstChild.style.opacity=clamp((t-f.start-card.black)/card.fade);
  const next=audio.find(c=>c.subtitle&&t>=c.start&&t<c.end)?.subtitle||'';
  if(next!==caption){caption=next;$('#subtitle').innerHTML=caption?'<span>'+caption+'</span>':''}
  progress.value=t;progress.style.setProperty('--pct',100*t/duration+'%');
  const stamp=clockText(t)+' / '+clockText(duration);
  if($('#time').textContent!==stamp)$('#time').textContent=stamp;
 }

 const ctx=window.AudioContext?new AudioContext():null;
 const tracks=audio.map(c=>({...c}));
 const buffers=ctx?Promise.allSettled(tracks.map(async c=>{
  const r=await fetch(c.file);
  if(!r.ok)return;
  c.buffer=await ctx.decodeAudioData(await r.arrayBuffer());
 })):Promise.resolve();
 let sources=[];
 function sync(){
  sources.forEach(s=>s.stop());sources=[];
  if(!playing||muted||!ctx)return;
  const now=ctx.currentTime;
  for(const c of tracks){
   if(!c.buffer||t>=c.end)continue;
   const offset=Math.max(0,t-c.start);
   if(!c.loop&&offset>=c.buffer.duration)continue;
   const s=ctx.createBufferSource();
   s.buffer=c.buffer;s.loop=c.loop;s.connect(ctx.destination);
   s.start(now+Math.max(0,c.start-t),offset%c.buffer.duration,c.end-Math.max(t,c.start));
   sources.push(s);
  }
 }
 function control(sel,label,id){
  const b=$(sel);b.title=label;b.setAttribute('aria-label',label);b.innerHTML=icon(id);
 }
 function controls(){
  const done=t>=duration;
  control('#toggle',playing?'Pause':done?'Replay':'Play',playing?'pause':done?'replay':'play');
  stage.setAttribute('aria-label',$('#toggle').title+' film');
  $('#big').hidden=playing||t>0;
  control('#sound',muted?'Unmute':'Mute',muted?'silent':'volume');
  statusLine.textContent=ready?(tracks.some(c=>c.buffer)?'':'Silent preview'):'Loading film…';
 }
 function tick(){
  if(!playing)return;
  t=Math.min(duration,(performance.now()-clock)/1000);
  draw();
  if(t>=duration){pause();return}
  raf=requestAnimationFrame(tick);
 }
 function seek(value){
  t=Math.min(duration,Math.max(0,value));clock=performance.now()-1000*t;
  draw();sync(true);controls();
 }
 function pause(){playing=false;cancelAnimationFrame(raf);sync();controls()}
 function start(){
  if(ctx)ctx.resume().catch(()=>{}); if(!ready||playing)return;
  if(t>=duration)seek(0);
  clock=performance.now()-1000*t;playing=true;sync();controls();tick();
 }
 function toggle(){if(playing)pause();else{if(!t)focusFilm();start()}}
 stage.onclick=$('#toggle').onclick=toggle;
 stage.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();toggle()}};
 $('#restart').onclick=()=>{seek(0);start()};
 $('#sound').onclick=()=>{muted=!muted;sync(true);controls()};
 progress.oninput=()=>seek(Number(progress.value));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 $('#full').onclick=async()=>{
  if(document.fullscreenElement)return document.exitFullscreen();
  if(player.requestFullscreen){try{await player.requestFullscreen();return}catch{}}
  player.classList.toggle('large');
 };
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape')player.classList.remove('large');
  if(e.code==='Space'&&e.target===document.body){e.preventDefault();toggle()}
 });
 for(const b of all('.controls button'))b.title=b.getAttribute('aria-label');
 draw();controls();
 const video=$('video');
 video.onloadedmetadata=()=>{video.controls=true;$('#motion p').textContent=$('#motion p').textContent.split(' (')[0]};
 video.preload='metadata';video.src='video/frame-04.mp4';
 await Promise.all(all('.still img').map(img=>img.decode().catch(()=>{})));
 await buffers;ready=true;controls();
}