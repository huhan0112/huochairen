import alea from 'alea';
import {Renderer} from '../render.js';
import {glow,gleam} from '../paint.js';
import {DEPTH,TAU,PI,ease} from '../math.js';
import {FLOATER} from '../feedback.js';
import {mountain,mountainApe} from './mountain.js';
export {loadStage} from './mountain.js';
import {paintFootfalls} from './footfalls.js';
const {sin,cos,min}=Math;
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
// Reuse local outlines across both leaf passes, footprints and the ward.
// Delay Path2D creation until the first draw on the valley canvas.
function outline(d){
  let path;
  return ()=>path??=new Path2D(d);
}
const mapleLeaf=outline('M-.03 .72 L-.8 .53 -.55 .25 -1 -.26 -.36 -.1 -.25 -.68 '+
  '0 -1.12 .27 -.42 .24 -.12 .95 -.44 .69 .12 .5 .28 .73 .56 .1 .61 .04 1.27 Z');
const diamond=(w,h)=>outline(`M${w} 0 L0 ${h} ${-w} 0 0 ${-h} Z`);
const largeTick=diamond(7.6*1.33,7.6),smallTick=diamond(3.1*1.33,3.1),inset=diamond(7,5);
const ticks=Array.from({length:24},(_,i)=>{
  const a=i*TAU/24-PI/2;
  return {a,dx:cos(a),dy:sin(a),major:i%3===0};
});
function leaf(c,x,y,size,a,col){
  c.save();c.translate(x,y);c.rotate(a);c.scale(size,size);
  c.fillStyle=col;c.fill(mapleLeaf());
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
  // grayscale.
  ovalPath(c,0,0,radius,'#fff1c578',5.3);
  ovalPath(c,0,0,radius,'#74603894',1.42);
  c.setLineDash([6,8]);
  ovalPath(c,0,0,radius-5,'#76613987',1.13);
  c.setLineDash([]);
  ovalPath(c,0,0,radius,'#8a6c36',2.2,TAU*progress,0);
  ovalPath(c,0,0,radius+1.6,'#ffe2a2c7',1.1,TAU*progress,0);
  for(let i=0;i<ticks.length;i++){
    const {a,dx,dy,major}=ticks[i],x=dx*radius,y=dy*radius*DEPTH;
    const on=i<=ticks.length*progress;
    if(major)glow(c,x,y,20,'#ffe4a4',on?.74:.27);
    c.save();c.translate(x,y);c.scale(1,DEPTH);c.rotate(a);
    c.fillStyle=on?'#6e5529':'#88734e';c.fill(major?largeTick():smallTick());
    if(major){c.fillStyle=on?'#f6c665':'#fff3ce';c.fill(inset())}
    c.restore();
    if(major&&on)gleam(c,x,y,6+sin(k*3+i),k*.45+i,'#ffe6ab');
  }
  if(g.time<1.8){
    c.globalAlpha=.45*ease(g.time,1.8,.2);
    ovalPath(c,0,0,24+g.time*157,'#faecbe',5);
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
    c.restore();
  }
  scatter(){}
  airPass(c,g,w,h,front){
    if(g.fx.reduced)return;
    const t=g.time;
    c.save();
    c.translate(g.cam.x,g.cam.y*DEPTH);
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
    // Camera pulls back only when fighters separate.
    const s=min(innerWidth/864,innerHeight/790);
    this.zoom=this.goalZoom=s/this.baseScale;
    this.scale=s;this.w=innerWidth/s;this.h=innerHeight/s;
    this.game.cam.halfW=this.w/2;this.game.cam.halfH=this.h/2/DEPTH;
    // The intro draws once before the first simulation step.
    this.game.followArena(true);
  }
}
