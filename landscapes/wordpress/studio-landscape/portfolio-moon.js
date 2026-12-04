(()=>{'use strict';
 const script=document.currentScript,base=new URL('.',script.src),selector=':is(.studio-portfolio-item,.ap-card)[data-project-id="page-'+script.dataset.pageId+'"]',mounted=new Map();
 // Match the shared synopsis media stage; the renderer redraws at its new pixel size.
 const style=document.createElement('style');style.textContent='.studio-detail-media > .fieldnotes-moon-tile{inset:0!important;width:100%!important;height:100%!important}';document.head.append(style);
 function mount(){
  for(const [item,state] of mounted){if(!item.isConnected){state.observer.disconnect();clearTimeout(state.timer);mounted.delete(item);}}
  for(const item of document.querySelectorAll(selector)){
   if(mounted.has(item))continue;
   const link=item.querySelector('.studio-portfolio-link,.ap-card-link');if(!link)continue;
   const label=document.createElement('span');label.textContent='Preparing artwork…';label.setAttribute('aria-hidden','true');label.style.cssText='position:absolute;top:78px;left:14px;right:14px;text-align:center;color:#aaa;font:12px/1.4 Arial,sans-serif;pointer-events:none';link.prepend(label);
   const state={frame:null,inView:false,observer:null,timer:null,ready:false};
   const notify=()=>{
    const visible=state.inView&&!item.inert;
    if(visible&&!state.frame){
     const frame=document.createElement('iframe');state.frame=frame;frame.className='fieldnotes-moon-tile';frame.src=new URL('scene/moon-tile.html?v=1.2.8',base).href;frame.title='Fieldnotes animated particle moon';frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');
     frame.style.cssText='position:absolute;left:14px;top:10px;width:calc(100% - 28px);height:164px;border:0;pointer-events:none;background:#000;';
     frame.addEventListener('load',()=>{frame.contentWindow?.postMessage({type:'fieldnotes-tile-visibility',visible:state.inView&&!item.inert},location.origin);});
     (item.querySelector('.ap-detail-cover') || link).prepend(frame);state.timer=setTimeout(()=>{if(!state.ready)label.textContent='Artwork is taking longer to load. Open project →';},15000);
    }
    state.frame?.contentWindow?.postMessage({type:'fieldnotes-tile-visibility',visible},location.origin);
   };
   state.notify=notify;state.label=label;state.observer=new IntersectionObserver(entries=>{state.inView=entries[0].isIntersecting;notify();});state.observer.observe(item);mounted.set(item,state);
  }
  for(const state of mounted.values())state.notify();
 }
 addEventListener('message',event=>{if(event.origin!==location.origin||event.data?.type!=='fieldnotes-tile-ready')return;for(const state of mounted.values()){if(state.frame?.contentWindow!==event.source)continue;state.ready=true;clearTimeout(state.timer);state.label.remove();}});
 function start(){let pending=false;new MutationObserver(()=>{if(!pending){pending=true;queueMicrotask(()=>{pending=false;mount();});}}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['inert']});mount();}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
