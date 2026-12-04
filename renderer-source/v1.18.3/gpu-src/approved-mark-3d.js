/* Optional camera projection of the approved, unchanged SVG animation.
   Reads its current paths and planet positions; does not run another orbital clock. */
import * as THREE from 'three/webgpu';
import {HALF_ORBIT_STEPS,orbitPoint} from './orbit-curve.mjs';
export function createMarkProjection(scene){
 const group=new THREE.Group();scene.add(group);group.visible=false;let source=null,planetNodes=[];
 const lineGeometry=new THREE.BufferGeometry(),linePoints=new Float32Array(18*HALF_ORBIT_STEPS*2*3);lineGeometry.setAttribute('position',new THREE.BufferAttribute(linePoints,3));
 const lines=new THREE.LineSegments(lineGeometry,new THREE.LineBasicMaterial({color:'#f5f5f5',transparent:true}));lines.frustumCulled=false;group.add(lines);
 const texture=document.createElement('canvas');texture.width=128;texture.height=128;const ctx=texture.getContext('2d');
 const centerTexture=new THREE.CanvasTexture(texture);centerTexture.colorSpace=THREE.SRGBColorSpace;const centerMaterial=new THREE.SpriteMaterial({map:centerTexture,toneMapped:false,alphaTest:.5,depthWrite:true,transparent:false});const center=new THREE.Sprite(centerMaterial);group.add(center);
 const planetGeometry=new THREE.SphereGeometry(1,12,8),planetMaterial=new THREE.MeshBasicMaterial({color:'#f5f5f5'}),planets=Array.from({length:9},()=>{const p=new THREE.Mesh(planetGeometry,planetMaterial);group.add(p);return p;});
 let oldStroke=-1;
 function update(svg,yaw,pitch,opacity,worldPerPixel,force=false){
  source=svg;if(!source||!force&&Math.abs(yaw)+Math.abs(pitch)<1e-5||opacity<=0){group.visible=false;return false;}group.visible=true;group.rotation.set(pitch,yaw,0,'XYZ');
  const inv=svg.getCTM()?.inverse();if(!inv){group.visible=false;return false;}
  const rear=[...svg.querySelectorAll('.mu-orbit-line:not(.mu-orbit-front)')],front=[...svg.querySelectorAll('.mu-orbit-front')];let cursor=0;const scale=1.34/32;
  for(let ring=0;ring<rear.length;ring++){
   const path=rear[ring],radius=Number(path.getAttribute('rx')),minor=Number(path.getAttribute('ry'));
   const matrix=inv.multiply(path.getCTM());
   // Reconstruct the analytic ellipse from the approved animation's live radii
   // and affine orientation, rather than sampling 24 straight path chords.
   for(let side=0;side<2;side++){
    const start=side*Math.PI;let a=orbitPoint(radius,minor,matrix,start);
    for(let k=1;k<=HALF_ORBIT_STEPS;k++){const point=orbitPoint(radius,minor,matrix,start+k*Math.PI/HALF_ORBIT_STEPS);linePoints.set(a,cursor);linePoints.set(point,cursor+3);cursor+=6;a=point;}
   }
  }
  lineGeometry.setDrawRange(0,cursor/3);lineGeometry.attributes.position.needsUpdate=true;lines.material.opacity=opacity;
  const central=svg.querySelector('.mu-orbit-centre'),nodes=planetNodes.length?planetNodes:[...svg.querySelectorAll('.mu-orbit-planet')],ordered=[...svg.children],centreIndex=ordered.indexOf(central);
  const centreRadius=7.5*scale;center.scale.setScalar(centreRadius*2+4*worldPerPixel);
  // Rasterise an opaque centre and a constant four-screen-pixel outline.
  const stroke=128*(4*worldPerPixel)/(centreRadius*2+4*worldPerPixel);
  if(Math.abs(stroke-oldStroke)>.1){oldStroke=stroke;ctx.clearRect(0,0,128,128);ctx.beginPath();ctx.arc(64,64,63-stroke/2,0,Math.PI*2);ctx.fillStyle='#000000';ctx.fill();ctx.lineWidth=stroke;ctx.strokeStyle='#f5f5f5';ctx.stroke();centerTexture.needsUpdate=true;}
  centerMaterial.opacity=opacity;
  nodes.forEach((n,i)=>{const p=planets[i];if(!p)return;p.visible=Number(n.getAttribute('opacity'))>0;if(!p.visible)return;const x=Number(n.getAttribute('cx')),y=Number(n.getAttribute('cy')),r=rear[i];const q=svg.createSVGPoint();q.x=x;q.y=y;const v=q.matrixTransform(svg.getCTM()).matrixTransform(r.getCTM().inverse());const radius=Number(r.getAttribute('rx')),minor=Number(r.getAttribute('ry')),sign=ordered.indexOf(n)<centreIndex?-1:1,z=Math.abs(v.y)/Math.max(.001,minor)*Math.sqrt(Math.max(0,radius*radius-minor*minor))*scale*sign;p.position.set((x-32)*scale,(32-y)*scale,z);p.scale.setScalar(4*worldPerPixel);});
  return true;
 }
 return {setSource(svg){source=svg;planetNodes=[];for(const n of svg.querySelectorAll('.mu-orbit-planet')){const radius=Math.hypot(Number(n.getAttribute('cx'))-32,Number(n.getAttribute('cy'))-32),index=Math.max(0,Math.min(8,Math.round((29-radius)/2)));planetNodes[index]=n;}},update,hide(){group.visible=false;},destroy(){scene.remove(group);lineGeometry.dispose();lines.material.dispose();centerTexture.dispose();centerMaterial.dispose();planetGeometry.dispose();planetMaterial.dispose();}};
}
