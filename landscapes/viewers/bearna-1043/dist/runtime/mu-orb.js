/* Port of MU 1.18.3 visuals.js helioTarget and evolution-renderer.js ambient flow.
 * Original surface homes/equations; Canvas projection replaces the Three.js backend.
 * No foreground SVG, orbit paths, centre circle, or separately generated rim. */
(()=>{'use strict';
 const N=131040,R=1.214375,TAU=Math.PI*2;
 const hash=i=>{const s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s);};
 const homes=new Float64Array(N*4);
 for(let i=0;i<N;i++){const u=1-2*(i+.5)/N,a=i*2.3999632297,q=Math.sqrt(1-u*u);homes.set([Math.cos(a)*q*R,u*R,Math.sin(a)*q*R,hash(i+4)*TAU],i*4);}
 // Random ordering prevents coarse Fibonacci decimation from making visible bands.
 const order=Uint32Array.from({length:N},(_,i)=>i);let randomSeed=1035;
 for(let i=N-1;i>0;i--){randomSeed=(Math.imul(randomSeed,1664525)+1013904223)>>>0;const j=Math.floor(randomSeed/4294967296*(i+1)),v=order[i];order[i]=order[j];order[j]=v;}
 function point(i,time=0,level=1){const k=i*4,x=homes[k],y=homes[k+1],z=homes[k+2],s=homes[k+3],f=Math.sin(time*.23+s)*.008;
  // Exact MU formed-shell flow: tangent circulation plus 10% of its noise field.
  return {x:x+(-y*f+Math.sin(time*.7+s)*.0045)*level,y:y+(x*f+Math.cos(time*.51+s*1.3)*.0045)*level,z:z+(z*.18*f+Math.sin(time*.43+s*1.7)*.0045)*level};
 }
 function project(p){const scale=Math.sqrt(64-R*R)/(8-p.z);return {x:p.x/R*scale,y:-p.y/R*scale};}
 const count=(radius,density=1)=>Math.max(0,Math.min(N,Math.round(N*(radius/520)**2*density)));
 window.MUOrb={N,R,point,project,count,index:k=>order[k]};
})();
