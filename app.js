'use strict';
const album=document.querySelector('#album'),track=document.querySelector('#track'),sheets=[...document.querySelectorAll('.sheet')],pages=sheets.map(s=>s.querySelector('.page')),prev=document.querySelector('#prev'),next=document.querySelector('#next'),dots=[...document.querySelectorAll('#dots button')],announcement=document.querySelector('#announcement'),gesture=document.querySelector('#gesture');
const last=sheets.length-1,reduced=window.matchMedia('(prefers-reduced-motion: reduce)'),clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const TURN_MS=2800, PANELS=24;
let index=0,drag=null,turn=null,locked=false,wheelBlocked=false,wheelTimer,raf=0;

function reset(){
  sheets.forEach((s,i)=>{
    s.style.transition='none';s.style.transform='rotateY(0deg)';
    s.style.zIndex=i===index?'2':'0';s.classList.toggle('visible',i===index);
    s.classList.toggle('current',i===index);s.classList.remove('flipping','curl-hidden');
    pages[i].classList.toggle('active',i===index);
    pages[i].setAttribute('aria-hidden',String(i!==index));pages[i].inert=i!==index;
  });
  dots.forEach((d,i)=>i===index?d.setAttribute('aria-current','true'):d.removeAttribute('aria-current'));
  prev.disabled=index===0;next.disabled=index===last;
  announcement.textContent='Página '+(index+1)+' de '+sheets.length;
  gesture.textContent=index===0?'Arraste para a esquerda para virar a página':index===last?'Arraste para a direita para voltar':'Arraste para virar a página';
}

function prepare(target){
  const forward=target>index,leaf=sheets[forward?index:target],under=sheets[forward?target:index];
  const w=album.clientWidth,h=album.clientHeight,step=w/PANELS;
  sheets.forEach(s=>s.classList.remove('current'));
  under.classList.add('visible');under.style.zIndex='1';
  leaf.classList.add('visible','curl-hidden');
  const layer=document.createElement('div');layer.className='curl-layer';layer.setAttribute('aria-hidden','true');layer.inert=true;
  const shadow=document.createElement('div');shadow.className='curl-shadow';under.append(shadow);
  const panels=[];
  for(let i=0;i<PANELS;i++){
    const strip=document.createElement('div');strip.className='curl-strip';strip.style.width=(step+0.8)+'px';
    const front=document.createElement('div');front.className='curl-front';
    const clone=pages[forward?index:target].cloneNode(true);clone.removeAttribute('aria-hidden');clone.inert=true;clone.style.width=w+'px';clone.style.height=h+'px';clone.style.left=(-i*step)+'px';clone.style.right='auto';
    const light=document.createElement('div');light.className='curl-light';front.append(clone,light);
    const back=document.createElement('div');back.className='curl-back';const backside=document.createElement('div');backside.className='curl-back-light';back.append(backside);
    strip.append(front,back);layer.append(strip);panels.push({strip,light,backside});
  }
  track.append(layer);
  turn={target,forward,leaf,under,layer,shadow,panels,w,step,p:0,desired:0};
  draw(0);
}
function draw(progress){
  if(!turn)return;
  const t=turn;t.p=clamp(progress);
  // Modela a folha como uma faixa flexível, curvando primeiro a borda livre.
  const p=t.forward?t.p:1-t.p;
  const base=-Math.PI*Math.pow(p,1.36),bend=Math.min(1.38*Math.sin(Math.PI*p),-base*1.8,(Math.PI+base)*1.8);
  let x=0,z=3;
  for(let i=0;i<t.panels.length;i++){
    const u=(i+.5)/t.panels.length;
    const a=base-bend*(u-.5),angle=a*180/Math.PI;
    const strip=t.panels[i];
    strip.strip.style.transform='translate3d('+x+'px,0,'+z+'px) rotateY('+angle+'deg)';
    const shade=clamp(Math.abs(Math.sin(a))*.22+Math.sin(Math.PI*p)*u*.09,0,.32);
    strip.light.style.opacity=String(shade);
    strip.backside.style.opacity=String(clamp(.08+Math.abs(Math.sin(a))*.25));
    x+=t.step*Math.cos(a);z-=t.step*Math.sin(a);
  }
  t.shadow.style.opacity=String(Math.sin(Math.PI*p)*.38);
  t.shadow.style.width=Math.max(0,Math.min(t.w*.57,75+z*.21))+'px';
}
function dragTick(){
  if(!turn||locked||!drag){raf=0;return}
  const diff=turn.desired-turn.p;
  draw(Math.abs(diff)<.002?turn.desired:turn.p+diff*.13);
  raf=requestAnimationFrame(dragTick);
}
function complete(commit,t){
  if(commit)index=t.target;
  t.layer.remove();t.shadow.remove();turn=null;locked=false;raf=0;reset();
}
function finish(commit){
  if(!turn||locked)return;
  locked=true;cancelAnimationFrame(raf);
  const t=turn,end=commit?1:0,from=t.p,distance=Math.abs(end-from);
  if(reduced.matches){complete(commit,t);return}
  // A página completa leva quase 3 segundos, com aceleração e frenagem graduais.
  const duration=commit?Math.max(1500,TURN_MS*distance):Math.max(650,1400*distance);
  const start=performance.now();
  function animate(now){
    const u=clamp((now-start)/duration);
    const ease=u*u*(3-2*u);
    draw(from+(end-from)*ease);
    if(u<1)raf=requestAnimationFrame(animate);else complete(commit,t);
  }
  raf=requestAnimationFrame(animate);
}
function go(n){
  if(locked||drag||turn)return;n=clamp(n,0,last);if(n===index)return;
  prepare(n);finish(true);
}
album.addEventListener('pointerdown',e=>{
  if(locked||turn||drag||e.button!==0||e.target.closest('button'))return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:performance.now(),dx:0};
  album.setPointerCapture(e.pointerId);
});
album.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  drag.dx=e.clientX-drag.x;
  if(!turn&&Math.abs(drag.dx)>8&&Math.abs(drag.dx)>Math.abs(e.clientY-drag.y)){
    const target=index+(drag.dx<0?1:-1);
    if(target<0||target>last)return;
    if(reduced.matches)return;
    prepare(target);raf=requestAnimationFrame(dragTick);
  }
  if(turn){const signed=turn.forward?-drag.dx:drag.dx;turn.desired=clamp(signed/(album.clientWidth*1.18),0,.85)}
});
album.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const d=drag;drag=null;
  const enough=(signed)=>signed>album.clientWidth*.25||(signed>30&&signed/Math.max(1,performance.now()-d.start)>.28);
  if(turn){const signed=turn.forward?-d.dx:d.dx;finish(enough(signed))}
  else if(reduced.matches&&enough(Math.abs(d.dx)))go(index+(d.dx<0?1:-1));
});
album.addEventListener('pointercancel',()=>{drag=null;if(turn)finish(false)});
window.addEventListener('resize',()=>{if(turn){cancelAnimationFrame(raf);drag=null;complete(false,turn)}});
album.addEventListener('wheel',e=>{e.preventDefault();clearTimeout(wheelTimer);const d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;if(!wheelBlocked&&!locked&&Math.abs(d)>15){wheelBlocked=true;go(index+(d>0?1:-1))}wheelTimer=setTimeout(()=>wheelBlocked=false,TURN_MS)},{passive:false});
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>go(Number(b.dataset.go))));
prev.addEventListener('click',()=>go(index-1));next.addEventListener('click',()=>go(index+1));
document.addEventListener('keydown',e=>{if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','PageDown','PageUp','Home','End'].includes(e.key)){e.preventDefault();go(e.key==='Home'?0:e.key==='End'?last:index+(['ArrowRight','ArrowDown','PageDown'].includes(e.key)?1:-1))}});
reset();
