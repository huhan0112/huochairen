import alea from 'alea';
import {Renderer} from '../../src/render.js';
import {glow,oval,poly,sprite,gleam} from '../../src/paint.js';
import {DEPTH,TAU,PI,clamp,ease} from '../../src/math.js';
import {pigment,vermilion} from '../../src/brush-pigment.js';
import {FLOATER} from '../../src/feedback.js';
import {HOLD,RADIUS} from './试炼.js';
import {paintFootfalls} from './步痕.js';
const {sin,cos,min,max}=Math;
// Keep the archive's combat timings and trigger ranks. Only this clearing
// uses the heavier ink keyline against the bright, speckled valley floor.
const valleyInk={
  font:'"Maple Ink",KaiTi,serif',outline:.185,wash:.44,
  numbers:{
    hit:{...FLOATER.hit,size:22,tint:'#fffaf0',edge:'#101f22'},
    heavy:{...FLOATER.heavy,size:25,tint:'#fff0c4',edge:'#33231c'},
    crit:{...FLOATER.crit,size:35,tint:'#ffcf3b',edge:'#52190e'}
  }
};
function leaf(c,x,y,size,a,col){
  c.save();c.translate(x,y);c.rotate(a);c.scale(size,size);
  poly(c,[[-.03,.72],[-.8,.53],[-.55,.25],[-1,-.26],[-.36,-.1],[-.25,-.68],
    [0,-1.12],[.27,-.42],[.24,-.12],[.95,-.44],[.69,.12],[.5,.28],[.73,.56],[.1,.61],[.04,1.27]],col);
  c.restore();
}
function ovalPath(c,x,y,r,col,w,end=TAU,j=.03){
  c.beginPath();c.ellipse(x,y,r,r*DEPTH,0,-PI/2+j,end-PI/2+j);
  c.strokeStyle=col;c.lineWidth=w;c.stroke();
}
function runes(c,g){
  const k=g.fx.reduced?0:g.time,progress=clamp(g.time/HOLD);
  c.save();c.lineCap='round';
  // A muted gilt thread and broken inner line identify the ward even in
  // grayscale. The bright, continuous cinnabar lip belongs to hazards.
  ovalPath(c,0,0,RADIUS,'#fff1c578',5.3);
  ovalPath(c,0,0,RADIUS,'#74603894',1.42);
  c.setLineDash([6,8]);
  ovalPath(c,0,0,RADIUS-5,'#76613987',1.13);
  c.setLineDash([]);
  ovalPath(c,0,0,RADIUS,'#8a6c36',2.2,TAU*progress,0);
  ovalPath(c,0,0,RADIUS+1.6,'#ffe2a2c7',1.1,TAU*progress,0);
  for(let i=0;i<24;i++){
    const a=i*TAU/24-PI/2,x=cos(a)*RADIUS,y=sin(a)*RADIUS*DEPTH;
    const on=i<=24*progress,major=i%3===0;
    if(major)glow(c,x,y,20,'#ffe4a4',on?.74:.27);
    c.save();c.translate(x,y);c.scale(1,DEPTH);c.rotate(a);
    const z=major?7.6:3.1;
    poly(c,[[z*1.33,0],[0,z],[-z*1.33,0],[0,-z]],on?'#6e5529':'#88734e');
    if(major)poly(c,[[7,0],[0,5],[-7,0],[0,-5]],on?'#f6c665':'#fff3ce');
    c.restore();
    if(major&&on)gleam(c,x,y,6+sin(k*3+i),k*.45+i,'#ffe6ab');
  }
  if(g.time<1.8){
    c.globalAlpha=.45*ease(g.time,1.8,.2);
    ovalPath(c,0,0,24+g.time*157,'#faecbe',5);
  }
  c.restore();
}
// The outer edge stays locked to the hit radius. A band of ink breathes
// inwards only, starting at the boundary and closing exactly on release.
function warning(c,g,m,front){
  const u=clamp((g.time-m.at)/(m.hit-m.at)),hot=ease(u,.62,1);
  const reduced=g.fx.reduced,r=m.r,pulse=reduced?0:sin(PI*u)**2;
  c.save();c.translate(m.x,m.y*DEPTH);
  if(!front){
    c.globalAlpha=.095+.12*hot+.026*pulse;
    oval(c,0,0,r,r*DEPTH,pigment(c,'#b5230e'));
    oval(c,0,0,r,r*DEPTH,'#d42a1280');
    const inner=r*(1-u);
    c.beginPath();c.ellipse(0,0,r,r*DEPTH,0,0,TAU);
    c.ellipse(0,0,inner,inner*DEPTH,0,0,TAU);
    c.fillStyle=pigment(c,'#ae160f');c.fill('evenodd');
    if(!reduced){
      ovalPath(c,0,0,inner,'#bb2616',8+5*pulse);
      c.globalAlpha=.76;
      ovalPath(c,0,0,inner,'#b82510',2.15);
      ovalPath(c,0,0,inner+1.7,'#ffe3a5',1.2);
    }
  }else{
    // Over the sword wash and impact flashes, under the fighter's silhouette.
    const angle=reduced?0:.66*u;
    if(!reduced){
      c.save();c.scale(1,DEPTH);vermilion(c,m,r);c.restore();
    }
    ovalPath(c,0,0,r,'#fff5ce9c',4.9);
    ovalPath(c,0,0,r,'#97170c',3.4);
    ovalPath(c,0,0,r,'#f03a15',2.05+hot*.7,u*TAU,0);
    for(let i=0;i<5;i++){
      const a=i*TAU/5+angle,dx=cos(a),dy=sin(a)*DEPTH;
      leaf(c,dx*r,dy*r,6.4,a-.3,'#9d2011');
    }
  }
  c.restore();
}
function decor(c,art,type,x,y,w,h,flip=false){
  c.save();c.translate(x,y);if(flip)c.scale(-1,1);
  sprite(c,art[type],w,h);c.restore();
}
// A single hand-painted clearing is also the trial's location screen. The
// tall left maple hides the distant brush figure in the source landscape.
class ValleyPaper{
  constructor(map,art,land){
    this.land=land;this.art=art;this.map=map;
    const r=alea('rustling-leaves');
    this.drift=Array.from({length:46},()=>[r(),r(),r(),r()]);
  }
  draw(c,g,w,h){
    c.save();
    const k=max((w+80)/1672,(h+85)/941,.87);
    const x=-836*k,y=-470*k-38;
    c.drawImage(this.map,x,y,1672*k,941*k);
    const bladeX=x+429*k,bladeY=y+786*k;
    // Foreground rocks, boughs and grasses stand outside the traversable seal.
    decor(c,this.art,'maple',bladeX-21*k,bladeY+44*k,292*k,267*k,true);
    decor(c,this.art,'rocks',bladeX-2*k,bladeY+16*k,125*k,91*k);
    decor(c,this.art,'plume',bladeX+48*k,bladeY+23*k,57*k,45*k);
    decor(c,this.art,'fern',bladeX-68*k,bladeY+30*k,55*k,44*k);
    paintFootfalls(c,g,leaf);
    runes(c,g);
    if(g.mark)warning(c,g,g.mark,false);
    c.restore();
  }
  telegraph(c,g){if(g.mark)warning(c,g,g.mark,true)}
  scatter(){}
  airPass(c,g,w,h,front){
    if(g.fx.reduced)return;
    const t=g.time;
    c.save();
    for(let i=front?0:1;i<this.drift.length;i+=2){
      const [a,b,v,s]=this.drift[i],u=(a+t*(.055+.084*v))%1;
      const x=(b-.5)*w+sin(t*.8+32*b)*35-90*u;
      const y=(u-.5)*(h+60)-54;
      if(front&&Math.abs(x)<194&&Math.abs(y)<164)continue;
      c.globalAlpha=(front?.61:.46)*sin(u*PI);
      leaf(c,x,y,(front?4.8:2.8)*(.5+s),t*(.87+v)+a*25,i%3?'#b73412':'#cb6e12');
    }
    c.restore();
  }
}
export class SealView extends Renderer{
  constructor(c,art,game,map){
    super(c,art,game,new ValleyPaper(map,art,game.land),1);
  }
  resize(){
    super.resize();
    this.battleInk={...valleyInk,ratio:this.ratio,scaleCap:1.64};
    // Keep the complete ink circle on screen in wide and narrow windows.
    const s=min(innerWidth/864,innerHeight/790);
    this.zoom=this.goalZoom=s/this.baseScale;
    this.scale=s;this.w=innerWidth/s;this.h=innerHeight/s;
    this.game.cam.halfW=this.w/2;this.game.cam.halfH=this.h/2/DEPTH;
  }
}
