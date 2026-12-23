import alea from 'alea';
import {Renderer} from '../../src/render.js';
import {glow,line,oval,poly,sprite,gleam} from '../../src/paint.js';
import {DEPTH,TAU,PI,clamp,ease} from '../../src/math.js';
import {RADIUS} from './试炼.js';
const {sin,cos,min,max}=Math;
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
  const k=g.fx.reduced?0:g.time;
  c.save();c.lineCap='round';
  ovalPath(c,0,0,RADIUS+3,'#f8e9b9aa',8);
  ovalPath(c,0,0,RADIUS+2,'#9a421d7a',1.38);
  ovalPath(c,0,0,RADIUS-4,'#8c452e40',1.32);
  ovalPath(c,0,0,RADIUS+2,'#bb3c1c',2.5,TAU*clamp(g.time/30),0);
  for(let i=0;i<24;i++){
    const a=i*TAU/24-PI/2,x=cos(a)*RADIUS,y=sin(a)*RADIUS*DEPTH;
    const on=i<=24*g.time/30,major=i%3===0;
    if(major)glow(c,x,y,23,'#ffcf65',on?.95:.38);
    c.save();c.translate(x,y);c.scale(1,DEPTH);c.rotate(a);
    const z=major?8:3.6;
    poly(c,[[z*1.33,0],[0,z],[-z*1.33,0],[0,-z]],on?'#9b2212':'#975c37');
    if(major)poly(c,[[7,0],[0,5],[-7,0],[0,-5]],on?'#ffb744':'#fff3c4');
    c.restore();
    if(major&&on)gleam(c,x,y,7+2*sin(k*3+i),k*.45+i,'#f9b258');
  }
  if(g.time<1.8){
    c.globalAlpha=.45*ease(g.time,1.8,.2);
    ovalPath(c,0,0,24+g.time*157,'#faecbe',5);
  }
  c.restore();
}
function warning(c,g,m){
  const u=clamp((g.time-m.at)/(m.hit-m.at)),z=g.fx.reduced?0:g.time;
  c.save();c.translate(m.x,m.y*DEPTH);
  oval(c,0,0,m.r,m.r*DEPTH,'#a32b191f');
  oval(c,0,0,m.r*u,m.r*u*DEPTH,'#db331838');
  ovalPath(c,0,0,m.r,'#fff2b6',5.5);
  ovalPath(c,0,0,m.r,'#9c2413',2.5);
  ovalPath(c,0,0,m.r,'#f95b27',3.5,u*TAU,0);
  ovalPath(c,0,0,m.r*(1-u)+.1,'#be321abd',1.6);
  for(let i=0;i<5;i++){
    const a=i*TAU/5+z*.96;
    leaf(c,cos(a)*m.r,sin(a)*m.r*DEPTH,6,a-.3,'#9e301a');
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
    c.translate(0,-1);
    runes(c,g);
    if(g.mark)warning(c,g,g.mark);
    c.restore();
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
    // Keep the complete ink circle on screen in wide and narrow windows.
    const s=min(innerWidth/864,innerHeight/790);
    this.zoom=this.goalZoom=s/this.baseScale;
    this.scale=s;this.w=innerWidth/s;this.h=innerHeight/s;
    this.game.cam.halfW=this.w/2;this.game.cam.halfH=this.h/2/DEPTH;
  }
}
