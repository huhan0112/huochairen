import {drawHero,heroShadow} from '../swordsman.js';
import {slash,groundFx,frontFx} from '../draw-fx.js';
import {skillFloor} from '../skill-ink.js';
import {floaters} from '../ink-impact.js';
import {DEPTH,HEIGHT,clamp} from '../math.js';
import {actor,line,disc,poly} from './actors.js';
import {anvils,rocks,springs,point} from './duo.js';
const {PI,cos,sin,abs}=Math;
const ink='#202e2f',gold='#ffd48b',red='#be381b',teal='#147a77';
const stamp=document.createElement('canvas');
stamp.width=stamp.height=90;
const ctx=stamp.getContext('2d');
for(let i=0;i<46;i++)disc(ctx,45+sin(i*53)*i*.89,45+cos(i*33)*i*.65,(46-i)*.4,'#54251927');
const brush={base:stamp,u:.5,v:.5},art={splat:brush,bloom:brush};
const arc=(c,q,r,col,w,v=1)=>{
  c.beginPath();c.arc(q.x,q.y,r,-PI/2,2*PI*v-PI/2);c.strokeStyle=col;c.lineWidth=w;c.stroke();
};
function badge(c,x,y,name,fill=ink,tint='#fff5db',size=12){
  c.save();c.font='bold '+size+'px KaiTi,serif';c.textAlign='center';c.textBaseline='middle';
  const w=c.measureText(name).width+13;
  c.fillStyle=fill;c.fillRect(x-w/2,y-size*.77,w,size*1.55);
  c.fillStyle=tint;c.fillText(name,x,y+.6);c.restore();
}
function field(c,g){
  const t=g.time;
  if(!g.book&&g.room===2)for(const {x,y} of rocks){
    disc(c,x,y,36,'#4e2d193a',18);
    poly(c,'#626861',[x-26,y],[x-21,y-34],[x-5,y-61],[x+11,y-56],[x+24,y-12],[x+19,y+5]);
    poly(c,'#344541',[x-5,y-61],[x+11,y-56],[x+24,y-12],[x+19,y+5],[x+3,y-10]);
    line(c,gold,1.8,[x-12,y-8],[x-18,y-26],[x-7,y-38],[x-2,y-29],[x-10,y-23]);
    badge(c,x,y+11,'止马石','#2b3935df',gold,11);
  }
  if(g.book&&g.room===1){
    line(c,'#417d79ae',59,[-327,0],[327,0]);
    for(let i=0;i<8;i++)line(c,'#bef5e9b4',1,[sin(i*11+t)*193-50,i*7-25],[sin(i*11+t)*193+44,i*7-26]);
    for(const {x,y} of anvils){
      disc(c,x,y,36,'#4128124a',16);
      poly(c,'#3b3533',[x-24,y],[x-14,y-19],[x-34,y-32],[x+32,y-32],[x+13,y-19],[x+25,y]);
      line(c,gold,2,[x-32,y-32],[x+29,y-32]);badge(c,x,y+9,'铁砧');
    }
  }
  if(g.book&&g.room===2){
    for(let i=0;i<8;i++){
      const v=g.slots.find(s=>s.index===i),a=PI*i/4;
      c.save();c.rotate(a);
      line(c,'#43291892',16,[42,0],[314,0]);line(c,'#ae7649a9',12,[42,0],[314,0]);
      for(const y of [-6,6])line(c,'#ffe4a77a',1.3,[42,y],[314,y]);
      if(v){
        if(v.at>t)c.setLineDash([10,7]);
        line(c,v.at>t?'#ef7c26ac':'#b8320dda',32,[40,0],[318,0]);
        line(c,gold,4,[40,0],[318,0]);
        for(let x=54;x<307;x+=22)disc(c,x,4*sin(x+t*8),3,'#fff2b1');
      }c.restore();
    }
    arc(c,{x:0,y:0},39,'#c59151',5);
    springs.forEach((q,i)=>{
      const open=g.water[i]>t;
      if(open){
        line(c,'#1cabaaba',58,[0,0],[i?270:-270,0]);line(c,'#cefffc',3,[0,-4],[q.x,-4]);
      }
      disc(c,q.x,0,31,ink);arc(c,q,29,g.phase?'#9cfff3':gold,2.5);
      arc(c,q,24,g.phase?teal:'#806654',5,open?(g.water[i]-t)/6:1);
      badge(c,q.x,0,g.phase?open?'泉涌':'泉闸':'封',ink,g.phase?'#96ffff':gold,15);
    });
  }
  for(const q of g.burn){
    disc(c,q.x,q.y,67,'#aa260e9d');arc(c,q,67,'#ff8522',2);
    for(let i=0;i<26;i++)disc(c,q.x+cos(i*2.4)*i*2.3,q.y+sin(i*2.4)*i*2.3,3+sin(t*9+i)*2,gold);
  }
  for(const q of [...g.coals,...g.echo]){
    disc(c,q.x,q.y,16,red);disc(c,q.x,q.y,11,'#fffbd4');if(q.coal)arc(c,q,20,teal,4,clamp((q.land+.6-t)/.6));
  }
  for(const v of g.gales){
    c.save();if(t<v.at)c.setLineDash([10,8]);
    for(const j of [-1,1]){
      const x=t<v.at?v.dir*-260:v.x,y=v.gap+j*66;
      line(c,'#396064ba',15,[x,y],[x,355*j]);line(c,'#fffffa',4,[x,y],[x,355*j]);
    }c.restore();
  }
}
function tell(c,e,m,t,spent){
  const u=clamp((t-m.at)/(m.hit-m.at)),lock=t>=m.lock;
  const col=m.parry?teal:red;
  c.save();
  if(spent)c.globalAlpha=clamp(1-(t-m.at)/.28);
  if(!lock&&!spent)c.setLineDash([7,6]);
  if(m.kind==='sweep'||m.kind==='hammer'||m.kind==='lob'){
    const r=m.r||m.len,q=m.kind==='sweep'?(m.origin||e):m.q;
    disc(c,q.x,q.y,r,col+'2d');arc(c,q,r,col,2.3);
    c.setLineDash([]);arc(c,q,r-4,spent?'#ffffe1':col,4,spent?1:u);
    arc(c,q,spent?r-7:r*.94*u,spent?gold:'#fff6cf',2);
  }else{
    const q=m.start||m.origin||e;
    c.translate(q.x,q.y);c.rotate(m.a);
    c.beginPath();c.roundRect(-m.r,-m.r,m.len+2*m.r,m.r*2,m.r);
    c.strokeStyle=col;c.fillStyle=col+'2b';c.lineWidth=1.7;c.fill();c.stroke();
    line(c,spent?gold:col,spent?8:2,[0,0],[m.len,0]);
    if(e.role==='hook'&&spent)for(let x=12;x<m.len;x+=10)disc(c,x,0,3,ink);
    for(let x=31;x<m.len;x+=58)line(c,'#fff8d5',2,[x,-6],[x+6,0],[x,6]);
    if(!spent)line(c,'#fff7ca',2,[0,m.r-3],[m.len*u,m.r-3]);
  }
  c.restore();
}
export const frame=b=>b?{x:716,y:421,w:1.455,h:1.21}:{x:705,y:404,w:1.56,h:1.3};
export function paint(c,g){
  const f=frame(g.book),p=g.p,t=g.time;
  c.clearRect(0,0,1440,810);c.save();c.lineCap='round';c.lineJoin='round';
  const shake=g.fx.reduced?0:g.fx.shake*.56;
  c.translate(f.x+shake*sin(t*133),f.y+shake*cos(t*94));c.scale(f.w,f.h);
  c.save();c.scale(1,DEPTH);field(c,g);
  c.beginPath();c.arc(0,0,336,0,2*PI);c.clip();
  for(const e of g.foes)if(!e.dead){
    if(e.plan)tell(c,e,e.plan,t,false);
    else if(e.strike&&e.strike.kind!=='rush'&&t-e.strike.at<.28)tell(c,e,e.strike,t,true);
  }
  c.restore();
  groundFx(c,g,art);skillFloor(c,g);heroShadow(c,p);
  for(const q of g.fx.ghosts){
    c.globalAlpha=(q.life/q.max)**1.44*.33;drawHero(c,q,q.weapon.color);
  }
  c.globalAlpha=1;for(const trail of g.fx.trails)slash(c,trail,g,.55);
  const active=g.foes.filter(e=>!e.dead||e.fall>0);
  for(const e of [...active,p].sort((a,b)=>a.y-b.y)){
    if(e!==p)actor(c,g,e);
    else {
      if(g.tailwind>t)line(c,'white',4,[p.x-p.vx*.15,p.y*DEPTH-p.vy*.11],[p.x,p.y*DEPTH]);
      drawHero(c,p);
      if(g.ward>t)arc(c,{x:p.x,y:p.y*DEPTH-30},36,'#76fff3',2.3);
    }
  }
  frontFx(c,g);floaters(c,g,{u:1},{font:'KaiTi',outline:.155,scaleCap:1});
  for(const e of active)if(!e.dead){
    const m=e.plan;
    const head=e.rig.pose.head;
    const crown=head[1]*DEPTH-head[2]*HEIGHT-39*e.rig.s;
    let y=Math.min(e.y*DEPTH-(e.boss?129:101),crown);
    if(y<(-f.y+106)/f.h)y=e.y*DEPTH+27;
    if(m){
      const left=m.hit-t,hot=t>=m.lock;
      badge(c,e.x,y,(m.parry?'弹 ':'避 ')+m.name,hot?m.parry?teal:'#9d2f19':ink,'#fffaeb',13);
      if(left>0){
        line(c,ink,3,[e.x-30,y+14],[e.x+30,y+14]);
        line(c,gold,3,[e.x-30,y+14],[e.x-30+60*clamp((t-m.at)/(m.hit-m.at)),y+14]);
      }
    }else if(e.open>t)badge(c,e.x,y,e.core>t?'击炉心':'失衡',teal);
    else if(!e.boss)badge(c,e.x,y,e.name,'#25302fce');
    if(!e.boss){
      const hy=y+(m?21:13);
      line(c,ink,4.6,[e.x-22,hy],[e.x+22,hy]);line(c,'#ff9469',2.6,[e.x-22,hy],[e.x-22+44*e.hp/e.maxHp,hy]);
    }
  }
  if(p.counterUntil>t)badge(c,p.x,p.y*DEPTH-81,'反击',teal);
  c.restore();
}
