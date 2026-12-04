// Stable volume-uniform spherical distribution; every point retains its source pixel colour.
export function spherePoint(i,radius=.95){
 const hash=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
 const z=hash(i*3+1)*2-1,a=hash(i*3+2)*Math.PI*2,r=radius*Math.cbrt(hash(i*3+3)),side=Math.sqrt(1-z*z);
 return [Math.cos(a)*side*r,Math.sin(a)*side*r,z*r];
}
