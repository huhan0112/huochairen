import {DEPTH,PI,clamp,ease,proj} from '../../math.js';
import {paintYan} from './costume.js';
import {mantle} from './silks.js';
const {cos,sin}=Math;
function line(c,a,b,w,col){
  c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineWidth=w;c.strokeStyle=col;c.stroke();
}
function seal(c,e,q,t){
  const x=e.x,y=e.y*DEPTH;
  const [u,v]=proj(q.pin);
  c.save();c.translate(x+e.rig.s*(u-16*cos(e.a)),y+e.rig.s*(v-10*sin(e.a)));
  c.rotate(PI/4);const pulse=1+.07*sin(t*7);c.scale(pulse,pulse);
  for(const [h,col] of [[7.7,'#6b301c'],[6.5,'#f7c96a'],[4.3,'#5f2b19'],[2.3,'#fff4ce']]){
    c.fillStyle=col;c.fillRect(-h,-h,2*h,2*h);
  }
  c.restore();
}
function fracture(c,r,t){
  const {x,y,s,cloth}=r.breakPose;
  c.save();c.translate(x-t*93,y-t*88+106*t*t);c.scale(s,s);c.rotate(-t*.83);
  c.globalAlpha=1-ease(t,.26,1.04);
  mantle(c,cloth);
  for(let j=0;j<11;j++){
    const a=3.88*j,x=-32+cos(a)*t*124,y=-64+sin(a)*t*78;
    line(c,[x,y],[x-7*cos(a+t*9),y+5*sin(a+t*7)],2,j%3?'#8d3120':'#f4c970');
  }
  c.restore();
}
export function drawYan(c,g,e,bones){
  const r=e.rig,t=g.time,q=r.actor,light=g.fx.reduced,s=r.s;
  const torn=g.phase===2;
  c.save();
  if(!light){
    if(e.tornAt!=null&&t-e.tornAt<1.04){
      r.breakPose??={x:e.x,y:e.y*DEPTH,s,cloth:{...q,torn:false}};
      fracture(c,r,t-e.tornAt);
    }
  }
  if(e.dead)c.globalAlpha=1-ease(t-e.fallenAt,1.01,1.38);
  c.save();c.translate(e.x,e.y*DEPTH);c.scale(s,s);
  paintYan(c,{...q,torn},{cloth:true,bones});
  c.restore();
  if(g.flag&&!e.dead)seal(c,e,q,t);
  if(!light&&!e.dead){
    const m=e.plan;
    if(m&&t>=m.lock&&t<m.hit){
      const u=clamp(1-(m.hit-t)/.23);
      const [x,y]=proj(r.pose.tip);
      c.globalAlpha=u;
      for(const a of [.35,PI/2+.35]){
        const l=5+u*6;
        line(c,[x-l*cos(a),y-l*sin(a)],[x+l*cos(a),y+l*sin(a)],1.7,m.parry?'#cffff8':'#ffb96f');
      }
    }
  }
  c.restore();
}
