import {DEPTH,PI,clamp,ease,proj,blend} from '../../math.js';
import {paintYan} from './costume.js';
import {mantle} from './silks.js';
const {cos,sin}=Math;
function line(c,a,b,w,col){
  c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineWidth=w;c.strokeStyle=col;c.stroke();
}
function seal(c,e,q,t){
  const x=e.x,y=e.y*DEPTH;
  c.save();c.translate(x,y);c.scale(1,DEPTH);
  c.lineWidth=4;c.strokeStyle='#61321b';
  const side=Math.acos(-.28);
  for(const [width,col] of [[6,'#532c1ebf'],[3.5,'#efbf62'],[1.25,'#fff6ce']]){
    c.beginPath();c.arc(0,0,44,e.a-side,e.a+side);c.lineWidth=width;c.strokeStyle=col;c.stroke();
  }
  const a=e.a+PI;c.rotate(a);
  const pulse=sin(t*7)*2;
  for(const sign of [-1,1])line(c,[47+pulse,0],[55+pulse,sign*8],3,'#ffe7a3');
  c.restore();
  const [u,v]=proj(q.pin);
  c.save();c.translate(x+e.rig.s*(u-16*cos(e.a)),y+e.rig.s*(v-10*sin(e.a)));
  c.rotate(PI/4);
  for(const [h,col] of [[7.7,'#6b301c'],[6.5,'#f7c96a'],[4.3,'#5f2b19'],[2.3,'#fff4ce']]){
    c.fillStyle=col;c.fillRect(-h,-h,2*h,2*h);
  }
  c.restore();
}
function trail(c,samples,t){
  for(let i=1;i<samples.length;i++){
    const a=samples[i-1],b=samples[i];
    const v=clamp(1-(t-b.t)/.114);
    const p=proj(a.p),q=proj(b.p);
    c.globalAlpha=v*.3;
    c.beginPath();c.moveTo(...p);c.lineTo(...q);
    c.lineTo(...proj(b.q));c.lineTo(...proj(a.q));c.closePath();c.fillStyle='#fff5d0';c.fill();
    c.globalAlpha=v*.85;line(c,p,q,2.3*v+.2,'#fffbea');
    line(c,proj(blend(a.p,a.q,.17)),proj(blend(b.p,b.q,.17)),v,'#edbc6e');
  }
  c.globalAlpha=1;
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
// The long return thrust reaches beyond the steel. Show the exact final
// stretch of its locked line in the air as well as on the ground.
function spearWind(c,e,t,reduced){
  const m=e.strike;
  if(m?.clip!=='return'||t-m.at>.23)return;
  const tip=proj(e.rig.pose.tip);
  const end=[m.origin.x+m.len*cos(m.a),(m.origin.y+m.len*sin(m.a))*DEPTH-25];
  const dx=end[0]-tip[0],dy=end[1]-tip[1],span=Math.hypot(dx,dy);
  if(span<1)return;
  c.save();c.translate(...tip);c.rotate(Math.atan2(dy,dx));
  c.globalAlpha=1-ease(t-m.at,.035,.23);
  c.beginPath();c.moveTo(-16,-.8);c.quadraticCurveTo(span*.45,-10,span,0);
  c.quadraticCurveTo(span*.45,9,-16,.8);c.closePath();c.fillStyle='#3383849e';c.fill();
  line(c,[0,0],[span,0],2.2,'#fff6cd');
  if(!reduced)for(const k of [-1,1]){
    c.beginPath();c.moveTo(-28,7*k);c.quadraticCurveTo(span*.41,18*k,span,0);
    c.lineWidth=1;c.strokeStyle='#ffffee';c.stroke();
  }
  c.restore();
}
export function drawYan(c,g,e,bones){
  const r=e.rig,t=g.time,q=r.actor,light=g.fx.reduced,s=r.s;
  const torn=g.phase===2;
  c.save();
  if(!light){
    trail(c,r.trail,t);
    if(e.tornAt!=null&&t-e.tornAt<1.04){
      r.breakPose??={x:e.x,y:e.y*DEPTH,s,cloth:{...q,torn:false}};
      fracture(c,r,t-e.tornAt);
    }
  }
  if(e.dead)c.globalAlpha=1-ease(t-e.fallenAt,1.01,1.38);
  c.save();c.translate(e.x,e.y*DEPTH);c.scale(s,s);
  paintYan(c,{...q,torn},{cloth:true,bones});
  c.restore();
  if(!e.dead)spearWind(c,e,t,light);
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
