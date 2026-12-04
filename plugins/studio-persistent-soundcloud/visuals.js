/* MU universal visual sequence. Provider/iframe ownership stays in the unchanged player. */
(() => {
'use strict';if(window.MUVisuals)return;
const base=new URL('.',document.currentScript?.src||location.href),reduced=matchMedia('(prefers-reduced-motion: reduce)');let bundle;const asset=name=>{const u=new URL(name,base);u.searchParams.set('ver','1.18.4');return u;};
const load=()=>window.MUEvolutionGPU?Promise.resolve():bundle||(bundle=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=asset('gpu-evolution.js?artwork=1.19.26');s.onload=resolve;s.onerror=()=>{bundle=null;reject(Error('Visual renderer unavailable'));};document.head.appendChild(s);}));
window.MUVisuals=Object.freeze({create(root,onMode=()=>{},expand=()=>{},onSelection=()=>{},onProfileChange=()=>{},{initialPhase="chaos",portfolio=false,initialProfile,betaCard=false}={}){
 const cover=root.querySelector('.ssc-cover'),art=root.querySelector('.ssc-cover-image');if(!cover||!art)return null;
 cover.classList.add('mu-evolution-stage');
 const timeline=document.createElement('div');timeline.className='mu-evolution-timeline';timeline.setAttribute('role','group');timeline.setAttribute('aria-label','Musica Universalis phases: a creative interpretation');
 const phases=[['chaos','Alpha (Chaos)','Caph',18,24],['helio','Beta (Universe)','Schedar',66,66],['buddha','Gamma (Gaia)','Navi',114,36],['vitruvian','Delta (Consciousness)','Ruchbah',162,70],['art','Epsilon (Mundi)','Segin',210,12]],buttons={};
 timeline.classList.add('mu-cassiopeia');timeline.setAttribute('aria-label','Cassiopeia — five phases of universal evolution');
 timeline.innerHTML='<svg class="mu-star-lines" viewBox="0 0 88 228" aria-hidden="true"><path d="M64 18 L22 66 L52 114 L18 162 L76 210" fill="none" stroke="white" stroke-width="1" vector-effect="non-scaling-stroke"/></svg><span class="mu-phase-caption" aria-live="polite">Alpha (Chaos)</span>';
 for(const [key,label,star,x,y] of phases){const b=document.createElement('button');b.type='button';b.innerHTML='<span class="mu-world"><i></i><i></i><i></i></span><span class="mu-star-name">'+label+'</span>';b.title=label+' · '+star;b.setAttribute('aria-label',label+' — '+star);b.setAttribute('aria-pressed',String(key==='chaos'));b.style.left=((88-y)/88*100)+'%';b.style.top=(x/228*100)+'%';b.dataset.phase=key;timeline.appendChild(b);buttons[key]=b;b.addEventListener('click',()=>flyToPhase(key));b.addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;e.preventDefault();const i=phases.findIndex(p=>p[0]===key),n=e.key==='Home'?0:e.key==='End'?4:(i+(e.key==='ArrowDown'?1:4))%5;buttons[phases[n][0]].focus();flyToPhase(phases[n][0]);});}
 cover.parentNode.insertBefore(timeline,cover);
 const bar=document.createElement('div');bar.className='mu-visual-bar';bar.id='mu-artwork-options';bar.hidden=true;const views={};
 const artToggle=root.querySelector('.mu-artwork-toggle');
 artToggle?.setAttribute('aria-controls',bar.id);
 function showArtworkOptions(show){
  bar.hidden=!show;
  artToggle?.setAttribute('aria-expanded',String(show));
 }
 showArtworkOptions(false);
 artToggle?.addEventListener('click',()=>showArtworkOptions(bar.hidden));
 bar.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  event.stopPropagation();showArtworkOptions(false);artToggle?.focus();
 });
 for(const [key,title] of [['fit','Original image'],['fill','Full screen art'],['cloud','Particle cloud'],['depth','3D extrusion'],['iisa','IISA particle cloud']]){const b=document.createElement('button');b.type='button';b.textContent=title;b.setAttribute('aria-pressed',String(key==='cloud'));b.addEventListener('click',()=>{expand();artView(key);});views[key]=b;bar.appendChild(b);}root.querySelector('.ssc-controls').after(bar);
 const profiles=window.MU_IISA_PROFILES||[];
 const paletteControl=document.createElement('div');
 paletteControl.className='mu-beta-palette-control';
 paletteControl.hidden=true;
 paletteControl.innerHTML='<button class="mu-beta-palette-toggle" type="button" aria-controls="mu-beta-palette" aria-expanded="false"><span aria-hidden="true"></span></button><div id="mu-beta-palette" class="mu-beta-palette" role="group" aria-label="Beta particle colours" hidden></div>';
 (artToggle||root.querySelector('.mu-audio-toggle')).before(paletteControl);
 const paletteToggle=paletteControl.querySelector('button');
 const paletteMenu=paletteControl.querySelector('#mu-beta-palette');
 const betaPreset=window.MUOrbitLauncher?.betaPreset;
 // The dense standalone orb can carry black multiply paths. Use a Cinnyris
 // blue with difference blending so the thinner card paths also read over gaps.
 const cardOrbits={pathWidth:1,pathBlend:'difference',pathUseProfile:false,pathColour:'#1076C5',circleSize:3,circleStrokeWidth:0,circleUseProfile:true};
 window.MUOrbitLauncher?.applyBetaOrbitStyles(root,betaCard?{...betaPreset,...cardOrbits}:betaPreset);
 let betaProfile=profiles.find(profile=>profile.name===(initialProfile??betaPreset?.profile))||null;
 let betaCameraPalette;
 let betaMaterial=null;
 let betaSliderColour='#fff';

 function betaAppearance(profile){
  if(!profile)return {material:null,ring:['#fff'],paths:['#fff'],orbit:'#202020',gradient:'#fff'};
  const params=profile.canonicalParameters;
  const luminous=new Set(params.response?.luminousIndices||[]);
  const ranked=params.palette.map((colour,index)=>{
   const rgb=colour.hex.match(/[a-f\d]{2}/ig).map(value=>parseInt(value,16)/255);
   const max=Math.max(...rgb), saturation=max?(max-Math.min(...rgb))/max:0;
   const linear=rgb.map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4);
   const light=.2126*linear[0]+.7152*linear[1]+.0722*linear[2];
   return {index,hex:colour.hex,light,highlight:colour.luminous||luminous.has(index),score:.55*Math.sqrt(light)+.45*max*saturation};
  });
  const byBrightness=[...ranked].sort((a,b)=>b.light-a.light);
  ranked.sort((a,b)=>Number(b.highlight)-Number(a.highlight)||b.score-a.score);
  const split=Math.min(ranked.length-1,Math.max(Math.ceil(ranked.length/3),luminous.size));
  const bright=new Set(ranked.slice(0,split).map(colour=>colour.index));
  const mutedWeight=.2/(ranked.length-split);
  const palette=params.palette.map((colour,index)=>({...colour,weight:bright.has(index) ? .8/split : mutedWeight}));
  // The iridescent neighbour also stays in its brightness group.
  const neighborIndices=params.palette.map((_,index)=>{
   const sameGroup=(params.response?.neighborIndices?.[index]||[]).filter(neighbor=>bright.has(neighbor)===bright.has(index));
   return [sameGroup[0]??index,sameGroup[1]??sameGroup[0]??index];
  });
  const brightest=[...new Set(byBrightness.map(colour=>colour.hex))];
  const ring=brightest.slice(0,5);
  const nucleus=brightest.slice(0,Math.ceil(brightest.length/2));
  const paths=[...new Set(ranked.map(colour=>colour.hex))].slice(0,9);
  const spots=['25% 19%','75% 30%','30% 76%','78% 81%','49% 49%'];
  const gradient=ring.map((colour,i)=>'radial-gradient(circle at '+spots[i]+','+colour+' 0%,transparent 58%)').join(',')+
   ',radial-gradient(circle at 54% 46%,'+paths[0]+','+ranked.at(-1).hex+')';
  return {material:{...profile,betaHighlights:true,betaNucleus:nucleus,canonicalParameters:{...params,palette,response:{...params.response,neighborIndices}}},ring,paths,orbit:byBrightness.at(-1).hex,gradient,cameraPalette:[...brightest].reverse()};
 }
 function placePalette(){
  if(paletteMenu.hidden)return;
  const control=paletteControl.getBoundingClientRect();
  const bounds=root.getBoundingClientRect();
  const width=paletteMenu.offsetWidth;
  const left=Math.max(bounds.left+8,Math.min(control.right-width,bounds.right-width-8));
  paletteMenu.style.left=(left-control.left)+'px';
 }
 function showPalette(open){
  paletteMenu.hidden=!open;
  paletteToggle.setAttribute('aria-expanded',String(open));
  if(open)placePalette();
 }
 function paintBeta(){
  const name=betaProfile?.name||'White';
  const appearance=betaAppearance(betaProfile);
  betaMaterial=appearance.material;
  betaSliderColour=appearance.ring[0];
  updateSliderColour();
  paletteToggle.style.setProperty('--mu-beta-colour',appearance.gradient);
  syncPalette();
  betaCameraPalette=appearance.cameraPalette;
  onProfileChange(betaCameraPalette);
  root.dataset.muBetaColour=name;
  logo?.palette(appearance.orbit,appearance.paths);
  if(mode!=='iisa')applyBetaMaterial();
 }
 function syncPalette(){
  const cameraActive=root.dataset.muCamera==='active';
  const label=cameraActive?'Camera IISA colour profile':'Particle colour';
  paletteControl.hidden=!cameraActive&&['fit','fill'].includes(mode);
  if(paletteControl.hidden)showPalette(false);
  paletteToggle.title=label+' · '+(betaProfile?.name||'White');
  paletteToggle.setAttribute('aria-label',paletteToggle.title);
  paletteMenu.setAttribute('aria-label',label);
 }
 function applyBetaMaterial(){
  gpu?.material(betaMaterial);
  if(!betaMaterial){
   canvas.removeAttribute('data-iisa-profile');
   canvas.removeAttribute('data-iisa-technical-id');
  }
 }
 for(const profile of [null,...profiles]){
  const option=document.createElement('button');
  option.type='button';
  option.setAttribute('aria-pressed',String(profile===betaProfile));
  const label=document.createElement('span');
  label.textContent=profile?.name||'White';
  const swatches=document.createElement('span');
  swatches.className='studio-spec-swatches';
  swatches.setAttribute('aria-hidden','true');
  const colours=profile?.canonicalParameters.palette||[{hex:'#fff'}];
  for(const colour of colours){
   const swatch=document.createElement('span');
   swatch.style.backgroundColor=colour.hex;
   swatch.title=colour.hex;
   swatches.append(swatch);
  }
  option.append(label,swatches);
  option.addEventListener('click',()=>{
   betaProfile=profile;
   for(const button of paletteMenu.children)button.setAttribute('aria-pressed',String(button===option));
   paintBeta();
   showPalette(false);
   paletteToggle.focus();
  });
  paletteMenu.append(option);
 }
 paletteToggle.addEventListener('click',()=>showPalette(paletteMenu.hidden));
 const closePaletteOutside=event=>{if(!paletteControl.contains(event.target))showPalette(false);};
 document.addEventListener('pointerdown',closePaletteOutside);
 paletteControl.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||paletteMenu.hidden)return;
  event.stopPropagation();
  showPalette(false);
  paletteToggle.focus();
 });
 const canvas=document.createElement('canvas');canvas.className='mu-gpu-art';canvas.setAttribute('aria-label','Rotatable particle sequence');root.appendChild(canvas);
 const logoHost=document.createElement('div');logoHost.className='mu-large-logo';logoHost.hidden=true;root.appendChild(logoHost);const logo=window.MUOrbitLauncher?.create(logoHost,{particleOrbits:true,planetDiameter:betaCard?3:4,staticOrbits:betaCard});logo?.visible(false);
 const notice=document.createElement('span');notice.className='mu-visual-notice';notice.setAttribute('role','status');cover.appendChild(notice);
 canvas.tabIndex=0;canvas.setAttribute('aria-label','Drag to rotate. Scroll up or press plus to travel through to the next star. Scroll down or press minus to go back. Home resets.');
 let cameraTravel=0,pinch=null,flight=0,flying=false;const pointers=new Map();
 let scrollPosition=0,scrollRevision=0,loadingScrollTarget=false;
 let gpu=null,init=null,visible=false,playing=false,disposed=false,phase='chaos',mode='chaos',token=0,launched=false,yaw=0,pitch=0,frame=null,last=null,hold=0,holding=false,forming=false,artworkURL='',artTarget=null,drag=null;const targets=new Map();
 const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
 function applyRotation(){gpu?.rotate(yaw,pitch);logoHost.style.transform='';}
 function rotateBy(yawDelta,pitchDelta){
  yaw+=yawDelta;
  pitch=Math.max(-1.55,Math.min(1.55,pitch+pitchDelta));
  applyRotation();
 }
 function endFlight(){
  flying=false;
  delete root.dataset.muFlight;
  root.style.removeProperty('--mu-flight-opacity');
 }
 function phaseIndex(){return phases.findIndex(([key])=>key===phase);}
 function resetView(){flight++;scrollRevision++;scrollPosition=phaseIndex();endFlight();yaw=0;pitch=0;travelTo(0);applyRotation();}
 canvas.addEventListener('pointerdown',e=>{if(e.button!==undefined&&e.button!==0)return;canvas.focus?.({preventScroll:true});pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){const q=[...pointers.values()];pinch={distance:Math.hypot(q[0].x-q[1].x,q[0].y-q[1].y),travel:cameraTravel,scroll:scrollPosition};drag=null;canvas.setPointerCapture(e.pointerId);return;}drag={x:e.clientX,y:e.clientY,yaw,pitch};canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(pointers.has(e.pointerId))pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pinch&&pointers.size===2){const q=[...pointers.values()],distance=Math.hypot(q[0].x-q[1].x,q[0].y-q[1].y);const change=Math.log(Math.max(1,distance)/Math.max(1,pinch.distance));if(portfolio)scrubTo(pinch.scroll+change*.55);else scrollThrough(pinch.travel+change*7);return;}if(!drag)return;yaw=drag.yaw+(e.clientX-drag.x)*.007;pitch=Math.max(-Math.PI/2+.02,Math.min(Math.PI/2-.02,drag.pitch+(e.clientY-drag.y)*.007));applyRotation();});
 const endPointer=e=>{pointers.delete(e.pointerId);pinch=null;drag=null;};canvas.addEventListener('pointerup',endPointer);canvas.addEventListener('pointercancel',endPointer);canvas.addEventListener('lostpointercapture',endPointer);
 canvas.addEventListener('dblclick',resetView);
 const travelLimits={back:-16,next:12,last:7.85,arrival:-38};
 function travelTo(value){
  cameraTravel=Math.max(-48,Math.min(16,value));
  gpu?.zoom?.(cameraTravel);
 }
 // One scroll unit connects the centre of one stage to the centre of the next.
 // Leave the current world before bringing the next one into view at a distance.
 const nearTravel=4.5,farTravel=32,departureFraction=.72;
 const scrollStage=()=>Math.min(phases.length-1,Math.max(0,Math.floor(scrollPosition+1-departureFraction)));
 const firstScrollPosition=-.45,lastScrollPosition=phases.length-1+.45;
 function scrubCamera(index){
  const offset=scrollPosition-index;
  const travel=offset<0
   ? Math.max(-1,offset/(1-departureFraction))*farTravel
   : Math.min(1,offset/departureFraction)*nearTravel;
  travelTo(reduced.matches?0:travel);
 }
 function scrubTo(position){
  if(disposed||!gpu||forming)return;
  if(flying){flight++;endFlight();}
  scrollPosition=Math.max(firstScrollPosition,Math.min(lastScrollPosition,position));
  const index=phaseIndex();
  scrubCamera(index);
  if(!loadingScrollTarget&&scrollStage()!==index)applyScrollStage();
 }
 async function applyScrollStage(){
  const index=scrollStage();
  const key=phases[index][0];
  const revision=scrollRevision;
  loadingScrollTarget=true;
  try{
   const target=await targetFor(key);
   if(disposed||revision!==scrollRevision||scrollStage()!==index)return;
   scrubCamera(index);
   await selectPhase(key,{target,direct:true});
  }catch(error){
   if(disposed||revision!==scrollRevision)return;
   notice.textContent=error.message;notice.hidden=false;
   scrollPosition=phaseIndex();scrubCamera(scrollPosition);
  }finally{
   loadingScrollTarget=false;
   if(!disposed&&!flying&&!forming&&scrollStage()!==phaseIndex())applyScrollStage();
  }
 }
 function scrollThrough(value){
  if(flying||forming)return;
  const index=phases.findIndex(stage=>stage[0]===phase);
  if(value>=travelLimits.next&&index<phases.length-1){flyToPhase(phases[index+1][0],true);return;}
  if(value<=travelLimits.back&&index>0){flyToPhase(phases[index-1][0],false);return;}
  travelTo(Math.max(travelLimits.back,Math.min(value,index===phases.length-1?travelLimits.last:travelLimits.next)));
 }
 function moveCamera(to,duration,revision,opacity){
  const from=cameraTravel;
  return new Promise(resolve=>{
   let start;
   function step(now){
    if(revision!==flight||disposed){resolve(false);return;}
    start??=now;
    const progress=Math.min(1,(now-start)/duration);
    travelTo(from+(to-from)*smooth(progress));
    root.style.setProperty('--mu-flight-opacity',opacity(progress));
    if(progress===1)resolve(true);
    else requestAnimationFrame(step);
   }
   requestAnimationFrame(step);
  });
 }
 async function flyToPhase(key,forward=true){
  if(disposed)return;
  const index=phases.findIndex(stage=>stage[0]===key);
  if(phase===key&&launched&&!forming&&!flying){
   if(portfolio){scrollRevision++;scrollPosition=index;travelTo(0);}
   return;
  }
  if(portfolio)forward=index>=phaseIndex();
  const revision=++flight;
  scrollRevision++;
  scrollPosition=index;
  if(!gpu||reduced.matches){endFlight();travelTo(0);return selectPhase(key,{direct:true});}
  flying=true;
  root.dataset.muFlight='preparing';
  try{
   // Load the next star while the current one is still visible.
   const target=await targetFor(key);
   if(revision!==flight||disposed)return;
   root.dataset.muFlight='departing';
   const departure=portfolio?(forward?nearTravel:-farTravel):forward?Math.max(travelLimits.next+2,cameraTravel+1):travelLimits.back-4;
   const fade=portfolio ? .5 : 0;
   if(!await moveCamera(departure,1450,revision,p=>1-(1-fade)*smooth((p-.48)/.52)))return;
   // Rebase the camera for the incoming star.
   root.dataset.muFlight='arriving';
   if(portfolio)root.style.setProperty('--mu-flight-opacity',fade);
   travelTo(portfolio?(forward?-farTravel:nearTravel):travelLimits.arrival);
   await selectPhase(key,{target,direct:true});
   if(revision===flight)await moveCamera(0,2450,revision,p=>fade+(1-fade)*smooth(p/.42));
  }catch(error){
   if(revision===flight&&!disposed){notice.textContent=error.message;notice.hidden=false;}
  }finally{
   if(revision===flight)endFlight();
  }
 }
 function scrubBy(change){
  if(flying){
   const turningPoint=cameraTravel<0?1-departureFraction:departureFraction;
   const limit=cameraTravel<0?farTravel:nearTravel;
   scrollPosition=phaseIndex()+Math.max(-1,Math.min(1,cameraTravel/limit))*turningPoint;
  }
  scrubTo(scrollPosition+change);
 }
 canvas.addEventListener('wheel',e=>{
  if(portfolio&&(e.ctrlKey||e.metaKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY)))return;
  const pixels=e.deltaY*(e.deltaMode===1?20:e.deltaMode===2?(portfolio?root.clientHeight:720):1);
  if(portfolio){
   if(window.parent!==window&&!document.fullscreenElement&&!root.hasAttribute('data-cassiopeia-fullscreen')&&document.activeElement!==canvas)return;
   if(!gpu||forming)return;
   // Bound jumps from accelerated wheels and page-mode devices. No momentum is added.
   const change=-Math.max(-110,Math.min(110,pixels))/3400;
   if(!flying&&((scrollPosition<=firstScrollPosition&&change<0)||(scrollPosition>=lastScrollPosition&&change>0)))return;
   e.preventDefault();
   scrubBy(change);
  }else{
   e.preventDefault();
   scrollThrough(cameraTravel-pixels*.018);
  }
 },{passive:false});
 canvas.addEventListener('keydown',e=>{const step=e.shiftKey?.25:.1;if(['+','=','-','_'].includes(e.key)){e.preventDefault();const direction=['+','='].includes(e.key)?1:-1;if(portfolio)scrubBy(direction*.12);else scrollThrough(cameraTravel+direction);return;}if(e.key==='Home'){e.preventDefault();resetView();return;}if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();if(e.key==='ArrowLeft')yaw-=step;if(e.key==='ArrowRight')yaw+=step;if(e.key==='ArrowUp')pitch=Math.max(-1.55,pitch-step);if(e.key==='ArrowDown')pitch=Math.min(1.55,pitch+step);applyRotation();});
 async function ensure(){if(gpu)return gpu;if(!init)init=(async()=>{root.setAttribute('data-mu-gpu-status','initialising');await load();if(disposed)return;gpu=await window.MUEvolutionGPU.create(canvas,base);if(disposed){gpu.destroy();return;}gpu.markSource?.(logoHost.querySelector('svg'));gpu.cassiopeia?.(true);if(betaCard)canvas.dispatchEvent(new CustomEvent("mu-beta-tuning",{detail:{...cardOrbits,densityScale:.25,mixedGrainSize:0,atmosphereSize:1,nucleusSize:1}}));gpu.active(visible);gpu.play(playing);gpu.zoom?.(cameraTravel);applyRotation();root.setAttribute('data-mu-gpu-status','ready');return gpu;})().catch(e=>{init=null;throw e;});return init;}
 function helioTarget(){
  // The outer atmosphere and nucleus surface use the same particle population.
  const N=window.MUEvolutionGPU.betaCount,positions=new Float32Array(N*3),colors=new Float32Array(N*3).fill(1);
  const radius=window.MUEvolutionGPU.visualRadius;
  for(let i=0;i<N;i++){
   const u=1-2*(i+.5)/N,angle=i*2.3999632297,q=Math.sqrt(1-u*u);
   // Keep the bright rim while distributing some points throughout the volume.
   const r=i%4===0?radius*Math.cbrt((i*.7548776662)%1):radius;
   positions.set([Math.cos(angle)*q*r,u*r,Math.sin(angle)*q*r],i*3);
  }
  window.MUEvolutionGPU.placeNucleus(positions);
  return {positions,colors};
 }

 async function targetFor(key){const renderer=await ensure();if(!renderer)throw Error('Visual renderer unavailable');
  if(key==='chaos')return renderer.chaos();
  if(key==='helio')return helioTarget();
  if(key==='art'){
   if(!art.getAttribute('src'))art.src=asset('assets/mu-mark.svg');
   if(!art.complete||!art.naturalWidth){onMode(false);await new Promise((resolve,reject)=>{const done=()=>{clearTimeout(timer);art.removeEventListener('load',ok);art.removeEventListener('error',bad);};const ok=()=>{done();resolve();};const bad=()=>{done();reject(Error('Artwork could not be loaded'));};const timer=setTimeout(()=>{done();reject(Error('Artwork loading timed out'));},15000);art.addEventListener('load',ok,{once:true});art.addEventListener('error',bad,{once:true});});onMode(true);}
   const url=art.currentSrc||art.src;if(!url)throw Error('No artwork source is configured');if(url!==artworkURL||!artTarget){artworkURL=url;artTarget=renderer.targetImage(url,window.StudioSoundCloudConfig?.depthMaps?.[url]).catch(e=>{if(artworkURL===url){artworkURL='';artTarget=null;}throw e;});}const result=await artTarget;root.setAttribute('data-mu-depth-source',result.depthSource);return result;}
  if(!targets.has(key))targets.set(key,key==='buddha'?renderer.buddhabrot():renderer.vitruvian(asset('assets/vitruvian-clean.png'),asset('assets/vitruvian-clean-depth.png')));
  return targets.get(key);
 }
 function stopHold(){if(frame!==null)cancelAnimationFrame(frame);frame=null;last=null;}
 function holdTick(now){frame=null;if(!visible||document.hidden||!holding||disposed)return;const dt=last===null?0:Math.min(.08,(now-last)/1000);last=now;hold+=dt;root.setAttribute('data-mu-journey-seconds',(8+hold).toFixed(2));if(hold>=30){holding=false;flyToPhase('art');return;}frame=requestAnimationFrame(holdTick);}
 function startHold(){stopHold();if(visible&&!document.hidden&&holding)frame=requestAnimationFrame(holdTick);}
 function updateUI(key){timeline.querySelector('.mu-phase-caption').textContent=phases.find(p=>p[0]===key)?.[1]||'';root.setAttribute('data-mu-phase-name',phases.find(p=>p[0]===key)?.[1]||'');for(const [k,b]of Object.entries(buttons))b.setAttribute('aria-pressed',String(k===key));syncPalette();materials.hidden=key!=='art'||mode!=='iisa';updateSliderColour();showTitle();root.setAttribute('data-mu-phase',key);root.setAttribute('data-mu-visual',key==='helio'?'logo':key==='art'?mode:key);}
 async function selectPhase(key,{initial=false,direct=false,target:preparedTarget}={}){
  if(disposed)return;onSelection();if(key===phase&&!forming&&launched&&!initial&&key!=='art')return;const request=++token;forming=true;holding=false;stopHold();const previous=phase;phase=key;mode=key==='helio'?'logo':key==='art'?'cloud':key;updateUI(key);onMode(true);
  canvas.hidden=false;cover.classList.remove('mu-static-art');notice.hidden=Boolean(preparedTarget);notice.textContent='Gathering particles…';root.setAttribute('data-mu-journey','preparing');
  try{let target=preparedTarget??await targetFor(key);if(request!==token||disposed)return;gpu.active(visible);gpu.play(playing);applyBetaMaterial();
   if(key==='art')target=gpu.explode(target);
   const oldHelio=previous==='helio';if(key==='helio'){logoHost.hidden=false;logoHost.style.opacity='0';logo?.visible(visible);}if(key!=='helio'&&!oldHelio){logoHost.hidden=true;logo?.visible(false);}
   root.setAttribute('data-mu-journey','dispersing');
   const done=await gpu.transition(target,{phase:key,initial,direct:direct||initial&&portfolio,gather:key==='vitruvian'?5:3,update:(stage,value)=>{
    if(request!==token)return;root.setAttribute('data-mu-journey',stage);const amount=smooth(value);
    if(key==='helio'){logoHost.hidden=false;logoHost.style.opacity=String(Math.abs(yaw)+Math.abs(pitch)>1e-5?0:stage==='gather'?amount**3:0);}
    else if(oldHelio){logoHost.style.opacity=String(stage==='disperse'?1-smooth(Number(canvas.getAttribute('data-mu-departure')||0)):0);if(stage==='gather')logoHost.hidden=true;}
   }});
   if(!done||request!==token)return;forming=false;notice.hidden=true;root.setAttribute('data-mu-journey',key==='vitruvian'&&!portfolio?'holding':'formed');
   onMode(true);if(key==='helio'){logoHost.style.opacity=Math.abs(yaw)+Math.abs(pitch)>1e-5?'0':'1';logoHost.hidden=false;logo?.visible(visible);applyRotation();}
   else {logoHost.hidden=true;logo?.visible(false);}
   if(key==='vitruvian'&&!portfolio){hold=0;holding=true;startHold();}
   if(key==='art'){mode='cloud';updateUI('art');for(const[k,b]of Object.entries(views))b.setAttribute('aria-pressed',String(k==='cloud'));notice.hidden=false;notice.textContent=target.depthSource==='estimated-depth-map'?'Estimated surface depth':'Image particles · no object-depth map available';onMode(false);}
  }catch(e){if(request!==token)return;forming=false;root.setAttribute('data-mu-gpu-status','error');notice.hidden=false;notice.textContent=portfolio?e.message:e.message+'. The music player remains available.';if(key==='helio'){logoHost.hidden=false;logoHost.style.opacity='1';logo?.visible(visible);}else if(key==='art'){cover.classList.add('mu-static-art');canvas.hidden=true;onMode(false);}}
 }
 async function artView(value){onSelection();const request=++token;holding=false;stopHold();phase='art';mode=value;updateUI('art');for(const[k,b]of Object.entries(views))b.setAttribute('aria-pressed',String(k===value));onMode(true);forming=true;root.setAttribute('data-mu-journey','preparing');logoHost.hidden=true;logo?.visible(false);cover.classList.remove('mu-static-art');canvas.hidden=false;
  try{const target=await targetFor('art');if(request!==token)return;gpu.active(visible);gpu.play(playing);gpu.material?.(value==='iisa'?selectedMaterial():betaMaterial);
   let final={positions:target.positions.slice(),colors:target.colors};if(value==='cloud'||value==='iisa'){final.positions=gpu.explode(target).positions;}else if(value==='fit'||value==='fill'){final=gpu.fitTarget?gpu.fitTarget(target,value==='fill'):final;root.setAttribute('data-mu-reconstruction','running');}
   const done=await gpu.transition(final,{phase:value,update:stage=>{if(request===token)root.setAttribute('data-mu-journey',stage);}});if(!done||request!==token)return;forming=false;root.setAttribute('data-mu-journey','formed');
   if(value==='fit'||value==='fill'){yaw=0;pitch=0;root.setAttribute('data-mu-reconstruction','complete');cover.classList.add('mu-static-art');canvas.hidden=true;gpu.active(false);art.style.objectFit=value==='fit'?'contain':'cover';onMode(false);}else onMode(false);notice.hidden=true;
  }catch(e){if(request===token){forming=false;notice.hidden=false;notice.textContent=e.message;}}
 }
 const sourceButton=document.createElement('button');sourceButton.type='button';sourceButton.textContent='Choose image';sourceButton.className='mu-choose-image';bar.appendChild(sourceButton);
 const file=document.createElement('input');file.type='file';file.accept='image/png,image/jpeg,image/webp';file.hidden=true;file.setAttribute('aria-label','Choose a local image');bar.appendChild(file);
 const materials=document.createElement('select');materials.className='mu-iisa-material';materials.setAttribute('aria-label','IISA colour profile');materials.hidden=true;
 for(const profile of profiles){const o=document.createElement('option');o.value=profile.profileId;o.textContent=profile.name;materials.appendChild(o);}materials.value='iisa:avian:phasianus';bar.appendChild(materials);
 const selectedMaterial=()=>(window.MU_IISA_PROFILES||[]).find(p=>p.profileId===materials.value)||null;
 function updateSliderColour(){
  const profile=mode==='iisa'?selectedMaterial():null;
  const params=profile?.canonicalParameters;
  const luminous=params?.palette[params.response?.luminousIndices?.[0]]?.hex;
  document.documentElement.style.setProperty('--mu-slider-colour',luminous||betaSliderColour);
 }
 materials.addEventListener('change',()=>{if(mode==='iisa'){gpu?.material?.(selectedMaterial());updateSliderColour();}});
 sourceButton.addEventListener('click',()=>file.click());let localURL=null;
 file.addEventListener('change',()=>{const f=file.files?.[0];if(!f)return;if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>30*1024*1024){notice.hidden=false;notice.textContent='Choose a PNG, JPEG or WebP image smaller than 30 MB.';return;}const next=URL.createObjectURL(f),probe=new Image();probe.onload=()=>{if(localURL)URL.revokeObjectURL(localURL);localURL=next;root.dispatchEvent(new CustomEvent('mu:local-image'));artworkURL='';artTarget=null;art.alt=f.name;art.dataset.artworkTitle=f.name;expand();if(phase!=='art')artView('cloud');art.src=next;const credit=cover.querySelector('.ssc-artwork-credit');if(credit){credit.textContent='Local image · '+f.name;credit.hidden=false;}cover.classList.add('ssc-has-cover');};probe.onerror=()=>{URL.revokeObjectURL(next);notice.hidden=false;notice.textContent='This image could not be decoded.';};probe.src=next;});
 const artworkTitle=document.createElement('span');
 artworkTitle.className='mu-artwork-title';
 artworkTitle.hidden=true;
 cover.appendChild(artworkTitle);
 function showTitle(){
  artworkTitle.textContent=art.dataset.artworkTitle||art.alt||root.querySelector('.ssc-cover-title')?.textContent||'';
  artworkTitle.hidden=phase!=='art'||!artworkTitle.textContent;
 }
 const artChanged=()=>{showTitle();if(phase==='art'&&!forming)artView(mode);};art.addEventListener('load',artChanged);
 const observer=new ResizeObserver(()=>{gpu?.resize();placePalette();});observer.observe(root);
 const visibility=()=>{gpu?.active(visible&&!document.hidden&&!cover.classList.contains('mu-static-art'));logo?.visible(visible&&phase==='helio'&&!document.hidden);if(document.hidden)stopHold();else startHold();};document.addEventListener('visibilitychange',visibility);
 paintBeta();
 root.setAttribute('data-mu-visual','logo');root.setAttribute('data-mu-preset','v0.2.0:journey50,fine,ambient,rotationOff,turn50,tilt50');
 return Object.freeze({play(v){playing=Boolean(v);logo?.play(playing);gpu?.play(playing);},visible(v){visible=Boolean(v);visibility();if(visible&&!launched){launched=true;scrollPosition=Math.max(0,phases.findIndex(([key])=>key===initialPhase));selectPhase(phases[scrollPosition][0],{initial:true});}},rotateBy,syncPalette,cameraPalette:()=>betaCameraPalette,isParticles:()=>phase==='chaos',isLogo:()=>phase==='helio',hidesArtwork:()=>phase!=='art'||forming,toggleLogo:()=>flyToPhase(phase==='helio'?'vitruvian':'helio'),select:value=>phases.some(p=>p[0]===value)?flyToPhase(value):value==='logo'?selectPhase('helio'):artView(value),destroy(){disposed=true;token++;flight++;stopHold();gpu?.destroy();logo?.destroy();observer.disconnect();art.removeEventListener('load',artChanged);document.removeEventListener('visibilitychange',visibility);if(localURL)URL.revokeObjectURL(localURL);document.removeEventListener('pointerdown',closePaletteOutside);paletteControl.remove();timeline.remove();bar.remove();canvas.remove();logoHost.remove();notice.remove();}});
}});
})();
