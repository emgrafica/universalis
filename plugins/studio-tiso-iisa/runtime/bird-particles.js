window.TISOLegacyParticles=window.TISOParticles;delete window.TISOParticles;
/* TISO 19-object particle library. MU v1.17.1/Milkmaid v0.3.0 geometry; IISA library v1.1.0 material data. */
(()=>{'use strict';if(window.TISOParticles)return;
if(!document.querySelector('[data-library-error]')){const e=document.createElement('span');e.dataset.libraryError='';e.hidden=true;document.body.append(e);}
const assetProfiles=new Map();const registry=new IISARegistry(window.TISO_IISA_PROFILES),instances=[],clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
const hash=i=>{const s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s);};
const seedBytes=new Uint32Array(4);if(globalThis.crypto?.getRandomValues)crypto.getRandomValues(seedBytes);else for(let i=0;i<4;i++)seedBytes[i]=Math.floor(Math.random()*4294967296);
const pageSeed=Array.from(seedBytes).map(n=>n.toString(16).padStart(8,'0')).join('');
const rnd=()=>{let n=seedBytes[0]||123456789;n^=n<<13;n^=n>>>17;n^=n<<5;seedBytes[0]=n>>>0;return (n>>>0)/4294967296;};
const assigned=registry.profiles.slice();for(let i=assigned.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[assigned[i],assigned[j]]=[assigned[j],assigned[i]];}
const canvas=document.createElement('canvas');canvas.className='tiso-shared-stage';canvas.setAttribute('aria-hidden','true');// Off-DOM WebGL renderer; visible surfaces belong to their cards.
const gl=canvas.getContext('webgl',{alpha:true,antialias:false});
let keyboard=false;document.addEventListener('keydown',()=>keyboard=true,true);document.addEventListener('pointerdown',()=>keyboard=false,true);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function ease(x){if(x<=0)return 0;if(x>=1)return 1;let lo=0,hi=1,t=x;for(let i=0;i<14;i++){t=(lo+hi)/2;const u=1-t,px=3*u*u*t*.22+3*u*t*t*.2+t*t*t;if(px<x)lo=t;else hi=t;}return 3*(1-t)*(1-t)*t*.8+3*(1-t)*t*t+t*t*t;}
function sequence(progress){const s=progress*8.3,e=s<=4.6?0:ease((s-4.6)/3.7);return {scatter:s<3.7?1-ease(s/3.7):0,pitch:mix(-Math.PI/3,0,e),depth:4,yaw:-Math.PI/180};}
const vs=`precision highp float;
attribute vec3 aOrigin;attribute vec3 aDelta;attribute vec4 aInfo;attribute vec3 aNormal;
uniform mediump float uPaletteCount;uniform float uAudio,uAudioTime,uDepth,uScatter,uTime,uYaw,uPitch,uScale,uPointSize,uDpr,uCell,uSheen;uniform vec2 uSize;uniform vec3 uPreviewStyle;
varying float vIndex;
void main(){
 float seed=aInfo.x;
 vec3 noise=vec3(sin(uTime*.7+seed),cos(uTime*.51+seed*1.3),sin(uTime*.43+seed*1.7))*.045*(uPreviewStyle.x>0.?max(uScatter,.035):uScatter)*uPreviewStyle.z;
 vec3 p=vec3(aOrigin.xy,aOrigin.z*uDepth)+aDelta*uScatter+noise;
 if(uAudio>0.){float beat=uAudioTime*27.+seed;p+=uAudio*vec3(sin(beat+p.y*5.),cos(beat*.83+p.x*4.),sin(beat*.92+p.z*6.))*.115;}
 float cy=cos(uYaw),sy=sin(uYaw),cx=cos(uPitch),sx=sin(uPitch);
 vec3 turned=vec3(p.x*cy+p.z*sy,p.y,-p.x*sy+p.z*cy);
 turned=vec3(turned.x,turned.y*cx-turned.z*sx,turned.y*sx+turned.z*cx);
 gl_Position=vec4(turned.x*uScale*2./uSize.x,turned.y*uScale*2./uSize.y,-turned.z/8.,1.);
 gl_PointSize=uPreviewStyle.x>0.?uPreviewStyle.x*(1.+step(.5,fract(seed*17.))):uPointSize;
  if(fract(sin(seed*91.3458+17.17)*47453.5453)>=uPreviewStyle.y)gl_Position=vec4(2.,2.,2.,1.);
 // Tilt each microfacet with the derivative of MU's actual XYZ motion.
 vec3 n=normalize(aNormal+vec3(cos(uTime*.7+seed),-sin(uTime*.51+seed*1.3),cos(uTime*.43+seed*1.7))*.32*uScatter);
 n=vec3(n.x*cy+n.z*sy,n.y,-n.x*sy+n.z*cy);n=vec3(n.x,n.y*cx-n.z*sx,n.y*sx+n.z*cx);
 float incidence=clamp(dot(n,normalize(vec3(-.4,.55,1.))),-1.,1.);
 // Angle-dependent thin-film-inspired phase, constrained to sampled colours.
 float optical=sin(incidence*14.0+aInfo.w*4.0);
 float band=floor(clamp(aInfo.y+optical*uSheen*2.8,0.,(uPaletteCount-1.))+.5);
 vIndex=aInfo.z>.5?aInfo.y:band;
}`;
const fs=`precision mediump float;uniform sampler2D uPalette;uniform float uPaletteCount;varying float vIndex;void main(){vec3 c=texture2D(uPalette,vec2((floor(vIndex+.5)+.5)/uPaletteCount,.5)).rgb;gl_FragColor=vec4(c,1.);}`;
let program,uniforms={};
if(gl){try{const compile=(kind,src)=>{const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vs));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));for(const n of ['uAudio','uAudioTime','uDepth','uScatter','uTime','uYaw','uPitch','uScale','uPointSize','uDpr','uCell','uPreviewStyle','uSize','uNormalCoupling','uPalette','uPaletteCount','uSheen','uRoughness','uGain','uFrequency','uRefInc','uExponent','uSpecular','uHighlightSat','uLight'])uniforms[n]=gl.getUniformLocation(program,n);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);}catch(e){document.querySelector('[data-library-error]').textContent='Particle renderer: '+e.message;}}
else {document.querySelector('[data-library-error]').textContent='WebGL is required to view the particle animations.';}
function build(instance){if(instance.loading||instance.ready)return;instance.loading=true;const buildToken=(instance.buildToken||0)+1;instance.buildToken=buildToken;const image=new Image();image.onerror=()=>{instance.status.textContent='Unable to load form';};image.onload=()=>{if(instance.destroyed||instance.buildToken!==buildToken)return;try{
const tmp=document.createElement('canvas');tmp.width=image.width;tmp.height=image.height;const ctx=tmp.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,image.width,image.height).data;
const aspect=image.width/image.height,cols=Math.max(24,Math.min(180,Math.floor(Math.sqrt(42000*aspect)))),rows=Math.floor(Math.min(42000/cols,cols/aspect));instance.cell=1.8/rows;instance.aspect=aspect;
const at=(u,v)=>{const k=(clamp(Math.floor(v*image.height),0,image.height-1)*image.width+clamp(Math.floor(u*image.width),0,image.width-1))*4;return [(pixels[k]*.2126+pixels[k+1]*.7152+pixels[k+2]*.0722)/255,pixels[k+3],pixels[k],pixels[k+1],pixels[k+2]];};
const data=[],profile=instance.profile,material=instance.material;
for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const i=y*cols+x,u=(x+.5)/cols,v=(y+.5)/rows,p=at(u,v);if(p[1]<128)continue;
const z=(p[0]-.5)*.7,a=hash(i+1)*Math.PI*2,zz=hash(i+2)*2-1,r=(.18+hash(i+3)*.52)*(1.8/1.68),side=Math.sqrt(1-zz*zz),seed=hash(i+4)*Math.PI*2;
// Match the same approved image colours to its named released IISA palette.
let base=0,best=Infinity;for(let j=0;j<profile.palette.length;j++){const c=profile.palette[j].rgb,dist=(p[2]-c[0])**2+(p[3]-c[1])**2+(p[4]-c[2])**2;if(dist<best){best=dist;base=j;}}const neighbours=[base,base,base];
const nx=-(at(u+1/image.width,v)[0]-at(u-1/image.width,v)[0])*1.2,ny=(at(u,v+1/image.height)[0]-at(u,v-1/image.height)[0])*1.2;
data.push((u-.5)*1.8*aspect,(.5-v)*1.8,z,Math.cos(a)*side*r,Math.sin(a)*side*r,zz*r*.85,seed,base,0,0,nx,ny,1,...neighbours.slice(0,3));}
instance.count=data.length/16;instance.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,instance.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
instance.texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,instance.texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);const colourBytes=new Uint8Array(profile.palette.flatMap(c=>[...c.rgb,255]));gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,profile.palette.length,1,0,gl.RGBA,gl.UNSIGNED_BYTE,colourBytes);
instance.ready=true;instance.status.textContent='Rotating';instance.container.dataset.particleCount=instance.count;
}catch(e){instance.status.textContent='Particle error: '+e.message;}};image.src=instance.asset.formImage;}
function mount(container,{assetId,profileId,seed,cardPreview=false}={}){
if(!assetId?.startsWith("IISA_Bird_"))return TISOLegacyParticles.mount(container,{assetId,profileId,seed,cardPreview});
const asset=window.TISO_FORMS.find(a=>a.id===assetId);if(!asset)throw Error('Unknown TISO asset: '+assetId);
const profile=profileId?registry.choose({profileId}):seed?registry.choose({mode:'seeded-random',seed,itemId:assetId}):(assetProfiles.get(assetId)||assigned[assetProfiles.size%assigned.length]);assetProfiles.set(assetId,profile);
const surface=document.createElement('canvas');surface.className='tiso-card-stage';surface.setAttribute('aria-hidden','true');container.prepend(surface);const context=surface.getContext('2d');
const instance={surface,context,container,asset,profile,cardPreview,material:new IISAMaterial(profile),colourPhase:rnd(),progress:1,clock:0,spin:0,motion:IISABirdMotion.create(),hover:false,focus:false,touch:false,ready:false,loading:false,visible:true,treatment:null,status:container.querySelector('[data-status]')};
container.querySelector('[data-profile]').textContent=profile.name+' · IISA 1.1.0';container.dataset.profileId=profile.profileId;container.dataset.technicalId=profile.technicalId;container.dataset.phase='rotating';
container.setAttribute('aria-label',asset.title+'. Hover to pause rotation. Drag horizontally or use arrow keys to turn.');
const active=()=>instance.hover||instance.focus||instance.touch||container.matches(':hover')||!!container.closest('.studio-portfolio-item')?.matches(':hover, :focus-within');
container.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')instance.hover=true;});container.addEventListener('pointerleave',()=>{instance.hover=false;instance.material.resetLight();});container.addEventListener('focus',()=>{instance.focus=true;});container.addEventListener('blur',()=>{instance.focus=false;instance.touch=false;});
let pointer=null;container.addEventListener('pointerdown',e=>{if(e.button!==undefined&&e.button!==0)return;pointer={id:e.pointerId,x:e.clientX,start:e.clientX,moved:false,type:e.pointerType};if(e.pointerType!=='touch')container.setPointerCapture(e.pointerId);});
container.addEventListener('pointermove',e=>{const rect=container.getBoundingClientRect();if(pointer&&pointer.id===e.pointerId){const dx=e.clientX-pointer.x;if(Math.abs(e.clientX-pointer.start)>5)pointer.moved=true;IISABirdMotion.setTurn(instance.motion,clamp(IISABirdMotion.state(instance.motion).yaw*180/Math.PI+dx*.008*180/Math.PI,-180,180));pointer.x=e.clientX;}});
container.addEventListener('pointerup',e=>{if(pointer?.id===e.pointerId){if(pointer.type==='touch'&&!pointer.moved)instance.touch=!instance.touch;pointer=null;}});container.addEventListener('pointercancel',()=>{pointer=null;});container.addEventListener('lostpointercapture',()=>{pointer=null;});
container.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();IISABirdMotion.setTurn(instance.motion,clamp(IISABirdMotion.state(instance.motion).yaw*180/Math.PI+(e.key==='ArrowLeft'?-5:5),-180,180));}if(e.key==='Escape'){instance.focus=false;instance.touch=false;container.blur();}});
instance.isActive=active;instances.push(instance);return {get assetId(){return asset.id;},get profileId(){return profile.profileId;},get phase(){return instance.container.dataset.phase;},activate(value){instance.touch=!!value;},rotateBy(radians){const yaw=IISABirdMotion.state(instance.motion).yaw+radians;IISABirdMotion.setTurn(instance.motion,((yaw*180/Math.PI+540)%360)-180);},setTurn(degrees){IISABirdMotion.setTurn(instance.motion,clamp(degrees,-180,180));},getTurn(){return IISABirdMotion.state(instance.motion).yaw*180/Math.PI;},setProfile(profileId){const next=registry.choose({profileId});instance.profile=next;instance.material.setProfile(next);instance.material.resetLight();instance.buildToken=(instance.buildToken||0)+1;if(instance.buffer)gl.deleteBuffer(instance.buffer);if(instance.texture)gl.deleteTexture(instance.texture);instance.buffer=instance.texture=null;instance.loading=false;instance.ready=false;container.dataset.profileId=next.profileId;container.dataset.technicalId=next.technicalId;container.querySelector('[data-profile]').textContent=next.name+' · IISA 1.0.0';},destroy(){instance.destroyed=true;surface.remove();if(instance.buffer)gl?.deleteBuffer(instance.buffer);if(instance.texture)gl?.deleteTexture(instance.texture);const index=instances.indexOf(instance);if(index>=0)instances.splice(index,1);}};
}
function draw(instance,rect,dpr,dt){const state=IISABirdMotion.state(instance.motion);instance.container.dataset.spinRadians=String(state.yaw);instance.container.dataset.pitchRadians=String(state.pitch);instance.container.dataset.progress='1';const profile=instance.profile,r=profile.response;instance.material.update(dt);const light=instance.material.light,ref=r.referenceLight,refn=r.referenceNormal;const refInc=ref.reduce((s,v,i)=>s+v*refn[i],0)/(Math.hypot(...ref)*Math.hypot(...refn));
const x=0,y=0,w=rect.width*dpr,h=rect.height*dpr;gl.viewport(Math.round(x),Math.round(y),Math.round(w),Math.round(h));const left=Math.max(0,Math.round(x)),bottom=Math.max(0,Math.round(y));gl.scissor(left,bottom,Math.max(0,Math.min(canvas.width,Math.round(x+w))-left),Math.max(0,Math.min(canvas.height,Math.round(y+h))-bottom));
gl.bindBuffer(gl.ARRAY_BUFFER,instance.buffer);for(const [name,n,offset] of [['aOrigin',3,0],['aDelta',3,3],['aInfo',4,6],['aNormal',3,10],['aNeighbours',3,13]]){const loc=gl.getAttribLocation(program,name);if(loc>=0){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,gl.FLOAT,false,64,offset*4);}}
gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,instance.texture);gl.uniform1i(uniforms.uPalette,0);gl.uniform2f(uniforms.uSize,rect.width,rect.height);
const preview=window.StudioParticlePreviewStyle;
gl.uniform3f(uniforms.uPreviewStyle,preview?.size??0,preview?.density??1,preview?.ambient??1);gl.uniform3fv(uniforms.uLight,light);
// Conservative framing for every spin angle, both preset tilts, and the cloud.
const sy=Math.abs(Math.sin(state.yaw)),cy=Math.abs(Math.cos(state.yaw)),sp=Math.abs(Math.sin(state.pitch)),cp=Math.abs(Math.cos(state.pitch)),radius=.8*state.scatter;
const halfX=.9*instance.aspect*cy+.35*state.depth*sy+radius,halfY=.9*cp+(.9*instance.aspect*sy+.35*state.depth*cy)*sp+radius,scale=Math.min(rect.width/(2*halfX+.18),rect.height/(2*halfY+.18));
for(const [key,value] of Object.entries({uAudio:instance.container.hasAttribute('data-audio-displacement')?(window.MUAudioResponse?.displacement()??0):0,uAudioTime:performance.now()/1000,uDepth:state.depth,uScatter:state.scatter,uTime:instance.clock,uYaw:state.yaw,uPitch:state.pitch,uScale:scale,uPointSize:window.TISOParticles.pointSize(instance.container),uDpr:dpr,uCell:instance.cell,uNormalCoupling:r.motionNormalCoupling,uPaletteCount:profile.palette.length,uSheen:state.sheen,uRoughness:r.roughness,uGain:r.pointerLightGain*r.responseGain,uFrequency:r.angleFrequency,uRefInc:refInc,uExponent:r.specularExponent,uSpecular:r.specularStrength,uHighlightSat:r.highlightSaturation}))gl.uniform1f(uniforms[key],value);gl.drawArrays(gl.POINTS,0,instance.count);}
let last=null,rendered=-Infinity;
function tick(now){requestAnimationFrame(tick);if(!gl||!program||document.hidden){last=null;return;}const dt=last===null?0:Math.min(.08,(now-last)/1000);last=now;const step=rendered===-Infinity?0:Math.min(.1,(now-rendered)/1000);rendered=now;
const dpr=Math.min(devicePixelRatio||1,2);
for(const instance of instances){if(instance.destroyed||!instance.container.isConnected||instance.container.closest('[inert]'))continue;const rect=instance.container.getBoundingClientRect();if(rect.bottom<0||rect.top>innerHeight||rect.right<0||rect.left>innerWidth||rect.width===0||rect.height===0)continue;if(!instance.ready){build(instance);continue;}
const active=instance.isActive(),paused=reduced.matches||(!instance.cardPreview&&active);
const hovered=instance.cardPreview&&instance.container.closest('.ap-card')?.matches(':hover,:focus-within');
const elapsed=instance.cardPreview&&!hovered?dt*.35:dt;
IISABirdMotion.advance(instance.motion,elapsed,paused);if(!paused)instance.clock+=elapsed;
const phase=paused?'paused':'rotating';if(instance.container.dataset.phase!==phase){instance.container.dataset.phase=phase;instance.status.textContent=paused?'Rotation paused; manual Turn available':'Rotating';}const W=Math.round(rect.width*dpr),H=Math.round(rect.height*dpr);if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}gl.disable(gl.SCISSOR_TEST);gl.viewport(0,0,W,H);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.SCISSOR_TEST);gl.useProgram(program);draw(instance,rect,dpr,step);
const surface=instance.surface,ctx=instance.context;if(surface.width!==W||surface.height!==H){surface.width=W;surface.height=H;}ctx.clearRect(0,0,W,H);ctx.drawImage(canvas,0,0);}

}
window.TISOParticles={mount,pointSize:TISOLegacyParticles.pointSize,seed:pageSeed,sequence,session(){return {schema:'tiso.particle-library-session',version:'1.0.0-candidate',iisaRelease:'1.0.0',seed:pageSeed,exportedAt:new Date().toISOString(),animation:IISABirdMotion.config,assignments:instances.filter(i=>!i.destroyed).map(i=>({assetId:i.asset.id,masterId:i.asset.masterId,sourceSha256:i.asset.sourceSha256,profileId:i.profile.profileId,technicalId:i.profile.technicalId,colourPhase:i.colourPhase,spinRadians:i.spin,progress:i.progress}))};}};
requestAnimationFrame(tick);
})();
