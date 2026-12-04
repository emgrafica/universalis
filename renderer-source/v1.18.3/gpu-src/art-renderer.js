/* MU particle artwork renderer: painting-relative v0.3.0 dispersion, driven by Motion/TSL. */
import * as THREE from 'three/webgpu';
import {attribute,vec3,positionLocal,uniform,uv,smoothstep,float,mix,sin,cos} from 'three/tsl';
import {motionValue,animate} from 'motion';
import {threeEffect} from 'motion/three';
import {displacement,hash} from './dispersion-geometry.mjs';
window.MUGPUArt={async create(canvas){
 const renderer=new THREE.WebGPURenderer({canvas,alpha:true,antialias:true,forceWebGL:true});
 await renderer.init();canvas.setAttribute('data-mu-renderer','prototype-0.3.0-dispersion');canvas.setAttribute('data-mu-transitions','Motion-threeEffect');renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,20);camera.position.z=5;
 let mesh,geometry,material,disposed=false,lastURL='',token=0,aspect=1,yaw=0,pitch=0,viewMode='depth',cellSize=.008;
 let active=false,playing=false,frame=null,last=null,elapsed=0,renderedAt=-Infinity,moving=0,handles=[];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const relief=uniform(0),size=uniform(.008),disperse=uniform(1),assemble=uniform(1),scatter=uniform(0),clock=uniform(0),figureScale=uniform(1),orientation=uniform(new THREE.Vector2(0,0));
 const values={relief:motionValue(0),disperse:motionValue(1),assemble:motionValue(1),scatter:motionValue(0),yaw:motionValue(0),pitch:motionValue(0)};
 const effects=Object.entries({relief,disperse,assemble,scatter}).map(([key,node])=>threeEffect(node,{value:values[key]}));
 const image=src=>new Promise((resolve,reject)=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Image could not be loaded for GPU sampling.'));im.src=src;});
 const pixels=im=>{const c=document.createElement('canvas');c.width=Math.min(im.naturalWidth,640);c.height=Math.max(1,Math.round(c.width*im.naturalHeight/im.naturalWidth));const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,c.width,c.height);return {data:ctx.getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height};};
 function cameraFit(){
  const r=canvas.getBoundingClientRect(),ratio=Math.max(1,r.width)/Math.max(1,r.height);
  const base=Math.max(1.05,aspect/ratio*1.05);
  // The cloud expands around the image, not into a rearranged sphere.
  const cloud=Math.max(1.1*(1.8/1.68),aspect*.97*(1.8/1.68)/ratio);
  const amount=values.scatter.get(),half=base+(cloud-base)*amount;
  figureScale.value=base*1.0444444444;
  camera.left=-half*ratio;camera.right=half*ratio;camera.top=half;camera.bottom=-half;
  camera.zoom=viewMode==='journey'?1+(1.05/.9-1)*values.assemble.get():1;camera.updateProjectionMatrix();
 }
 function draw(){if(disposed||!mesh||!active||document.hidden)return;orientation.value.set(values.yaw.get(),values.pitch.get());cameraFit();renderer.render(scene,camera);}
 function stop(){if(frame!==null)cancelAnimationFrame(frame);frame=null;last=null;}
 function tick(now){frame=null;if(disposed||!active||document.hidden)return;const dt=last===null?0:Math.min((now-last)/1000,.08);last=now;
  if(playing&&viewMode==='cloud'&&!reduced.matches){elapsed+=dt;clock.value=elapsed;}
  if(now-renderedAt>=1000/(moving>0?60:30)){draw();renderedAt=now;}
  if(moving>0||(playing&&viewMode==='cloud'&&!reduced.matches))frame=requestAnimationFrame(tick);else last=null;
 }
 function start(){if(frame===null&&active&&!document.hidden&&!disposed){last=null;frame=requestAnimationFrame(tick);}}
 function stopTransitions(){for(const h of handles){h.control.stop();h.resolve(false);}handles=[];moving=0;}
 function to(key,target,duration=3.7){
  if(reduced.matches||Math.abs(values[key].get()-target)<1e-8){values[key].set(target);draw();return Promise.resolve(true);}
  moving++;start();return new Promise(resolve=>{const entry={resolve,control:null};
   entry.control=animate(values[key],target,{duration,ease:[.22,.8,.2,1],onUpdate:()=>{start();},onComplete:()=>{moving=Math.max(0,moving-1);handles=handles.filter(h=>h!==entry);draw();resolve(true);}});handles.push(entry);
  });
 }
 function resize(){const r=canvas.getBoundingClientRect(),w=Math.max(1,r.width),h=Math.max(1,r.height);renderer.setSize(w,h,false);cameraFit();draw();}
 async function load(url,depthURL,figureSamples=[]){
  const request=++token;const im=await image(url),sample=pixels(im);let map=null;
  if(depthURL){try{map=pixels(await image(depthURL));}catch{map=null;}}
  if(disposed||request!==token)return null;
  aspect=im.naturalWidth/im.naturalHeight;
  const cols=Math.max(24,Math.min(180,Math.floor(Math.sqrt(42000*aspect)))),rows=Math.max(1,Math.floor(Math.min(42000/cols,cols/aspect))),count=cols*rows;
  const delta=new Float32Array(count*3),figure=new Float32Array(count*3),seeds=new Float32Array(count),pos=new Float32Array(count*3),col=new Float32Array(count*3),z=new Float32Array(count);
  for(let i=0;i<count;i++){
   const x=i%cols,y=Math.floor(i/cols),u=(x+.5)/cols,v=(y+.5)/rows,k=(Math.min(sample.h-1,Math.floor(v*sample.h))*sample.w+Math.min(sample.w-1,Math.floor(u*sample.w)))*4;
   pos[i*3]=(u-.5)*1.8*aspect;pos[i*3+1]=(.5-v)*1.8;
   delta.set(displacement(i),i*3);seeds[i]=hash(i+4)*Math.PI*2;
   const f=figureSamples.length?figureSamples[i%figureSamples.length]:{x:u,y:v};figure[i*3]=(f.x-.5)*1.8;figure[i*3+1]=(.5-f.y)*1.8;
   for(let c=0;c<3;c++){const t=sample.data[k+c]/255;col[i*3+c]=t<=.04045?t/12.92:Math.pow((t+.055)/1.055,2.4);}
   if(map){const m=(Math.min(map.h-1,Math.floor(v*map.h))*map.w+Math.min(map.w-1,Math.floor(u*map.w)))*4;z[i]=map.data[m]/255-.45;}
   else z[i]=((sample.data[k]*.2126+sample.data[k+1]*.7152+sample.data[k+2]*.0722)/255-.5)*.7;
  }
  if(mesh){scene.remove(mesh);geometry.dispose();material.dispose();}
  geometry=new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1,1));geometry.instanceCount=count;
  for(const [name,array,length] of [['imagePosition',pos,3],['displacement',delta,3],['figurePosition',figure,3],['particleColor',col,3],['estimatedDepth',z,1],['particleSeed',seeds,1]])geometry.setAttribute(name,new THREE.InstancedBufferAttribute(array,length));
  material=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide});
  material.colorNode=mix(vec3(.913,.913,.913),attribute('particleColor'),assemble);material.opacityNode=float(1).sub(smoothstep(.33,.5,uv().sub(.5).length()));
  const origin=attribute('imagePosition'),seed=attribute('particleSeed');
  const noise=vec3(sin(clock.mul(.7).add(seed)),cos(clock.mul(.51).add(seed.mul(1.3))),sin(clock.mul(.43).add(seed.mul(1.7)))).mul(.045).mul(scatter);
  const painting=vec3(origin.xy,attribute('estimatedDepth').mul(relief));
  const cloud=painting.add(attribute('displacement').mul(scatter)).add(noise);
  const p=mix(attribute('figurePosition').mul(figureScale),cloud,disperse);
  const rx=p.x.mul(cos(orientation.x)).add(p.z.mul(sin(orientation.x))),rz=p.z.mul(cos(orientation.x)).sub(p.x.mul(sin(orientation.x)));
  const turned=vec3(rx,p.y.mul(cos(orientation.y)).sub(rz.mul(sin(orientation.y))),p.y.mul(sin(orientation.y)).add(rz.mul(cos(orientation.y))));
  material.positionNode=turned.add(vec3(positionLocal.xy.mul(size),0));
  cellSize=1.8/rows*.94;size.value=cellSize;mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;scene.add(mesh);lastURL=url;resize();return {depthSource:map?'estimated-depth-map':'tonal-relief',count};
 }
 function mode(value){stopTransitions();viewMode=value;values.disperse.set(value==='journey'?0:1);values.assemble.set(value==='journey'?0:1);size.value=cellSize;
  if(value==='journey'){values.scatter.set(1);values.relief.set(0);}
  else {to('scatter',value==='cloud'?1:0);to('relief',value==='depth'?.95:value==='cloud'?.85:0);}
  resize();start();
 }
 const visibility=()=>{if(document.hidden)stop();else {draw();start();}};document.addEventListener('visibilitychange',visibility);
 const motion=()=>{if(reduced.matches)clock.value=elapsed;draw();start();};reduced.addEventListener('change',motion);
 return {load,resize,draw,rotate(y,p){yaw=y;pitch=p;values.yaw.set(y);values.pitch.set(p);draw();},mode,
  journey(value){values.disperse.set(Math.min(1,value*2));values.assemble.set(Math.max(0,value*2-1));values.scatter.set(1-Math.max(0,value*2-1));draw();},
  async reconstruct(){stopTransitions();const done=await Promise.all([to('scatter',0,3.5),to('relief',0,3.5),to('yaw',0,3.5),to('pitch',0,3.5)]);return done.every(Boolean);},
  active(value){active=Boolean(value);if(!active)stop();else {draw();start();}},play(value){playing=Boolean(value);if(playing)start();else if(!moving)stop();},
  destroy(){disposed=true;token++;stop();stopTransitions();for(const e of effects){if(typeof e==='function')e();else e?.stop?.();}document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',motion);geometry?.dispose();material?.dispose();renderer.dispose();},get source(){return lastURL;}};
}};
