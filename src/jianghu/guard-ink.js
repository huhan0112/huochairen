import specs from '../../art/portable/combat-actors.json' with {type:'json'};
import {drawInkBeast} from '../realms/ink-spirit.js';
import {drawInkFigure} from '../realms/ink-figure.js';
import {clamp,keyframe,proj,TAU} from '../math.js';
import {guardPose} from './bamboo/live.js';
import {bambooPose} from './bamboo/pose.js';

const mapping=specs.status.guardMapping;
// Only the display uses the standing reference. Travel still samples guardHeight.
export const bossHeight=actor=>(specs.roles[mapping[actor]]?.scale??0)*specs.referenceHeight;

function humanPose(e,v,time,h,spec,side,load,strike,hurt){
  const stage={wind:'wind',hit:'rush',recover:'rest',hurt:'parried',down:'parried'}[v.phase]||'idle';
  const q=e.actor==='bamboo'&&e.rank>=2?guardPose(e,time,h/spec.rigHeight):
    bambooPose({stage,u:hurt||v.fxPhase,a:v.fxA,clock:time,walk:e.travelPose});
  const [x,y]=proj([q.hip[0],q.hip[1],0]);
  const local=p=>[p[0]-x,proj(p)[1]-y];
  const arms=[q.right.map(local),q.left.map(local)];
  const chest=local(q.neck),pelvis=local(q.hip),head=local(q.head);
  let tip=local(q.tip);
  if(spec.weapon==='cleaver'){
    // Push the shield with the leading arm. Keep the knife on the trailing hand.
    const [u,w]=chest,front=Math.abs(Math.cos(q.angle))<.5;
    const reach=front?13:30+18*strike-9*load;
    const shield=[u+side*reach,w+22-9*load];
    const hand=[u-side*(front?25:22+load*8),w+31-13*load];
    arms[1]=[arms[1][0],[u+side*reach*.36,w+24],shield];
    arms[0]=[arms[0][0],[u-side*19,w+12],hand];
    tip=[hand[0]-side*(34+load*7),hand[1]+20-34*load];
  }
  return {pelvis,chest,head,arms,legs:[q.L.map(local),q.R.map(local)],
    grip:arms[spec.weaponAnchor==='right'?0:1][2],tip,butt:local(q.pommel)};
}

export function drawGuardBoss(c,e,v,x,y,h,time){
  const role=mapping[e.actor],spec=specs.roles[role];
  if(!spec)return false;
  const track=specs.guardTrack[v.phase];
  const [load,strike]=track?keyframe(track,v.fxPhase):[0,0];
  const side=v.flip?1:-1,walk=e.travelPose;
  const hurt=v.phase==='hurt'?clamp(e.hurt/.12):0;
  const step=walk?Math.sin(TAU*walk.phase)*walk.amount:0;
  const breath=Math.sin(time*3.2+e.id)*.85;
  const scale=h/(spec.rigHeight||100);
  c.save();c.translate(x,y);c.scale(scale,scale);
  if(e.dead)c.rotate(side*(1-v.alpha)*(spec.species?.57:1.4));
  if(spec.species){
    const front=Math.sin(v.fxA)>.8;
    drawInkBeast(c,spec,{front,side,load,strike,step,breath,hurt});
  }else{
    const pose=humanPose(e,v,time,h,spec,side,load,strike,hurt);
    drawInkFigure(c,pose,role,{facing:side,flash:e.flash,rank:e.rank,shadow:false});
  }
  c.restore();return true;
}
