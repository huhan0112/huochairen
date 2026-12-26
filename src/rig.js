import {PI, TAU, RAD, HERO_SCALE, add, sub, mul, unit, offset, blend, local, lift, v3, aim3, mix, clamp, norm, smooth, ease, sin, cos, abs, keyframe, twoBone, frac, angleMix, decay, hypot, wrap} from './math.js';

import {swingFrame,resistance,formPhase} from './inertia.js';
import {actingControls} from './motion.js';
import {gaitFrame,gaitFoot,carryStride,armSwing} from './gait.js';
import {mountSword} from './outfit.js';
import {leftCut} from './technique.js';
import {UPPER,FORE,ARM,release} from './release.js';
import {HERO_LEG as LEG,HERO_THIGH as THIGH,HERO_SHIN as SHIN,HERO_ARM,UPPER_SCALE,HEAD} from './proportions.js';

const upper=v=>mul(v,UPPER_SCALE);
const armOffset=v=>mul(v,HERO_ARM);
const armIK=(a,b,pole)=>twoBone(a,b,pole,UPPER*HERO_ARM,FORE*HERO_ARM);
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
function controls(p,gait) {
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
    off:mix(-19,10+22*running,r),shiftX:0,shiftY:0,stance:0, crouch:0, dash:0,roll:0,runArm:ac?0:p.run,natural:0,fast:gait.fast,beat:gait.swing,guard:0,back:0,side:0,grip:0,open:0,balance:0,offLift:0,nod:0
  };
  if(ac) {
    const t=clamp(ac.t/ac.dur), a=ac.dir;
    if(ac.kind==='attack'){
      const k=swingFrame(p,ac,t);
      c.hip=a+k[0]*RAD;
      c.chest=a+k[1]*RAD;
      const spin=ac.cut.turn?k[0]*RAD:0;
      const tiltA=ac.cut.turn?c.hip:a;
      c.face=a+spin+(ac.cut.turn?0:k[1]*RAD*.19);
      if(ac.cut.slot){
        // Eyes find the next quarter-turn before the shoulders; sight
        // settles on the chosen heading before the sword comes to rest.
        const u=ease(t,.026,.18)*ease(t,.955,.77);
        const switchFoot=ac.cut.twin?ease(t,.392,.46)*ease(t,.57,.47):0;
        c.face+=ac.cut.turn?(-.48+.33*switchFoot)*u:
          ac.cut.thrust?-.18*u:ac.cut.twin?-.24*sin(t*TAU)*u:-.17*u;
      }
      c.leanX=cos(tiltA)*k[2]; c.leanY=sin(tiltA)*k[2];
      c.drop=k[3]+r*2;
      c.arm=a+k[4]*RAD; c.reach=k[5]; c.handZ=k[6];
      c.sword=a+k[7]*RAD; c.pitch=k[8]*RAD;
      c.off=k[9]; c.shiftX=cos(a)*k[10]; c.shiftY=sin(a)*k[10];
      c.guard=1;
      c.grip=k[11]||0;
      c.feet=a+spin+(ac.cut.turn?0:k[0]*RAD*.29);
      c.stance=1-r*.75;
      release(c,ac.cut,formPhase(ac.cut,t),a);
      if(ac.contact)resistance(c,ac,p);
    } else if(ac.kind==='charge'){
      const load=ease(ac.t,.02,.8),hold=sin(p.clock*4)*.35;
      c.face=c.feet=a;c.hip=a+.24;c.chest=a+.29;
      c.leanX=-cos(a)*(2+4*load);c.leanY=-sin(a)*(2+4*load);
      c.guard=1;c.stance=.84;c.drop=7+5*load;
      c.arm=a+.21-.33*load;c.reach=20-5*load;c.handZ=5+25*load+hold;
      c.sword=a+.56-.32*load;c.pitch=.9+.78*load;c.grip=1;
    } else if(ac.kind==='herb'){
      const sip=ease(ac.t,.22,.62)*ease(ac.t,.95,.72);
      c.chest=a-.32;c.sword=a+1.08;c.pitch=-.32;c.arm=a+.88;
      c.handZ=-22;c.reach=19;c.nod=.28*sip;c.drop=3+2*sip;
      c.guard=.6;c.stance=.3;c.off=3;
    } else if(ac.kind==='guard'){
      // Fold the off elbow behind the guard. On a successful bind lead
      // with the shoulder and release the point across the incoming edge.
      const bind=ac.deflected==null?0:ease(ac.t-ac.deflected,0,.083);
      const hold=ease(t,1,.76);
      c.hip=a+.28*hold;c.chest=a+(.59-.95*bind)*hold;c.feet=c.face=a;
      c.guard=hold;c.stance=.86*hold;c.drop=7+3*hold;
      c.arm=a-.37+.69*bind;c.reach=24+8*bind;c.handZ=-12+7*bind;
      c.sword=a-1.22+1.76*bind;c.pitch=.87-.52*bind;
      c.off=12;c.runArm=0;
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
    carryStride(p,c,gait);
    c.guard=ready;c.natural=1-ready;
    c.feet=f;
    if(ready>0){
      c.drop=mix(c.drop,1.6+2.5*r,ready);
      c.chest=angleMix(c.chest,f-.33,ready);
      c.arm=angleMix(c.arm,f+.75,ready);
      c.sword=angleMix(c.sword,f+.49,ready);
      c.handZ=mix(c.handZ,-16,ready);c.reach=mix(c.reach,25,ready);
      c.off=mix(c.off,-16,ready);c.pitch=mix(c.pitch,.24,ready);
      c.runArm*=1-ready;
      if(p.weapon.art==='weight'){
        c.handZ-=ready*4;c.pitch-=ready*.31;c.drop+=ready*3.55;
        c.chest-=ready*.13;c.arm+=ready*.28;c.stance+=ready*.58;
      }else if(p.weapon.art==='speed'){
        c.pitch+=ready*.16;c.sword-=ready*.25;c.arm-=ready*.15;
      }
    }
  }
  // The grip stays at the same fraction of the arm through idle, gait
  // and evades. Attacks already use the angles from their release curve.
  if(ac?.kind!=='attack'){
    if(p.weapon.twoHanded&&!['guard','charge','herb'].includes(ac?.kind)){
      // Carry the weight in front of the hips. During an evade keep the
      // hilt in reach and the long edge close to the axis of the roll.
      const a=ac?.dir??f;
      c.arm=a+(ac?.kind==='roll'?.24:.36-.15*r);
      c.reach=ac?19:24+2.8*r+1.2*stride*r;
      c.handZ=ac?-13:-15+5*r+.85*breath+1.1*r*running;
      c.sword=a+(ac?1.41:.53+.48*r+.24*c.guard);
      c.pitch=ac?.kind==='roll'?.035:ac?.kind==='dash'?.6:
        -.26+breath*.023+.69*r+.15*c.guard+.04*r*stride;
      c.drop+=ac?2.6:mix(2.6,.62,c.natural);c.stance+=.25;
    }else if(p.weapon.dual&&!ac){
      c.sword+=.43*(1-r);c.pitch-=.21*(1-r);
    }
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
  if(p.weapon.twoHanded)q.grip=ac?.kind==='herb'?0:1;
  if(p.weapon.dual)q.grip=0;
  return q;
}
// The planted portion of each stride moves at minus the measured body speed.
// During recovery, lift the heel early and arc it under the hip into toe-off.
function foot(p,c,sign,gait,visibleStep=false) {
  const t=frac(p.phase+(sign<0?.5:0)), r=p.run;
  const brace=p.action?.kind==='attack'&&p.weapon.art==='flow'&&abs(c.side)>.57;
  const combatContact=brace?.38:.32,step=144*combatContact;
  const weight=c.natural,contact=mix(combatContact,gait.contact,weight);
  const f=norm(t,contact,1);
  const [along,height]=t<contact?[step*(.5-t/contact),0]:
    keyframe([[0,-step/2,0],[.17,-33,13],[.37,-24,25],[.63,5,18],[.85,27,10],[1,step/2,0]],f);
  // Step along the velocity, even if the toes are pointing the other way.
  // Stagger a sidestep so the passing foot travels behind its planted mate.
  const a=c.feet,side=abs(c.side),back=c.back;
  const split=sign*(16+c.stance*6);
  const stride=mix(144,p.strideLength||144,c.guard);
  // Root motion and the lock are world distances. Ankles are local to
  // drawHero's scaled rig, including the recovery into the next step.
  const swing=along*r*stride/(144*HERO_SCALE);
  // Widen the planted stance, but keep the measured forward stride and the
  // world-space foot lock at the original running speed.
  const widen=((11.5+3*c.stance)*(1-.31*r)+side*6+back*2.9)*LEG;
  const offsetF=(split*(1-r)+sign*(side*11+back*3.8))*LEG;
  const lift=r*height*(1-.48*back-.5*side)*UPPER_SCALE;
  let pos=local(a,offsetF,sign*widen,3.2+lift);
  pos[0]+=cos(p.moveA)*swing+c.shiftX*.49;
  pos[1]+=sin(p.moveA)*swing+c.shiftY*.49;
  if(weight>0){
    const sample=gaitFoot(p,c,gait,sign);
    pos=blend(pos,sample.point,weight);
    if(!visibleStep)c[sign<0?'toeL':'toeR']=sample.pitch*weight;
  }
  // When not running, release the front foot on the approach and
  // let the rear foot catch up during recovery. Spins pivot on alternate feet.
  const ac=p.action;
  if(ac?.kind==='attack'&&r<.92){
    const u=ac.t/ac.dur,standing=1-ease(r,.03,.92);
    // Existing support targets also set the hip ceiling, hence the height
    // of both blade sweeps. Keep those targets for contact. For visible
    // ankles, take the step during the stroke and taper it off at recovery.
    const push=ease(u,.04,.39)*(visibleStep?ease(u,ac.cut.chain,.64):ease(u,.64,ac.cut.chain));
    const lead=sign===1;
    const turn=ac.cut.turn,weight=standing*ease(u,0,.12)*(visibleStep?ease(u,1,.8):ease(u,.8,1));
    let lift=turn?sin(PI*clamp((u-(lead?.12:.43))/.39)):
      sin(PI*clamp((u-(lead?.045:.52))/(lead?.32:.31)));
    if(ac.cut.slot&&turn){
      // Phase the ankle to the *solved* pelvis, including any hit stop.
      // One sole brakes while its partner swings round. The cycle repeats
      // on every revolution, including the second arc of the paired cut.
      const angle=2*(a-ac.dir),pivot=.47*sign*sin(angle);
      const toe=visibleStep?clamp(sign*cos(angle)*1.16):clamp(.52+.57*sign*cos(angle));
      const grounded=local(a+pivot,offsetF*.76,sign*widen*.82,3.2);
      pos=blend(pos,grounded,weight);
      lift=toe*toe*(3-2*toe);
    }else if(ac.cut.slot){
      // Toe-off, flight and the rear foot catching up are aligned with
      // the root curve. The two short sabre steps exchange support feet.
      const arc=(from,to)=>sin(PI*clamp((u-from)/(to-from)));
      if(ac.cut.twin)lift=lead?1.47*arc(.048,.306)+.88*arc(.551,.791):
        .8*arc(.145,.373)+1.98*arc(.418,.69);
      else if(ac.cut.thrust)lift=lead?1.9*arc(.081,.48):2.21*arc(.246,.686);
      else if(ac.cut.breach)lift=lead?1.84*arc(.13,.484):1.17*arc(.351,.746);
      else if(ac.cut.shock)lift=lead?1.48*arc(.233,.548):.51*arc(.386,.578);
    }
    if(visibleStep){
      // A planted back foot supports the slam. The paired thrust changes
      // support in the unarmed hand-off between the two blade passes.
      const arc=(a,b)=>sin(PI*clamp((u-a)/(b-a)));
      if(ac.cut.shock)lift=lead?1.48*arc(.21,.54):.65*arc(.72,.92);
      else if(ac.cut.breach)lift=lead?1.84*arc(.12,.45):1.17*arc(.46,.76);
      else if(ac.cut.twin&&!turn)lift=lead?1.47*arc(.048,.34)+.88*arc(.695,.88):1.98*arc(.353,.682);
    }
    const heavy=p.weapon.art==='weight'&&ac.cut.drop;
    const reach=lead?6+clamp(ac.cut.advance/9,0,7)+5.4*c.open:-(2+clamp(ac.travel||0,0,heavy?16:10));
    if(heavy&&!lead&&!visibleStep)pos[2]+=standing*ease(u,.26,.45)*ease(u,.7,.54)*4.8;
    pos[2]+=weight*lift*(turn?13:lead?6:5)*UPPER_SCALE;
    let bias=turn?0:standing*push*reach;
    if(ac.cut.slot&&ac.cut.twin&&!turn){
      const second=ease(u,.343,.631)*ease(u,.934,.758);
      bias-=sign*24*second*standing;
    }
    if(ac.cut.shock)bias*=.55;
    pos[0]+=cos(a)*bias;pos[1]+=sin(a)*bias;
  }
  if(visibleStep)return pos; // read-only, never update a running foot lock twice
  if(c.dash>0)return blend(pos,local(a,(sign===1?23:-38)*LEG,sign*8*LEG,(sign===1?12:7)*LEG),c.dash);
  if(c.crouch>0)return blend(pos,local(a,(-8+sign*4)*LEG,sign*10*LEG,(13+sign*4)*LEG),c.crouch);
  // Hold the support ankle in world space while the root and chest rotate.
  const id=sign<0?'plantL':'plantR',foot=p[id];
  const moving=p.motion?.brake?0:mix(ease(r,.58,.87),gait.amount,weight);
  if(t<contact && moving>0){
    if(!foot||foot.t>t)p[id]={x:p.x+pos[0]*HERO_SCALE,y:p.y+pos[1]*HERO_SCALE,t,a:p.moveA};
    const lock=p[id],k=moving*ease(abs(wrap(p.moveA-lock.a)),1,.28);
    pos=blend(pos,[(lock.x-p.x)/HERO_SCALE,(lock.y-p.y)/HERO_SCALE,pos[2]],k);
    lock.t=t;
  }else if(foot&&f<.14&&t>=contact&&moving>0){
    pos=blend(pos,[(foot.x-p.x)/HERO_SCALE,(foot.y-p.y)/HERO_SCALE,pos[2]],moving*(1-ease(f,0,.14))*ease(abs(wrap(p.moveA-foot.a)),1,.28));
  }else p[id]=null;
  return pos;
}
function leg(p,c,hip,sign,target) {
  const joint=add(hip,local(c.hip,0,sign*4*LEG));
  const kneeA=c.feet+sin(c.hip-c.feet)*(.61-.44*p.run)+sign*(.09*c.back+.12*abs(c.side));
  const pole=local(kneeA,1,sign*mix(.36,.108,c.natural),-.15);
  const leg=twoBone(joint,target,pole,THIGH,SHIN);
  const flat=clamp(1-leg[2][2]*.044);
  const pitch=(sign<0?c.toeL:c.toeR)||0;
  const length=mix((6.5+flat*2)*UPPER_SCALE,9.75,c.natural);
  const toe=add(leg[2],local(kneeA+sign*.085,length*cos(pitch),
    sign*mix(1.6*UPPER_SCALE,.54,c.natural),-2-flat*.3+length*sin(pitch)));
  if(c.natural)toe[2]=Math.max(.85,toe[2]);
  leg.push(toe);
  return leg;
}
function arm(c,neck,sign,braced) {
  // On a long grip both shoulders follow the chest instead of protracting
  // the sword-side shoulder alone. The trailing wrist can then stay seated.
  // A two-handed downswing brings the shoulders in. Keep their span
  // relative to the unchanged hilt, even with longer arms.
  const span=mix((6.4+1.1*c.open)*UPPER_SCALE,6,braced?1:c.grip);
  const shoulder=add(neck,local(c.chest,0,sign*span,-1.8*UPPER_SCALE));
  if(sign>0&&!braced){
    shoulder[0]+=cos(c.arm)*c.open*3.4*UPPER_SCALE;
    shoulder[1]+=sin(c.arm)*c.open*3.4*UPPER_SCALE;
    shoulder[2]+=c.open*1.05*UPPER_SCALE;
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
    if(!braced&&(c.collar||c.clutch)){
      const tuck=c.collar||c.clutch;
      const grip=c.collar?local(c.face,5,-5-6*tuck,-1.5):local(c.chest,8,3,-20);
      target=blend(target,add(neck,grip),tuck);
      pole=blend(pole,local(c.chest,1,-14,-17),tuck);
    }
  }
  // A free arm also settles at rest. Blend out before a two-handed grip,
  // a costume gesture or the authored contact part of a sword action.
  const swing=braced?0:c.natural*(sign>0?c.runArm:1)*(1-Math.max(c.collar||0,c.clutch||0));
  if(swing>0){
    const {wrist,elbow}=armSwing(c,sign>0,UPPER,FORE);
    target=blend(target,add(shoulder,wrist),swing);
    pole=blend(unit(pole),unit(elbow),swing);
  }
  target=add(shoulder,armOffset(sub(target,shoulder)));
  // Give the pommel floor clearance in final rig units before solving IK.
  if(c.grip>0)target[2]=Math.max(target[2],5.2*c.grip);
  return armIK(shoulder,target,pole);
}
// The sabres have independent grips. Bring the guarding forearm in towards
// the ribs while the other sweeps through. The first diagonal of 双飞 comes
// from the left shoulder, the second from the right. Blend the arms on
// different schedules so the blades never teleport at a change of pass.
function pairPose(p,pose){
  const c=pose.c,ac=p.action,cut=ac?.cut,t=cut?clamp(ac.t/ac.dur):0;
  const cross=cut?.twin,reverse=cut?.id==='return';
  const driving=cross||reverse;
  const enter=driving?ease(t,0,.135):0;
  // An evade can cancel a slash on any legal frame. Carry the last wrist
  // weights through that blend instead of popping directly back to guard.
  const start=ease(p.transition,0,p.blendTime);
  const lead=c.pairLead=mix(p.from?.pairLead||0,enter*(cross?ease(t,.583,.411):ease(t,.94,.68)),start);
  const cover=c.pairCover=mix(p.from?.pairCover||0,enter*(cross?ease(t,.498,.30):ease(t,.95,.68)),start);
  const gait=sin(p.phase*TAU),run=c.runArm;
  const lateral=c.chest-.18*run;
  const chamber=cross?ease(t,.407,.605)*ease(t,1,.796):0;
  const bind=ac?.kind==='guard'?start*ease(ac.t/ac.dur,1,.76):0;
  // Extend only the resting blade. The left/right action windows and the
  // actual striking wrist retain their authored curves on both passes.
  const fan=c.fan||0,curl=c.curl||0;
  const carry=cross?ease(t,.54,.68)*ease(t,.94,.75):0;
  const guardYaw=lateral-.78*fan+.39*carry-1.08-.8*run-.14*gait*run-.28*c.crouch-.57*chamber+1.32*bind;
  const guardPitch=-.245+.76*fan+curl-.31*carry+.052*sin(p.clock*3.35)-.09*run+.17*c.crouch+.42*chamber+1.03*bind;
  const shoulder=add(pose.left[0],upper(local(c.arm,3.4*c.open*lead,0,1.05*c.open*lead)));
  const hold=local(lateral,13-21*run+3.5*run*gait-9*chamber+10*bind+7*carry,-14-5*run-7*fan,-21+4*run*gait+6*c.crouch+10*chamber+8*bind+13*fan-7*carry);
  const strike=local(c.arm,c.reach,0,c.handZ);
  const target=add(shoulder,armOffset(blend(hold,strike,lead)));
  const pole=local(lateral,-1,-1.34,-1.26);
  const travelling=c.natural*run;
  // Out of combat the second blade travels outside the far leg, with the
  // same counter-swing as the empty hand. Keep the guard and attack tracks.
  pose.left=armIK(shoulder,blend(target,pose.left[2],travelling),
    blend(pole,unit(sub(pose.left[1],shoulder)),travelling));
  if(cover>0){
    const right=pose.right;
    const guard=add(right[0],armOffset(local(c.chest,12,16,-16+3*cover)));
    pose.right=armIK(right[0],blend(right[2],guard,cover),local(c.chest,-1,1.2,-1.35));
  }
  return {
    left:leftCut(cut,t),
    yaw:mix(mix(guardYaw,c.face-2.58+.08*c.beat,travelling),c.sword,lead),
    pitch:mix(mix(guardPitch,-.29-.04*c.beat,travelling),c.pitch,lead),
    rightYaw:mix(c.sword,c.chest+1.37,cover),cover
  };
}
// Roll the tucked skeleton about its lateral axis. Lift the rotation centre
// only enough to clear the drawn head/shoulder/knee envelope.
function roll(pose,a,phi,q){
  const co=cos(phi),si=sin(phi),cx=cos(a),cy=sin(a);
  const pivot=[cx*5,cy*5,35*UPPER_SCALE];
  const groups=[pose.L,pose.R,pose.left,pose.right,[pose.hip,pose.neck,pose.head]];
  let lowest=Infinity;
  for(const group of groups){
    for(const pt of group){
      const x=pt[0]-pivot[0],y=pt[1]-pivot[1],z=pt[2]-pivot[2];
      const along=x*cx+y*cy;
      const delta=along*(co-1)+z*si;
      pt[0]+=delta*cx; pt[1]+=delta*cy;
      pt[2]=pivot[2]+z*co-along*si;
      lowest=Math.min(lowest,pt[2]-(pt===pose.head?HEAD:3));
    }
  }
  const adjust=q*(-lowest+2.6*sin(phi*.5));
  for(const group of groups)for(const pt of group)pt[2]+=adjust;
}
export function poseAt(p) {
  if(!p.silk&&p.motion)p.motion=null; // Fresh rig after rebirth.
  const gait=gaitFrame(p),c=controls(p,gait);
  const feet=[foot(p,c,-1,gait),foot(p,c,1,gait)];
  if(p.feet)for(let i=0;i<2;i++){
    const d=sub(feet[i],p.feet[i]),l=hypot(...d);
    const planted=i?p.plantR:p.plantL;
    const limit=Math.max(7.4,planted?(p.travel||0)/HERO_SCALE:0)/(p.substeps||1);
    if(l>limit){
      feet[i]=offset(p.feet[i],d,limit/l);
      // Plant where the ankle could actually land after the turn.
      if(planted&&(p.run>.87||c.natural>.5)){
        planted.x=p.x+feet[i][0]*HERO_SCALE;planted.y=p.y+feet[i][1]*HERO_SCALE;
      }
    }
  }
  p.feet=feet;
  let ankles=feet;
  if(p.action?.cut?.slot&&p.run<.58){
    const u=p.action.t/p.action.dur;
    const mixStep=ease(p.run,.58,.14)*ease(u,0,.12)*ease(u,1,.84);
    if(mixStep>0)ankles=feet.map((v,i)=>blend(v,foot(p,c,i?1:-1,gait,true),mixStep));
  }
  const pose=solve(p,c,feet,ankles),acting=actingControls(p,c);
  // Keep a single set of world-space foot locks. A cosmetic lean or wrist
  // turn must never change either the next combo or a live blade sample.
  if(acting)pose.display=solve(p,acting,feet,ankles);
  return pose;
}
function solve(p,c,feet,ankles){
  const hip=v3(c.shiftX,c.shiftY,3.2+(49-c.drop-3.2)*LEG);
  for(let i=0;i<2;i++){
    const base=add(hip,local(c.hip,0,(i===0?-4:4)*LEG)),goal=feet[i];
    const d=hypot(goal[0]-base[0],goal[1]-base[1]);
    // Leave a little flex at contact. The knee may extend almost fully at
    // passing without snapping through its pole or shortening either bone.
    const reach=mix(50.88*LEG,THIGH+SHIN-.56,c.natural);
    const cap=goal[2]+Math.sqrt(Math.max(1,reach*reach-d*d));
    hip[2]=Math.min(hip[2],cap);
  }
  const leanLen=Math.min(31,hypot(c.leanX,c.leanY)),spine=33-6*c.crouch;
  const neck=add(hip,upper(v3(c.leanX,c.leanY,Math.sqrt(Math.max(9,spine*spine-leanLen*leanLen)))));
  const nod=c.nod||0;
  const head=add(neck,local(c.face,2.75+10*c.crouch+4*nod,0,14.5-12.5*c.crouch-3.8*nod));
  const pose={hip,neck,head,c,L:leg(p,c,hip,-1,ankles[0]),R:leg(p,c,hip,1,ankles[1]),
    left:arm(c,neck,-1,p.weapon.twoHanded),right:arm(c,neck,1,p.weapon.twoHanded)};
  const drink=p.action?.kind==='herb';
  const pair=p.weapon.dual&&!drink?pairPose(p,pose):null;
  if(drink){
    const t=p.action.t,left=pose.left;
    const pull=ease(t,0,.2)*ease(t,.95,.78),sip=ease(t,.22,.62)*ease(t,.93,.73);
    const wrist=blend(add(hip,local(c.chest,7,-10,4)),add(neck,local(c.face,9,-3,7)),sip);
    pose.left=armIK(left[0],blend(left[2],wrist,pull),local(c.chest,3,-15,-17));
  }
  if(c.crouch>0)roll(pose,c.face,c.roll,c.crouch);
  let hand=pose.right[2];const w=p.weapon;
  // The lowest point of a descending sword must skim, not burrow into the
  // paper. Limit pitch before solving the blade, hilt and second hand.
  const limit=Math.asin(clamp((Math.min(2.3,hand[2])-hand[2])/(6.9+w.length),-1,0));
  // Finish a committed slam at the actual ground plane. A short blade or
  // a retreat raises the wrist, so a fixed world pitch would stop in air.
  if(p.action?.cut?.brace&&!p.action.shield){
    const action=p.action,at=action.t/action.dur;
    const t=formPhase(action.cut,at);
    c.pitch=mix(c.pitch,limit,ease(t,.544,.614)*ease(t,.789,.678));
  }
  c.pitch=Math.max(limit,c.pitch);
  let dir=pair?aim3(pair.rightYaw,Math.max(limit,mix(c.pitch,-.22,pair.cover))):aim3(c.sword,c.pitch);
  if(c.grip>0){
    const left=pose.left,gap=w.gripGap??Math.min(8.7,w.grip-8);
    // A delayed tip changes the second wrist's target. Draw the hilt into
    // the intersection of both reach spheres before solving the free arm.
    // The dominant elbow keeps its pole; neither arm is stretched.
    let lower=offset(hand,dir,-gap);
    if(c.grip>.8){
      const right=pose.right,pole=unit(sub(right[1],right[0]));
      // Lifting the edge off the floor changes the second grip's target.
      // Reproject until both reach spheres and the ground limit agree.
      for(let i=0;i<6;i++){
        const delta=sub(lower,left[0]),excess=hypot(...delta)-(ARM*HERO_ARM-.06);
        if(excess<=.0001)break;
        const target=offset(hand,unit(delta),-excess*ease(c.grip,.8,1));
        target[2]=Math.max(target[2],5.2*c.grip);
        pose.right=armIK(right[0],target,pole);
        hand=pose.right[2];
        c.pitch=Math.max(c.pitch,Math.asin(clamp((Math.min(2.3,hand[2])-hand[2])/(6.9+w.length),-1,0)));
        dir=aim3(c.sword,c.pitch);lower=offset(hand,dir,-gap);
        if(c.grip<1)break;
      }
    }
    const target=blend(left[2],lower,c.grip);
    const free=unit(sub(left[1],left[0]));
    const pole=blend(free,unit(local(c.chest,-.38,-1.27,-1.04)),ease(c.grip,0,.76));
    pose.left=armIK(left[0],target,pole);
  }
  pose.blade=mountSword(hand,dir,w,p.action?.cut?.thrust?1.58:1);
  if(pair){
    const wrist=pose.left[2];
    const floor=Math.asin(clamp((2.3-wrist[2])/(6.9+w.length),-1,1));
    pose.offBlade=mountSword(wrist,aim3(pair.yaw,Math.max(floor,pair.pitch)),w);
  }
  pose.edge=pair?.left?pose.offBlade:pose.blade;
  return pose;
}
export function changePose(p,time){
  p.from=p.pose?.c;
  p.unwrap={};
  p.transition=0;
  p.blendTime=time;
}
// A menu may change the blade while the world clock is stopped. Mount the
// new grip now, without advancing cloth, combat, or the active attack.
export function mountIdle(p){
  if(p.action)return;
  p.pose=poseAt(p);p.knot=p.offKnot=null;
  swordKnot(p,0,p.pose.blade,'knot');
  if(p.pose.offBlade)swordKnot(p,0,p.pose.offBlade,'offKnot');
}
// Verlet scarf in world space. A second shorter tail is derived from this line.
export function cloth(p,dt){
  const q=p.pose.display||p.pose;
  swordKnot(p,dt,q.blade,'knot');
  if(q.offBlade)swordKnot(p,dt,q.offBlade,'offKnot');
  else p.offKnot=null;
  if(q!==p.pose){
    // Keep rig inspection and paused equipment views self-contained too.
    for(const key of q.offBlade?['blade','offBlade']:['blade']){
      const delta=sub(p.pose[key].pommel,q[key].pommel);
      p.pose[key].knot=q[key].knot.map(pt=>add(pt,delta));
    }
  }
  const neck=q.neck, pin=[p.x+neck[0],p.y+neck[1],neck[2]+1];
  const a=q.c.face;
  if(!p.silk){
    p.silk=Array.from({length:13},(_,i)=>add(pin,local(a,-i*5,-i*.3,-i*.56)));
    p.oldSilk=p.silk.map(t=>t.slice());
  }
  const pts=p.silk;
  pts[0]=pin;
  const pull=q.c.collar||0;
  const action=p.action,cut=action?.cut;
  const u=cut?.slot?clamp(action.t/action.dur):0;
  const rush=cut?.slot==='q'?ease(u,.09,.31)*ease(u,.81,.53):0;
  const spin=cut?.slot&&cut.turn?ease(u,.09,.26)*ease(u,.95,.73):0;
  const fast=clamp(hypot(p.vx,p.vy)/330+rush*.74);
  // Damp vertical recoil at speed so the scarf streams behind the neck
  // instead of folding over itself on each landing.
  const running=action?0:q.c.natural*ease(fast,.64,1);
  for(let i=1;i<pts.length;i++){
    const cur=pts[i],old=p.oldSilk[i],f=i/12;
    const damp=p.action?.kind==='dash'?.74:.893;
    const vx=(cur[0]-old[0])*damp,vy=(cur[1]-old[1])*damp,vz=(cur[2]-old[2])*(damp-.16*running);
    p.oldSilk[i]=cur;
    const flutter=sin(p.clock*(6+fast*8)-i*.49);
    const lift=-265+fast*328+570*flutter+(pin[2]-cur[2])*35+spin*f*639;
    const flow=-420+210*flutter,drag=1090*(1-f*.47)*(1-fast);
    const chase=action?.kind==='dash'?4770:rush*2390+running*1250;
    // The free end lags behind a turn; the sewn knot stays on the neck.
    const curl=spin*f*2470;
    const yaw=a+.54+f*.7;
    pts[i]=[cur[0]+vx+(flow-(drag+chase)*cos(a)-4*p.vx-curl*cos(yaw))*dt*dt,cur[1]+vy+
       (295*sin(i*.36-p.clock*4)-(drag+chase)*sin(a)-4*p.vy-curl*sin(yaw))*dt*dt,Math.max(3,cur[2]+vz+lift*dt*dt)];
  }
  if(pull){
    // Catch the scarf close to its knot. Release before the elbow drops.
    const hand=q.left[2],grip=[p.x+hand[0],p.y+hand[1],hand[2]];
    pts[2]=blend(pts[2],grip,pull*.61);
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

// Two links hung from the real pommel. Their projected motion trails the
// moving grip and swings past it when a heavy stroke stops. Keep the knot
// in world space so strafing and a reversal give distinct secondary motion.
function swordKnot(p,dt,b,key){
  const k=b.pommel;
  const anchor=[p.x+k[0],p.y+k[1],k[2]];
  let chain=p[key];
  if(!chain||!p.silk||p.knotBlade!==p.weapon||hypot(...sub(chain[0].pt,anchor))>95){
    p.knotBlade=p.weapon;
    chain=p[key]=[7,17].map(d=>{
      const pt=add(anchor,[-d*.21,0,-d]);return {pt,prev:pt.slice()};
    });
  }
  let root=anchor;
  for(const [j,link] of chain.entries()){
    const vel=mul(sub(link.pt,link.prev),.844);
    const expected=add(add(link.pt,vel),[-142*dt*dt,88*sin(p.clock*4)*dt*dt,-1630*dt*dt]);
    const d=sub(expected,root);
    link.prev=link.pt;
    link.pt=offset(root,hypot(...d)>.00001?unit(d):[0,0,-1],j?10.7:7.2);
    root=link.pt;
  }
  b.knot=chain.map(({pt})=>[pt[0]-p.x,pt[1]-p.y,pt[2]]);
}
