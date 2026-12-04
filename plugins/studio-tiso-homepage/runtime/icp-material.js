/* IISA specular-light/0.2 reference implementation. No geometry or ambient colour cycle. */
(function(global){
'use strict';
const norm=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n);};
class IISAMaterial{
 constructor(profile){this.light=norm(profile.response.referenceLight);this.target=this.light.slice();this.setProfile(profile);}
 setProfile(profile){if(!['tiso.iisa-profile','tiso.interactive-colour-profile'].includes(profile.schema))throw Error('Unsupported IISA');this.profile=profile;this.colours=profile.palette;this.response=profile.response;this.neighbours=this.response.neighborIndices;}
 setLight(x,y,z=1){this.target=norm([x,y,z]);}
 resetLight(){this.target=norm(this.response.referenceLight);this.light=this.target.slice();}
 update(dt){const r=this.response,neutral=norm(r.referenceLight);const returning=this.target.every((v,i)=>Math.abs(v-neutral[i])<1e-5);const tau=returning?r.recoverySeconds:r.responseSeconds;const a=1-Math.exp(-Math.min(.08,Math.max(0,dt))/tau);this.light=norm(this.light.map((v,i)=>v+(this.target[i]-v)*a));}
 baseIndex(signal){const eligible=this.colours.map((p,i)=>({p,i})).filter(v=>v.p.role==='chromatic');const list=eligible.length?eligible:this.colours.map((p,i)=>({p,i}));const total=list.reduce((s,v)=>s+v.p.weight,0);let t=Math.max(0,Math.min(.999999,signal))*total;for(const v of list){t-=v.p.weight;if(t<=0)return v.i;}return list[list.length-1].i;}
 sampleIndex(base,n){const r=this.response,p=this.colours[base];if(p.role==='neutral'||r.sheenStrength===0)return base;const nn=norm(n),inc=nn.reduce((s,v,i)=>s+v*this.light[i],0);const reference=norm(r.referenceLight),referenceNormal=norm(r.referenceNormal),ref=referenceNormal.reduce((s,v,i)=>s+v*reference[i],0);const change=Math.abs(Math.sin(inc*r.angleFrequency)-Math.sin(ref*r.angleFrequency));const candidates=this.neighbours[base];const drive=Math.max(0,Math.min(.999999,change*r.sheenStrength*(1-r.roughness*.5)*r.pointerLightGain*r.responseGain));return candidates[Math.floor(drive*candidates.length)]??base;}
 rgb(base,normal){
 const chosen=this.colours[this.sampleIndex(base,normal)],r=this.response,n=norm(normal),light=this.light;
 const incidence=Math.max(0,n.reduce((sum,v,i)=>sum+v*light[i],0)),half=norm([light[0],light[1],light[2]+1]);
 const specular=Math.pow(Math.max(0,n.reduce((sum,v,i)=>sum+v*half[i],0)),r.specularExponent)*r.specularStrength;
 const c=chosen.rgb.map(v=>v/255),high=Math.max(...c),low=Math.min(...c),delta=high-low;let h=0;
 if(delta){if(high===c[0])h=((c[1]-c[2])/delta)%6;else if(high===c[1])h=(c[2]-c[0])/delta+2;else h=(c[0]-c[1])/delta+4;h=(h/6+1)%1;}
 const sat=Math.max(r.highlightSaturation,high?delta/high:1),x=(h*6)%6,k=Math.floor(x),f=x-k,p=1-sat,q=1-f*sat,t=1-(1-f)*sat;
 const highlight=[[1,t,p],[q,1,p],[p,1,t],[p,q,1],[t,p,1],[1,p,q]][k],mix=Math.min(.96,specular),diffuse=.82+.18*incidence;
 return c.map((v,i)=>Math.round(Math.max(0,Math.min(1,v*diffuse*(1-mix)+highlight[i]*mix))*255));
 }

}
class IISARegistry{
 constructor(profiles){this.profiles=profiles.slice().sort((a,b)=>a.profileId<b.profileId?-1:a.profileId>b.profileId?1:0);if(!this.profiles.length)throw Error('No profiles available');}
 choose({mode='specified',profileId,seed='TISO',itemId='0'}={}){
  if(mode==='specified'){const p=this.profiles.find(p=>p.profileId===profileId||p.name===profileId);if(!p)throw Error('Unknown specified ICP');return p;}
  if(mode!=='seeded-random')throw Error('Unknown assignment mode');
  const bytes=new TextEncoder().encode(String(seed)+'\u001f'+String(itemId));let hash=2166136261;for(const byte of bytes){hash^=byte;hash=Math.imul(hash,16777619)>>>0;}return this.profiles[hash%this.profiles.length];
 }
}
global.IISAMaterial=IISAMaterial;global.IISARegistry=IISARegistry;
// Explicit historical API compatibility; canonical public names are IISA.
global.ICPMaterial=IISAMaterial;global.ICPRegistry=IISARegistry;
})(typeof window==='undefined'?globalThis:window);
