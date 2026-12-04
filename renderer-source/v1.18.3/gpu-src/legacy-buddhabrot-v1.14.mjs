/* Original MU implementation. v0.2.0's deterministic, reversible particle displacements. */
export const PARTICLES=65520;
export const PRESET=Object.freeze({journey:.5,columns:240,ambient:true,autoRotate:false,turn:.5,tilt:.5});
export function hash(i){const s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s);}
export function displacement(i){const a=hash(i+1)*Math.PI*2,z=hash(i+2)*2-1,r=.18+hash(i+3)*.52,q=Math.sqrt(1-z*z);return [Math.cos(a)*q*r,Math.sin(a)*q*r,z*r*.85];}
export function turbulence(i,t){const s=hash(i+4)*Math.PI*2;return [Math.sin(t*.7+s)*.045,Math.cos(t*.51+s*1.3)*.045,Math.sin(t*.43+s*1.7)*.045];}
export function chaosPoint(i){const x=(i%240+.5)/240,y=(Math.floor(i/240)+.5)/273,d=displacement(i);return [(x-.5)*1.68+d[0],(.5-y)*1.68+d[1],d[2]];}
export const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
export function transitionPoint(a,b,c,depart,arrive){return a.map((n,k)=>(n+(c[k]-n)*depart)*(1-arrive)+b[k]*arrive);}
/* Escaping z²+c orbit samples projected from (Re z, Im z, Re c, Im c).
   A genuine orbit-derived 3D Juddhabrot-style projection, not a fabricated human silhouette. */
export function buildBuddhabrot(count=PARTICLES,attempts=150000){
 const reservoir=new Float32Array(count*3);let seen=0,accepted=0;
 for(let n=0;n<attempts;n++){
  const cr=hash(n*3+19)*3.2-2.2,ci=hash(n*3+20)*2.8-1.4;
  // Skip the analytic interior of the main cardioid and period-2 bulb.
  const q=(cr-.25)**2+ci*ci;if(q*(q+cr-.25)<=.25*ci*ci||(cr+1)**2+ci*ci<=.0625)continue;
  let x=0,y=0;const orbit=[];let escaped=false;
  for(let k=0;k<800;k++){const xx=x*x-y*y+cr;y=2*x*y+ci;x=xx;if(x*x+y*y>16){escaped=true;break;}orbit.push([x,y]);}
  if(!escaped||orbit.length<20)continue;accepted++;
  for(let k=3;k<orbit.length;k++){
   const [x,y]=orbit[k];if(Math.abs(y)>1.4||x< -2||x>1.2)continue;
   const index=seen<count?seen:Math.floor(hash(seen+700001)*(seen+1));seen++;
   if(index<count)reservoir.set([y*.65,(x+.4)*.65,ci*.35+(cr+.5)*.12],index*3);
  }
 }
 if(seen<count)throw Error('Insufficient escaping orbit samples');
 return {positions:reservoir,seen,accepted,attempts};
}
