// Expo 67: Class I 16-frequency icosahedron; dual inner layer and tetrahedral web.
// Documented reconstruction, not surveyed/as-built data. See provenance.json.
export const META={frequency:16,outerRadiusFt:125,innerRadiusFt:121.5,heightFt:195.75551,approximation:'Spherical truncation and dual inner grid; base debasement, openings, concourses and original cladding are not reproduced.'};
export function buildDome(n=META.frequency){
 const vs=[[0,1,0]],r=2/Math.sqrt(5),h=1/Math.sqrt(5),tau=Math.PI*2;
 for(let i=0;i<5;i++)vs.push([r*Math.cos(i*tau/5),h,r*Math.sin(i*tau/5)]);
 for(let i=0;i<5;i++)vs.push([r*Math.cos((i+.5)*tau/5),-h,r*Math.sin((i+.5)*tau/5)]);
 vs.push([0,-1,0]);
 const ico=[];
 for(let a=0;a<12;a++)for(let b=a+1;b<12;b++)for(let c=b+1;c<12;c++)if([[a,b],[b,c],[c,a]].every(([i,j])=>Math.abs(vs[i].reduce((s,x,k)=>s+(x-vs[j][k])**2,0)-1.105572809)<1e-7))ico.push([a,b,c]);
 const vertices=[],lookup=new Map(),triangles=[];
 const vertex=p=>{const d=Math.hypot(...p),q=p.map(x=>x/d),key=q.map(x=>x.toFixed(8)).join(',');if(!lookup.has(key)){lookup.set(key,vertices.length);vertices.push(q);}return lookup.get(key);};
 for(const face of ico){const [a,b,c]=face.map(i=>vs[i]),g=new Map();
  for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++)g.set(i+','+j,vertex(a.map((x,k)=>(x*(n-i-j)+b[k]*i+c[k]*j)/n)));
  const at=(i,j)=>g.get(i+','+j);
  for(let i=0;i<n;i++)for(let j=0;j<n-i;j++){triangles.push([at(i,j),at(i+1,j),at(i,j+1)]);if(j<n-i-1)triangles.push([at(i+1,j),at(i+1,j+1),at(i,j+1)]);}
 }
 const base=1-META.heightFt/META.outerRadiusFt,faces=[];
 // Clip triangles at the documented height to make a closed, planar rim.
 const clipped=new Map();
 const crossing=(a,b)=>{const key=[a,b].sort((a,b)=>a-b).join(':');if(!clipped.has(key)){const p=vertices[a],q=vertices[b],t=(base-p[1])/(q[1]-p[1]);clipped.set(key,vertices.length);vertices.push(p.map((x,k)=>x+(q[k]-x)*t));}return clipped.get(key);};
 for(const f of triangles){let poly=[];for(let k=0;k<3;k++){const a=f[k],b=f[(k+1)%3],ia=vertices[a][1]>=base,ib=vertices[b][1]>=base;if(ia)poly.push(a);if(ia!==ib)poly.push(crossing(a,b));}for(let k=1;k+1<poly.length;k++)faces.push([poly[0],poly[k],poly[k+1]]);}
 const used=new Set(faces.flat()),remap=new Map(),points=[];
 for(const i of used){remap.set(i,points.length);points.push(vertices[i]);}
 const outerFaces=faces.map(f=>f.map(i=>remap.get(i))),edges=[],edgeMap=new Map();
 function edge(a,b,layer){const key=[a,b].sort((a,b)=>a-b).join(':');if(!edgeMap.has(key)){edgeMap.set(key,edges.length);edges.push({a,b,layer,faces:[]});}return edges[edgeMap.get(key)];}
 for(let i=0;i<outerFaces.length;i++){const f=outerFaces[i];for(let j=0;j<3;j++)edge(f[j],f[(j+1)%3],0).faces.push(i);}
 const outerCount=points.length,outerEdges=edges.length;
 for(const f of outerFaces){const c=[0,1,2].map(k=>f.reduce((s,i)=>s+points[i][k],0)/3),len=Math.hypot(...c),inner=c.map(x=>x/len*META.innerRadiusFt/META.outerRadiusFt);inner[1]=Math.max(base,inner[1]);points.push(inner);}
 for(let i=0;i<outerEdges;i++){const f=edges[i].faces;if(f.length===2)edge(outerCount+f[0],outerCount+f[1],1);}
 for(let i=0;i<outerFaces.length;i++)for(const v of outerFaces[i])edge(v,outerCount+i,2);
 // Breadth-first face order keeps construction attached to the growing lattice.
 const centers=outerFaces.map(f=>[0,1,2].map(k=>f.reduce((s,i)=>s+points[i][k],0)/3));
 let first=0,best=Infinity;for(let i=0;i<centers.length;i++){const p=centers[i],d=p[0]**2+(p[1]-.15)**2+(p[2]-1)**2;if(d<best){best=d;first=i;}}
 const adjacency=outerFaces.map(()=>[]);for(let i=0;i<outerEdges;i++){const f=edges[i].faces;if(f.length===2){adjacency[f[0]].push(f[1]);adjacency[f[1]].push(f[0]);}}
 const queue=[first],seen=new Set(queue);for(let j=0;j<queue.length;j++)for(const k of adjacency[queue[j]])if(!seen.has(k)){seen.add(k);queue.push(k);}
 const sequence=[],done=new Set();for(const i of queue){const f=outerFaces[i];for(let j=0;j<3;j++){const id=edgeMap.get([f[j],f[(j+1)%3]].sort((a,b)=>a-b).join(':'));if(!done.has(id)){done.add(id);sequence.push(id);}}}
 for(let i=outerEdges;i<edges.length;i++)sequence.push(i);
 return {points,edges,outerFaces,outerCount,outerEdges,sequence,base,firstFace:first};
}
