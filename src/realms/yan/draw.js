import style from '../../../art/portable/style.json' with {type:'json'};
const P=style.palette;
import {DEPTH,PI,clamp,ease,proj} from '../../math.js';
import {paintYan} from './costume.js';
import {figureScale,windBanner} from '../ink-figure.js';
const scale=figureScale('wind');
const {cos,sin}=Math;
function line(c,a,b,w,col){
  c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineWidth=w;c.strokeStyle=col;c.stroke();
}
function seal(c,x,y,s,a,q,t,fall=0){
  const [u,v]=proj(q.pin);
  c.save();c.translate(x+s*(u-16*cos(a))-fall*54*cos(a),y+s*(v-10*sin(a))-fall*46+fall*fall*273);
  c.globalAlpha*=1-ease(fall,.41,.62);
  c.rotate(PI/4+fall*10);const pulse=1+.07*sin(t*7);c.scale(pulse,pulse);
  for(const [h,col] of [[7.7,P.tea],[6.5,P.cloth],[4.3,P.fold],[2.3,P.paper]]){
    c.fillStyle=col;c.fillRect(-h,-h,2*h,2*h);
  }
  c.restore();
}
function fracture(c,r,t){
  const {x,y,cloth}=r.breakPose,s=r.breakPose.s*scale;
  c.save();c.translate(x-t*93,y-t*88+106*t*t);c.scale(s,s);c.rotate(-t*.83);
  c.globalAlpha=1-ease(t,.26,1.04);
  windBanner(c,proj(cloth.pin),Math.sign(cloth.flow)||1,cloth.signal);
  for(let j=0;j<11;j++){
    const a=3.88*j,x=-32+cos(a)*t*124,y=-64+sin(a)*t*78;
    line(c,[x,y],[x-7*cos(a+t*9),y+5*sin(a+t*7)],2,j%3?P.fold:P.cloth);
  }
  c.restore();
}
export function drawYan(c,g,e,bones){
  const r=e.rig,t=g.time,q=r.actor,light=g.fx.reduced,s=r.s*scale;
  const age=t-e.tornAt,delay=e.tornBy==='弹开末击'?.085:0;
  const torn=g.phase===2&&(e.tornAt==null||age>=delay);
  c.save();
  if(!light){
    if(r.breakPose&&age>=delay&&age-delay<1.04){
      fracture(c,r,age-delay);
    }
  }
  if(e.dead)c.globalAlpha=1-ease(t-e.fallenAt,1.01,1.38);
  c.save();c.translate(e.x,e.y*DEPTH);c.scale(s,s);
  paintYan(c,{...q,torn},{cloth:true,bones});
  c.restore();
  if(g.flag&&!e.dead)seal(c,e.x,e.y*DEPTH,s,r.a,q,t);
  if(e.tornBy==='绕背斩扣'&&age<.62&&r.breakPose){
    const b=r.breakPose;seal(c,b.x,b.y,b.s*scale,b.a,b.cloth,t,age);
  }
  if(!light&&!e.dead){
    const m=e.plan;
    if(m&&t>=m.lock&&t<m.hit){
      const u=clamp(1-(m.hit-t)/.23);
      const [tx,ty]=proj(q.tip),x=e.x+tx*s,y=e.y*DEPTH+ty*s;
      c.globalAlpha=u;
      for(const a of [.35,PI/2+.35]){
        const l=5+u*6;
        line(c,[x-l*cos(a),y-l*sin(a)],[x+l*cos(a),y+l*sin(a)],1.7,m.parry?P.paper:P.light);
      }
    }
  }
  c.restore();
}
