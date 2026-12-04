/* Two supplied lighting states; timing/geometry remain independent of snapshots. */
(()=>{'use strict';
 const keys=['density','brightness','ambientLevel','ambientRate'],clamp=n=>Math.max(0,Math.min(1,n)),mix=(a,b,t)=>a+(b-a)*t;
 function profile(s){return {density:s.density,regions:s.regions.map(r=>Object.fromEntries(['id',...keys,'visible','ambientEnabled'].map(k=>[k,r[k]])))};}
 function valid(l,ids){const num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;return l&&typeof l.enabled==='boolean'&&['dark','full'].every(k=>{const p=l[k];return p&&num(p.density,.1,8)&&p.regions?.length===ids.length&&new Set(p.regions.map(r=>r.id)).size===ids.length&&p.regions.every(r=>ids.includes(r.id)&&num(r.density,.1,4)&&num(r.brightness,0,255)&&num(r.ambientLevel,0,12)&&num(r.ambientRate,0,3)&&typeof r.visible==='boolean'&&typeof r.ambientEnabled==='boolean');});}
 function blend(l,t){t=clamp(t);return {density:mix(l.dark.density,l.full.density,t),regions:l.dark.regions.map(a=>{const b=l.full.regions.find(r=>r.id===a.id),r={id:a.id};for(const k of keys)r[k]=mix(a[k],b[k],t);r.opacity=mix(+a.visible,+b.visible,t);r.ambientWeight=mix(+a.ambientEnabled,+b.ambientEnabled,t);r.visible=r.opacity>0;r.ambientEnabled=r.ambientWeight>0;return r;})};}
 // Smooth subpixel coverage at the viewport edges and canonical raster horizon.
 function presence(m,view,sky){if(!m.visible)return 0;const p=CelestialCore.moonPose(m,view.width);let sum=0;const N=256;for(let i=0;i<N;i++){const a=i*2.3999632297,rr=Math.sqrt((i+.5)/N)*p.radius,x=p.x+Math.cos(a)*rr,y=p.y+Math.sin(a)*rr;const edge=clamp((x-view.left+2)/4)*clamp((view.left+view.width-x+2)/4)*clamp((y-(view.top??0)+2)/4)*clamp(((view.top??0)+view.height-y+2)/4);if(!edge)continue;const ix=Math.floor(x/2),iy=Math.floor(y/2);sum+=edge*(ix>=0&&ix<1000&&iy>=0&&iy<750?(sky.mask[iy*1000+ix]/255):0);}return clamp(sum/N);}
 function factor(m,view,sky){return presence(m,view,sky)*CelestialCore.phaseInfo(m.age).illuminated;}
 window.MoonLighting={profile,valid,blend,presence,factor};
})();
