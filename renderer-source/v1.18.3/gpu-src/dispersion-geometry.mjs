/* Ported from the frozen Milkmaid v0.3.0 samples.js, scaled to the player's 1.8-unit image height. */
export function hash(i){const s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s);}
export function displacement(i){
 const a=hash(i+1)*Math.PI*2,z=hash(i+2)*2-1,r=(.18+hash(i+3)*.52)*(1.8/1.68),side=Math.sqrt(1-z*z);
 return [Math.cos(a)*side*r,Math.sin(a)*side*r,z*r*.85];
}
export function dispersedPosition(origin,i,scatter,clock=0){
 const d=displacement(i),seed=hash(i+4)*Math.PI*2;
 const noise=[Math.sin(clock*.7+seed),Math.cos(clock*.51+seed*1.3),Math.sin(clock*.43+seed*1.7)];
 return origin.map((n,k)=>n+d[k]*scatter+noise[k]*.045*scatter);
}
