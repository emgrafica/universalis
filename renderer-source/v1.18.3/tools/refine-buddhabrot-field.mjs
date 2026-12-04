/* Reuse successful research and histogram; remove low-density arch support only. */
import fs from 'node:fs';import {hash,smooth} from '../gpu-src/evolution-geometry.mjs';
const base=new URL('../../v1.16.0-candidate/',import.meta.url),out=new URL('../',import.meta.url);
const bytes=fs.readFileSync(new URL('studio-persistent-soundcloud/assets/buddhabrot-density.bin',base));const old=new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)),N=old.length/7;
const raw=fs.readFileSync(new URL('BUDDHABROT_HISTOGRAM.u32',base)),hist=new Uint32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
const eligible=[],R=1.214375;let total=0;const cdf=[];
for(let i=0;i<N;i++){
 const u=old[i*3]/(2*R)+.5,v=.5-old[i*3+1]/(2*R),x=Math.max(0,Math.min(511,Math.floor(u*512))),y=Math.max(0,Math.min(511,Math.floor(v*512))),density=hist[y*512+x];
 const xPos=old[i*3],yPos=old[i*3+1];
 const centralSupport=smooth((.75-Math.abs(xPos))/.12)*smooth((.75-yPos)/.12)*smooth((yPos+.95)/.12);
 const weight=smooth((density-45)/65)*centralSupport;
 if(weight>0){total+=weight;eligible.push(i);cdf.push(total);}
}
const payload=new Float32Array(N*7);for(let i=0;i<N;i++){
 const q=hash(i+1920001)*total;let lo=0,hi=cdf.length-1;while(lo<hi){const m=(lo+hi)>>1;if(cdf[m]<q)lo=m+1;else hi=m;}const j=eligible[lo];
 payload.set(old.subarray(j*3,j*3+3),i*3);payload.fill(.913,N*3+i*3,N*3+i*3+3);payload[N*6+i]=.42;
}
fs.writeFileSync(new URL('studio-persistent-soundcloud/assets/buddhabrot-density.bin',out),Buffer.from(payload.buffer));
fs.writeFileSync(new URL('ENERGY_FIELD_PROVENANCE.json',out),JSON.stringify({baseline:'v1.16.0-candidate',newResearch:false,histogramRecomputed:false,coreBankSamples:N,originalEligibleSamples:eligible.length,centralSupport:'Smooth density gate: no contribution at <=45 histogram visits; full weight at >=110. Soft central crop excludes the outer arch (|x|<0.75, -0.95<y<0.75); source positions and conditional orbit depth retained.',surroundingField:'The low-density arch is replaced by a deterministic soft-edged volume spanning a 3x3 core envelope. It covers the eight outer areas and blends through the centre, with bounded inward attraction. This is an artistic energy field, not additional mathematical orbit density.',totalRenderedParticles:131040,coreFraction:.4,coreScale:.4},null,2));
console.log('Reused histogram and orbit samples; arch removed; core samples',N,'eligible',eligible.length);
