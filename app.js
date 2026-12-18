'use strict';
const album=document.querySelector('#album'),track=document.querySelector('#track'),sheets=[...document.querySelectorAll('.sheet')],pages=sheets.map(s=>s.querySelector('.page')),announcement=document.querySelector('#announcement');
const last=sheets.length-1,reduced=window.matchMedia('(prefers-reduced-motion: reduce)'),clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const TURN_MS=2800, PANELS=24, PERSPECTIVE=4000;
let index=0,drag=null,turn=null,locked=false,wheelBlocked=false,wheelTimer,raf=0;
const soundControl=document.querySelector('#sound-control'),music=document.querySelector('#music'),paperSound=document.querySelector('#paper-sound');
const audioConfig=window.CASAMENTO||{};
let soundEnabled=false,autoPending=audioConfig.musicaAutoplay!==false,playAttempt=0;
music.src=audioConfig.musicaArquivo||'musica.mp3';
music.volume=Number.isFinite(audioConfig.musicaVolume)?clamp(audioConfig.musicaVolume):.30;
paperSound.volume=.25;
function updateSoundControl(){
  // O controle de som não é navegação. Fica visível na capa apenas se
  // a trilha estiver tocando, permitindo desligar o áudio a qualquer momento.
  soundControl.hidden=index===0&&!soundEnabled;
  soundControl.setAttribute('aria-pressed',String(soundEnabled));
  soundControl.setAttribute('aria-label',soundEnabled?'Desativar música e som de papel':'Ativar música e som de papel');
}
async function startSound(){
  const id=++playAttempt;
  try{
    await music.play();
    if(id!==playAttempt)return;
    soundEnabled=true;autoPending=false;updateSoundControl();
  }catch{
    if(id!==playAttempt)return;
    soundEnabled=false;updateSoundControl();
  }
}
function stopSound(){
  ++playAttempt;autoPending=false;soundEnabled=false;
  music.pause();paperSound.pause();updateSoundControl();
}
soundControl.addEventListener('click',()=>{
  if(soundEnabled||!music.paused){stopSound();return}
  autoPending=false;startSound();
});
// Tenta tocar imediatamente. Navegadores que bloqueiam autoplay com áudio
// liberam a nova tentativa no primeiro toque/clique ou tecla do visitante.
if(autoPending){
  startSound();
  const retry=event=>{
    if(autoPending&&!soundEnabled&&event.isTrusted&&!(event.target instanceof Element&&event.target.closest('#sound-control')))startSound();
  };
  document.addEventListener('pointerup',retry,{capture:true});
  document.addEventListener('click',retry,{capture:true});
  document.addEventListener('keydown',retry,{capture:true});
}
function playPaper(){if(soundEnabled){paperSound.currentTime=0;paperSound.play().catch(()=>{});}}

function reset(){
  sheets.forEach((s,i)=>{
    s.style.transition='none';s.style.transform='rotateY(0deg)';
    s.style.zIndex=i===index?'2':'0';s.classList.toggle('visible',i===index);
    s.classList.toggle('current',i===index);s.classList.remove('flipping','curl-hidden');
    pages[i].classList.toggle('active',i===index);
    pages[i].setAttribute('aria-hidden',String(i!==index));pages[i].inert=i!==index;
  });
  announcement.textContent='Página '+(index+1)+' de '+sheets.length;
  updateSoundControl();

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
    const clone=pages[forward?index:target].cloneNode(true);clone.removeAttribute('aria-hidden');clone.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));clone.inert=true;clone.style.width=w+'px';clone.style.height=h+'px';clone.style.left=(-i*step)+'px';clone.style.right='auto';
    const light=document.createElement('div');light.className='curl-light';front.append(clone,light);
    const back=document.createElement('div');back.className='curl-back';const backside=document.createElement('div');backside.className='curl-back-light';back.append(backside);
    strip.append(front,back);layer.append(strip);panels.push({strip,light,backside});
  }
  track.append(layer);
  turn={target,forward,leaf,under,layer,shadow,panels,w,step,p:0,desired:0,vertical:0};
  draw(0);
}
// Modelo geométrico comum ao desenho e ao cálculo do ponto segurado.
function angleAt(phase,u){
  const base=-Math.PI*Math.pow(phase,1.36);
  const bend=Math.min(1.38*Math.sin(Math.PI*phase),-base*1.8,(Math.PI+base)*1.8);
  return base-bend*(u-.5);
}
function projectedX(t,phase,grip){
  let x=0,z=3;
  for(let i=0;i<PANELS;i++){
    const length=clamp(grip-i*t.step,0,t.step);
    if(length<=0)break;
    const a=angleAt(phase,(i+.5)/PANELS);
    x+=length*Math.cos(a);z-=length*Math.sin(a);
  }
  return t.w/2+(x-t.w/2)*PERSPECTIVE/(PERSPECTIVE-z);
}
function buildCurve(t,grip){
  const values=[];let previous=grip;
  for(let i=0;i<=160;i++){
    // Uma sequência monotônica de posições evita inversões perto do início.
    previous=Math.min(previous,projectedX(t,i/160,grip));
    values.push(previous);
  }
  return values;
}
function phaseForX(curve,x){
  if(x>=curve[0]-.25)return 0;
  if(x<=curve[curve.length-1])return 1;
  let lo=0,hi=curve.length-1;
  while(hi-lo>1){const m=(lo+hi)>>1;if(curve[m]>=x)lo=m;else hi=m}
  const span=curve[lo]-curve[hi];
  return (lo+(span>0?(curve[lo]-x)/span:0))/(curve.length-1);
}
function draw(progress){
  if(!turn)return;
  const t=turn;t.p=clamp(progress);
  const p=t.forward?t.p:1-t.p;
  let x=0,z=3;
  for(let i=0;i<t.panels.length;i++){
    const u=(i+.5)/t.panels.length,a=angleAt(p,u),angle=a*180/Math.PI;
    const strip=t.panels[i],y=t.vertical*u*Math.sin(Math.PI*p)*.18;
    strip.strip.style.transform='translate3d('+x+'px,'+y+'px,'+z+'px) rotateY('+angle+'deg)';
    const shade=clamp(Math.abs(Math.sin(a))*.22+Math.sin(Math.PI*p)*u*.09,0,.32);
    strip.light.style.opacity=String(shade);
    strip.backside.style.opacity=String(clamp(.08+Math.abs(Math.sin(a))*.25));
    x+=t.step*Math.cos(a);z-=t.step*Math.sin(a);
  }
  t.shadow.style.opacity=String(Math.sin(Math.PI*p)*.38);
  t.shadow.style.width=Math.max(0,Math.min(t.w*.57,75+z*.21))+'px';
}
// A posição do dedo é aplicada diretamente, sem temporizador, velocidade
// automática ou interpolação. Um dedo imóvel mantém a folha imóvel.
function dragTick(){
  raf=0;
  if(turn&&!locked&&drag)draw(turn.desired);
}
function updateDrag(e){
  if(!drag)return;
  drag.dx=e.clientX-drag.x;drag.dy=e.clientY-drag.y;
  if(!turn&&Math.abs(drag.dx)>3&&Math.abs(drag.dx)>Math.abs(drag.dy)*.75){
    const target=index+(drag.dx<0?1:-1);
    if(target<0||target>last||reduced.matches)return;
    prepare(target);
    const local=clamp(drag.x-album.getBoundingClientRect().left,1,turn.w);
    turn.grip=turn.forward?Math.max(local,turn.w*.10):turn.w;
    turn.curve=buildCurve(turn,turn.grip);
  }
  if(turn){
    const t=turn;
    const travel=t.forward?-drag.dx:drag.dx;
    const desiredX=t.forward?t.grip-Math.max(0,travel):Math.max(0,travel);
    const phase=phaseForX(t.curve,desiredX);
    t.desired=t.forward?phase:1-phase;
    // No limite a folha já toca a lombada; a última parte dobra para fora.
    if(t.forward&&desiredX<0)t.desired=clamp(phase+(-desiredX)/(t.w*.7));
    if(!t.forward&&travel<=0)t.desired=0;
    t.vertical=clamp(drag.dy,-75,75);
    if(!raf)raf=requestAnimationFrame(dragTick);
  }
}
function complete(commit,t){
  if(commit)index=t.target;
  t.layer.remove();t.shadow.remove();turn=null;locked=false;raf=0;reset();
}
function finish(commit){
  if(!turn||locked)return;
  locked=true;cancelAnimationFrame(raf);if(commit)playPaper();
  const t=turn,end=commit?1:0,from=t.p,distance=Math.abs(end-from);
  if(reduced.matches){complete(commit,t);return}
  // A página completa leva quase 3 segundos, com aceleração e frenagem graduais.
  const duration=commit?Math.max(500,(t.manual?1500:TURN_MS)*distance):Math.max(350,1000*distance);
  const start=performance.now(),vertical=t.vertical;
  function animate(now){
    const u=clamp((now-start)/duration);
    const ease=u*u*(3-2*u);
    t.vertical=vertical*(1-ease);draw(from+(end-from)*ease);
    if(u<1)raf=requestAnimationFrame(animate);else complete(commit,t);
  }
  raf=requestAnimationFrame(animate);
}
function go(n){
  if(locked||drag||turn)return;n=clamp(n,0,last);if(n===index)return;
  prepare(n);finish(true);
}
album.addEventListener('pointerdown',e=>{
  if(locked||turn||drag||e.button!==0||!e.isPrimary||e.target.closest('button,a,input,select,textarea'))return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};
  album.setPointerCapture(e.pointerId);
});
album.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  updateDrag(e);
});
album.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  updateDrag(e);const d=drag;
  if(turn){
    cancelAnimationFrame(raf);raf=0;draw(turn.desired);turn.manual=true;
    const signed=turn.forward?-d.dx:d.dx;
    const limit=Math.min(album.clientWidth*.28,turn.forward?turn.grip*.48:album.clientWidth*.28);
    drag=null;finish(signed>=limit);
  }else{
    drag=null;if(reduced.matches&&Math.abs(d.dx)>=album.clientWidth*.28)go(index+(d.dx<0?1:-1));
  }
});
album.addEventListener('pointercancel',()=>{drag=null;if(turn)finish(false)});
window.addEventListener('resize',()=>{if(turn){cancelAnimationFrame(raf);drag=null;complete(false,turn)}});
album.addEventListener('wheel',e=>{e.preventDefault();clearTimeout(wheelTimer);const d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;if(!wheelBlocked&&!locked&&Math.abs(d)>15){wheelBlocked=true;go(index+(d>0?1:-1))}wheelTimer=setTimeout(()=>wheelBlocked=false,TURN_MS)},{passive:false});
document.addEventListener('keydown',e=>{if(e.target.closest('button,a,input,select,textarea'))return;if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','PageDown','PageUp','Home','End'].includes(e.key)){e.preventDefault();go(e.key==='Home'?0:e.key==='End'?last:index+(['ArrowRight','ArrowDown','PageDown'].includes(e.key)?1:-1))}});
reset();
