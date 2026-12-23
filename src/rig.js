import {PI, TAU, RAD, add, sub, mul, unit, offset, blend, local, lift, v3, aim3, mix, clamp, norm, smooth, ease, sin, cos, abs, keyframe, twoBone, frac, angleMix, decay, hypot, wrap} from './math.js';

import {mountSword} from './outfit.js';
import {UPPER,FORE,ARM,release} from './release.js';
// Coordinates in this file are relative to the player's ground position.
// All positions used for rendering and damage come from this same rig.
// Solve the core as a chain. Interpolating each absolute yaw via its own
// shortest path made feet, hips and shoulders turn opposite ways at 180°.
// The pelvis takes the long pivot. Neighbouring joints blend local rotations.
const rays=new Set(['hip','chest','arm','sword','face','feet']);
function blendControls(p,b,u) {
  const a=p.from,prev=p.pose?.c;
  if(!prev)return b;
  const out={};
  for(const k in b)if(!rays.has(k))out[k]=a?mix(a[k],b[k],u):b[k];
  const haste=p.action?.rate||1;
  const body=(1+(haste-1)*.74)/(p.substeps||1),wrist=haste/(p.substeps||1);
  const approach=(origin,target,amount)=>origin+clamp(target-origin,-amount,amount);
  // For a half turn, pivot toward the side already carrying the sword.
  // This prevents a long wind-up through the torso on a reversing attack.
  let ref=p.unwrap?.hip??prev.hip;
  if(p.unwrap&&p.unwrap.hip==null&&p.action?.kind==='attack'){
    const bias=prev.arm-prev.chest-(b.arm-b.chest);
    ref+=clamp(bias*.37,-.69,.69);
  }
  const target=ref+wrap(b.hip-ref);
  if(p.unwrap)p.unwrap.hip=target;
  out.hip=approach(prev.hip,a?mix(a.hip,target,u):target,.226*body);
  for(const [k,cap,speed] of [['feet',1.05,.208],['chest',1.26,.28],['face',1.4,.265]]){
    const delta=wrap(b[k]-b.hip);
    const from=a?wrap(a[k]-a.hip):delta;
    const v=out.hip+clamp(mix(from,delta,u),-cap,cap);
    out[k]=clamp(approach(prev[k],v,speed*body),out.hip-cap,out.hip+cap);
  }
  for(const [key,anchor,speed] of [['arm','chest',.295],['sword','arm',.406]]){
    const delta=b[key]-b[anchor];
    const offset=a?mix(a[key]-a[anchor],delta,u):delta;
    out[key]=approach(prev[key],out[anchor]+offset,speed*wrist);
  }
  return out;
}
function controls(p) {
  const ac=p.action, f=p.a, r=p.run, cycle=p.phase*TAU;
  const breath=sin(p.clock*3.35), stride=sin(cycle);
  const running=cos(cycle-.17);
  const c={
    hip:f+.12*r*stride, chest:f-.21*r*stride-.24*(1-r),
    face:f,feet:p.moveA,leanX:cos(f)*(4+12*r),leanY:sin(f)*(4+12*r),
    drop:-.9+breath*.55+r*(6.3+2.38*cos(2*cycle-2.35)),
    arm:f+mix(.45,2.78-.23*running,r), reach:mix(22,29+4*running,r),
    handZ:-18+breath*1.15+r*(5.3-running*3.8),
    sword:f+mix(.21,3.04-.09*stride,r), pitch:mix(.346+breath*.037,-.105+stride*.073,r),
    off:mix(-19,10+22*running,r),shiftX:0,shiftY:0,stance:0, crouch:0, dash:0,roll:0,runArm:ac?0:p.run,guard:0,back:0,side:0,grip:0,open:0,balance:0,offLift:0
  };
  if(ac) {
    const t=clamp(ac.t/ac.dur), a=ac.dir;
    if(ac.kind==='attack'){
      const k=keyframe(ac.cut.keys,t);
      c.hip=a+k[0]*RAD;
      c.chest=a+k[1]*RAD;
      const spin=ac.cut.turn?k[0]*RAD:0;
      const tiltA=ac.cut.turn?c.hip:a;
      c.face=a+spin+(ac.cut.turn?0:k[1]*RAD*.19);
      c.leanX=cos(tiltA)*k[2]; c.leanY=sin(tiltA)*k[2];
      c.drop=k[3]+r*2;
      c.arm=a+k[4]*RAD; c.reach=k[5]; c.handZ=k[6];
      c.sword=a+k[7]*RAD; c.pitch=k[8]*RAD;
      c.off=k[9]; c.shiftX=cos(a)*k[10]; c.shiftY=sin(a)*k[10];
      c.guard=1;
      c.grip=k[11]||0;
      c.feet=a+spin+(ac.cut.turn?0:k[0]*RAD*.29);
      c.stance=1-r*.75;
      release(c,ac.cut,t,a);
      if(ac.contact){
        const hit=ac.contact,u=clamp((p.clock-hit.at)*Math.sqrt(ac.rate)/.105);
        const resistance=sin(u*PI*1.35)*ease(u,1,.23)*hit.amount;
        // Yield at the shoulder and elbow. The grip and tip are still
        // solved together, including all haste substeps.
        c.reach-=4.8*resistance;c.pitch+=.119*resistance;
        c.handZ+=2.1*resistance;c.drop+=1.45*resistance;
        c.leanX-=cos(hit.a)*2.7*resistance;c.leanY-=sin(hit.a)*2.7*resistance;
      }
    } else if(ac.kind==='dash'){
      const q=1-ease(t,.62,1);
      c.hip=a-.45*q;c.chest=a+.25*q;c.feet=c.face=a;
      c.leanX=cos(a)*(14+16*q);c.leanY=sin(a)*(14+16*q);
      c.drop=7+16*q; c.arm=a+2.55; c.reach=25;
      c.handZ=-12; c.sword=a+2.92; c.pitch=.12;
      c.off=21; c.dash=q;
    } else if(ac.kind==='roll'){
      const q=ease(t,0,.24)*(1-ease(t,.74,1));
      c.chest=a-.34;c.hip=c.feet=c.face=a;
      c.crouch=q;
      c.roll=ease(t,.092,.917)*TAU;
      c.leanX=cos(a)*(7+15*q);c.leanY=sin(a)*(7+15*q);
      c.drop=4+18*q;
      c.sword=a+1.07+.91*ease(t,.12,.55)-.83*ease(t,.63,.96);
      c.pitch=.06-.12*sin(c.roll)+.22*ease(t,.65,.98);
      c.arm=a+1.32+.84*q;c.handZ=-20+6*q;c.reach=22+6*q;c.off=19;
    }
  }else{
    // Keep a short, sword-ready guard between taps, then lower the blade.
    const ready=ease(p.wait,0,.23);
    c.guard=ready;
    c.feet=f;
    if(ready>0){
      c.chest=angleMix(c.chest,f-.33,ready);
      c.arm=angleMix(c.arm,f+.75,ready);
      c.sword=angleMix(c.sword,f+.49,ready);
      c.handZ=mix(c.handZ,-16,ready);c.reach=mix(c.reach,25,ready);
      c.off=mix(c.off,-16,ready);c.pitch=mix(c.pitch,.24,ready);
      c.runArm*=1-ready;
    }
  }
  // The grip stays at the same fraction of the arm through idle, gait
  // and evades. Attacks already use the angles from their release curve.
  if(ac?.kind!=='attack'){
    c.reach*=ARM/38.5;c.handZ*=ARM/38.5;
  }
  if(c.guard>0){
    // Travel is a vector, not the legs' facing. Square up on retreat,
    // open the leading hip toward a side step, keep the chest on target.
    const base=f;
    const along=cos(p.moveA-base),across=sin(p.moveA-base);
    const back=c.back=r*c.guard*ease(-along,.07,.96);
    const side=c.side=r*c.guard*across;
    const sail=c.guard*r;
    c.feet+=.42*side;c.hip+=.21*side;
    c.leanX=c.leanX*(1-.43*back-.17*abs(side))+cos(p.moveA)*(3.15*sail);
    c.leanY=c.leanY*(1-.43*back-.17*abs(side))+sin(p.moveA)*(3.15*sail);
    c.shiftX*=1-.56*back;c.shiftY*=1-.56*back;
    c.drop+=sail*(1.05+1.58*cos(2*cycle-2.35)-.25*c.drop)+1.55*back+.92*abs(side);
  }
  if(p.recoil>0){
    c.leanX+=p.recoil*cos(p.recoilA)*19;
    c.leanY+=p.recoil*sin(p.recoilA)*19;
    c.drop+=4*p.recoil;
  }
  let u=ease(p.transition,0,p.blendTime);
  const q=blendControls(p,c,u);
  if(ac?.kind==='roll'){q.roll=c.roll;q.grip=0}
  else q.roll=0;
  return q;
}
// The planted portion of each stride moves at minus the measured body speed.
// During recovery, lift the heel early and arc it under the hip into toe-off.
function foot(p,c,sign) {
  const t=frac(p.phase+(sign<0?.5:0)), r=p.run;
  const contact=.32, step=144*contact;
  const f=norm(t,contact,1);
  const [along,height]=t<contact?[step*(.5-t/contact),0]:
    keyframe([[0,-step/2,0],[.17,-33,13],[.37,-24,25],[.63,5,18],[.85,27,10],[1,step/2,0]],f);
  // Step along the velocity, even if the toes are pointing the other way.
  // Stagger a sidestep so the passing foot travels behind its planted mate.
  const a=c.feet,side=abs(c.side),back=c.back;
  const split=sign*(16+c.stance*6);
  const stride=mix(144,p.strideLength||144,c.guard);
  const swing=along*r*stride/144;
  const widen=(11.5+3*c.stance)*(1-.31*r)+side*6+back*2.9;
  const offsetF=split*(1-r)+sign*(side*11+back*3.8);
  const lift=r*height*(1-.48*back-.5*side);
  let pos=local(a,offsetF,sign*widen,3.2+lift);
  pos[0]+=cos(p.moveA)*swing+c.shiftX*.49;
  pos[1]+=sin(p.moveA)*swing+c.shiftY*.49;
  // When not running, release the front foot on the approach and
  // let the rear foot catch up during recovery. Spins pivot on alternate feet.
  const ac=p.action;
  if(ac?.kind==='attack'&&r<.92){
    const u=ac.t/ac.dur,standing=1-ease(r,.03,.92);
    const push=ease(u,.04,.39)*ease(u,.64,ac.cut.chain);
    const lead=sign===1;
    const turn=ac.cut.turn,weight=standing*ease(u,0,.12)*ease(u,.8,1);
    const lift=turn?sin(PI*clamp((u-(lead?.12:.43))/.39)):
      sin(PI*clamp((u-(lead?.045:.52))/(lead?.32:.31)));
    const reach=lead?6+clamp(ac.cut.advance/9,0,7)+5.4*c.open:-(2+clamp(ac.travel||0,0,10));
    pos[2]+=weight*lift*(turn?13:lead?6:5);
    const bias=turn?0:standing*push*reach;
    pos[0]+=cos(a)*bias;pos[1]+=sin(a)*bias;
  }
  if(c.dash>0)return blend(pos,local(a,sign===1?23:-38,sign*8,sign===1?12:7),c.dash);
  if(c.crouch>0)return blend(pos,local(a,-8+sign*4,sign*10,13+sign*4),c.crouch);
  // Hold the support ankle in world space while the root and chest rotate.
  const id=sign<0?'plantL':'plantR',foot=p[id];
  if(t<contact && r>.58){
    if(!foot||foot.t>t)p[id]={x:p.x+pos[0],y:p.y+pos[1],t,a:p.moveA};
    const lock=p[id],k=ease(r,.58,.87)*ease(abs(wrap(p.moveA-lock.a)),1,.28);
    pos=blend(pos,[lock.x-p.x,lock.y-p.y,3.2],k);
    lock.t=t;
  }else if(foot&&f<.14&&t>=contact&&r>.58){
    pos=blend(pos,[foot.x-p.x,foot.y-p.y,pos[2]],(1-ease(f,0,.14))*ease(abs(wrap(p.moveA-foot.a)),1,.28));
  }else p[id]=null;
  return pos;
}
function leg(p,c,hip,sign,target) {
  const joint=add(hip,local(c.hip,0,sign*4));
  const kneeA=c.feet+sin(c.hip-c.feet)*(.61-.44*p.run)+sign*(.09*c.back+.12*abs(c.side));
  const pole=local(kneeA,1,sign*.36,-.15);
  const leg=twoBone(joint,target,pole,25,26);
  const flat=clamp(1-leg[2][2]*.044);
  leg.push(add(leg[2],local(kneeA+sign*.12,6.5+flat*2,sign*1.6,-2-flat*.3)));
  return leg;
}
function arm(c,neck,sign) {
  const shoulder=add(neck,local(c.chest,0,sign*(6.4+1.1*c.open),-1.8));
  if(sign>0){
    shoulder[0]+=cos(c.arm)*c.open*3.4;
    shoulder[1]+=sin(c.arm)*c.open*3.4;
    shoulder[2]+=c.open*1.05;
  }
  let pole=local(c.chest,-.68,sign*.91,-1.02);
  let target;
  if(sign>0){
    target=add(shoulder,local(c.arm,c.reach,0,c.handZ));
    // Keep wrist turns from flipping the elbow during cross-body cuts.
    pole=add(pole,local(c.arm,-.48,.16,-.38));
  } else {
    const handZ=mix(-28+abs(c.off)*.23,-19+c.off*.218,c.runArm);
    const counter=c.chest+clamp(wrap(c.face-c.chest),-1,1)*.55;

    // A free elbow leads a relaxed wrist. Rotating its pole with the
    // hand avoids the straight-line singularity of a fixed elbow target.
    const a=clamp(wrap(c.face-counter)+wrap(c.arm-c.face)*.55,-.78,.78);
    const ux=c.off,uy=-8-abs(c.off)*.113,uz=handZ;
    const from=Math.atan2(uy,ux),to=a-PI+.255;
    const angle=mix(from,to,c.balance);
    const pro=mix(hypot(ux,uy)*ARM/38.5,Math.sqrt(40.5**2-c.offLift**2),c.balance);
    const z=mix(uz*ARM/38.5,c.offLift,c.balance);
    const dir=local(angle,pro,0,z);
    target=add(shoulder,local(counter,dir[0],dir[1],z));
    pole=local(counter,dir[2],-15,-dir[0]);
    if(c.crouch)target=blend(target,add(shoulder,local(c.chest,6,-6,-24)),c.crouch);
  }
  return twoBone(shoulder,target,pole,UPPER,FORE);
}
// Roll the tucked skeleton about its lateral axis. Lift the rotation centre
// only enough to clear the drawn head/shoulder/knee envelope.
function roll(pose,a,phi,q){
  const co=cos(phi),si=sin(phi),cx=cos(a),cy=sin(a);
  const pivot=[cx*5,cy*5,35];
  const groups=[pose.L,pose.R,pose.left,pose.right,[pose.hip,pose.neck,pose.head]];
  let lowest=Infinity;
  for(const group of groups){
    for(const pt of group){
      const x=pt[0]-pivot[0],y=pt[1]-pivot[1],z=pt[2]-pivot[2];
      const along=x*cx+y*cy;
      const delta=along*(co-1)+z*si;
      pt[0]+=delta*cx; pt[1]+=delta*cy;
      pt[2]=pivot[2]+z*co-along*si;
      lowest=Math.min(lowest,pt[2]-(pt===pose.head?13:3));
    }
  }
  const adjust=q*(-lowest+2.6*sin(phi*.5));
  for(const group of groups)for(const pt of group)pt[2]+=adjust;
}
export function poseAt(p) {
  const c=controls(p);
  const hip=v3(c.shiftX,c.shiftY,49-c.drop);
  const feet=[foot(p,c,-1),foot(p,c,1)];
  if(p.feet)for(let i=0;i<2;i++){
    const d=sub(feet[i],p.feet[i]),l=hypot(...d);
    const planted=i?p.plantR:p.plantL;
    const limit=Math.max(7.4,planted?p.travel||0:0)/(p.substeps||1);
    if(l>limit){
      feet[i]=offset(p.feet[i],d,limit/l);
      // Plant where the ankle could actually land after the turn.
      if(planted&&p.run>.87){
        planted.x=p.x+feet[i][0];planted.y=p.y+feet[i][1];
      }
    }
  }
  p.feet=feet;
  for(let i=0;i<2;i++){
    const base=add(hip,local(c.hip,0,i===0?-4:4)),goal=feet[i];
    const d=hypot(goal[0]-base[0],goal[1]-base[1]);
    const cap=goal[2]+Math.sqrt(Math.max(28*28,50.88**2-d*d));
    hip[2]=Math.min(hip[2],cap);
  }
  const leanLen=Math.min(31,hypot(c.leanX,c.leanY)),spine=33-6*c.crouch;
  const neck=add(hip,v3(c.leanX,c.leanY,Math.sqrt(Math.max(9,spine*spine-leanLen*leanLen))));
  const head=add(neck,local(c.face,3+10*c.crouch,0,16-14*c.crouch));
  const pose={hip,neck,head,c,L:leg(p,c,hip,-1,feet[0]),R:leg(p,c,hip,1,feet[1]),
    left:arm(c,neck,-1),right:arm(c,neck,1)};
  if(c.crouch>0)roll(pose,c.face,c.roll,c.crouch);
  const hand=pose.right[2],w=p.weapon;
  // The lowest point of a descending sword must skim, not burrow into the
  // paper. Limit pitch before solving the blade, hilt and second hand.
  const limit=Math.asin(clamp((Math.min(2.3,hand[2])-hand[2])/(6.9+w.length),-1,0));
  // Finish a committed slam at the actual ground plane. A short blade or
  // a retreat raises the wrist, so a fixed world pitch would stop in air.
  if(p.action?.cut?.brace){
    const t=p.action.t/p.action.dur;
    c.pitch=mix(c.pitch,limit,ease(t,.544,.614)*ease(t,.789,.678));
  }
  c.pitch=Math.max(limit,c.pitch);
  const dir=aim3(c.sword,c.pitch);
  if(c.grip>0){
    const left=pose.left;
    const lower=offset(hand,dir,-Math.min(8.7,w.grip-8));
    const target=blend(left[2],lower,c.grip);
    const free=unit(sub(left[1],left[0]));
    const pole=blend(free,unit(local(c.chest,-.38,-1.27,-1.04)),ease(c.grip,0,.76));
    pose.left=twoBone(left[0],target,pole,UPPER,FORE);
  }
  pose.blade=mountSword(hand,dir,w,p.action?.cut?.thrust?1.58:1);
  return pose;
}
export function changePose(p,time){
  p.from=p.pose?.c;
  p.unwrap={};
  p.transition=0;
  p.blendTime=time;
}
// Verlet scarf in world space. A second shorter tail is derived from this line.
export function cloth(p,dt){
  const neck=p.pose.neck, pin=[p.x+neck[0],p.y+neck[1],neck[2]+1];
  const a=p.pose.c.face;
  if(!p.silk){
    p.silk=Array.from({length:13},(_,i)=>add(pin,local(a,-i*5,-i*.3,-i*.56)));
    p.oldSilk=p.silk.map(t=>t.slice());
  }
  const pts=p.silk;
  pts[0]=pin;
  const fast=clamp(hypot(p.vx,p.vy)/330);
  for(let i=1;i<pts.length;i++){
    const cur=pts[i],old=p.oldSilk[i],f=i/12;
    const damp=p.action?.kind==='dash'?.74:.893;
    const vx=(cur[0]-old[0])*damp,vy=(cur[1]-old[1])*damp,vz=(cur[2]-old[2])*damp;
    p.oldSilk[i]=cur;
    const flutter=sin(p.clock*(6+fast*8)-i*.49);
    const lift=-265+fast*328+570*flutter+(pin[2]-cur[2])*35;
    const flow=-420+210*flutter,drag=1090*(1-f*.47)*(1-fast);
    const chase=p.action?.kind==='dash'?4770:0;
    pts[i]=[cur[0]+vx+(flow-(drag+chase)*cos(a)-4*p.vx)*dt*dt,cur[1]+vy+
       (295*sin(i*.36-p.clock*4)-(drag+chase)*sin(a)-4*p.vy)*dt*dt,Math.max(3,cur[2]+vz+lift*dt*dt)];
  }
  for(let n=0;n<6;n++){
    for(let i=1;i<pts.length;i++){
      const goal=offset(pts[i-1],unit(sub(pts[i],pts[i-1])),5.45);
      if(i>1&&n<5){
        const delta=mul(sub(goal,pts[i]),.5);
        pts[i]=add(pts[i],delta);pts[i-1]=sub(pts[i-1],delta);
      }else pts[i]=goal;
    }
  }
}
