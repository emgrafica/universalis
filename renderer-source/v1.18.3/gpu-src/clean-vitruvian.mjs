import {hash} from './evolution-geometry.mjs';
export const VISUAL_RADIUS=29/32*1.34;
export const VITRUVIAN_CIRCLE=Object.freeze({width:946,height:963,x:473,y:473,radius:473});
export function buildCleanVitruvian(pixels,width,height,depthPixels,depthWidth,depthHeight,count=65520){
 if(pixels.length!==width*height*4)throw Error('Invalid Vitruvian image');
 const positions=new Float32Array(count*3),colors=new Float32Array(count*3).fill(.913),weights=new Float32Array(count),C=VITRUVIAN_CIRCLE;
 const cdf=new Float64Array(width*height);let total=0;
 for(let j=0;j<cdf.length;j++){const k=j*4,l=(pixels[k]*.2126+pixels[k+1]*.7152+pixels[k+2]*.0722)/255;total+=(pixels[k+3]/255)*Math.max(0,l-.16)**1.5;cdf[j]=total;}
 for(let i=0;i<count;i++){
  const q=hash(i+270001)*total;let lo=0,hi=cdf.length-1;while(lo<hi){const m=(lo+hi)>>1;if(cdf[m]<q)lo=m+1;else hi=m;}
  const u=(lo%width+hash(i+370001))/width,v=(Math.floor(lo/width)+hash(i+470001))/height,k=lo*4;
  positions[i*3]=(u*C.width-C.x)/C.radius*VISUAL_RADIUS;positions[i*3+1]=(C.y-v*C.height)/C.radius*VISUAL_RADIUS;
  const d=depthPixels?(Math.min(depthHeight-1,Math.floor(v*depthHeight))*depthWidth+Math.min(depthWidth-1,Math.floor(u*depthWidth)))*4:-1;
  positions[i*3+2]=d>=0?(depthPixels[d]/255-.45)*.55:0;
  // Use the supplied reverse-tone image itself for the appearance. Depth affects
  // spatial position only; it never substitutes a guessed body mask or lighting.
  const luminance=(pixels[k]*.2126+pixels[k+1]*.7152+pixels[k+2]*.0722)/255;
  const linear=luminance<=.04045?luminance/12.92:((luminance+.055)/1.055)**2.4;weights[i]=total>0?.42:0;
 }
 // Fine volumetric diffusion, comparable to the escaping-orbit depth cloud.
 for(let i=0;i<count;i++){positions[i*3]+=(hash(i+510001)-.5)*.025;positions[i*3+1]+=(hash(i+610001)-.5)*.025;positions[i*3+2]+=(hash(i+710001)-.5)*.12;}
 return {positions,colors,weights,aspect:C.width/C.height,depthSource:depthPixels?'estimated-depth-map':'flat-source',circleRadius:VISUAL_RADIUS};
}
