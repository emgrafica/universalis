import {writeFile} from 'node:fs/promises';import {generateDensity,densityTone} from './buddhabrot-density.mjs';import {PARTICLES,hash} from './evolution-geometry.mjs';
const started=Date.now(),d=generateDensity({samples:Number(process.env.MU_BUDDHA_SAMPLES)||2000000,progress:console.log}),tone=densityTone(d.histogram),N=PARTICLES;
// Sample occupied histogram cells by density, preserving conditional orbit depth.
// There is no quad, raster background or regular particle lattice.
const positions=new Float32Array(PARTICLES*3),colors=new Float32Array(PARTICLES*3).fill(.913),weights=new Float32Array(PARTICLES),R=1.214375;
const cdf=new Float64Array(d.histogram.length);let mass=0;
for(let j=0;j<cdf.length;j++){const x=(j%d.width+.5)/d.width,y=(Math.floor(j/d.width)+.5)/d.height;const edge=Math.min(x,1-x,y,1-y);mass+=Math.pow(d.histogram[j],1.35)*Math.min(1,Math.max(0,edge/.075))**2;cdf[j]=mass;}
for(let i=0;i<N;i++){
 const q=hash(i+270001)*mass;let lo=0,hi=cdf.length-1;while(lo<hi){const m=(lo+hi)>>1;if(cdf[m]<q)lo=m+1;else hi=m;}
 const j=lo,u=(j%d.width+hash(i+370001))/d.width,v=(Math.floor(j/d.width)+hash(i+470001))/d.height;
 let layer=d.depth/2,c=0;const selected=hash(i+710003)*d.histogram[j];for(let z=0;z<d.depth;z++){c+=d.voxels[j*d.depth+z];if(c>selected){layer=z;break;}}
 positions.set([(u-.5)*2*R,(.5-v)*2*R,((layer+hash(i+810003))/d.depth-.5)*.55],i*3);weights[i]=.42;
}
const payload=new Float32Array(N*7);payload.set(positions);payload.set(colors,N*3);payload.set(weights,N*6);
await writeFile(new URL('../studio-persistent-soundcloud/assets/buddhabrot-density.bin',import.meta.url),Buffer.from(payload.buffer));
await writeFile(new URL('../BUDDHABROT_HISTOGRAM.u32',import.meta.url),Buffer.from(d.histogram.buffer));
const gray=Buffer.alloc(d.width*d.height);for(let i=0;i<gray.length;i++)gray[i]=Math.round(tone.tone(d.histogram[i])*255);
await writeFile(new URL('../BUDDHABROT_DENSITY.pgm',import.meta.url),Buffer.concat([Buffer.from(`P5\n${d.width} ${d.height}\n255\n`),gray]));
const {histogram,voxels,...stats}=d;
await writeFile(new URL('../BUDDHABROT_PROVENANCE.json',import.meta.url),JSON.stringify({method:'Two-pass z(n+1)=z(n)^2+c, z0=0; test escape before incrementing pixel counters; non-escaping seeds contribute zero',source:'https://superliminal.com/fractals/bbrot/',...stats,conjugateSymmetry:'Paired c and conjugate(c); samples counts seed pairs',orientation:'Horizontal Im(z); top-to-bottom Re(z). The negative real-axis head is at the top.',toneMapping:{exposure:tone.exposure,percentile:99.8,gamma:tone.gamma,particleReconstruction:'Density importance sampling with soft boundary support, continuous subpixel jitter, additive fine sprites; no raster slab'},particles:N,depth:'Conditional Re(c) layers of the same escaping orbits; not an arbitrary sculpture or estimated depth map',dataLayout:'Float32 little-endian positions[N*3], colours[N*3], opacities[N]',seconds:(Date.now()-started)/1000},null,2));console.log('DONE',d.hits,'histogram hits',tone.exposure,'exposure');
