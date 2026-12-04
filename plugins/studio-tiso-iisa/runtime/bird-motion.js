window.IISA_BIRD_ANIMATION={"schema":"tiso.iisa-bird-animation","version":"1.1.0","start":{"depth":2.4,"dispersion":0,"sheen":0.75,"turnDegrees":180,"tiltDegrees":1.230152546021082,"animationPaused":false,"assembled":false},"end":{"depth":2.4,"dispersion":0,"sheen":0.75,"turnDegrees":-180,"tiltDegrees":1.230152546021082,"animationPaused":false,"assembled":false},"durationSeconds":16,"timing":"linear; constant angular velocity","repeat":true,"hover":"pause; horizontal drag/manual Turn only; resume from adjusted angle on leave","provenance":[{"filename":"IISA-Atthis-robot-particle-2026-10-28T22-54-53-809Z.json","sha256":"3e4ccdb74a0febc7e39a1e64ded3445e6d39bb832645e425e18bc6f4198cb440"},{"filename":"IISA-Atthis-robot-particle-2026-10-28T22-55-17-851Z.json","sha256":"4a255ab1fba27331db63e55768652c12379aeeaa8c10904835472cd7ace650e0"}]};
/* Owner-supplied Atthis endpoints: +180 to -180, deliberately a full turn. */
(()=>{'use strict';
const config=window.IISA_BIRD_ANIMATION;
const start=config.start,end=config.end,duration=config.durationSeconds;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function ease(x){if(x<=0)return 0;if(x>=1)return 1;let lo=0,hi=1,t=x;for(let j=0;j<30;j++){t=(lo+hi)/2;const px=3*(1-t)*(1-t)*t*.22+3*(1-t)*t*t*.2+t*t*t;if(px<x)lo=t;else hi=t;}return 3*(1-t)*(1-t)*t*.8+3*(1-t)*t*t+t*t*t;}
function state(m){const f=m.phase;return {depth:start.depth+(end.depth-start.depth)*f,scatter:start.dispersion+(end.dispersion-start.dispersion)*f,sheen:start.sheen+(end.sheen-start.sheen)*f,yaw:(start.turnDegrees+(end.turnDegrees-start.turnDegrees)*f)*Math.PI/180,pitch:(start.tiltDegrees+(end.tiltDegrees-start.tiltDegrees)*f)*Math.PI/180};}
function setTurn(m,degrees){m.phase=clamp((degrees-start.turnDegrees)/(end.turnDegrees-start.turnDegrees),0,1);return state(m);}
function advance(m,seconds,paused){if(!paused)m.phase=(m.phase+seconds/duration)%1;return state(m);}
window.IISABirdMotion={create:()=>({phase:0}),state,setTurn,advance,config};
})();
