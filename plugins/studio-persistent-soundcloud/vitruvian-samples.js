/* Converts the supplied drawing's local ink contrast into particle coordinates.
   No generated anatomy, skeleton approximation or parchment-colour tint. */
(function(){
'use strict';
function extract(pixels,width,height,limit=14000){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||pixels.length<width*height*4)throw Error('Invalid drawing sample');
 const lum=new Float32Array(width*height),sum=new Float64Array((width+1)*(height+1));
 for(let y=0;y<height;y++){let row=0;for(let x=0;x<width;x++){const k=y*width+x;lum[k]=pixels[k*4]*.2126+pixels[k*4+1]*.7152+pixels[k*4+2]*.0722;row+=lum[k];sum[(y+1)*(width+1)+x+1]=sum[y*(width+1)+x+1]+row;}}
 const points=[];
 for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
  const x0=Math.max(0,x-5),x1=Math.min(width,x+6),y0=Math.max(0,y-5),y1=Math.min(height,y+6),stride=width+1;
  const average=(sum[y1*stride+x1]-sum[y0*stride+x1]-sum[y1*stride+x0]+sum[y0*stride+x0])/((x1-x0)*(y1-y0));
  const value=lum[y*width+x],contrast=average-value;
  const score=(contrast-3)*Math.max(0,(220-value)/85);
  if(score>3.5&&pixels[(y*width+x)*4+3]>127)points.push({x:(x+.5)/width,y:(y+.5)/height,weight:Math.min(1,.4+score/45)});
 }
 // Uniform, deterministic thinning retains the complete spatial drawing.
 if(points.length>limit){const step=points.length/limit;return Array.from({length:limit},(_,i)=>points[Math.floor(i*step)]);}
 return points;
}
if(typeof module==='object'&&module.exports)module.exports={extract};else window.MUVitruvianSamples=Object.freeze({extract});
})();
