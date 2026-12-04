/* One particle population and one chaos/form transition for every MU visual phase. */
import * as THREE from 'three/webgpu';
import {attribute,vec3,positionLocal,uniform,uv,smoothstep,float,mix,sin,cos} from 'three/tsl';
import {motionValue,animate} from 'motion';import {threeEffect} from 'motion/three';
import {buildCleanVitruvian,VISUAL_RADIUS} from './clean-vitruvian.mjs';
import {surroundForm,attraction} from './energy-field.mjs';
import {createMarkProjection} from './approved-mark-3d.js';
import {PARTICLES,hash,chaosPoint,displacement,transitionPoint,turbulence,smooth} from './evolution-geometry.mjs';
const assetURL=(name,base)=>{const u=new URL(name,base);u.searchParams.set('ver','1.18.2');return u;};
const image=src=>new Promise((resolve,reject)=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Visual source unavailable'));im.src=src;});
function pixels(im){const c=document.createElement('canvas');c.width=Math.min(640,im.naturalWidth);c.height=Math.round(c.width*im.naturalHeight/im.naturalWidth);const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,c.width,c.height);return {data:x.getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height};}
const sample=(p,u,v)=>Math.min(p.h-1,Math.floor(v*p.h))*p.w*4+Math.min(p.w-1,Math.floor(u*p.w))*4;
const linear=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;};
export async function createEvolution(canvas,base){
 const renderer=new THREE.WebGPURenderer({canvas,alpha:true,antialias:true,forceWebGL:true});await renderer.init();renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
 canvas.setAttribute('data-mu-renderer','universal-v0.2.0-dynamics');canvas.setAttribute('data-mu-particle-count',String(PARTICLES));
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(19,1,.05,180);camera.position.z=8;
 const N=PARTICLES,chaos=new Float32Array(N*3),from=new Float32Array(N*3),dest=new Float32Array(N*3),fromColor=new Float32Array(N*3).fill(.913),toColor=fromColor.slice(),fromWeight=new Float32Array(N).fill(1),toWeight=new Float32Array(N).fill(1),fromField=new Float32Array(N),toField=new Float32Array(N),seeds=new Float32Array(N);
 for(let i=0;i<N;i++){chaos.set(chaosPoint(i),i*3);seeds[i]=hash(i+4)*Math.PI*2;}from.set(chaos);dest.set(chaos);
 const geometry=new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1,1));geometry.instanceCount=N;
 for(const [key,array,size] of [['from',from,3],['to',dest,3],['chaos',chaos,3],['fromColor',fromColor,3],['toColor',toColor,3],['seed',seeds,1],['fromWeight',fromWeight,1],['toWeight',toWeight,1],['fromField',fromField,1],['toField',toField,1]])geometry.setAttribute(key,new THREE.InstancedBufferAttribute(array,size));
 const iisaEnabled=uniform(0),iisaStrength=uniform(.8),iisaBase=new Float32Array(N*3),iisaNeighbor=new Float32Array(N*3);geometry.setAttribute('iisaBase',new THREE.InstancedBufferAttribute(iisaBase,3));geometry.setAttribute('iisaNeighbor',new THREE.InstancedBufferAttribute(iisaNeighbor,3));
 const boostFrom=uniform(1),boostTo=uniform(1),flatDestination=uniform(0),opacityFrom=uniform(.86),opacityTo=uniform(.86),helioDestination=uniform(0),chaosDestination=uniform(1),departure=uniform(0),arrival=uniform(0),clock=uniform(0),orient=uniform(new THREE.Vector2(0,0)),pointSize=uniform(.0063),alpha=uniform(.86);
 const a=motionValue(0),b=motionValue(0),effects=[threeEffect(departure,{value:a}),threeEffect(arrival,{value:b})];
 const ambientFrom=uniform(1),ambientTo=uniform(1);
 const noise=vec3(sin(clock.mul(.7).add(attribute('seed'))),cos(clock.mul(.51).add(attribute('seed').mul(1.3))),sin(clock.mul(.43).add(attribute('seed').mul(1.7)))).mul(.045);
 const chaotic=attribute('chaos').add(noise);
 const departEase=smoothstep(0,1,departure),arriveEase=smoothstep(0,1,arrival);
 // Ambient flow is bounded and tangent to the form; the same field is used by CPU snapshots.
 const target=attribute('to'),flow=vec3(target.y.negate(),target.x,target.z.mul(.18)).mul(sin(clock.mul(.23).add(attribute('seed'))).mul(.008)).add(noise.mul(.10));
 const attractionFlow=target.mul(float(.10).add(sin(clock.mul(.13).add(attribute('seed'))).mul(.07))).negate().add(vec3(target.y.negate(),target.x,target.z.mul(.18)).mul(sin(clock.mul(.23).add(attribute('seed'))).mul(.012)));
 const sourceFlow=flow.add(attractionFlow.mul(attribute('fromField'))),targetFlow=flow.add(attractionFlow.mul(attribute('toField')));
 const p=mix(mix(attribute('from').add(sourceFlow.mul(ambientFrom)),chaotic,departEase),target.add(mix(targetFlow,noise,chaosDestination).mul(ambientTo)),arriveEase);
 const angle=orient.mul(float(1).sub(flatDestination.mul(arriveEase)));
 const rx=p.x.mul(cos(angle.x)).add(p.z.mul(sin(angle.x))),rz=p.z.mul(cos(angle.x)).sub(p.x.mul(sin(angle.x)));
 const turned=vec3(rx,p.y.mul(cos(angle.y)).sub(rz.mul(sin(angle.y))),p.y.mul(sin(angle.y)).add(rz.mul(cos(angle.y))));
 const material=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending});
 const spectralAngle=sin(clock.mul(.45).add(attribute('seed')).add(orient.x.mul(8)).add(orient.y.mul(5))).mul(.5).add(.5);const spectralColor=mix(attribute('iisaBase'),attribute('iisaNeighbor'),spectralAngle).mul(float(.8).add(spectralAngle.pow(8).mul(iisaStrength)));material.colorNode=mix(mix(attribute('fromColor'),attribute('toColor'),arriveEase),spectralColor,iisaEnabled.mul(arriveEase));material.opacityNode=float(1).sub(smoothstep(.33,.5,uv().sub(.5).length())).mul(mix(mix(opacityFrom,float(.86),departEase),opacityTo,arriveEase)).mul(mix(mix(attribute('fromWeight'),float(1),departEase),attribute('toWeight'),arriveEase));
 material.positionNode=turned.add(vec3(positionLocal.xy.mul(pointSize).mul(mix(mix(boostFrom,float(1),departEase),boostTo,arriveEase)),0));
 const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;scene.add(mesh);const mark=createMarkProjection(scene);let markSVG=null,coastUntil=0,dolly=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let active=false,playing=false,disposed=false,frame=null,last=null,time=0,sequence=0,animation=null,settle=null,job=null,phase='chaos',auto=false,hold=0;
 function size(){const r=canvas.getBoundingClientRect(),w=Math.max(1,r.width),h=Math.max(1,r.height),ratio=w/h;renderer.setSize(w,h,false);const extent=Math.max(1.34,1.34/ratio);camera.aspect=ratio;camera.fov=2*Math.atan(extent/8)*180/Math.PI;camera.updateProjectionMatrix();
  // Match the deep field to the current frustum, with overscan rather than a visible box.
  for(let i=0;i<N;i++){const q=chaosPoint(i);chaos[i*3]=q[0]*extent*ratio/1.34;chaos[i*3+1]=q[1]*extent/1.34;chaos[i*3+2]=q[2];}
  geometry.attributes.chaos.needsUpdate=true;
  if(phase==='chaos'&&!job||job?.phase==='chaos'){dest.set(chaos);geometry.attributes.to.needsUpdate=true;}
  pointSize.value=Math.max(.0037,1.12*(2*extent/Math.max(1,h)));canvas.setAttribute('data-mu-point-size',String(pointSize.value));}
 function draw(){if(!active||document.hidden||disposed)return;
  const inMark=phase==='helio'&&(!job||job.stage==='disperse')||job?.phase==='helio';
  if(markSVG&&inMark){const r=canvas.getBoundingClientRect(),scale=2*1.34/Math.max(1,Math.min(r.width,r.height));const strength=job&&job.phase!=='helio'?1-smooth(a.get()):smooth(b.get())**3;const rotated=mark.update(markSVG,orient.value.x,orient.value.y,strength,scale,Math.abs(dolly)>1e-5);markSVG.parentNode.style.opacity=rotated?'0':String(strength);}else mark.hide();
  renderer.render(scene,camera);
 }
 function stop(){if(frame!==null)cancelAnimationFrame(frame);frame=null;last=null;}
 function tick(now){frame=null;if(!active||document.hidden||disposed)return;const dt=last===null?0:Math.min(.08,(now-last)/1000);last=now;
  if(!reduced.matches){time+=dt;clock.value=time;if(auto&&playing)orient.value.x+=dt*.08;}
  draw();if(!reduced.matches||job)frame=requestAnimationFrame(tick);else last=null;
 }
 function start(){if(frame===null&&active&&!document.hidden&&!disposed){last=null;frame=requestAnimationFrame(tick);}}
 function cancel(){sequence++;animation?.stop();animation=null;if(settle){settle(false);settle=null;}job=null;canvas.setAttribute('data-mu-transition','interrupted');}
 function flowAt(i,k,n){const o=i*3,s=seeds[i],q=Math.sin(time*.23+s)*.008;return (k===0?-dest[o+1]:k===1?dest[o]:dest[o+2]*.18)*q+n[k]*.10;}
 function snapshot(){const de=smooth(a.get()),ar=smooth(b.get());for(let i=0;i<N;i++){const o=i*3,n=turbulence(i,time),pulls=attraction([dest[o],dest[o+1],dest[o+2]],seeds[i],time,1);for(let k=0;k<3;k++){const flow=flowAt(i,k,n),pull=pulls[k],source=from[o+k]+(flow+pull*fromField[i])*ambientFrom.value,c=chaos[o+k]+n[k],target=dest[o+k]+(chaosDestination.value?n[k]:flow+pull*toField[i])*ambientTo.value;from[o+k]=(source+(c-source)*de)*(1-ar)+target*ar;fromColor[o+k]+=(toColor[o+k]-fromColor[o+k])*ar;}const w=fromWeight[i]+(1-fromWeight[i])*de;fromWeight[i]=w+(toWeight[i]-w)*ar;fromField[i]=fromField[i]+(toField[i]-fromField[i])*ar;}ambientFrom.value=0;geometry.attributes.from.needsUpdate=true;geometry.attributes.fromColor.needsUpdate=true;geometry.attributes.fromWeight.needsUpdate=true;geometry.attributes.fromField.needsUpdate=true;}
 function run(){if(!job||animation||!active||document.hidden)return;const j=job;const value=j.stage==='disperse'?a:b;const remaining=Math.max(.01,j.duration*(1-value.get()));
  animation=animate(value,1,{duration:reduced.matches?0:remaining,ease:'linear',onUpdate:()=>{canvas.setAttribute('data-mu-formation',String(b.get()));canvas.setAttribute('data-mu-departure',String(a.get()));j.update?.(j.stage,b.get());},onComplete:()=>{animation=null;if(j.id!==sequence)return;if(j.stage==='disperse'){j.stage='gather';j.duration=j.gather;canvas.setAttribute('data-mu-transition','gather');run();}else{phase=j.phase;if(flatDestination.value)orient.value.set(0,0);job=null;draw();canvas.setAttribute('data-mu-transition','formed');canvas.setAttribute('data-mu-phase',phase);const resolve=settle;settle=null;resolve?.(true);}}});
 }
 function suspend(){animation?.stop();animation=null;stop();}
 const visibility=()=>{if(document.hidden)suspend();else{run();start();}};document.addEventListener('visibilitychange',visibility);
 async function targetImage(url,depthURL,neutral=false){const im=await image(url),p=pixels(im);let depth=null;try{if(depthURL)depth=pixels(await image(depthURL));}catch{}
  const positions=new Float32Array(N*3),colors=new Float32Array(N*3),aspect=im.naturalWidth/im.naturalHeight;
  const eligible=[];if(neutral)for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){const k=(y*p.w+x)*4;if(p.data[k+3]>180)eligible.push([x/p.w,y/p.h]);}
  const scale=1.9/Math.max(1,aspect);
  for(let i=0;i<N;i++){
   let u=(i%240+.5)/240,v=(Math.floor(i/240)+.5)/Math.ceil(N/240);
   if(neutral&&eligible.length){for(let j=0;j<24;j++){const q=eligible[Math.floor(hash(i+8000+j*100003)*eligible.length)];u=q[0];v=q[1];const d=depth?depth.data[sample(depth,u,v)]/255:.5;if(hash(i*7+j*23003+91)<.06+.94*d*d)break;}}
   const k=sample(p,u,v),o=i*3;
   positions[o]=(u-.5)*scale*aspect;positions[o+1]=(.5-v)*scale;
   positions[o+2]=depth?(depth.data[sample(depth,u,v)]/255-.45)*.7:0;
   const weight=depth?Math.pow(depth.data[sample(depth,u,v)]/255,2):((p.data[k]+p.data[k+1]+p.data[k+2])/765);
   for(let c=0;c<3;c++)colors[o+c]=neutral?.913*(.04+.96*weight):linear(p.data[k+c]);
  }
  return {positions,colors,depthSource:depth?'estimated-depth-map':'flat-source',aspect};
 }
 size();await renderer.compileAsync(scene,camera);
 return {targetImage,
  material(profile){const params=profile?.canonicalParameters;iisaEnabled.value=params?1:0;if(!params)return;const palette=params.palette,response=params.response||params.interaction||{};iisaStrength.value=response.sheenStrength||.8;const weights=palette.map(p=>p.weight),total=weights.reduce((a,b)=>a+b,0);for(let i=0;i<N;i++){let point=hash(i+817)*total,k=0;while(k<weights.length-1&&point>weights[k])point-=weights[k++];const neighbor=response.neighborIndices?.[k]?.[1]??(k+1)%palette.length;for(const [dest,entry] of [[iisaBase,palette[k]],[iisaNeighbor,palette[neighbor]]]){const hex=entry.hex.slice(1);for(let c=0;c<3;c++)dest[i*3+c]=linear(parseInt(hex.slice(c*2,c*2+2),16));}}geometry.attributes.iisaBase.needsUpdate=true;geometry.attributes.iisaNeighbor.needsUpdate=true;canvas.setAttribute('data-iisa-profile',profile.profileId);canvas.setAttribute('data-iisa-technical-id',profile.technicalId);draw();},
  async vitruvian(url,depthURL){const source=pixels(await image(url));let d=null;try{d=pixels(await image(depthURL));}catch{}const target=buildCleanVitruvian(source.data,source.w,source.h,d?.data,d?.w,d?.h,Math.floor(N*.4));canvas.setAttribute('data-mu-circle-radius',String(target.circleRadius));return surroundForm(target,N);},
  async buddhabrot(){const response=await fetch(assetURL('assets/buddhabrot-density.bin',base));if(!response.ok)throw Error('Buddhabrot density data unavailable');const data=new Float32Array(await response.arrayBuffer());const sourceN=data.length/7;if(!Number.isInteger(sourceN)||sourceN<1||!data.every(Number.isFinite))throw Error('Buddhabrot data is invalid');return surroundForm({positions:data.slice(0,sourceN*3),colors:data.slice(sourceN*3,sourceN*6),weights:data.slice(sourceN*6)},N);},
  chaos:()=>({positions:chaos.slice(),colors:new Float32Array(N*3).fill(.913)}),
  explode(target){const positions=target.positions.slice();for(let i=0;i<N;i++){const d=displacement(i);for(let k=0;k<3;k++)positions[i*3+k]+=d[k];}return {...target,positions};},
  transition(target,options={}){snapshot();const dispersedBoost=boostFrom.value+(1-boostFrom.value)*smooth(a.get());boostFrom.value=dispersedBoost+(boostTo.value-dispersedBoost)*smooth(b.get());boostTo.value=1;if(flatDestination.value)orient.value.multiplyScalar(1-smooth(b.get()));flatDestination.value=['fit','fill'].includes(options.phase)?1:0;const dispersedOpacity=opacityFrom.value+(.86-opacityFrom.value)*smooth(a.get()),oldOpacity=dispersedOpacity+(opacityTo.value-dispersedOpacity)*smooth(b.get());cancel();opacityFrom.value=oldOpacity;opacityTo.value=options.phase==='helio'?.32:.86;const id=sequence;if(!options.initial)geometry.attributes.chaos.needsUpdate=true;a.set(0);b.set(0);helioDestination.value=options.phase==='helio'?1:0;chaosDestination.value=['chaos','cloud','art'].includes(options.phase)?1:0;dest.set(options.phase==='chaos'?chaos:target.positions);toColor.set(target.colors);if(target.weights)toWeight.set(target.weights);else toWeight.fill(1);if(target.field)toField.set(target.field);else toField.fill(0);geometry.attributes.toField.needsUpdate=true;geometry.attributes.toWeight.needsUpdate=true;geometry.attributes.to.needsUpdate=true;geometry.attributes.toColor.needsUpdate=true;
   // A fresh launch gathers from chaos over six seconds; all subsequent forms pass through chaos.
   job={id,phase:options.phase||'art',stage:options.initial?'gather':'disperse',duration:options.initial?6:3,gather:options.gather||3,update:options.update};
   if(options.initial){from.set(chaos);ambientFrom.value=0;geometry.attributes.from.needsUpdate=true;}
   canvas.setAttribute('data-mu-transition',job.stage);if(reduced.matches){a.set(1);b.set(1);phase=job.phase;if(flatDestination.value)orient.value.set(0,0);job.update?.('gather',1);job=null;canvas.setAttribute('data-mu-transition','formed');canvas.setAttribute('data-mu-phase',phase);draw();return Promise.resolve(true);}
   const result=new Promise(resolve=>settle=resolve);run();start();return result;},
  zoom(value){dolly=Math.max(-4,Math.min(52,Number(value)||0));camera.position.z=8-dolly;canvas.setAttribute('data-mu-camera-travel',String(dolly));draw();start();},
  markSource(svg){markSVG=svg;if(svg)mark.setSource(svg);},
  active(v){active=Boolean(v);canvas.setAttribute('data-mu-active',String(active));if(!active)suspend();else{size();run();start();}},play(v){if(playing&&!v)coastUntil=performance.now()+4200;playing=Boolean(v);start();},rotate(y,p){auto=false;orient.value.set(y,p);draw();},auto(v){auto=Boolean(v);},resize(){size();draw();},
  fitTarget(target,fill=false){const positions=target.positions.slice(),r=canvas.getBoundingClientRect(),ratio=Math.max(1,r.width)/Math.max(1,r.height),half=Math.max(1.34,1.34/ratio),h=1.9/Math.max(1,target.aspect),w=h*target.aspect,factor=(fill?Math.max:Math.min)(half*2*ratio/w,half*2/h);for(let i=0;i<N;i++){positions[i*3]*=factor;positions[i*3+1]*=factor;positions[i*3+2]=0;}return {...target,positions};},
  flatten(){const target={positions:dest.slice(),colors:toColor.slice()};for(let i=2;i<target.positions.length;i+=3)target.positions[i]=0;return target;},
  destroy(){disposed=true;cancel();stop();document.removeEventListener('visibilitychange',visibility);effects.forEach(e=>typeof e==='function'?e():e?.stop?.());mark.destroy();geometry.dispose();material.dispose();renderer.dispose();},
  get progress(){return b.get();},get phase(){return phase;}
 };
}
window.MUEvolutionGPU={create:createEvolution,visualRadius:VISUAL_RADIUS};
