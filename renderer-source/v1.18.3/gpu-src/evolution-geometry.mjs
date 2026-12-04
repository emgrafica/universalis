/* Original MU implementation. v0.2.0's deterministic, reversible particle displacements. */
export const PARTICLES=131040;
export const PRESET=Object.freeze({journey:.5,columns:240,ambient:true,autoRotate:false,turn:.5,tilt:.5});
export function hash(i){const s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s);}
export function displacement(i){const a=hash(i+1)*Math.PI*2,z=hash(i+2)*2-1,r=.18+hash(i+3)*.52,q=Math.sqrt(1-z*z);return [Math.cos(a)*q*r,Math.sin(a)*q*r,z*r*.85];}
export function turbulence(i,t){const s=hash(i+4)*Math.PI*2;return [Math.sin(t*.7+s)*.045,Math.cos(t*.51+s*1.3)*.045,Math.sin(t*.43+s*1.7)*.045];}
// Perspective-compatible deep star nursery, stable particle identities.
export function chaosPoint(i){const z=2-hash(i+91001)*46,spread=1-z/8,x=(hash(i+92001)-.5)*3.6,y=(hash(i+93001)-.5)*3.2;return [x*spread,y*spread,z];}
export const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
export function transitionPoint(a,b,c,depart,arrive){return a.map((n,k)=>(n+(c[k]-n)*depart)*(1-arrive)+b[k]*arrive);}
