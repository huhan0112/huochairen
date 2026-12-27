import {clamp,proj} from '../../math.js';
import {bambooPose} from './pose.js';
import {paintBamboo} from './costume.js';

// Snapshot only. Neither a redraw during pause nor a second camera advances
// the pose. The trial owns aim lock, movement, contact and cancellation.
export function guardPose(e,time,scale){
  const m=e.move,l=e.landing;
  const opt={clock:time,a:e.a,walk:e.travelPose};
  if(e.dead){
    Object.assign(opt,{stage:'parried',u:.38});
  }else if(m?.bamboo){
    opt.move=m.bamboo;opt.a=m.a;
    if(e.state==='wind'){
      const t=m.wind-e.timer,delay=m.feint||0;
      opt.stage=t<delay?'fake':'wind';
      opt.u=t<delay?t/delay:(t-delay)/(m.wind-delay);
    }else if(e.state==='rush'){
      opt.stage='rush';opt.u=clamp(1-e.timer/m.active);
      const done=m.bodyTravel(m.progress||0,m.length)/scale;
      opt.travel={done,left:m.bodyTravel(m.length,m.length)/scale-done};
    }
  }else if(l?.bamboo&&(e.state==='recover'||e.replyUntil>time)){
    opt.a=l.a;opt.stage=l.parried?'parried':'rest';
    opt.move=l.bamboo==='first'&&!e.replyUntil?'straight':l.bamboo;
    opt.u=l.span>0?1-e.timer/l.span:1;
  }
  return bambooPose(opt);
}

export function paintBambooGuard(c,e,x,y,h,time){
  const scale=h/128,q=guardPose(e,time,scale);
  // The arena root is the body, while the solo track is based on the
  // planted rear toe. Re-centre on the hips during the travelling step.
  const [dx,dy]=proj([q.hip[0],q.hip[1],0]);
  c.save();c.translate(x,y);c.scale(scale,scale);
  if(e.dead)c.rotate((Math.cos(e.a)<0?1:-1)*(1-clamp(e.fall/e.deathTime))*1.4);
  c.translate(-dx,-dy);
  paintBamboo(c,q,{rank:e.rank});c.restore();
}
