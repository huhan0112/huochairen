import {STEP,PI,RAD,clamp,ease,mix,blend,add,sub,local,wrap,angleMix,keyframe} from '../../math.js';
import {solvePose,toeTracks,stream,LEG} from './pose.js';
import {body,weapon,defaultRate,duration} from './score.js';
import {size,phraseClock} from './encounter.js';
import {advanceTravel,rhythm,travelContact} from '../../locomotion.js';

const {cos,sin,hypot,min,max,abs}=Math;
const score=t=>[...keyframe(body,t).slice(2),...keyframe(weapon,t)];
const degrees=new Set([1,4,5,10]);
const cross=(a,b,u)=>a.map((x,j)=>degrees.has(j)?angleMix(x*RAD,b[j]*RAD,u)/RAD:mix(x,b[j],u));
// Pelvis height and turn, lean, side, chest, gaze, nod. Then the guide
// palm's xyz, shaft yaw and pitch, distance between hands, and rear grip.
// Curves run through the contact, even when the action is already spent.
const ready=score(0);
const actions={
  vault:[
    [0,...ready],[.28,40,46,1,-6,76,-8,1,20,-4,-17,-23,34,41,25],
    [.64,44,52,4,4,87,0,1,17,10,2,20,44,42,24],
    [.82,39,34,9,3,53,2,2,27,9,6,12,21,39,21],
    [1,29,18,17,0,25,0,3,45,0,-10,0,-7,35,20],
    [1.12,28,16,18,-2,15,-8,3,42,-7,-15,-14,-10,35,21],
    [1.55,...ready]],
  lift:[
    [0,...ready],[.32,37,9,12,-2,11,-4,3,27,-13,-26,-29,-10,42,22],
    [.7,30,40,4,3,61,1,2,11,4,-30,-6,-10,41,26],
    [.88,28,35,8,1,54,0,2,16,3,-27,-3,-6,39,24],
    [1,31,14,17,0,14,0,1,53,1,-9,0,2,28,14],
    [1.14,37,19,12,-1,24,0,0,41,3,0,2,16,31,21],[1.63,...ready]],
  drive:[
    [0,...ready],[.4,38,51,1,4,67,0,1,14,4,-13,5,21,43,27],
    [.77,28,42,3,2,72,1,2,12,8,-24,2,1,41,27],
    [1,30,14,21,0,20,0,3,44,1,-15,0,-3,34,19],
    [1.17,31,16,19,-1,23,-1,3,40,1,-16,-1,-2,37,19],[1.64,...ready]],
  // The mounted return already turns the root through the passing step.
  // A second full revolution from the four-link score would whip the tip
  // through the player twice. Keep this sweep just below the shoulders.
  wheel:[
    [0,32,16,17,-1,20,0,3,41,0,-16,0,-3,35,19],
    [.21,30,8,11,-4,-12,-14,2,27,-9,-12,-14,0,40,22],
    [.45,37,-8,5,-6,-36,-10,1,16,-19,-6,-53,4,41,23],
    [.68,35,-14,6,-5,-51,-5,1,10,-23,-6,-86,2,42,23],
    [.83,31,2,11,-4,-29,0,2,26,-20,-7,-58,1,40,22],
    [1,29,16,15,0,20,0,2,48,0,-9,0,1,37,21],
    [1.15,31,24,11,5,48,9,1,24,22,-9,57,3,39,22],
    [1.32,36,29,6,4,58,5,1,16,18,-13,65,7,41,23],
    [1.64,...ready]],
  return:[
    [0,38,-15,5,-6,-48,-43,2,15,-23,-12,-66,12,44,24],
    [.28,44,7,1,-3,-12,-14,1,15,-14,-8,-28,34,44,24],
    [.56,39,44,0,3,71,2,2,16,6,-17,8,7,43,25],
    [.74,34,45,3,3,73,0,2,11,6,-23,5,-7,43,23],
    [.84,31,38,6,2,68,0,2,14,5,-25,4,-11,42,23],
    [1,26,15,19,0,18,0,3,57,1,-13,0,-6,25,13],
    [1.09,27,16,18,0,18,0,3,52,1,-14,0,-6,27,15],[1.69,...ready]],
  gust:[
    [0,...ready],[.33,35,8,11,-3,5,-19,2,21,-18,-21,-44,-6,39,22],
    [.71,47,45,1,5,58,-9,0,22,9,-2,8,57,42,25],
    [.89,48,54,-2,4,79,4,0,12,8,6,21,72,43,25],
    [1,37,21,11,3,27,1,2,37,4,1,7,22,38,20],
    [1.22,31,-12,14,-4,-32,-17,2,25,-19,-15,-51,9,39,23],
    [1.64,41,25,5,1,56,6,1,29,7,-4,8,37,42,22],
    [1.92,32,14,13,0,22,0,2,46,0,-14,0,-3,34,18],[2.55,...ready]],
  salute:[
    [0,...ready],[.18,36,39,6,-3,21,-18,1,25,-13,-19,-22,3,41,22],
    [.48,47,45,1,2,67,0,.2,24,7,3,8,53,40,24],
    [.76,43,38,4,1,60,0,1,22,5,-5,5,35,43,23],[1,...ready]],
  stagger:[
    [0,...ready],[.21,40,56,-9,1,82,23,-1,12,11,-10,41,39,44,24],
    [.53,31,37,10,-4,21,-14,4,21,-13,-23,-24,-7,39,20],
    [.82,30,31,13,-3,21,-9,4,22,-8,-24,-16,-8,41,23],[1,...ready]],
  brace:[
    [0,29,17,18,-1,20,0,4,40,0,-15,0,-4,36,19],
    [.10,23,11,22,-3,9,-7,6,31,-5,-22,-11,-18,36,20],
    [.23,25,24,13,-2,29,-8,5,23,-7,-19,-20,-23,39,21],
    [.68,29,30,10,-2,36,-7,4,21,-7,-18,-21,-25,39,22],
    [.88,33,27,8,-3,37,-8,3,24,-6,-17,-15,-12,40,21],[1,...ready]],
  fallen:[
    [0,...ready],[.18,41,42,-7,3,72,18,0,18,9,-12,26,27,42,23],
    [.5,22,22,12,-3,29,-6,5,21,-7,-23,-14,-11,41,21],
    [.76,17,8,20,-6,5,-25,6,22,-12,-30,-32,-5,41,22],
    [1,16,7,21,-6,3,-27,7,20,-13,-31,-36,-4,41,22]]
};
const rotate=(v,a)=>local(a,...v);
const map=(e,a,v)=>add([e.x,e.y,0],rotate(v,a).map(x=>x*size));
const unmap=(e,a,v)=>rotate(sub(v,[e.x,e.y,0]),-a).map(x=>x/size);
const curves=(clip,u)=>{
  if(clip==='pierce')return score(.675*min(u,1.55));
  return keyframe(actions[clip],u);
};
function track(e,t,r){
  const m=e.plan,old=e.stroke,stagger=r.stagger;
  if(e.dead)return ['fallen',(t-e.fallenAt)/1.08];
  if(e.open>t&&stagger)return [e.rebound?'brace':'stagger',(t-stagger.at)/(e.open-stagger.at)];
  if(e.salute!=null&&t<e.salute+.81)return ['salute',(t-e.salute)/.81];
  if(e.phrase)return ['phrase',phraseClock(e,t)];
  if(m)return [m.clip,m.distance!=null?1.07:clamp((t-m.at)/(m.hit-m.at))];
  if(e.casting)return ['gust',(t-e.casting.at)/.62];
  if(old){
    const u=1+(t-old.at)/(old.clip==='gust'?.62:old.clip==='wheel'?.48:.74);
    if(old.clip!=='phrase'&&u<(old.clip==='gust'?2.55:1.65))return [old.clip,u];
  }
  return ['idle',0];
}

function posture(e,r,t,clip,u){
  let v;
  if(clip==='phrase')v=score(u);
  else if(clip==='idle'){
    v=ready.slice();
    const drive=e.travelPose.amount,{swing,sink}=rhythm(e.travelPose);
    v[0]+=sin(t*3.7)*.56+drive*1.9-88*sink;
    v[2]+=drive*6;v[4]+=swing*13;v[9]+=2*swing;v[11]+=sin(t*3.7-.6)*1.5+4*swing;
  }else v=curves(clip,u);
  if(clip!==r.clip){
    r.blendStart=t;r.from=r.controls;r.clip=clip;
    r.blendTime=clip==='stagger'||clip==='brace'?.077:clip==='phrase'?.132:clip==='wheel'?.105:.155;
  }
  if(r.from&&t-r.blendStart<r.blendTime)v=cross(r.from,v,ease(t-r.blendStart,0,r.blendTime));
  if(!e.dead&&clip!=='phrase'){
    const flinch=clamp((e.flash||0)/.109)*.9;
    v[2]-=flinch*3;v[5]+=flinch*7;
  }
  return v;
}

// Retain the two world-space toe contacts between strides. A single long
// passing step catches the body on a lunge. The dash has a separate flight.
function stepFeet(e,r,t,clip,u){
  const a=r.a,m=e.plan,flight=m?.distance!=null;
  if(clip==='phrase'){
    const feet=toeTracks(u),[x,y]=keyframe(body,u);
    for(const f of feet)f.pos=sub(f.pos,[x*LEG,y*LEG,0]);
    if(!r.phraseFeet)r.phraseFeet=r.feet.map(f=>f.p);
    for(const [j,f] of feet.entries()){
      const from=r.phraseFeet[j],k=ease(t-r.blendStart,0,.15);
      if(from&&k<1){
        const p=blend(unmap(e,a,from),add(f.pos,f.toe),k);
        p[2]+=sin(k*PI)*10;f.pos=sub(p,f.toe);
      }
      r.feet[j]={p:map(e,a,add(f.pos,f.toe)),yaw:f.angle+a};
    }
    return feet;
  }
  r.phraseFeet=null;
  const speed=clamp(r.speed/180);
  const landing=m?.origin&&m.kind!=='rush'&&m.hit-t<.26?m.origin:null;
  const target=(j)=>{
    const sign=j?1:-1;
    const wide=clip==='fallen'?ease(u,.15,.6):0;
    const fwd=j?-23-wide*16:36+wide*11;
    const q=map(landing||e,a,[fwd,sign*(15+wide*7),.92]);
    if(!landing&&clip!=='fallen'&&!flight){
      const k=.145*min(1,190/max(1,r.speed));
      q[0]+=r.vx*k;q[1]+=r.vy*k;
    }
    return q;
  };
  const goals=[target(0),target(1)];
  const distance=(p,q)=>hypot(p[0]-q[0],p[1]-q[1]);
  if(!r.feet.length)r.feet=goals.map((p,j)=>({p,yaw:a+(j?.68:.05)}));
  // Brake on the leading toe. The other foot comes around and takes the
  // weight before that toe leaves the ground for the final passing step.
  if(m?.finisher&&r.pivot){
    const pivot=r.pivot;
    if(!pivot.feet.length)pivot.feet=r.feet.map(f=>({p:f.p.slice(),yaw:f.yaw}));
    for(const [j,f] of r.feet.entries()){
      const start=pivot.feet[j],k=j?ease(u,.025,.39):ease(u,.43,.83);
      const land=m.origin||m.base||pivot.root;
      const end=map(j?pivot.root:land,m.a,[j?-22:36,j?14:-15,.92]);
      f.p=blend(start.p,end,k);
      f.p[2]+=sin(k*PI)*(j?12:9);
      // The leading foot is already down. Let the heel follow a long
      // return thrust before the reach clamp would drag it on the ground.
      if(j&&u>.83&&hypot(land.x-pivot.root.x,land.y-pivot.root.y)>16){
        const follow=ease(u,.83,1);
        f.p=blend(f.p,map(land,m.a,[-25,14,.92]),follow);
        f.p[2]+=sin(follow*PI)*7;
      }
      f.yaw=angleMix(start.yaw,m.a+(j?.68:.05),j?k:ease(u,.12,.75));
      f.step=null;
    }
  }
  if(clip==='idle'&&e.travelPose.amount>.05){
    return r.feet.map((f,j)=>{
      const sign=j?1:-1,angle=sign*.103;
      const goal=travelContact(e,sign,f,size*LEG,124*size,a);
      goal[2]+=4.04*size;
      const toe=local(angle,11.5,sign*1.3,-3.12);
      const target=add(goal,rotate(toe,a).map(x=>x*size));
      const d=distance(f.p,target);
      if(d>6)target[2]+=min(9,d*.27);
      f.p=blend(f.p,target,min(1,6/max(.01,d)));
      f.step=null;f.yaw=angle+a;
      return {pos:sub(unmap(e,a,f.p),toe),toe,sign,angle,roll:0};
    });
  }
  for(const f of r.feet)f.anchor=null;
  if(!m?.finisher&&!flight&&!r.feet.some(f=>f.step)){
    const errors=r.feet.map((f,j)=>distance(f.p,goals[j]));
    const i=errors[0]>=errors[1]?0:1,f=r.feet[i];
    if(errors[i]>((landing||clip==='fallen')?9:20+speed*6)){
      const span=landing?clamp(m.hit-t,.085,.23):mix(.245,.163,speed);
      f.step={at:t,span,from:f.p,to:goals[i],yaw:f.yaw,end:a+(i?.68:.05)};
    }
  }
  return r.feet.map((f,j)=>{
    const sign=j?1:-1;
    if(flight){
      const k=clamp(m.distance/max(1,m.len));
      f.p=map(e,a,[j?-46+14*k:28+13*k,sign*13,.92+sin(PI*k)*(j?21:10)]);
      f.yaw=a+(j?.27:-.1);f.step=null;
    }else if(f.step){
      const w=f.step,k=clamp((t-w.at)/w.span);
      f.p=blend(w.from,w.to,ease(k));f.p[2]+=sin(k*PI)*(landing?14:9);
      f.yaw=angleMix(w.yaw,w.end,ease(k));if(k>=1)f.step=null;
    }
    const pos=unmap(e,a,f.p);
    // At a wall or a sudden reversal a bent knee must stay reachable.
    const reach=hypot(pos[0],pos[1]);
    if(reach>53){
      pos[0]*=53/reach;pos[1]*=53/reach;
      f.p=map(e,a,pos);
    }
    const angle=wrap(f.yaw-a),roll=flight&&j?.51:0;
    const toe=local(angle,11.5*cos(roll),sign*1.3,-3.12-11.5*sin(roll));
    return {pos:sub(pos,toe),toe,sign,angle,roll};
  });
}
const single=['hip','neck','head','tip','butt','ferrule','helm','pin'];
const chains=['L','R','left','right'];
export function mountYan(e){
  e.rig={s:size,a:e.a,x:e.x,y:e.y,vx:0,vy:0,travel:0,stride:0,feet:[],
    controls:ready.slice(),open:0,speed:0,streams:[
      ['hair','helm',stream(21,3.7,'plume')],['silk','pin',stream(25,5.05,'flag')],
      ['fringe','ferrule',stream(14,2.85,'tuft')]]};
  animateYan(e,0);
}
export function animateYan(e,t){
  const r=e.rig,dx=e.x-r.x,dy=e.y-r.y,d=hypot(dx,dy);
  r.vx=mix(r.vx,dx/STEP,.21);r.vy=mix(r.vy,dy/STEP,.21);
  r.x=e.x;r.y=e.y;r.speed=hypot(r.vx,r.vy);
  r.travel+=d;r.stride+=min(3.5,d)*PI/46;
  const [clip,u]=track(e,t,r);
  advanceTravel(e,124*size,clip==='idle');
  r.u=u;r.open=e.open>t?1:0;
  const m=e.plan;
  if(m?.finisher){
    if(r.pivot?.plan!==m)r.pivot={plan:m,root:{x:e.x,y:e.y},a:r.a,
      feet:r.feet.map(f=>({p:[f.p[0],f.p[1],.92*size],yaw:f.yaw}))};
    r.a=angleMix(r.pivot.a,m.a,ease(u,0,.62));
  }else if(e.phrase?.base)r.a=e.phrase.a;
  else r.a+=clamp(wrap(e.a-r.a),-.132,.132);
  if(!m?.finisher)r.pivot=null;
  const v=r.controls=posture(e,r,t,clip,u);
  if(m?.finisher){
    const turn=wrap(m.a-r.pivot.a)/RAD;
    // The hip leads, then the rib cage, then the two hands. Both palms
    // still solve against the same rigid pole on every simulation tick.
    v[1]+=turn*(ease(u,0,.51)-ease(u,0,.62));
    v[4]+=turn*(ease(u,.045,.69)-ease(u,0,.62));
    v[10]+=turn*(ease(u,.08,.73)-ease(u,0,.62));
  }
  if(e.tornBy==='弹开末击'&&t-e.tornAt<.24){
    const kick=sin(PI*ease(t-e.tornAt,0,.24));
    v[10]+=32*kick;v[11]+=16*kick;v[2]-=5*kick;
  }
  const feet=stepFeet(e,r,t,clip,u);
  const time=clip==='phrase'?u:(t*defaultRate)%duration;
  const q=solvePose(time,[0,0,...v.slice(0,7)],v.slice(7),feet);
  const turn=p=>rotate(p,r.a);
  for(const key of single)q[key]=turn(q[key]);
  for(const key of chains)q[key]=q[key].map(turn);
  for(const key of ['hip','chest','face'])q.c[key]+=r.a;
  // Streams see world translation as well as shoulder rotation. Keep the
  // simulation in unscaled rig units, reducing only at the render boundary.
  const origin=[e.x/size,e.y/size,0];
  for(const [name,key,stream] of r.streams){
    const base=add(origin,q[key]),yaw=name==='silk'?q.c.chest:q.c.face;
    if(!r.warm)for(let j=-142;j<0;j++)stream(base,j*STEP,yaw);
    q[name]=stream(base,t,yaw).map(p=>sub(p,origin));
  }
  r.warm=true;
  const flag=m??(oldSignal(e,t));
  const signal=flag?.sweep!=null&&flag.link==null?flag.sweep?1:-1:0;
  r.signal=mix(r.signal||0,signal,.13);
  const flow=clamp(cos(r.a)*2.5,-1,1);
  r.flow=mix(r.flow??flow,abs(flow)<.28?(r.flow||1):flow,.075);
  q.signal=r.signal;q.windTime=t;q.flow=r.flow;
  q.overhead=clip==='phrase'?u:0;
  r.actor=q;
  const world=p=>[e.x+p[0]*size,e.y+p[1]*size,p[2]*size];
  r.pose={head:world(q.head),pelvis:world(q.hip),chest:world(q.neck),tip:world(q.tip),
    butt:world(q.butt),grip:world(q.left[2]),offTip:world(q.ferrule),
    arms:[q.left.map(world),q.right.map(world)],legs:[q.L.map(world),q.R.map(world)]};
}
function oldSignal(e,t){
  return e.stroke?.clip==='drive'&&t-e.stroke.at<.15?e.stroke:null;
}
