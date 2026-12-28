import colors from '../../art/portable/color-policy.json' with {type:'json'};
import {STAGE_SCALE} from '../arena.js';
import {AIM_LIFT,DEPTH,clamp} from '../math.js';

// Calibrated to the two painted floors in the 1440 x 810 artboard. The
// canvas, scenery and mouse all use the same frame, including at the rim.
const W=1440,H=810,px=145,py=132;
export function frame(g){
  const base=g.book?{x:716,y:421,w:1.455,h:1.21}:{x:705,y:404,w:1.56,h:1.3};
  const {x,y,arenaZoom:z}=g.cam,w=base.w*z,h=base.h*z,k=STAGE_SCALE*z;
  // Stop lateral panning before the edge of the painting. A narrow
  // overscan above the north rim keeps tall helmets clear of the HUD.
  const left=k<1?W*(1-k)/2:clamp(W*.5-x*w-base.x*k,W*(1-k),0);
  const top=clamp(444-y*DEPTH*h-base.y*k,H-(H+34)*k,104*k);
  return {x:left+base.x*k,y:top+base.y*k,w,h,k,left,top};
}
export function aimAt(g,mouse){
  const f=frame(g);
  return Math.atan2(((mouse.y-f.y)/f.h+AIM_LIFT)/DEPTH-g.p.y,(mouse.x-f.x)/f.w-g.p.x);
}

// Keep transient advice clear of both players and the tall boss badges.
// Extremes of the enlarged ring can put an actor at each end of the HUD.
export function captionRow(g,f){
  for(const y of [690,145,567,257,442]){
    const covered=u=>{
      const dy=f.y+u.y*DEPTH*f.h-y;
      return !u.dead&&Math.abs(f.x+u.x*f.w-720)<440&&dy>-39&&dy<36+(u.boss?184:133)*f.h;
    };
    if(!covered(g.p)&&!g.foes.some(covered))return y;
  }
  return 690;
}

// Paint the stage once. Carry only defocused colour into the overscan, so
// the cliff, stairs, braziers and distant trees never repeat or invert.
export function mountScene(node,src,forge,room){
  const image=new Image();
  image.onload=()=>{
    if(!node.isConnected)return;
    const sheet=document.createElement('canvas'),c=sheet.getContext('2d',{alpha:false});
    sheet.width=W+px*2;sheet.height=H+py*2;
    Object.assign(sheet.style,{width:sheet.width/W*100+'%',height:sheet.height/H*100+'%',
      left:-px/W*100+'%',top:-py/H*100+'%'});
    c.translate(px,py);
    const s=Math.max(W/image.width,H/image.height);
    const sx=(image.width-W/s)/2,sy=(image.height-H/s)/2;
    const stamp=(ctx,x,y,w,h)=>ctx.drawImage(image,sx,sy,W/s,H/s,x,y,w,h);
    // Downsample before softening. This avoids a large per-room blur on
    // machines where Canvas2D filters are implemented in software.
    const tone=document.createElement('canvas');tone.width=106;tone.height=60;
    const pen=tone.getContext('2d');stamp(pen,0,0,tone.width,tone.height);
    c.fillStyle=forge?'#4c302c':'#d6dece';c.fillRect(-px,-py,sheet.width,sheet.height);
    c.filter='blur(23px)';c.drawImage(tone,-px-48,-py-48,sheet.width+96,sheet.height+96);
    c.filter='none';
    c.fillStyle=forge?'#30191284':'#f7f3e1a3';c.fillRect(-px,-py,sheet.width,sheet.height);
    const paper=document.createElement('canvas');paper.width=W;paper.height=H;
    const ink=paper.getContext('2d');
    // Tint the static final-room plate once, before actors and UI are drawn.
    if(room===2)ink.filter='saturate('+colors.bossFloorSaturation+')';
    stamp(ink,0,0,W,H);ink.filter='none';
    ink.globalCompositeOperation='destination-in';
    for(const [x,y] of [[38,0],[-38,0],[0,46],[0,-38]]){
      const a=x<0?W:0,b=y<0?H:0,fade=ink.createLinearGradient(a,b,a+x,b+y);
      fade.addColorStop(0,'#0000');fade.addColorStop(1,'#000');
      ink.fillStyle=fade;ink.fillRect(0,0,W,H);
    }
    c.drawImage(paper,0,0);node.replaceChildren(sheet);
  };
  node.style.transformOrigin='0 0';
  image.src=src;
}
export function panScene(node,f){
  node.style.transform='translate('+f.left/W*100+'%,'+f.top/H*100+'%) scale('+f.k+')';
}
