import {mountYan,animateYan} from './yan/combat.js';
import {angleMix,clamp,decay,ease,mix,RAD,STEP} from '../math.js';
import {motion,rest,dualGrip,toolLength} from './motion-library.js';
const {sin,cos,sqrt,hypot,abs,min,max,PI}=Math;
const add=(p,v,k=1)=>[p[0]+v[0]*k,p[1]+v[1]*k,p[2]+v[2]*k];
const sub=(p,q)=>add(p,q,-1);
const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
const norm=p=>sqrt(dot(p,p));
const mul=(p,k)=>[p[0]*k,p[1]*k,p[2]*k];
const unit=p=>mul(p,1/(norm(p)||1));
const lerp=(p,q,k)=>add(p,sub(q,p),k);
function reach(p,q,r){
  const v=sub(q,p),d=norm(v);return d<r?q:add(p,v,r/d);
}
// Two rigid links, with a pole vector to select the bend plane. In a long
// airborne stride the ankle may tuck in, never stretch the shin.
export function joint(p,q,pole,a,b){
  const axis=unit(sub(q,p)),d=max(.0001,norm(sub(q,p)));
  const along=(a*a-b*b+d*d)/(2*d);
  let side=sub(pole,mul(axis,dot(axis,pole)));
  if(norm(side)<.0001){
    const ref=abs(axis[2])<.8?[0,0,1]:[0,1,0];
    side=sub(ref,mul(axis,dot(axis,ref)));
  }
  return add(add(p,axis,along),unit(side),sqrt(max(0,a*a-along*along)));
}
export function sampleClip(key,u){
  const frames=motion[key].frames;
  for(let i=1;i<frames.length;i++)if(frames[i][0]>=u){
    const a=frames[i-1],b=frames[i],v=clamp((u-a[0])/(b[0]-a[0]));
    // Some velocity through internal keys keeps cuts from stopping mid-swing.
    const f=v*(.36+.64*v*(3-2*v));
    return a.map((x,j)=>j?mix(x,b[j],f):u);
  }
  return frames.at(-1).slice();
}
function blend(a,b,k){
  const res=a.map((v,i)=>mix(v,b[i],k));
  res[6]=angleMix(a[6]*RAD,b[6]*RAD,k)/RAD;return res;
}
export function mountFighter(e){
  if(e.role==='wind')return mountYan(e);
  const s=e.boss?1.2:.96;
  e.rig={x:e.x,y:e.y,s,a:e.a,vx:0,vy:0,travel:0,stride:0,planted:0,
    feet:[],trail:[],controls:rest.slice(),air:0,lag:e.a,beat:0,lean:0,
    recoil:0,lastHit:-1,open:0};
  animateFighter(e,0);
}
// Action timing is shared with the simulation. A follow-through survives
// starting the next wind-up, but an interruption always wins.
function controls(e,t,r){
  const m=e.plan,prev=e.stroke,dt=t-(prev?.at??-10);
  const speed=clamp(r.speed/157);
  const breath=sin(3.5*t+e.id)*.95;
  const walking=sin(r.stride);
  const idle=[0,6+speed*5+r.lean*.022,breath+speed*(3+2*cos(2*r.stride)),
    -19+walking*speed*13,14+walking*speed*3,-9+breath*1.3,
    e.role==='forge'?24:e.role==='saber'?-21:7,(e.role==='forge'?24:e.role==='hook'?-23:11)+breath*1.6,
    17-10*speed,0];
  let v=idle,weight=0,u=0,key=null;
  if(prev&&dt>=0){
    const tail=motion[prev.clip].after;
    if(dt<tail){
      const k=dt/tail;
      key=prev.clip;u=1+k;weight=1-ease(k,.3,1);
      v=blend(idle,sampleClip(key,u),weight);
    }
  }
  const active=m||e.casting;
  if(active?.clip){
    key=active.clip;u=clamp((t-active.at)/(active.hit-active.at));
    const k=ease(u,0,.31);weight=max(weight,k);
    v=blend(v,sampleClip(key,u),k);
    if(m?.distance!=null){v[1]+=2;v[2]+=2*cos(r.stride*2)}
  }
  const bend=e.open>t?ease(e.open-t,0,.22):0;
  r.open=mix(r.open,bend,decay(26,STEP));
  if(r.open>.001){
    const stun=e.core>t?[0,-9,15,22,11,-19,49,-13,24,0]:[0,19,16,-36,8,-12,36,-20,24,0];
    v=blend(v,stun,r.open);weight=max(weight,r.open);
  }
  // A stopped attack must fold from its actual pose, not snap to idle.
  if(r.stagger&&t-r.stagger.at<.118)
    v=blend(r.stagger.pose,v,ease(t-r.stagger.at,0,.118));
  if(r.block!=null&&t-r.block<.23){
    const force=sin(PI*ease(t-r.block,0,.23))*(1-.7*weight);
    v[1]-=7*force;v[2]+=6*force;v[3]-=13*force;v[4]-=4*force;
  }
  if(e.hitAt!=null&&e.hitAt!==r.lastHit){
    r.recoil=e.boss?2.6:5;r.lastHit=e.hitAt;
  }
  v[1]-=r.recoil*(1-.55*weight);r.recoil*=.855;
  r.clip=key;r.u=u;r.weight=weight;
  return v;
}
function feet(e,t,r,fwd,side){
  const s=r.s,v=r.controls,spd=r.speed,run=clamp((spd-18)/163);
  const jump=v[9],fast=spd>400;
  const span=v[8],targets=[];
  const lead=.096;
  const drifting=clamp(spd/48);
  for(let j=0;j<2;j++){
    const h=j?1:-1;
    const fx=h*span,fy=h*(11-4*run);
    targets.push([e.x+s*(fx*fwd[0]+fy*side[0]),e.y+s*(fx*fwd[1]+fy*side[1]),0]);
  }
  if(!r.feet.length)r.feet=targets.map(p=>({p,from:p,to:p,start:-1,duration:0}));
  for(const foot of r.feet){
    if(!foot.duration)continue;
    const k=clamp((t-foot.start)/foot.duration);
    foot.p=lerp(foot.from,foot.to,ease(k,0,1));foot.p[2]+=sin(k*PI)*foot.lift;
    if(k>=1)foot.duration=0;
  }
  const airborne=jump>1.3||fast||(r.air&&spd>230);
  if(airborne){
    for(let j=0;j<2;j++){
      const h=j?1:-1,foot=r.feet[j];
      const off=h*(fast?sin(r.stride)*15:4);
      const to=add(targets[j],fwd,off*s);
      to[2]=s*(jump*(j?.79:1.06)+(fast?4+max(0,h*cos(r.stride))*13:0));
      const f=lerp(foot.p,to,fast?.53:.29);
      foot.p=reach(foot.p,f,(fast?13:7)*s);foot.duration=0;
    }
    r.air=1;return;
  }
  if(r.air){
    r.air=0;r.beat=t;
    for(let j=0;j<2;j++){
      const foot=r.feet[j];foot.from=foot.p;foot.to=targets[j];foot.start=t;
      foot.duration=clamp(norm(sub(foot.from,foot.to))/(480*s),.042,.12);
      foot.lift=s*(j?2:4);
    }
    return;
  }
  const err=r.feet.map((f,i)=>norm(sub(f.p,targets[i]))/s);
  const prefer=1-r.planted;
  const j=err[prefer]+drifting*9>err[r.planted]?prefer:r.planted;
  const foot=r.feet[j],other=r.feet[1-j];
  if(err[j]>(spd>48?8:5)&&!foot.duration&&(!other.duration||err[j]>27)){
    const aim=targets[j].slice();
    const prediction=clamp(lead,0,18/(spd||1));
    aim[0]+=r.vx*prediction;aim[1]+=r.vy*prediction;
    foot.from=foot.p;foot.to=aim;foot.start=t;
    foot.duration=clamp(22/(spd+22),.083,.146);
    foot.lift=s*(3.6+6*run);r.planted=j;
  }
}
// Root and both feet are in combat coordinates, never screen offsets.
// Render frequency is independent of step frequency and cannot alter a pose.
export function animateFighter(e,t){
  if(e.role==='wind')return animateYan(e,t);
  const r=e.rig,s=r.s;
  const dx=e.x-r.x,dy=e.y-r.y;
  r.vx=mix(r.vx,dx/STEP,.24);r.vy=mix(r.vy,dy/STEP,.24);
  r.speed=hypot(r.vx,r.vy);r.x=e.x;r.y=e.y;
  const d=hypot(dx,dy);r.travel+=d;r.stride+=min(d,3.3)*.093/s;
  const m=e.plan;
  r.a=angleMix(r.a,e.a,m&&t>=m.lock?.34:.16);
  r.lag=angleMix(r.lag,r.a,.082);
  const a=r.a,f=[cos(a),sin(a),0],side=[-f[1],f[0],0];
  r.lean=clamp(r.vx*f[0]+r.vy*f[1],-170,185);
  r.controls=controls(e,t,r);
  feet(e,t,r,f,side);
  solve(e,r,f,side);
  const trail=r.trail;
  const hot=r.clip&&r.u>.77&&r.u<1.45&&r.weight>.48&&r.open<.25&&
    e.role!=='bow'&&e.role!=='coal'&&e.role!=='hook';
  if(hot&&(!trail.length||t-trail.at(-1).t>.011)){
    trail.push({t,p:r.pose.tip,q:lerp(r.pose.grip,r.pose.tip,.45)});
  }
  while(trail.length&&t-trail[0].t>.12)trail.shift();
}
function solve(e,r,f,side){
  const s=r.s,[,lean,drop,twist,reachX,gripZ,yaw,pitch,,jump]=r.controls;
  const root=[e.x,e.y,0];
  const local=(p,x,y,h)=>[p[0]+s*(x*f[0]+y*side[0]),p[1]+s*(x*f[1]+y*side[1]),p[2]+s*h];
  const pelvis=local(root,lean*.14,clamp((r.vy*f[0]-r.vx*f[1])*.017,-3,3),36-drop+jump);
  const strafe=sin(r.stride)*clamp(r.speed/140)*1.5;
  const chest=local(pelvis,lean,strafe,sqrt(max(160,27*27-lean*lean)));
  const head=local(chest,2+lean*.1,0,15.8);
  const arms=[],legs=[],sway=r.a+twist*RAD,across=[-sin(sway),cos(sway),0];
  const shoulders=[add(chest,across,-8*s),add(chest,across,8*s)];
  const b=r.a+yaw*RAD,axis=[cos(b)*cos(pitch*RAD),sin(b)*cos(pitch*RAD),sin(pitch*RAD)];
  const both=dualGrip.has(e.role);
  let grip=local(chest,reachX,both?0:-5,gripZ);
  const half=both?(e.role==='forge'?9:11)*s:0;
  // Intersect the two reachable hand spheres with the rigid shaft. Both
  // grips are derived from that one shaft, including on turns and recoil.
  for(let pass=0;pass<3;pass++){
    grip=reach(add(shoulders[0],axis,-half),grip,35*s);
    if(both)grip=reach(add(shoulders[1],axis,half),grip,35*s);
  }
  const hands=[add(grip,axis,half),add(grip,axis,-half)];
  const cast=clamp(r.weight*(r.u<.86?ease(r.u,.08,.77):1-ease(r.u,.86,.97)));
  if(!both){
    const brace=e.role==='guard'||e.role==='shield';
    let target=local(chest,-8-lean*.5,17,-12);
    if(brace)target=local(chest,17+(r.clip==='bash'?13*r.weight:0),10,-8);
    if(e.role==='bow')target=add(grip,f,-s*(6+cast*24));
    if(e.role==='saber')target=local(chest,8+12*sin(r.u*PI),13,-13+12*r.weight);
    if(e.role==='coal')target=local(chest,13-lean,13,-10);
    hands[1]=reach(shoulders[1],target,35*s);
  }
  for(let j=0;j<2;j++){
    const h=j?1:-1,shoulder=shoulders[j],wrist=hands[j];
    const elbow=joint(shoulder,wrist,local([0,0,0],-6,h*15,-14),18*s,18*s);
    arms.push([shoulder,elbow,wrist]);
    const hip=add(pelvis,side,h*4.5*s);
    const foot=reach(hip,r.feet[j].p,49.8*s);
    const knee=joint(hip,foot,local([0,0,0],h>0?16:8,h*10,1),25*s,25*s);
    const toe=local(foot,6,h*2,0);legs.push([hip,knee,foot,toe]);
  }
  const tip=add(grip,axis,toolLength[e.role]*s);
  const butt=add(grip,axis,(e.role==='forge'?-22:both?-38:-6)*s);
  const offTip=local(hands[1],-17+sin(r.u*PI)*34,23,18-39*r.weight);
  r.pose={root,pelvis,chest,head,legs,arms,grip,tip,butt,offTip,axis,cast};
}
