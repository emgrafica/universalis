'use strict';
(()=>{
 const TAU=Math.PI*2,LUNAR_DAYS=29.53059;
 const PHASES=['New Moon','Waxing Crescent','First Quarter','Waxing Gibbous','Full Moon','Waning Gibbous','Third Quarter','Waning Crescent'];
 const defaults={sky:{enabled:true,speed:1.5,direction:-1,angle:0},moon:{visible:true,orbitEnabled:true,orbitSeconds:480,orbitAngle:1,phaseAuto:true,cycleSeconds:120,realtime:false,age:LUNAR_DAYS/2,radius:46,growth:.65,density:3,ambientEnabled:true,ambientLevel:3,ambientSpeed:1,shadow:{density:.1,brightness:60,ambientEnabled:true,ambientLevel:12,ambientSpeed:1.65}}};
 const wrap=(v,n)=>((v%n)+n)%n;
 function rotate(p,angle,cx=1000,cy=220){const x=p.x-cx,y=p.y-cy,c=Math.cos(angle),s=Math.sin(angle);return {...p,x:cx+x*c-y*s,y:cy+x*s+y*c};}
 function phaseInfo(age){const fraction=wrap(age,LUNAR_DAYS)/LUNAR_DAYS,index=fraction<.005||fraction>.995?0:Math.abs(fraction-.25)<.005?2:Math.abs(fraction-.5)<.005?4:Math.abs(fraction-.75)<.005?6:fraction<.25?1:fraction<.5?3:fraction<.75?5:7;return {fraction,index,name:PHASES[index],illuminated:(1-Math.cos(fraction*TAU))/2};}
 function moonPose(m,viewWidth=2000){const a=m.orbitAngle,tilt=-.08,x=Math.max(1140,viewWidth/2+150)*Math.cos(a),y=210*Math.sin(a);return {x:1000+x*Math.cos(tilt)-y*Math.sin(tilt),y:320+x*Math.sin(tilt)+y*Math.cos(tilt),radius:m.radius*Math.max(.2,1+m.growth*Math.sin(a))};}
 function lightAt(x,y,fraction){const rr=x*x+y*y;if(rr>=1)return 0;const z=Math.sqrt(1-rr),a=fraction*TAU,dot=x*Math.sin(a)-z*Math.cos(a);if(fraction<1e-10||fraction>1-1e-10)return 0;if(Math.abs(fraction-.5)<1e-10)return 1;return Math.max(0,Math.min(1,dot/.018+.5));}
 function advance(sky,moon,dt){if(sky.enabled)sky.angle=wrap(sky.angle+dt*sky.speed*sky.direction*Math.PI/180,TAU);if(moon.orbitEnabled)moon.orbitAngle=wrap(moon.orbitAngle+dt*TAU/moon.orbitSeconds,TAU);if(moon.phaseAuto)moon.age=wrap(moon.age+dt*LUNAR_DAYS/(moon.realtime?LUNAR_DAYS*86400:moon.cycleSeconds),LUNAR_DAYS);}
 let cacheKey=-1,cacheCanvas=null;
 function moonTexture(age){const fraction=phaseInfo(age).fraction,key=Math.round(fraction*1024)%1024;if(key===cacheKey&&cacheCanvas)return cacheCanvas;cacheKey=key;const p=key/1024,size=192,c=cacheCanvas??document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d'),im=ctx.createImageData(size,size);for(let y=0;y<size;y++)for(let x=0;x<size;x++){const nx=(x+.5)/size*2-1,ny=(y+.5)/size*2-1,r=nx*nx+ny*ny;if(r>=1)continue;const light=lightAt(nx,ny,p),edge=Math.min(1,(1-Math.sqrt(r))*size/2);if(light<=0)continue;const z=Math.sqrt(1-r),value=245;const i=(y*size+x)*4;im.data[i]=im.data[i+1]=im.data[i+2]=value;im.data[i+3]=Math.round(255*light*edge);}ctx.putImageData(im,0,0);cacheCanvas=c;return c;}
 // The boundary is the projected MU shell itself, with no rim population.
 function particleCounts(radius,density=1){return {surface:MUOrb.count(radius,density)};}
 let backingCanvas=null;
 function drawMoon(ctx,moon,time=0,masterDensity=1,viewWidth=2000,shadow=moon.shadow??defaults.moon.shadow){
  if(!moon.visible)return;const pose=moonPose(moon,viewWidth),fraction=phaseInfo(moon.age).fraction;
  const transform=ctx.getTransform(),radius=pose.radius*Math.hypot(transform.a,transform.b);
  const litCount=MUOrb.count(radius,(moon.density??1)*masterDensity),shadowCount=shadow?MUOrb.count(radius,shadow.density*masterDensity):0;
  // Both populations use identical MU homes. The dark full shell is behind the
  // phase-selected positive shell. No vector rim or central hole is drawn.
  const level=moon.ambientEnabled===false?0:(moon.ambientLevel??3),clock=time*(moon.ambientSpeed??1);
  const darkLevel=shadow?.ambientEnabled?shadow.ambientLevel:0,darkClock=time*(shadow?.ambientSpeed??1),darkValue=Math.round(shadow?.brightness??0);
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='source-over';
  // Opaque moon body blocks sky grains; its only visible texture is particles.
  // This backing has no stroke and gives the shadow its own dark space.
  ctx.fillStyle='#080808';ctx.beginPath();ctx.ellipse(transform.a*pose.x+transform.c*pose.y+transform.e,transform.b*pose.x+transform.d*pose.y+transform.f,radius,radius,0,0,TAU);ctx.fill();
  function drawShell(count,level,clock,isLight){ctx.fillStyle=isLight?'#eeeeee':'rgb('+darkValue+','+darkValue+','+darkValue+')';for(let k=0;k<count;k++){const i=MUOrb.index(k),p=MUOrb.project(MUOrb.point(i,clock,level)),light=lightAt(p.x,p.y,fraction);if(isLight&&light<=0)continue;const wx=pose.x+p.x*pose.radius,wy=pose.y+p.y*pose.radius;if(((i*.61803398875)%1)>=(isLight?.32*light:.65))continue;ctx.fillRect(Math.floor(transform.a*wx+transform.c*wy+transform.e),Math.floor(transform.b*wx+transform.d*wy+transform.f),1,1);}}
  if(shadow)drawShell(shadowCount,darkLevel,darkClock,false);
  drawShell(litCount,level,clock,true);ctx.restore();
 }

 window.CelestialCore={TAU,LUNAR_DAYS,PHASES,defaults,wrap,rotate,phaseInfo,moonPose,lightAt,advance,moonTexture,particleCounts,drawMoon};
})();
