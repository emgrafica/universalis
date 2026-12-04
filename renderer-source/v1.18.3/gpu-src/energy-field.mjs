/* Continuous soft energy around a source-derived form; no shell or arch geometry. */
import {hash,smooth} from './evolution-geometry.mjs';
export const CORE_FRACTION=.4;
export const CORE_SCALE=.4;
export const FIELD_SPAN=3; // 3 x 3: central form cell and eight surrounding cells.
export function surroundForm(source,count){
 const core=Math.floor(count*CORE_FRACTION),positions=new Float32Array(count*3),colors=new Float32Array(count*3).fill(.913),weights=new Float32Array(count),field=new Float32Array(count);
 const sourceCount=source.positions.length/3;let hx=0,hy=0;
 for(let i=0;i<sourceCount;i++){hx=Math.max(hx,Math.abs(source.positions[i*3]));hy=Math.max(hy,Math.abs(source.positions[i*3+1]));}
 hx=Math.max(.1,hx*CORE_SCALE);hy=Math.max(.1,hy*CORE_SCALE);
 for(let i=0;i<core;i++){
  const j=Math.min(sourceCount-1,Math.floor((i+.5)/core*sourceCount));
  for(let k=0;k<3;k++)positions[i*3+k]=source.positions[j*3+k]*CORE_SCALE;
  weights[i]=(source.weights?.[j]??.42)*CORE_SCALE*CORE_SCALE;
 }
 for(let i=core;i<count;i++){
  // A volumetric field spans the nine-cell envelope without drawing cell edges.
  const u=hash(i+820001)*2-1,angle=hash(i+920001)*Math.PI*2,r=Math.cbrt(hash(i+1020001)),side=Math.sqrt(1-u*u);
  const nx=Math.cos(angle)*side*r*FIELD_SPAN,ny=u*r*FIELD_SPAN,nz=Math.sin(angle)*side*r;
  positions.set([nx*hx,ny*hy,nz*Math.max(hx,hy)*1.4],i*3);
  const edge=Math.sqrt((nx/FIELD_SPAN)**2+(ny/FIELD_SPAN)**2);
  weights[i]=(.12+.12*(1-edge))*(1-smooth((edge-.55)/.45));field[i]=1;
 }
 return {...source,positions,colors,weights,field,energyField:{coreParticles:core,fieldParticles:count-core,span:FIELD_SPAN,coreScale:CORE_SCALE,halfWidth:hx,halfHeight:hy}};
}
// Shared CPU/TSL flow equation; always bounded, so the form remains legible.
export function attraction(position,seed,time,field){
 const breathing=.10+.07*Math.sin(time*.13+seed),drift=.012*Math.sin(time*.23+seed);
 return position.map((v,k)=>field*(-v*breathing+(k===0?-position[1]:k===1?position[0]:position[2]*.18)*drift));
}
