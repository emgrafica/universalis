/* The scene's unchanged MU shell and phase renderer, framed as a fixed thumbnail. */
(()=>{'use strict';
 const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d'),core=window.CelestialCore,settings=window.STARTUP_SETTINGS;
 const moon={...core.defaults.moon,...settings.moon,visible:true,orbitEnabled:false,orbitAngle:0,growth:0,phaseAuto:true,realtime:false,age:core.LUNAR_DAYS/2};
 const shadow=settings.moon.shadow;
 let time=0,last=0,frame=0,visible=true,turn=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function draw(){
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
  moon.radius=Math.min(canvas.width,canvas.height)*.42;
  const pose=core.moonPose(moon);
  ctx.translate(canvas.width/2,canvas.height/2);
  ctx.translate(-pose.x,-pose.y);
  core.drawMoon(ctx,moon,time+turn,settings.density,2000,shadow);
 }
 function resize(){canvas.width=Math.max(1,Math.round(innerWidth));canvas.height=Math.max(1,Math.round(innerHeight));draw();}
 function tick(now){frame=0;const dt=last?Math.min((now-last)/1000,.1):0;last=now;time+=dt;core.advance({enabled:false},moon,dt);draw();if(visible&&!document.hidden&&!reduced.matches)frame=requestAnimationFrame(tick);}
 function sync(){cancelAnimationFrame(frame);frame=0;last=0;if(visible&&!document.hidden&&!reduced.matches)frame=requestAnimationFrame(tick);else draw();}
 // Parent visibility messages pause work when filtered out or outside the viewport.
 addEventListener('message',event=>{if(event.source!==parent||event.origin!==location.origin)return;
  if(event.data?.type==='fieldnotes-tile-visibility'){visible=event.data.visible===true;sync();}
  else if(event.data?.type==='studio-portfolio-tile-turn'&&Number.isFinite(event.data.x)){
   turn+=event.data.x*.01;
   moon.age=core.wrap(moon.age+event.data.x*.025,core.LUNAR_DAYS);
   draw();
  }});
 addEventListener('resize',resize);document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',sync);resize();sync();parent.postMessage({type:'fieldnotes-tile-ready'},location.origin);
})();
