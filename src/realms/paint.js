import {stele,windFront} from './yan/arena.js';
import {drawHero,heroShadow} from '../swordsman.js';
import {slash,groundFx,frontFx} from '../draw-fx.js';
import {skillFloor,resourceStrip} from '../skill-ink.js';
import {floaters} from '../ink-impact.js';
import {DEPTH,HEIGHT,clamp,CAPTION_LIFT} from '../math.js';
import {actor,line,disc,poly} from './actors.js';
import {figureScale} from './ink-figure.js';
import {anvils,rocks,springs,channelEnd,waterEnd} from './duo.js';
import style from '../../art/portable/style.json' with {type:'json'};
const {PI,cos,sin}=Math;
const ink='#202e2f',groundMark=style.palette.jade,groundLight=style.palette.paper,red='#be381b',teal='#147a77';
const stamp=document.createElement('canvas');
stamp.width=stamp.height=90;
const ctx=stamp.getContext('2d');
for(let i=0;i<46;i++)disc(ctx,45+sin(i*53)*i*.89,45+cos(i*33)*i*.65,(46-i)*.4,'#54251927');
const brush={base:stamp,u:.5,v:.5},art={splat:brush,bloom:brush};
const arc=(c,q,r,col,w,v=1)=>{
  c.beginPath();c.arc(q.x,q.y,r,-PI/2,2*PI*v-PI/2);c.strokeStyle=col;c.lineWidth=w;c.stroke();
};
function badge(c,x,y,name,fill=ink,tint='#fff5db',size=12){
  // Labels on props stay legible when the camera spans opposite rims.
  c.save();c.translate(x,y);
  const matrix=c.getTransform();
  c.scale(Math.max(1,.96/matrix.a),Math.max(1,.88/matrix.d));
  c.font='bold '+size+'px KaiTi,serif';c.textAlign='center';c.textBaseline='middle';
  const w=c.measureText(name).width+13;
  c.fillStyle=fill;c.fillRect(-w/2,-size*.77,w,size*1.55);
  c.fillStyle=tint;c.fillText(name,0,.6);c.restore();
}
function flame(c,x,y,j,t){
  const h=12+6*sin(j*9+t*11),dx=4*sin(t*6+j*2);
  disc(c,x,y,12,'#a33817a6',7);
  poly(c,'#e65617e6',[x-7,y+1],[x-3,y-h*.5],[x-1,y-h*.31],[x+dx,y-h],[x+7,y+1]);
  disc(c,x,y-3,3.4,style.palette.paper,h*.36);
}
function field(c,g){
  const t=g.time;
  if(!g.book&&g.room===2)for(const s of rocks){
    stele(c,g,s);badge(c,s.x,s.y+12,'止马石','#2b3935df',groundLight,11);
  }
  if(g.book&&g.room===1){
    line(c,'#417d79ae',59,[-g.ring,0],[g.ring,0]);
    for(let i=0;i<8;i++)line(c,'#bef5e9b4',1,[sin(i*11+t)*waterEnd-50,i*7-25],[sin(i*11+t)*waterEnd+44,i*7-26]);
    for(const {x,y} of anvils){
      disc(c,x,y,36,'#4128124a',16);
      poly(c,'#3b3533',[x-24,y],[x-14,y-19],[x-34,y-32],[x+32,y-32],[x+13,y-19],[x+25,y]);
      line(c,groundLight,2,[x-32,y-32],[x+29,y-32]);badge(c,x,y+9,'铁砧');
    }
  }
  if(g.book&&g.room===2){
    for(let i=0;i<8;i++){
      const v=g.slots.find(s=>s.index===i),a=PI*i/4;
      c.save();c.rotate(a);
      line(c,'#43291892',16,[42,0],[channelEnd,0]);line(c,style.palette.jade+'a9',12,[42,0],[channelEnd,0]);
      for(const y of [-6,6])line(c,style.palette.paper+'90',1.3,[42,y],[channelEnd,y]);
      // The empty copper channels belong to the forge. Fire becomes visible
      // only when it is burning, never as a projected strip or boundary.
      if(v&&v.at<=t){
        for(let x=47;x<channelEnd;x+=15){
          const j=x*.71;
          flame(c,x,6*sin(j+t*3),j,t);
        }
      }c.restore();
    }
    arc(c,{x:0,y:0},39,groundMark,5);
    springs.forEach((q,i)=>{
      const open=g.water[i]>t;
      if(open){
        line(c,'#1cabaaba',58,[0,0],[i?waterEnd:-waterEnd,0]);line(c,'#cefffc',3,[0,-4],[q.x,-4]);
      }
      disc(c,q.x,0,31,ink);arc(c,q,29,g.phase?'#9cfff3':groundLight,2.5);
      arc(c,q,24,g.phase?teal:groundMark,5,open?(g.water[i]-t)/6:1);
      badge(c,q.x,0,g.phase?open?'泉涌':'泉闸':'封',ink,g.phase?'#96ffff':groundLight,15);
    });
  }
  for(const q of g.burn){
    for(let i=0;i<26;i++){
      const r=11*Math.sqrt(i),a=i*2.4;
      flame(c,q.x+cos(a)*r,q.y+sin(a)*r,i,t);
    }
  }
  for(const q of [...g.coals,...g.echo]){
    disc(c,q.x,q.y,16,red);disc(c,q.x,q.y,11,style.palette.paper);if(q.coal)arc(c,q,20,teal,4,clamp((q.land+.6-t)/.6));
  }
  if(g.gales.length){
    c.save();c.beginPath();c.arc(0,0,g.ring,0,2*PI);c.clip();
    for(const v of g.gales)windFront(c,v,t,g.fx.reduced);
    c.restore();
  }
}
export function paint(c,g,f){
  const p=g.p,t=g.time;
  c.clearRect(0,0,1440,810);c.save();c.lineCap='round';c.lineJoin='round';
  const shake=g.fx.reduced?0:g.fx.shake*.56;
  c.translate(f.x+shake*sin(t*133),f.y+shake*cos(t*94));c.scale(f.w,f.h);
  c.save();c.scale(1,DEPTH);field(c,g);
  c.restore();
  groundFx(c,g,art);skillFloor(c,g);heroShadow(c,p);
  for(const q of g.fx.ghosts){
    c.globalAlpha=(q.life/q.max)**1.44*.33;drawHero(c,q,q.weapon.color);
  }
  c.globalAlpha=1;for(const trail of g.fx.trails)slash(c,trail,g,.55);
  const active=g.foes.filter(e=>!e.dead||e.fall>0);
  if(g.boss?.role==='wind'&&g.boss.dead&&!active.includes(g.boss))active.push(g.boss);
  for(const e of [...active,p].sort((a,b)=>a.y-b.y)){
    if(e!==p)actor(c,g,e);
    else {
      if(g.tailwind>t)line(c,'white',4,[p.x-p.vx*.15,p.y*DEPTH-p.vy*.11],[p.x,p.y*DEPTH]);
      drawHero(c,p);
      if(g.ward>t)arc(c,{x:p.x,y:p.y*DEPTH-40},43,'#76fff3',2.3);
    }
  }
  frontFx(c,g);floaters(c,g,{u:1},{font:'KaiTi',outline:.155,scaleCap:1});
  for(const e of active)if(!e.dead){
    const m=e.plan;
    const head=e.rig.pose.head;
    const crown=e.y*DEPTH+((head[1]-e.y)*DEPTH-head[2]*HEIGHT)*figureScale(e.role)-39*e.rig.s;
    let y=Math.min(e.y*DEPTH-(e.boss?129:101),crown);
    if(y<(-f.y+106)/f.h)y=e.y*DEPTH+27/f.h;
    // Cast time and health bars have a fixed screen size, independent
    // of the cast's reach and of zoom. Reserve the headroom above first.
    c.save();c.translate(e.x,y);c.scale(1/f.w,1/f.h);
    if(m){
      const left=m.hit-t,hot=t>=m.lock;
      badge(c,0,0,(m.parry?'弹 ':'避 ')+m.name,hot?m.parry?teal:'#9d2f19':ink,'#fffaeb',13);
      if(left>0){
        line(c,ink,3,[-30,14],[30,14]);
        line(c,groundLight,3,[-30,14],[-30+60*clamp((t-m.at)/(m.hit-m.at)),14]);
      }
    }else if(e.casting)badge(c,0,0,'避  双刃开阵','#9d2f19');
    else if(e.open>t)badge(c,0,0,e.core>t?'击炉心':'失衡',teal);
    else if(!e.boss)badge(c,0,0,e.name,'#25302fce');
    if(!e.boss){
      const hy=m?21:13;
      line(c,ink,4.6,[-22,hy],[22,hy]);line(c,'#ff9469',2.6,[-22,hy],[-22+44*e.hp/e.maxHp,hy]);
    }
    c.restore();
  }
  if(p.counterUntil>t)badge(c,p.x,p.y*DEPTH-CAPTION_LIFT,'反击',teal);
  c.restore();
  resourceStrip(c,g);
}
