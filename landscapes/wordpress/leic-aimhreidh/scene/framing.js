/* Uniform cover crop: keep the source top edge; remove the bottom in wide frames. */
(()=>{const W=2000,H=1500;const mirror=x=>{const q=((x%(W*2))+W*2)%(W*2);return q<=W?q:W*2-q;};
 function camera(width,height,sourceHeight=H){const scale=Math.max(width/W,height/sourceHeight),span=width/scale;return {left:(W-span)/2,top:0,width:span,height:height/scale,scale};}
 function fullWidth(width,height){const scale=width/W;return {left:0,top:0,width:W,height:height/scale,scale};}
 function tiles(view,offset=0){const first=Math.floor((view.left-offset)/W)-1,last=Math.ceil((view.left+view.width-offset)/W)+1;return Array.from({length:last-first+1},(_,i)=>first+i);}
 window.LandscapeFraming={W,H,mirror,camera,fullWidth,tiles};})();
