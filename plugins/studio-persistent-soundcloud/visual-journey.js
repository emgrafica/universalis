/* Active-view timing; no wall-clock timer advances a hidden visual sequence. */
(function(){
'use strict';const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
function state(seconds){const t=Math.max(0,seconds);return {gather:smooth(t/8),density:.6+.4*smooth(t/8),stage:t<8?'emerging':t<38?'holding':t<41?'dispersing':t<46?'forming-painting':'complete',handoff:t>=38,journey:t<38?0:t<41?.5*smooth((t-38)/3):.5+.5*smooth((t-41)/5),done:t>=46};}
if(typeof module==='object'&&module.exports)module.exports={state};else window.MUVisualJourney=Object.freeze({state});
})();
