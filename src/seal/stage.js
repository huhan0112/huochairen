import alea from 'alea';
import {Renderer} from '../render.js';
import {glow,oval,poly,sprite,gleam} from '../paint.js';
import {DEPTH,TAU,PI,clamp,ease} from '../math.js';
import {pigment,vermilion} from '../brush-pigment.js';
import {FLOATER} from '../feedback.js';
import {mountain,mountainApe} from './mountain.js';
export {loadStage} from './mountain.js';
import {paintFootfalls} from './footfalls.js';
const {sin,cos,min,max}=Math;
// Keep the archive's combat timings and trigger ranks. Only this clearing
// uses the heavier ink keyline against the pale stone terrace.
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
  const radius=g.ring;
  const k=g.fx.reduced?0:g.time,progress=g.waves.defeated?1:g.waves.boss?.maxHp?
    .28+.72*(1-g.waves.boss.hp/g.waves.boss.maxHp):.28*(1-g.waves.guards/(g.tier===2?3:2));
  c.save();c.lineCap='round';
  // A muted gilt thread and broken inner line identify the ward even in
  // grayscale. The bright, continuous cinnabar lip belongs to hazards.
  ovalPath(c,0,0,radius,'#fff1c578',5.3);
  ovalPath(c,0,0,radius,'#74603894',1.42);
  c.setLineDash([6,8]);
  ovalPath(c,0,0,radius-5,'#76613987',1.13);
  c.setLineDash([]);
  ovalPath(c,0,0,radius,'#8a6c36',2.2,TAU*progress,0);
  ovalPath(c,0,0,radius+1.6,'#ffe2a2c7',1.1,TAU*progress,0);
  for(let i=0;i<24;i++){
    const a=i*TAU/24-PI/2,x=cos(a)*radius,y=sin(a)*radius*DEPTH;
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
// Screen effects never alter the playable radius or the trial clock.
class ValleyPaper{
  constructor(stage,art,land){
    this.land=land;this.art=art;this.stage=stage;
    const r=alea('rustling-leaves');
    this.drift=Array.from({length:46},()=>[r(),r(),r(),r()]);
  }
  actor(c,g,e){
    if(e!==g.waves.boss)return false;
    mountainApe(c,g,e,this.stage);return true;
  }
  draw(c,g,w,h){
    c.save();
    mountain(c,g,this.art,this.stage,w,h);
    paintFootfalls(c,g,leaf);
    runes(c,g);
    if(g.mark)warning(c,g,g.mark,false);
    c.restore();
  }
  telegraph(c,g){
    if(g.mark)warning(c,g,g.mark,true);
    if(!g.crack)return;
    const spent=g.crack.spent;
    const u=clamp((g.time-g.crack.at)/.55);
    for(const m of g.crack.arms){
      c.save();c.translate(m.x,m.y*DEPTH);c.scale(1,DEPTH);c.rotate(m.a);
      c.beginPath();c.moveTo(0,0);c.lineTo(m.length,0);
      c.lineCap='round';c.lineWidth=m.radius*2;c.strokeStyle=spent?'#715f4d25':'#b7281666';c.stroke();
      c.lineWidth=5;c.strokeStyle=spent?'#6a574c83':'#992719';c.stroke();
      c.beginPath();c.moveTo(0,0);c.lineTo(m.length*u,0);
      c.strokeStyle=spent?'#e3d4b7':'#ffdb7c';c.lineWidth=2.5;c.stroke();
      c.restore();
    }
  }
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
      leaf(c,x,y,(front?4.8:2.8)*(.5+s),t*(.87+v)+a*25,g.tier===2?(i%2?'#f88b28':'#774a3a'):i%3?'#b73412':'#cb6e12');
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
    // Keep the original actor scale. The camera follows across the new rim.
    const s=min(innerWidth/864,innerHeight/790);
    this.zoom=this.goalZoom=s/this.baseScale;
    this.scale=s;this.w=innerWidth/s;this.h=innerHeight/s;
    this.game.cam.halfW=this.w/2;this.game.cam.halfH=this.h/2/DEPTH;
    // The intro draws once before the first simulation step.
    this.game.followArena();
  }
}
