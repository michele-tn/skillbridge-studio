import fx from './assets/taste/effects/fx.js';
import * as momentLib from './assets/taste/moments/lib.js';
import wordHighlight from './assets/taste/moments/word-highlight/moment.js';
import liquidType from './assets/taste/moments/liquid-type/moment.js';

fx.config.maxLive=1;
fx.config.maxDpr=1.25;
const host=document.querySelector('#shader-host');
const status=document.querySelector('#effect-status');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const phone=matchMedia('(max-width: 639px)');
let controller=null;
let generation=0;
let momentControllers=[];
let effectVisible=false;
const momentRoots=[document.querySelector('#statement'),document.querySelector('.download-title')];
const originals=momentRoots.map(root=>root.innerHTML);
const state=()=>window.studioPreview||{effect:'gradient-mesh',accent:'#185cdb',pace:40,paused:false};
const shouldPause=()=>window.studioMotionPaused||state().paused||reduced.matches||phone.matches||state().pace===0;
function report(){
  if(!controller)return;
  const info=controller.info;
  const text=info?.fallback?'Original module · static fallback':info?.webgl?`Original Taste shader · ${shouldPause()?'still':'live'} preview`:'Original module ready';
  status.textContent=text;host.dataset.previewMode=info?.fallback?'fallback':shouldPause()?'still':'live';
}
function speed(effect){
  const spec=effect.params.speed;
  if(!spec)return {};
  const pace=state().pace;
  return {speed:pace===0?0:Math.min(spec.max,Math.max(spec.min,spec.default*(.4+pace/35)))};
}
function pauseState(){if(controller){shouldPause()?controller.pause():controller.resume();report();}}
async function render(){
  const token=++generation;
  controller?.destroy();controller=null;
  try{
    const effect=await fx.load(state().effect);
    if(token!==generation)return;
    const next=await fx.mount(host,effect,{palette:{bg:'#eef8ff',surface:'#dcecff',ink:'#152c49',muted:'#4e647e',accent:state().accent,'accent-ink':'#ffffff'},params:speed(effect),seed:29});
    if(token!==generation){next.destroy();return;}
    controller=next;pauseState();
    document.documentElement.dataset.activeTasteEffect=state().effect;
    setTimeout(report,600);
    setTimeout(report,1600);
  }catch(error){status.textContent='Static preview · this effect could not start.';host.dataset.previewMode='fallback';console.warn('Taste preview unavailable:',error.message);}
}
function mountMoments(){
  momentControllers.forEach(api=>api.destroy?.());
  momentRoots.forEach((root,index)=>{root.innerHTML=originals[index];root.removeAttribute('aria-label');root.removeAttribute('data-moment-mounted');});
  const paused=window.studioMotionPaused||reduced.matches;
  const wordLib={...momentLib,reduced:()=>paused};
  const typeLib={...momentLib,reduced:()=>paused||momentLib.phone()};
  momentControllers=[wordHighlight(momentRoots[0],{},wordLib)||{},liquidType(momentRoots[1],{strength:.65},typeLib)||{}];
  momentRoots.forEach(root=>root.dataset.momentMounted='1');
}
addEventListener('studio:effect',render);
addEventListener('studio:color',()=>{controller?.setPalette({accent:state().accent});report();});
addEventListener('studio:pace',()=>{if(controller)controller.set(speed(controller.effect));pauseState();});
addEventListener('studio:preview-pause',pauseState);
addEventListener('studio:motion',()=>{pauseState();mountMoments();});
reduced.addEventListener('change',()=>{pauseState();mountMoments();});
phone.addEventListener('change',()=>{pauseState();mountMoments();});
const observer=new IntersectionObserver(entries=>{effectVisible=entries[0].isIntersecting;if(effectVisible)setTimeout(report,800);},{threshold:.1});
observer.observe(host);
addEventListener('pagehide',()=>{controller?.destroy();momentControllers.forEach(api=>api.destroy?.());observer.disconnect();});
mountMoments();render();
document.documentElement.dataset.tasteReady='true';
