(function(){
'use strict';
if(window.StudioSoundCloudAmbience)return;
function palette(pixels){
 const bins=new Map();
 for(let i=0;i<pixels.length;i+=4){if(pixels[i+3]<128)continue;const r=pixels[i],g=pixels[i+1],b=pixels[i+2],max=Math.max(r,g,b),min=Math.min(r,g,b);if(max<20||min>240)continue;
  const key=[r>>5,g>>5,b>>5].join(',');const bin=bins.get(key)||{count:0,r:0,g:0,b:0};bin.count++;bin.r+=r;bin.g+=g;bin.b+=b;bins.set(key,bin);
 }
 return [...bins.values()].sort((a,b)=>b.count-a.count).slice(0,3).map(v=>[Math.round(v.r/v.count),Math.round(v.g/v.count),Math.round(v.b/v.count)]);
}
function shuffled(items,previous,random=Math.random){const next=items.slice();for(let i=next.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[next[i],next[j]]=[next[j],next[i]];}if(next.length>1&&next[0].id===previous)[next[0],next[1]]=[next[1],next[0]];return next;}
function create(root,config){
 const raw=Array.isArray(config.imageIds)?config.imageIds.map(id=>({id})):Array.isArray(config.images)?config.images:[];
 const images=[...new Map(raw.filter(image=>image&&Number.isInteger(image.id)&&image.id>0).map(image=>[image.id,image])).values()];if(!images.length)return {play(){},visible(){}};
 const cover=root.querySelector('.ssc-cover'),art=root.querySelector('.ssc-cover-image');
 const credit=document.createElement('div');credit.className='ssc-artwork-credit';credit.hidden=true;cover.appendChild(credit);
 const controls=document.createElement('div');controls.className='ssc-artwork-controls';
 controls.innerHTML='<button type="button" class="ssc-artwork-next" aria-label="Next artwork" title="Next artwork">↻</button><button type="button" class="ssc-artwork-pause" aria-label="Pause artwork rotation" title="Pause artwork rotation">Ⅱ</button>';
 cover.appendChild(controls);const nextButton=controls.querySelector('.ssc-artwork-next'),pauseButton=controls.querySelector('.ssc-artwork-pause');
 const reduced=window.matchMedia?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
 let queue=[],cursor=0,previous=null,playing=false,visible=false,timer=null,sequence=0,paused=false,started=false,paletteController=null,loadingImage=false,localSource=false;
 const paletteCache=new Map(),metadataCache=new Map();
 const remember=(cache,key,value)=>{cache.set(key,value);if(cache.size>64)cache.delete(cache.keys().next().value);};
 const safeAsset=value=>{const url=new URL(value,window.location.href);if(url.protocol==='http:'&&url.hostname===window.location.hostname)url.protocol='https:';if(url.protocol!=='https:'||url.username||url.password)throw Error('Invalid image URL');return url.href;};
 async function resolveImage(entry){
  if(entry.url)return entry;if(metadataCache.has(entry.id))return metadataCache.get(entry.id);
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
  const request=async(value)=>{const url=new URL(value,window.location.href);if(url.origin!==window.location.origin)throw Error('Image endpoint must be same-origin');const response=await fetch(url.href,{credentials:'same-origin',redirect:'error',signal:controller.signal});if(!response.ok)throw Error('Image metadata unavailable');return response.json();};
  try{
   let image;
   try{const url=new URL(config.imageEndpoint,window.location.href);url.searchParams.set('image',String(entry.id));image=(await request(url.href))?.data?.image;
    if(!image||Number(image.id)!==entry.id||typeof image.url!=='string')throw Error('Invalid image metadata');image={...image,url:safeAsset(image.url)};
   }catch(error){
    if(!config.mediaEndpoint)throw error;
    const url=new URL(String(entry.id),config.mediaEndpoint.endsWith('/')?config.mediaEndpoint:config.mediaEndpoint+'/');const media=await request(url.href);
    if(Number(media.id)!==entry.id)throw Error('Incorrect media ID');
    const source=media.media_details?.sizes?.large?.source_url||media.source_url;
    image={id:entry.id,url:safeAsset(source),alt:typeof media.alt_text==='string'?media.alt_text:'',credit:media.studio_artwork_credit||{}};
   }
   const c=image.credit||{};
   const result={id:entry.id,url:image.url,alt:typeof image.alt==='string'?image.alt:'',credit:{title:typeof c.title==='string'?c.title:'',year:typeof c.year==='string'?c.year:'',artist:typeof c.artist==='string'?c.artist:''}};remember(metadataCache,entry.id,result);return result;
  }finally{clearTimeout(timeout);}
 }
 const seconds=Math.max(15,Math.min(300,Number(config.seconds)||60));
 function schedule(){clearTimeout(timer);if(config.rotate&&!paused&&playing&&visible&&!reduced?.matches)timer=setTimeout(()=>{next();schedule();},seconds*1000);}
 async function next(){
  if(loadingImage)return;loadingImage=true;
  if(cursor>=queue.length){queue=shuffled(images,previous);cursor=0;}const entry=queue[cursor++];let image;
  try{image=entry.url?entry:await resolveImage(entry);}catch(e){loadingImage=false;root.setAttribute('data-ssc-artwork-status','metadata-unavailable');return;}
  if(localSource){loadingImage=false;return;}
  const request=++sequence;let shownReady=false,colours=null;root.classList.remove('ssc-has-palette');root.setAttribute('data-ssc-palette-status','loading');paletteController?.abort();paletteController=new AbortController();
  const apply=()=>{if(request!==sequence||!shownReady||!colours?.length)return;const primary=colours.reduce((best,c)=>(Math.max(...c)-Math.min(...c))>(Math.max(...best)-Math.min(...best))?c:best,colours[0]);root.style.setProperty('--ssc-artwork-rgb',primary.join(','));root.classList.add('ssc-has-palette');root.dispatchEvent(new CustomEvent('studio:palettechange',{detail:{version:1,attachmentId:image.id,paletteRgb:colours,transitionMs:1500},bubbles:true}));};
  // Image load failures and unavailable canvas data never affect the audio widget.
  const shown=new Image();shown.decoding='async';let loadFinished=false;const displayTimeout=setTimeout(()=>{if(loadFinished||request!==sequence)return;loadFinished=true;loadingImage=false;shown.onload=null;shown.onerror=null;root.setAttribute('data-ssc-artwork-status','load-timeout');},15000);
  shown.onerror=()=>{if(loadFinished||request!==sequence)return;loadFinished=true;shown.onload=null;clearTimeout(displayTimeout);loadingImage=false;root.setAttribute('data-ssc-artwork-status','load-failed');};
  shown.onload=()=>{if(loadFinished||request!==sequence)return;loadFinished=true;clearTimeout(displayTimeout);loadingImage=false;previous=image.id;root.setAttribute('data-ssc-artwork-status','displayed');art.src=image.url;art.alt=image.alt||'Studio artwork';const details=image.credit||{};art.dataset.artworkTitle=details.title||image.alt||'';credit.textContent=[details.title,details.year,details.artist].filter(value=>typeof value==='string'&&value.trim()).join(' · ');credit.hidden=!credit.textContent;cover.classList.add('ssc-has-cover');art.classList.remove('ssc-artwork-enter');if(window.requestAnimationFrame)window.requestAnimationFrame(()=>{if(request===sequence)art.classList.add('ssc-artwork-enter');});else art.classList.add('ssc-artwork-enter');shownReady=true;apply();};shown.src=image.url;
  const browserSample=()=>{
   const sample=new Image();sample.crossOrigin='anonymous';sample.decoding='async';
   const unavailable=()=>{if(request===sequence)root.setAttribute('data-ssc-palette-status','unavailable-browser-and-local');};
   sample.onerror=unavailable;
   sample.onload=()=>{
    if(request!==sequence)return;
    try{const canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;const ctx=canvas.getContext('2d');ctx.drawImage(sample,0,0,32,32);colours=palette(ctx.getImageData(0,0,32,32).data);
     root.setAttribute('data-ssc-palette-status',colours.length?'sampled-browser':'no-colour-samples');apply();
    }catch(e){unavailable();}
   };sample.src=image.url;
  };
  if(paletteCache.has(image.url)){colours=paletteCache.get(image.url);root.setAttribute('data-ssc-palette-status','sampled-local-cache');apply();return;}
  if(!config.paletteEndpoint){browserSample();return;}
  const controller=paletteController,timeout=setTimeout(()=>controller.abort(),6000);
  try{
   const url=new URL(config.paletteEndpoint,window.location.href);if(url.origin!==window.location.origin)throw Error('Palette endpoint must be same-origin');url.searchParams.set('image',String(image.id));
   const response=await fetch(url.href,{credentials:'omit',redirect:'error',signal:controller.signal});if(!response.ok)throw Error('Palette unavailable');const json=await response.json();
   if(request!==sequence)return;
   const values=json?.data?.palette;
   if(!Array.isArray(values)||!values.length||values.length>3||!values.every(c=>Array.isArray(c)&&c.length===3&&c.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=255)))throw Error('No local colour samples');
   colours=values;remember(paletteCache,image.url,colours);root.setAttribute('data-ssc-palette-status','sampled-local-media');apply();
  }catch(e){if(request===sequence)browserSample();}finally{clearTimeout(timeout);}

 }
 root.addEventListener('mu:local-image',()=>{localSource=true;sequence++;paused=true;clearTimeout(timer);loadingImage=false;pauseButton.setAttribute('aria-pressed','true');pauseButton.setAttribute('aria-label','Resume artwork rotation');pauseButton.textContent='▶';});
 nextButton.addEventListener('click',()=>{localSource=false;next();schedule();});
 pauseButton.addEventListener('click',()=>{paused=!paused;if(!paused)localSource=false;pauseButton.textContent=paused?'▶':'Ⅱ';pauseButton.setAttribute('aria-label',paused?'Resume artwork rotation':'Pause artwork rotation');pauseButton.title=paused?'Resume artwork rotation':'Pause artwork rotation';pauseButton.setAttribute('aria-pressed',String(paused));schedule();});
 if(!config.rotate)pauseButton.hidden=true;
 reduced?.addEventListener?.('change',schedule);
 return {play(value){playing=value;schedule();},visible(value){visible=value;if(value&&!started){started=true;next();}schedule();}};
}
window.StudioSoundCloudAmbience={create,palette,shuffled};
})();
