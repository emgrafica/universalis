/* Original MU orbital mark. Animation: Motion 14.6.0 (MIT), locally bundled. */
(() => {
'use strict';
if(window.MUOrbitLauncher)return;
const NS='http://www.w3.org/2000/svg';
const betaPreset=Object.freeze({
 schema:1,profile:'Cinnyris',
 pathCount:9,pathWidth:2.5,pathOpacity:1,pathBlend:'multiply',
 pathUseProfile:false,pathColour:'#000000',pathTint:88,pathDash:0,pathGap:4,pathCap:'butt',
 pathSpeed:1,outerRadius:29,spacing:2,tiltFloor:4.5,tiltCeiling:.72,morphSpeed:.45,
 spin:.35,planeSpread:26,openDuration:3.7,openStagger:.4,closeDuration:4.2,
 circleCount:9,circleSize:3.25,circleOpacity:1,circleBlend:'multiply',
 circleUseProfile:false,circleColour:'#ffffff',circleStroke:'#000000',circleStrokeWidth:8,
 circleSpeed:2.15,circleStagger:83,
 atmosphereScale:1,atmosphereDensity:1,atmosphereInner:.05,atmosphereTaper:1.08,
 atmosphereSize:1.05,atmosphereOpacity:1,ambientMotion:3,
 nucleusScale:.7,nucleusInterior:.011,nucleusSpeed:.65,nucleusSweep:.28,
 nucleusSize:.75,nucleusOpacity:1,
});
function applyBetaOrbitStyles(root,settings=betaPreset){
 const styles={
  'path-width':`${settings.pathWidth}px`,'path-opacity':settings.pathOpacity,
  'path-blend':settings.pathBlend,'path-cap':settings.pathCap,
  'path-dash':settings.pathDash?`${settings.pathDash}px ${settings.pathGap}px`:'none',
  'circle-blend':settings.circleBlend,'circle-opacity':settings.circleOpacity,
  'circle-stroke':settings.circleStroke,'circle-stroke-width':`${settings.circleStrokeWidth}px`,
 };
 for(const [key,value]of Object.entries(styles))root.style.setProperty(`--mu-beta-${key}`,value);
}
window.MUOrbitLauncher=Object.freeze({betaPreset,applyBetaOrbitStyles,create(host,{particleOrbits=false,planetDiameter=4,staticOrbits=false}={}){
 if(!host)return null;
 const el=(tag,attrs,parent)=>{const node=document.createElementNS(NS,tag);Object.entries(attrs).forEach(([k,v])=>node.setAttribute(k,String(v)));parent.appendChild(node);return node;};
 const svg=el('svg',{viewBox:'0 0 64 64',width:64,height:64,focusable:'false','aria-hidden':'true'},host);
 const rings=[];
 const markDefaults={pathSpeed:1,circleSpeed:1,outerRadius:29,spacing:2,
  tiltFloor:4.5,tiltCeiling:.72,morphSpeed:.45,spin:.35,planeSpread:26,
  circleStagger:37,openDuration:3.7,openStagger:.4,closeDuration:4.2};
 const defaults=particleOrbits?betaPreset:markDefaults;
 let settings=defaults;
 if(particleOrbits)host.addEventListener('mu-beta-tuning',event=>{
  settings={...defaults,...event.detail};
  rings.forEach(draw);
  if(event.detail.restartEntrance)sync();
 });
 // Outside first: radii differ by 2px = 1px stroke plus 1px clear space.
 for(let i=0;i<9;i++){
  const radius=29-i*2;
  const plane=el('g',{},svg),spin=el('g',{},plane);
  const line=el('path',{class:'mu-orbit-line',style:'--mu-ripple-delay:'+((8-i)*.075)+'s',cx:0,cy:0,rx:radius,ry:radius,fill:'none',stroke:'currentColor','stroke-width':1},spin);
  const front=el('path',{class:'mu-orbit-line mu-orbit-front',style:'--mu-ripple-delay:'+((8-i)*.075)+'s',fill:'none',stroke:'currentColor','stroke-width':1},svg);
  const planet=el('circle',{cx:32+radius,cy:32,class:'mu-orbit-planet','data-mu-orbit-index':i,r:.825,fill:'currentColor',stroke:'currentColor','stroke-width':1,opacity:0},svg);
  rings.push({plane,spin,line,front,planet,angle:staticOrbits?120+i*43:0,circleAngle:0,open:staticOrbits?1:0,revealed:staticOrbits,index:i,handles:[]});
 }
 const centre=el('circle',{class:'mu-orbit-centre',cx:32,cy:32,r:7.5,fill:'currentColor',stroke:'currentColor','stroke-width':1},svg);
 if(particleOrbits){
  svg.setAttribute('data-mu-particle-orbits','');
  centre.setAttribute('class','mu-orbit-centre-mask');
  centre.setAttribute('fill','none');
  centre.setAttribute('stroke','none');
  for(const {line,front} of rings){
   for(const path of [line,front]){
    path.setAttribute('stroke-width','2');
   }
  }
 }
 function palette(orbitColour,planetColours){
  if(!particleOrbits)return;
  rings.forEach(({line,front,planet},index)=>{
   for(const node of [line,front])node.setAttribute('stroke',orbitColour);
   planet.style.setProperty('--mu-planet-colour',planetColours[index%planetColours.length]);
  });
 }

 // Front semicircles are painted above the nucleus; rear arcs remain below it.
 rings.forEach(r=>svg.appendChild(r.front));
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 let enabled=true,playing=false,visible=!document.hidden,frame=null,lastTime=null,startedAt=null;
 const stopFrame=()=>{if(frame!==null)window.cancelAnimationFrame(frame);frame=null;lastTime=null;startedAt=null;};
 const tick=time=>{
  if(!playing||!visible||reduced.matches){stopFrame();return;}
  if(startedAt===null)startedAt=time;
  const delta=lastTime===null?0:Math.min(time-lastTime,80);lastTime=time;
  for(const r of rings){
   // Entrance easing also controls angular speed: no full-speed jump on resume.
   // The opening tween already owns outside-in staggering.
   const step=settings.previewPaused?0:delta*360/((18-r.index*1.5)*1000)*r.open;
   r.angle+=step*settings.pathSpeed;
   r.circleAngle+=step*settings.circleSpeed;
   draw(r);
  }
  frame=window.requestAnimationFrame(tick);
 };
 const draw=r=>{
  // True 2D ellipse geometry: rotation only, never anisotropic group scaling.
  const radius=Math.max(2,settings.outerRadius-r.index*settings.spacing);
  // Continuous shape phase is driven by the same playback clock as rotation.
  // Stay away from a fully edge-on path, retaining readable, even strokes.
  const morph=(1-Math.cos(r.angle*Math.PI/180*settings.morphSpeed))/2;
  const min=Math.min(radius,settings.tiltFloor);
  const max=Math.min(radius,Math.max(min,radius*settings.tiltCeiling));
  const openMinor=min+(max-min)*morph;
  const minor=radius-(radius-openMinor)*r.open;
  const orientation=r.open*(r.index*settings.planeSpread-72),spin=r.angle*settings.spin;
  r.line.setAttribute('rx',String(radius));r.line.setAttribute('ry',String(minor));
  r.line.setAttribute('d',`M ${-radius} 0 A ${radius} ${minor} 0 0 1 ${radius} 0`);
  r.front.setAttribute('d',`M ${radius} 0 A ${radius} ${minor} 0 0 1 ${-radius} 0`);
  r.front.setAttribute('transform',`translate(32 32) rotate(${orientation+spin})`);
  r.plane.setAttribute('transform',`translate(32 32) rotate(${orientation})`);
  r.spin.setAttribute('transform',`rotate(${spin})`);
  const phase=(r.circleAngle+r.index*settings.circleStagger)*Math.PI/180,rotation=(orientation+spin)*Math.PI/180;
  const x=radius*Math.cos(phase),y=minor*Math.sin(phase);
  // SVG painter order supplies occlusion without tilting or scaling the mark.
  const behind=Math.sin(phase)<0;
  if(r.behind!==behind&&svg.insertBefore){
   if(behind)svg.insertBefore(r.planet,centre);else svg.appendChild(r.planet);
   r.behind=behind;
  }
  // Keep the orbital body diameter in CSS pixels as its SVG is resized.
  if(host.closest?.('.mu-large-logo')){
   const box=svg.getBoundingClientRect();
   const scale=Math.min(box.width,box.height)/64;
   if(scale>0)r.planet.setAttribute('r',String(planetDiameter/(2*scale)));
  }
  r.planet.setAttribute('cx',String(32+x*Math.cos(rotation)-y*Math.sin(rotation)));
  r.planet.setAttribute('cy',String(32+x*Math.sin(rotation)+y*Math.cos(rotation)));
  // Reveal instantly when the ellipse first reaches the central planet.
  // Once introduced, retain each electron through pause/stop and resume.
  // Its angle and visibility are never reset by closing the orbits.
  if(minor<=7.5)r.revealed=true;
  r.planet.setAttribute('opacity',r.revealed?'1':'0');
 };
 const clear=r=>{r.handles.forEach(h=>h.stop());r.handles=[];};
 const tween=(r,from,to,options,update)=>{
  const animate=window.Motion?.animate;
  if(!animate){update(to);return;}
  r.handles.push(animate(from,to,{...options,onUpdate:update}));
 };
 const sync=()=>{
  stopFrame();
  for(const r of rings){
   clear(r);
   if(staticOrbits||reduced.matches||!visible){draw(r);continue;}
   if(playing){
    tween(r,r.open,1,{duration:settings.openDuration,delay:r.index*settings.openStagger,ease:'easeInOut'},v=>{r.open=v;draw(r);});
    // Continuous rotation is owned by one frame loop, independent of entrance easing.
   }else{
    const currentSpeed=r.open;
    tween(r,r.open,0,{duration:settings.closeDuration,ease:'easeInOut'},v=>{r.open=v;draw(r);});
    const coast=(360/(18-r.index*1.5))*currentSpeed*settings.closeDuration/3;
    const startAngle=r.angle,startCircle=r.circleAngle;
    tween(r,0,1,{duration:settings.closeDuration,ease:t=>1-Math.pow(1-t,3)},value=>{
     r.angle=startAngle+coast*settings.pathSpeed*value;
     r.circleAngle=startCircle+coast*settings.circleSpeed*value;
     draw(r);
    });
   }
  }
  if(playing&&visible&&!reduced.matches&&!staticOrbits)frame=window.requestAnimationFrame(tick);
 };
 rings.forEach(draw);
 const motionChange=()=>sync();reduced.addEventListener('change',motionChange);
 const visibility=()=>{visible=enabled&&!document.hidden;sync();};document.addEventListener('visibilitychange',visibility);
 return Object.freeze({palette,visible(value){value=Boolean(value);if(enabled===value)return;enabled=value;visible=enabled&&!document.hidden;sync();},play(value){value=Boolean(value);if(value===playing)return;playing=value;sync();},destroy(){stopFrame();rings.forEach(clear);reduced.removeEventListener('change',motionChange);document.removeEventListener('visibilitychange',visibility);svg.remove();}});
}});
})();
