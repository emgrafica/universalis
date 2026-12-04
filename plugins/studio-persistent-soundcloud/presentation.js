(function(){
'use strict';
if(window.StudioSoundCloudPresentation)return;
function create(root,config,expand,restore){
 const full=root.querySelector('.ssc-size-large'),art=root.querySelector('.ssc-cover-image'),cover=root.querySelector('.ssc-cover'),link=root.querySelector('.ssc-cover-link'),heading=root.querySelector('.ssc-cover-title');
 let active=false,requested=false,artLoaded=false,expanded=false;
 const expandedIcon=full.innerHTML;
 heading.textContent=config.title||'Studio playlist';link.href=config.playlist;link.textContent='emgrafica · SoundCloud';
 function paint(){
  root.classList.toggle('ssc-fullscreen-mode',active);
  const label=expanded?(active?'Exit full screen':'Full screen'):'Expanded player';
  full.innerHTML=expanded?'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><path d="'+(active?'M9 4v5H4m11-5v5h5M4 15h5v5m6 0v-5h5':'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5')+'"/></svg>':expandedIcon;
  full.setAttribute('aria-pressed',String(active));full.setAttribute('aria-label',label);full.title=label;
 }
 function updateButton(value){expanded=value;paint();}
 async function exit(){requested=false;active=false;paint();if(document.fullscreenElement===root&&document.exitFullscreen){try{await document.exitFullscreen();}catch(e){}}restore();}
 async function toggle(){
  if(active){await exit();return;}expand();active=true;requested=true;paint();
  if(!config.disableNativeFullscreen&&document.fullscreenEnabled===true&&root.requestFullscreen){try{await root.requestFullscreen();if(!requested&&document.fullscreenElement===root&&document.exitFullscreen)await document.exitFullscreen();}catch(e){/* Browser disallows native fullscreen: retain full-window mode. */}}
 }
 document.addEventListener('fullscreenchange',()=>{
  if(document.fullscreenElement===root){active=true;paint();}
  else if(active){active=false;requested=false;paint();restore();}
 });
 async function loadArtwork(){
  if(config.artwork?.imageIds?.length||config.artwork?.images?.length||artLoaded||!config.artworkEndpoint)return;artLoaded=true;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
  try{
   const response=await fetch(config.artworkEndpoint,{credentials:'same-origin',signal:controller.signal});if(!response.ok)return;
   const json=await response.json(),value=json?.data?.artwork;const u=new URL(value);
   if(u.protocol!=='https:'||u.username||u.password||!(u.hostname==='sndcdn.com'||u.hostname.endsWith('.sndcdn.com')))return;
   art.alt=(config.title||'Playlist')+' — SoundCloud artwork';art.src=u.href;art.addEventListener('load',()=>cover.classList.add('ssc-has-cover'));art.addEventListener('error',()=>cover.classList.remove('ssc-has-cover'));
   if(art.complete&&art.naturalWidth>0)cover.classList.add('ssc-has-cover');
  }catch(e){/* Keep honest text branding if artwork is not returned. */}finally{clearTimeout(timeout);}
 }
 return {exit,toggle,updateButton,isActive:()=>active,loadArtwork};
}
window.StudioSoundCloudPresentation={create};
})();
