(()=>{'use strict';
const script=document.currentScript,base=new URL('.',script.src),selector=':is(.studio-portfolio-item,.ap-card)[data-project-id="page-'+script.dataset.expo67Page+'"]',mounted=new Map();
const style=document.createElement('style');style.textContent='.studio-detail-media>.expo67-tile{inset:0!important;width:100%!important;height:100%!important}';document.head.append(style);
function mount(){
 for(const [item,state] of mounted)if(!item.isConnected){state.observer.disconnect();clearTimeout(state.timer);mounted.delete(item);}
 for(const item of document.querySelectorAll(selector)){
  if(mounted.has(item))continue;const link=item.querySelector('.studio-portfolio-link,.ap-card-link');if(!link)continue;
  const label=document.createElement('span');label.textContent='Preparing Expo ’67…';label.setAttribute('aria-hidden','true');label.style.cssText='position:absolute;top:78px;left:14px;right:14px;text-align:center;color:#aaa;font:12px Arial;pointer-events:none';link.prepend(label);
  const state={frame:null,inView:false,hovered:false,observer:null,timer:null,ready:false,label};
  state.notify=()=>{const visible=state.inView&&!item.inert;if(visible&&!state.frame){const frame=document.createElement('iframe');state.frame=frame;frame.className='expo67-tile';frame.src=new URL('scene/index.html?tile=1&v=1.0.8',base).href;frame.title='Expo ’67 completed geodesic dome';frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');frame.style.cssText='position:absolute;left:14px;top:10px;width:calc(100% - 28px);height:164px;border:0;pointer-events:none;background:#030405;visibility:hidden';(item.querySelector('.ap-detail-cover')||link).prepend(frame);frame.onload=state.notify;state.timer=setTimeout(()=>{if(!state.ready)label.textContent='Open Expo ’67 →';},15000);}state.frame?.contentWindow?.postMessage({type:'expo67-visibility',visible,rotate:state.hovered},location.origin);};
  const updateHover=()=>{state.hovered=item.matches(':hover,:focus-within');state.notify();};
  for(const name of ['pointerenter','pointerleave','focusin','focusout'])item.addEventListener(name,()=>queueMicrotask(updateHover));
  state.observer=new IntersectionObserver(e=>{state.inView=e[0].isIntersecting;state.notify();});state.observer.observe(item);mounted.set(item,state);
 }
 for(const state of mounted.values())state.notify();
}
addEventListener('message',e=>{if(e.origin!==location.origin||e.data?.type!=='expo67-ready')return;for(const s of mounted.values())if(s.frame?.contentWindow===e.source){s.ready=true;s.frame.style.visibility='visible';clearTimeout(s.timer);s.label.remove();}});
function start(){let pending=false;new MutationObserver(()=>{if(!pending){pending=true;queueMicrotask(()=>{pending=false;mount();});}}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['inert']});mount();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
