'use strict';
/* Airline layer: the flight across the header, the sky, cabin windows and the storyboard swipe */
(()=>{
 const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
 const root=document.documentElement, plane=document.querySelector('.flight'), phase=document.querySelector('.flight b');
 const names=[[.02,'Boarding'],[.2,'Take-off'],[.72,'Cruising'],[.965,'Descent'],[2,'Landed. Well rested.']];
 let waiting=false;
 function fly(){
  waiting=false;
  const p=Math.min(1,Math.max(0,scrollY/Math.max(1,root.scrollHeight-innerHeight)));
  root.style.setProperty('--fly',p.toFixed(4));
  const label=names.find(n=>p<n[0])[1];
  if(phase.textContent!==label)phase.textContent=label;
  plane.classList.toggle('late',p>.5);
 }
 const ask=()=>{if(!waiting){waiting=true;requestAnimationFrame(fly)}};
 addEventListener('scroll',ask,{passive:true});addEventListener('resize',ask);fly();

 if(!calm&&'IntersectionObserver' in window){
  const seen=new IntersectionObserver(list=>list.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');seen.unobserve(e.target)}}),{rootMargin:'0px 0px -8% 0px'});
  document.querySelectorAll('main h2,#motion video,#cutdown video,.planrow').forEach(el=>{el.classList.add('rise');seen.observe(el)});
 }

 const track=document.querySelector('#frames'), windows=document.querySelector('.windows'), bar=document.querySelector('#progress');
 const wait=setInterval(()=>{if(track.querySelectorAll('article').length>=8){clearInterval(wait);board()}},60);
 function board(){
  const cards=[...track.querySelectorAll('article')];
  const starts=cards.map(c=>parseFloat(c.querySelector('.meta').textContent.split('/')[1]));
  const panes=cards.map((card,i)=>{
   const b=document.createElement('button');
   b.className='window';b.setAttribute('aria-label','Play from frame '+(i+1));
   const view=document.createElement('span');view.className='view';
   if(i===7)view.innerHTML='<svg class="eye"><use href="#eye"/></svg>';
   else{const pic=document.createElement('span');pic.className='pic';pic.innerHTML=card.querySelector('.still').innerHTML;view.append(pic)}
   b.append(view);b.insertAdjacentHTML('beforeend','<i>0'+(i+1)+'</i>');
   b.onclick=()=>card.querySelector('.still').click();
   windows.append(b);return b;
  });
  let now=-1;
  setInterval(()=>{
   const t=Number(bar.value);let i=0;
   while(i<7&&t>=starts[i+1]-.001)i++;
   if(i===now)return;
   now=i;panes.forEach((b,n)=>{if(n===i)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')});
   if(windows.scrollWidth>windows.clientWidth)windows.scrollTo({left:panes[i].offsetLeft-windows.clientWidth/2+panes[i].offsetWidth/2,behavior:calm?'auto':'smooth'});
  },150);

  /* Choosing an end card takes the film to it, so the change is seen */
  document.querySelectorAll('.switch button').forEach(b=>b.addEventListener('click',()=>setTimeout(()=>{
   if(document.querySelector('#toggle').title==='Pause')document.querySelector('#toggle').click();
   bar.value=29;bar.dispatchEvent(new Event('input'));
   document.querySelector('#player').scrollIntoView({block:'center',behavior:'instant'});
  },0)));

  const prev=document.querySelector('#prev'), next=document.querySelector('#next'), count=document.querySelector('#count');
  const edge=()=>parseFloat(getComputedStyle(track).scrollPaddingLeft)||0;
  const most=()=>track.scrollWidth-track.clientWidth;
  /* Eight stops, one per frame. The first shows the nose as well */
  const stops=()=>cards.map((c,i)=>i?Math.min(most(),c.offsetLeft-edge()):0);
  const at=()=>{const s=stops(),x=track.scrollLeft;return s.reduce((best,v,i)=>Math.abs(v-x)<=Math.abs(s[best]-x)?i:best,0)};
  let want=null,rest;
  const go=n=>{want=Math.max(0,Math.min(7,(want??at())+n));track.scrollTo({left:stops()[want],behavior:calm?'auto':'smooth'})};
  const mark=()=>{
   track.parentElement.style.setProperty('--sx',track.scrollLeft+'px');
   const i=at();prev.disabled=i===0;next.disabled=i===7;count.textContent='0'+(i+1)+' / 08';
   clearTimeout(rest);rest=setTimeout(()=>{want=null},200);
  };
  prev.onclick=()=>go(-1);next.onclick=()=>go(1);
  track.onkeydown=e=>{if(e.target!==track)return;if(e.key==='ArrowRight'){e.preventDefault();go(1)}if(e.key==='ArrowLeft'){e.preventDefault();go(-1)}};
  track.addEventListener('scroll',mark,{passive:true});addEventListener('resize',mark);mark();
 }
})();
