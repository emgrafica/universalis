/* Original implementation of Melinda Green's two-pass escaping-orbit histogram. */
export const DEFAULT_BOUNDS=Object.freeze({realMin:-2.15,realMax:1.15,imagMin:-1.65,imagMax:1.65,cRealMin:-2,cRealMax:2,cImagMax:2});
export function analyticInterior(cr,ci){const q=(cr-.25)**2+ci*ci;return q*(q+cr-.25)<=.25*ci*ci||(cr+1)**2+ci*ci<=.0625;}
export function escapeIterations(cr,ci,maxIterations=20000){let x=0,y=0;for(let n=1;n<=maxIterations;n++){const xx=x*x-y*y+cr;y=2*x*y+ci;x=xx;if(x*x+y*y>4)return n;}return 0;}
export function addEscapingOrbit(cr,ci,histogram,voxels,{width,height,depth=24,maxIterations=20000,bounds=DEFAULT_BOUNDS,mirror=true}){
 const steps=escapeIterations(cr,ci,maxIterations);if(!steps)return {escaped:false,hits:0,steps:0};let x=0,y=0,hits=0;
 const layer=Math.max(0,Math.min(depth-1,Math.floor((cr-bounds.cRealMin)/(bounds.cRealMax-bounds.cRealMin)*depth)));
 // z0 is the common starting point, not an orbit-density contribution.
 for(let n=1;n<steps;n++){
  const xx=x*x-y*y+cr;y=2*x*y+ci;x=xx;
  const row=Math.floor((x-bounds.realMin)/(bounds.realMax-bounds.realMin)*height);if(row<0||row>=height)continue;
  const ys=mirror?[y,-y]:[y];for(const imag of ys){const col=Math.floor((imag-bounds.imagMin)/(bounds.imagMax-bounds.imagMin)*width);if(col<0||col>=width)continue;const i=row*width+col;histogram[i]++;if(voxels)voxels[i*depth+layer]++;hits++;}
 }
 return {escaped:true,hits,steps};
}
export function generateDensity({samples=2000000,width=512,height=512,depth=24,maxIterations=20000,seed=0x4d554231,bounds=DEFAULT_BOUNDS,progress=()=>{}}={}){
 if(!Number.isInteger(samples)||samples<1||width<2||height<2||depth<1||maxIterations<1)throw Error('Invalid density parameters');
 const histogram=new Uint32Array(width*height),voxels=new Uint32Array(width*height*depth);let state=seed>>>0,accepted=0,hits=0,interior=0,unresolved=0,outsideDisk=0;
 const random=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
 for(let i=0;i<samples;i++){
  const cr=bounds.cRealMin+random()*(bounds.cRealMax-bounds.cRealMin),ci=random()*bounds.cImagMax;
  if(cr*cr+ci*ci>4)outsideDisk++;
  else if(analyticInterior(cr,ci))interior++;
  else {const result=addEscapingOrbit(cr,ci,histogram,voxels,{width,height,depth,maxIterations,bounds,mirror:true});if(result.escaped){accepted++;hits+=result.hits;}else unresolved++;}
  if((i+1)%250000===0)progress({samples:i+1,accepted,hits});
 }
 return {histogram,voxels,width,height,depth,samples,accepted,interior,unresolved,outsideDisk,hits,maxIterations,seed,bounds};
}
export function densityTone(histogram){const values=Array.from(histogram).filter(n=>n>0).sort((a,b)=>a-b);const exposure=values[Math.min(values.length-1,Math.floor(values.length*.998))]||1;return {exposure,gamma:.55,tone:n=>Math.pow(Math.min(1,n/exposure),.55)};}
