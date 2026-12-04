import {buildDome} from './geometry.mjs';
import {PARTICLES,hash,chaosPoint} from './mu-source.mjs';
const $=id=>document.getElementById(id),canvas=$('scene'),tile=new URLSearchParams(location.search).has('tile');
document.body.classList.toggle('tile',tile);
const DURATION=148,reduce=matchMedia('(prefers-reduced-motion: reduce)'),dome=buildDome();
let audioLevel=0,ambientClock=0,pixelRatio=1;
let time=tile||reduce.matches?DURATION:0,playing=!tile&&!reduce.matches,auto=false,visible=true,raf=0,last=0,yaw=0,pitch=.10,zoom=1;
const gl=canvas.getContext('webgl',{alpha:false,antialias:false,powerPreference:'low-power'});
if(!gl){$('error').hidden=false;$('error').textContent='This artwork needs WebGL. Please open it in a browser with hardware acceleration enabled.';throw Error('WebGL unavailable');}
const common=`precision highp float; uniform float clock,audioClock,audioLevel,ambientClock; uniform vec3 previewStyle; uniform vec2 resolution,guideShape; uniform vec3 view,focus,guideAxis,guideAnchor,guideUp; varying float opacity;
vec3 blueprint(vec3 p){float y=dot(p-guideAnchor,guideUp);return p+(guideAxis*guideShape.x+guideUp*guideShape.y)*y*(1.-smoothstep(25.,31.,clock));}
vec4 project(vec3 p){
if(audioLevel>0.){float beat=audioClock*24.;p+=audioLevel*.085*vec3(sin(beat+p.y*5.2),cos(beat*.83+p.x*4.4),sin(beat*.93+p.z*6.1));}
p-=focus;float cy=cos(view.x),sy=sin(view.x),cp=cos(view.y),sp=sin(view.y);p=vec3(p.x*cy+p.z*sy,p.y,-p.x*sy+p.z*cy);p=vec3(p.x,p.y*cp-p.z*sp,p.y*sp+p.z*cp);float z=4.6-p.z;float scale=3.2*view.z*min(1.,resolution.x/resolution.y);return vec4(p.x*scale*resolution.y/resolution.x,p.y*scale,z*.01,z);}`;
function program(v, points=false){const p=gl.createProgram();for(const [type,source] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,points?'precision highp float; varying float opacity, grain; uniform float detail; void main(){if(grain>=opacity*detail) discard;gl_FragColor=vec4(.91,.94,.96,1.);}':'precision mediump float; varying float opacity; uniform float detail; void main(){gl_FragColor=vec4(.91,.94,.96,opacity*detail);}']]){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s);}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;}
const pointProgram=program(common+`attribute vec3 origin,target,contact;attribute vec2 timing;attribute float seed;varying float grain;
void main(){float t=clock-timing.x;float k=clamp(t/max(.02,timing.y),0.,1.);float approach=smoothstep(0.,.66,k);float lock=smoothstep(.66,1.,k);vec3 noise=vec3(sin(ambientClock*.7+seed),cos(ambientClock*.51+seed*1.3),sin(ambientClock*.43+seed*1.7))*.045*previewStyle.z;vec3 p=mix(origin+noise,blueprint(contact),approach);p=mix(p,blueprint(target),lock)+noise*lock*.09*step(.01,previewStyle.x);gl_Position=project(p);grain=fract(sin(seed*127.1+9.7)*43758.5453);gl_PointSize=previewStyle.x>0.?previewStyle.x*(1.+step(.5,fract(seed*17.))):1.;float depth=clamp(1.-(4.6-p.z)*.035,.20,.9);opacity=mix(.42, .94,lock)*depth;if(timing.x>180.)opacity*=1.-smoothstep(25.,145.,clock);opacity*=1.-smoothstep(146.,148.,clock);}`,true);
// Extrude each projected edge into a two-CSS-pixel strip. WebGL lineWidth is
// limited to one pixel on many implementations, including ANGLE.
const lineProgram=program(common+`attribute vec3 start,end;attribute vec4 timing;attribute vec2 corner;
uniform float pixelRatio;
void main(){
 float t=clamp((clock-timing.x)/timing.y,0.,1.);float steps=timing.w;
 float s=t*steps;float growth=t>=1.?1.:(floor(s)+smoothstep(.66,1.,fract(s)))/steps;
 vec3 a=blueprint(start),b=blueprint(mix(start,end,growth));
 vec4 aClip=project(a),bClip=project(b);
 vec2 direction=(bClip.xy/bClip.w-aClip.xy/aClip.w)*resolution;
 vec2 normal=vec2(-direction.y,direction.x)/max(.001,length(direction));
 vec4 clip=mix(aClip,bClip,corner.x);
 clip.xy+=normal*corner.y*2.*pixelRatio*clip.w/resolution;
 gl_Position=clip;
 opacity=(growth>0.?1.:0.)*timing.z*clamp(.72+mix(a.z,b.z,corner.x)*.25,.18,.94);
}`);
const N=PARTICLES,origin=new Float32Array(N*3),target=new Float32Array(N*3),contact=new Float32Array(N*3),timing=new Float32Array(N*2),seeds=new Float32Array(N);
for(let i=0;i<N;i++){origin.set(chaosPoint(i),i*3);target.set(chaosPoint(i),i*3);contact.set(chaosPoint(i),i*3);timing.set([999,1],i*2);seeds[i]=hash(i+4)*Math.PI*2;}
// Stable random identities from the original MU Alpha field, with a central seed.
const order=Uint32Array.from({length:N},(_,i)=>i);let rand=6701967;for(let i=N-1;i>0;i--){rand=(Math.imul(rand,1664525)+1013904223)>>>0;const j=Math.floor(rand/4294967296*(i+1));[order[i],order[j]]=[order[j],order[i]];}
let central=0,dist=Infinity;for(let i=0;i<N;i++){const p=chaosPoint(i),d=p[0]**2+p[1]**2+(p[2]-.5)**2;if(d<dist){dist=d;central=i;}}
const centralAt=order.indexOf(central);[order[0],order[centralAt]]=[order[centralAt],order[0]];
const corners=[[0,-1],[0,1],[1,-1],[1,-1],[0,1],[1,1]];
const lines=[],events=[],innerEdgeCount=dome.edges.filter(e=>e.layer===1).length,firstWeb=dome.edges.findIndex(e=>e.layer===2);let cursor=0;
const seedPoint=dome.points[dome.edges[dome.sequence[0]].a];target.set(seedPoint,central*3);contact.set(seedPoint,central*3);timing.set([2.5,1.5],central*2);cursor++;
for(let s=0;s<dome.sequence.length;s++){
 const edge=dome.edges[dome.sequence[s]],a=dome.points[edge.a],b=dome.points[edge.b],layer=edge.layer;
 let start,duration;if(s<3){start=4+s*7;duration=7;}else if(layer===0){start=25+(s-3)/(dome.outerEdges-3)*75;duration=1.4;}else if(layer===1){start=102+(s-dome.outerEdges)/innerEdgeCount*18;duration=.8;}else{start=122+(s-firstWeb)/(dome.edges.length-firstWeb)*24;duration=.6;}
 const samples=s<3?16:4,brightness=layer===0?.64:layer===1?.22:.12;
 for(const corner of corners)lines.push(...a,...b,start,duration,brightness,samples,...corner);
 for(let j=1;j<=samples&&cursor<N;j++,cursor++){
  const id=order[cursor],q=a.map((x,k)=>x+(b[k]-x)*j/samples),prev=a.map((x,k)=>x+(b[k]-x)*(j-1)/samples);
  target.set(q,id*3);contact.set(prev,id*3);timing.set([start+(j-1)*duration/samples,duration/samples],id*2);
 }
 events.push({start,end:start+duration,layer});
}
function buffer(data){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return b;}
const attrs={origin:buffer(origin),target:buffer(target),contact:buffer(contact),timing:buffer(timing),seed:buffer(seeds)},lineBuffer=buffer(new Float32Array(lines));
function attr(p,name,b,size,stride=0,offset=0){const a=gl.getAttribLocation(p,name);if(a<0)return;gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,size,gl.FLOAT,false,stride,offset);}
const firstCenter=[0,1,2].map(k=>dome.outerFaces[dome.firstFace].reduce((s,i)=>s+dome.points[i][k],0)/3),ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const [ga,gb,gc]=dome.outerFaces[dome.firstFace].map(i=>dome.points[i]),sub=(a,b)=>a.map((x,k)=>x-b[k]),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),length=Math.hypot(...sub(gb,ga)),axis=sub(gb,ga).map(x=>x/length),ac=sub(gc,ga),xc=dot(ac,axis),upRaw=ac.map((x,k)=>x-axis[k]*xc),yc=Math.hypot(...upRaw),up=upRaw.map(x=>x/yc),guide=[(length/2-xc)/yc,(length*Math.sqrt(3)/2)/yc-1];
function uniforms(p){const close=(1-ease((time-25)/55))*ease((time-2)/2);gl.useProgram(p);const look=window.StudioParticlePreviewStyle;
 gl.uniform3f(gl.getUniformLocation(p,'previewStyle'),look?.size??0,look?.density??1,look?.ambient??1);
 gl.uniform1f(gl.getUniformLocation(p,'ambientClock'),look?ambientClock:time);
 gl.uniform1f(gl.getUniformLocation(p,'detail'),(look?.density??1)*Math.min(1,Math.max(.28,Math.min(canvas.width,canvas.height)/1100)));gl.uniform1f(gl.getUniformLocation(p,'clock'),time);gl.uniform1f(gl.getUniformLocation(p,'audioClock'),performance.now()/1000);gl.uniform1f(gl.getUniformLocation(p,'audioLevel'),audioLevel);gl.uniform2f(gl.getUniformLocation(p,'resolution'),canvas.width,canvas.height);gl.uniform3f(gl.getUniformLocation(p,'view'),yaw,pitch,zoom*(tile?1.18:1+close*4));gl.uniform3f(gl.getUniformLocation(p,'focus'),firstCenter[0]*close,.20+(firstCenter[1]-.20)*close,firstCenter[2]*close);gl.uniform3fv(gl.getUniformLocation(p,'guideAnchor'),ga);gl.uniform3fv(gl.getUniformLocation(p,'guideAxis'),axis);gl.uniform3fv(gl.getUniformLocation(p,'guideUp'),up);gl.uniform2fv(gl.getUniformLocation(p,'guideShape'),guide);}
gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(3/255,4/255,5/255,1);
function resize(){const r=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);pixelRatio=dpr;canvas.width=Math.max(1,Math.round(r.width*dpr));canvas.height=Math.max(1,Math.round(r.height*dpr));gl.viewport(0,0,canvas.width,canvas.height);draw();}
let statusStamp=-1;
function draw(){
 gl.clear(gl.COLOR_BUFFER_BIT);
 if(time<DURATION){
  uniforms(pointProgram);
  for(const [name,size] of [['origin',3],['target',3],['contact',3],['timing',2],['seed',1]])attr(pointProgram,name,attrs[name],size);
  gl.drawArrays(gl.POINTS,0,N);
 }
 uniforms(lineProgram);
 gl.uniform1f(gl.getUniformLocation(lineProgram,'pixelRatio'),pixelRatio);
 attr(lineProgram,'start',lineBuffer,3,48,0);attr(lineProgram,'end',lineBuffer,3,48,12);
 attr(lineProgram,'timing',lineBuffer,4,48,24);attr(lineProgram,'corner',lineBuffer,2,48,40);
 gl.drawArrays(gl.TRIANGLES,0,lines.length/12);
 if(tile)return;
 $('progress').value=time/DURATION;
 if(Math.floor(time*4)!==statusStamp){statusStamp=Math.floor(time*4);const built=events.filter(e=>e.end<=time).length;
  $('count').textContent=`${built.toLocaleString()} / ${events.length.toLocaleString()} connections`;
  $('phase').textContent=time<4?'Alpha / separate particles':time<11?'01 / the first line':time<18?'02 / the second line':time<25?'03 / a triangle':time<102?'04 / outer geodesic lattice':time<122?'05 / inner hexagonal lattice':time<147?'06 / tetrahedral web':"Expo '67 / the completed dome";
  document.body.dataset.phase=$('phase').textContent;document.body.dataset.connections=built;
 }
}
function tick(now){raf=0;if(!visible||document.hidden)return;const dt=last?Math.min((now-last)/1000,.05):0;last=now;if(!reduce.matches)ambientClock+=dt;if(playing)time=Math.min(DURATION,time+dt);if(auto&&!reduce.matches)yaw+=dt*.09;if(time===DURATION&&playing){playing=false;updatePlay();}draw();if((window.StudioParticlePreviewStyle?.ambient>0&&!reduce.matches)||playing||(auto&&!reduce.matches)||audioLevel>0)raf=requestAnimationFrame(tick);}
addEventListener('studio-particle-preview-style',()=>{draw();wake();});
function wake(){if(!raf&&visible&&!document.hidden){last=0;raf=requestAnimationFrame(tick);}}
function updatePlay(){$('play').textContent=playing?'Pause':'Play';$('play').setAttribute('aria-label',playing?'Pause construction':'Play construction');}
$('play').onclick=()=>{playing=!playing;if(playing&&time===DURATION)time=0;updatePlay();wake();};
$('replay').onclick=()=>{time=0;playing=true;updatePlay();wake();};
$('complete').onclick=()=>{time=DURATION;playing=false;updatePlay();draw();};
$('progress').oninput=e=>{time=Number(e.target.value)*DURATION;playing=false;updatePlay();draw();};
$('spin').onclick=()=>{auto=!auto;$('spin').setAttribute('aria-pressed',String(auto));wake();};
function reset(){yaw=0;pitch=.10;zoom=1;draw();}$('reset').onclick=reset;
$('fullscreen').onclick=()=>{const result=document.fullscreenElement?document.exitFullscreen?.():$('experience').requestFullscreen?.();result?.catch(()=>{$('fullscreen').textContent='Full screen unavailable';});};
const pointers=new Map();let pinch=0;
canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;pointers.set(e.pointerId,[e.clientX,e.clientY]);canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});if(pointers.size===2){const [a,b]=[...pointers.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1]);}});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const prev=pointers.get(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size===2){const [a,b]=[...pointers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch>0)zoom=Math.max(.45,Math.min(6,zoom*d/pinch));pinch=d;}else{yaw+=(e.clientX-prev[0])*.006;pitch+=(e.clientY-prev[1])*.006;}draw();});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{pointers.delete(e.pointerId);pinch=0;});
canvas.addEventListener('keydown',e=>{let handled=true;switch(e.key){case'ArrowLeft':yaw-=.1;break;case'ArrowRight':yaw+=.1;break;case'ArrowUp':pitch-=.1;break;case'ArrowDown':pitch+=.1;break;case'+':case'=':zoom=Math.min(6,zoom*1.1);break;case'-':zoom=Math.max(.45,zoom/1.1);break;case'Home':reset();break;default:handled=false;}if(handled){e.preventDefault();draw();}});
if (!tile) {
 const toggle=$('audio-response'),sources=$('expo67-audio-sources');
 let host=window,detach;
 try { if (parent.location.origin===location.origin) host=parent; } catch {}
 const syncAudio=()=>{
  audioLevel=reduce.matches?0:host.MUAudioResponse?.displacement()??0;
  wake();
 };
 const connect=()=>{
  const player=host.StudioSoundCloudPlayer;
  if (!detach&&player?.mountAudioControls) {
   detach=player.mountAudioControls(toggle,sources);
   toggle.hidden=false;
  }
  host.addEventListener('mu-player-ready',connect);
  host.addEventListener('mu-audio-response',syncAudio);
  syncAudio();
 };
 addEventListener('pagehide',()=>{
  host.removeEventListener('mu-player-ready',connect);
  host.removeEventListener('mu-audio-response',syncAudio);
  detach?.();
  detach=undefined;
 });
 addEventListener('pageshow',connect);
 connect();
}
new ResizeObserver(resize).observe(canvas);
document.addEventListener('visibilitychange',()=>{last=0;wake();});
new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)wake();}).observe(canvas);
addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==parent)return;
 if(e.data?.type==='expo67-visibility'){
  visible=Boolean(e.data.visible);
  if(tile)auto=e.data.rotate===true;
  if(visible)wake();
 }else if(tile&&e.data?.type==='studio-portfolio-tile-turn'&&Number.isFinite(e.data.x)&&Number.isFinite(e.data.y)){
  yaw+=e.data.x*.006;
  pitch+=e.data.y*.006;
  document.body.dataset.tileYaw=String(yaw);
  draw();
 }
});
reduce.addEventListener('change',()=>{if(reduce.matches){auto=false;playing=false;$('spin').setAttribute('aria-pressed','false');updatePlay();draw();}});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();playing=false;$('error').hidden=false;$('error').textContent='The graphics context was interrupted. Reload the artwork to continue.';});
updatePlay();resize();wake();parent.postMessage({type:'expo67-ready'},location.origin);
