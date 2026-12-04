/* Analytic ellipse lifted into its orbital plane; subpixel tessellation at any review scale. */
export const HALF_ORBIT_STEPS=256;
export function orbitPoint(radius,minor,matrix,theta,scale=1.34/32){
 const x=radius*Math.cos(theta),y=minor*Math.sin(theta),z=Math.sqrt(Math.max(0,radius*radius-minor*minor))*Math.sin(theta);
 return [(matrix.a*x+matrix.c*y+matrix.e-32)*scale,(32-matrix.b*x-matrix.d*y-matrix.f)*scale,z*scale];
}
export function maxChordError(radiusCss,halfSteps=HALF_ORBIT_STEPS){return radiusCss*(1-Math.cos(Math.PI/(2*halfSteps)));}
