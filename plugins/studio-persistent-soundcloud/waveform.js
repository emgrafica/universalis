(function(){
'use strict';
if(window.StudioSoundCloudWaveform)return;
const cache=new Map(),LIMIT=1024*1024;
async function fetchSamples(value,signal){
 const url=new URL(value);
 if(url.protocol!=='https:'||url.username||url.password||url.port||!['wave.sndcdn.com','wis.sndcdn.com'].includes(url.hostname))throw Error('Unsupported waveform host');
 if(cache.has(url.href))return cache.get(url.href);
 const response=await fetch(url.href,{mode:'cors',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal});
 if(!response.ok||Number(response.headers.get('content-length'))>LIMIT)throw Error('Waveform unavailable');
 const type=(response.headers.get('content-type')||'').split(';')[0].trim();
 if(!['application/json','text/json'].includes(type)||!response.body?.getReader)throw Error('Unsupported waveform format');
 const reader=response.body.getReader(),chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>LIMIT)throw Error('Waveform too large');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 const data=JSON.parse(new TextDecoder().decode(bytes));
 if(!Array.isArray(data.samples)||!data.samples.length||data.samples.length>200000||!data.samples.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0))throw Error('Invalid waveform samples');
 let peak=0;for(const n of data.samples)peak=Math.max(peak,n);
 if(peak<=0)throw Error('Silent waveform');
 const result={samples:data.samples,peak};cache.set(url.href,result);if(cache.size>8)cache.delete(cache.keys().next().value);
 return result;
}
function create(host,seek,colours=['#dce6ef']){
 host.innerHTML='<div class="ssc-waveform-surface"><canvas aria-hidden="true"></canvas></div><input class="ssc-waveform-seek mu-slider" type="range" min="0" max="1000" value="0" step="100" aria-label="Seek in current track" disabled><p class="ssc-waveform-caption" aria-live="polite">Waveform loads when playback starts.</p><p class="ssc-attribution"><a target="_blank" rel="noopener noreferrer"></a></p>';
 const surface=host.querySelector('.ssc-waveform-surface'),canvas=host.querySelector('canvas'),input=host.querySelector('input'),caption=host.querySelector('.ssc-waveform-caption'),credit=host.querySelector('.ssc-attribution a');
 let data=null,duration=0,position=0,key=null,sequence=0,controller=null,scrubbing=false,gesture=null;
 const clock=ms=>{const s=Math.floor(Math.max(0,ms)/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
 function draw(){
  const width=surface.clientWidth,height=surface.clientHeight;if(!data||!width||!height)return;
  const ratio=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
  const ctx=canvas.getContext('2d');if(!ctx)return;ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);
  const count=Math.max(1,Math.floor(width/3)),bars=[],fraction=duration?Math.max(0,Math.min(1,position/duration)):0;
  for(let i=0;i<count;i++){
   const start=Math.floor(i*data.samples.length/count),end=Math.max(start+1,Math.floor((i+1)*data.samples.length/count));let peak=0;
   for(let j=start;j<Math.min(end,data.samples.length);j++)peak=Math.max(peak,data.samples[j]);
   const h=Math.max(1,peak/data.peak*(height-4));bars.push([i*width/count,(height-h)/2,Math.max(1,width/count-1),h]);
  }
  ctx.fillStyle='rgba(245,245,245,0.35)';for(const b of bars)ctx.fillRect(...b);
  ctx.save();ctx.beginPath();ctx.rect(0,0,width*fraction,height);ctx.clip();bars.forEach((bar,index)=>{
   ctx.fillStyle=colours[Math.floor(index*colours.length/bars.length)];
   ctx.fillRect(...bar);
  });ctx.restore();
 }
 function progress(ms){if(scrubbing)return;position=Math.max(0,Number(ms)||0);if(!scrubbing)input.value=duration?String(Math.round(Math.min(1,position/duration)*1000)):'0';input.setAttribute('aria-valuetext',clock(position)+' of '+clock(duration));draw();}
 async function track(sound){
  const next=String(sound.urn||sound.id||sound.permalink_url||sound.waveform_url||sound.title||'');
  duration=Number.isFinite(Number(sound.duration))&&Number(sound.duration)>0?Number(sound.duration):0;input.disabled=!duration;
  const href=String(sound.permalink_url||'');let safe=false;try{const u=new URL(href);safe=u.protocol==='https:'&&(u.hostname==='soundcloud.com'||u.hostname==='www.soundcloud.com');}catch(e){}
  credit.textContent=(sound.user?.username||'Creator')+' · Listen on SoundCloud';if(safe)credit.href=href;else credit.removeAttribute('href');
  if(next===key){progress(position);return;}
  key=next;const request=++sequence;controller?.abort();controller=new AbortController();data=null;gesture=null;scrubbing=false;host.classList.remove('ssc-waveform-ready');progress(0);
  caption.textContent='Loading real SoundCloud waveform…';
  if(!sound.waveform_url){caption.textContent='Waveform unavailable · use the seek bar.';return;}
  const timeout=setTimeout(()=>controllerForRequest.abort(),10000),controllerForRequest=controller;
  try{
   const loaded=await fetchSamples(sound.waveform_url,controllerForRequest.signal);
   if(request!==sequence)return;data=loaded;host.classList.add('ssc-waveform-ready');caption.textContent='SoundCloud waveform · drag or use arrow keys to seek.';draw();
  }catch(e){if(request===sequence)caption.textContent='Waveform unavailable · use the seek bar.';}
  finally{clearTimeout(timeout);}
 }
 function previewSeek(){scrubbing=true;position=Number(input.value)/1000*duration;input.setAttribute('aria-valuetext',clock(position)+' of '+clock(duration));draw();}
 function finishSeek(){scrubbing=false;if(duration)seek(Number(input.value)/1000*duration);}
 function seekFromWaveform(event){
  if(gesture?.id!==event.pointerId)return;
  const bounds=surface.getBoundingClientRect();
  input.value=String(1000*(event.clientX-bounds.left)/bounds.width);
  previewSeek();
 }
 surface.addEventListener('pointerdown',event=>{
  if(input.disabled||event.button!==0||gesture)return;
  gesture={id:event.pointerId,position};
  surface.setPointerCapture(event.pointerId);
  seekFromWaveform(event);
 });
 surface.addEventListener('pointermove',seekFromWaveform);
 surface.addEventListener('pointerup',event=>{
  if(gesture?.id!==event.pointerId)return;
  seekFromWaveform(event);gesture=null;finishSeek();
 });
 surface.addEventListener('lostpointercapture',event=>{
  if(gesture?.id!==event.pointerId)return;
  const previous=gesture.position;gesture=null;scrubbing=false;progress(previous);
 });
 input.addEventListener('input',previewSeek);
 input.addEventListener('change',finishSeek);
 input.addEventListener('blur',()=>{scrubbing=false;});
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(draw).observe(surface);window.addEventListener('resize',draw);
 function levelAt(ms) {
  if(!data||!duration||ms<0||ms>=duration)return 0;
  const {samples,peak}=data;
  const sample=ms/duration*(samples.length-1),index=Math.floor(sample);
  const a=samples[index],b=samples[Math.min(index+1,samples.length-1)];
  return Math.max(0,Math.min(1,(a+(b-a)*(sample-index))/peak));
 }
 return {track,progress,draw,levelAt};
}
window.StudioSoundCloudWaveform={create,fetchSamples};
})();
