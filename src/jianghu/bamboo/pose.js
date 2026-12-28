import {RAD,PI,local,twoBone,aim3,add,sub,offset,keyframe,ease,mix,clamp} from '../../math.js';
import {THIGH,SHIN,UPPER_SCALE} from '../../proportions.js';
import {UPPER,FORE} from '../../release.js';
import {footTrack} from '../../locomotion.js';

// Each beat is sampled on the combat clock. 0..1 load, 1..2 release,
// 2..3 settle. The draw-back into a second thrust never returns to idle.
// hip forward/rise, spine lean, hip/chest yaw, wrist forward/rise, blade
// pitch, free hand forward/rise, gaze dip. All distances are rig-local.
const ready=[0,61,5,23,34,24,-26,-27,-18,-29,0];
const coil=[-8,48,7,39,59,13,-11,2,-33,-12,1.8];
const extend=[25,42,20,7,17,47,-6,1,-45,-6,2.5];
const gather=[9,49,9,32,50,20,-9,2,-29,-18,1.5];
const load=[[0,...ready],[.27,-2,58,4,31,43,19,-23,-18,-22,-26,.7],
  [.67,-9,51,4,44,63,11,-15,-2,-30,-16,1.6],[.89,...coil],
  [1,-5,46,9,31,52,15,-10,1,-35,-11,2]];
const attack=[[1,...load[load.length-1].slice(1)],[1.29,7,43,14,15,37,23,-9,0,-39,-8,2.2],
  [1.72,...extend],[2,24,42,19,9,18,46,-7,-1,-44,-7,2.35]];
const settle=[[2,...attack[attack.length-1].slice(1)],[2.23,23,42,18,10,21,44,-9,-3,-42,-8,2.2],
  [2.47,11,47,11,25,34,31,-13,-8,-33,-13,1.6],[2.8,0,58,5,27,38,22,-21,-22,-19,-26,.6],[3,...ready]];
const drawBack=[[2,...settle[0].slice(1)],[2.36,21,43,16,16,23,41,-8,-1,-41,-8,2],[3,...gather]];
const counter=[[0,...gather],[.55,4,47,7,43,66,10,-8,4,-29,-12,1.9],
  [.86,4,46,8,37,58,12,-11,2,-34,-10,2],[1,6,45,10,29,49,15,-12,1,-36,-10,2.3],
  [1.29,15,43,16,13,30,28,-14,-2,-40,-5,2.5],
  [1.71,27,40,22,6,12,47,-12,-3,-45,1,3],[2,...settle[0].slice(1)]];
const feint=[[0,...ready],[.44,0,61,5,23,34,26,-16,8,-18,-29,.3],
  [.62,0,61,5,23,34,26,-16,7,-18,-29,.3],[1,...ready]];
const stagger=[[0,...settle[0].slice(1)],[.22,8,47,-1,19,36,27,8,49,-39,-17,-1],
  [.5,-6,50,-6,34,54,16,-8,31,-29,-26,-1],[.8,-4,56,2,28,41,21,-22,-12,-23,-25,0],[1,...ready]];
export const BLADE=61;

function anchors(beat,move,parried){
  const returning=move==='reply',joining=move==='first'&&!parried;
  // The rear toe remains pinned. Lift the heel on the drive, and retract
  // the front foot only after the pelvis has yielded to the rear leg.
  const up=returning?1:ease(beat,.84,1.61);
  const home=joining?0:parried?ease(beat,2.24,2.65):ease(beat,2.43,2.84);
  const shift=up*(1-home);
  const lift=8*Math.sin(PI*shift),heel=ease(beat,.86,1.58)*(1-ease(beat,2.1,2.54));
  return [[mix(26,67,shift),-10,1+lift],[ -16,12,1],heel];
}

export function bambooPose({move='straight',stage='idle',u=0,a=PI,clock=0,walk=null,travel=null}={}){
  u=clamp(u);
  const parried=stage==='parried',fake=stage==='fake',idle=stage==='idle';
  const beat=fake||idle?0:stage==='wind'?u:stage==='rush'?1+u:2+u;
  const track=parried?stagger:fake?feint:idle?load:beat>2?move==='first'?drawBack:settle:
    move==='reply'?counter:beat>1?attack:load;
  let [x,z,lean,hipYaw,chestYaw,reach,high,pitch,back,offZ,nod]=keyframe(track,parried||fake?u:beat);
  const stride=idle&&walk?walk.amount:0;
  if(idle){
    z+=Math.sin(clock*3.7)*.83-stride*(3+Math.cos((walk?.phase||0)*4*PI)*1.7);
    lean+=stride*5;pitch+=Math.sin(clock*3.7-.5)*1.2;
  }
  const h=a+hipYaw*RAD,chest=a+chestYaw*RAD;
  const [lead,rear,heel]=anchors(beat,move,parried);
  if(travel){
    // During a committed dash the rear foot pushes against the room, not
    // the moving root. Gather it only after toe-off. The front stays lifted
    // until the actual (possibly wall-clipped) end of the travelling step.
    const {done,left}=travel;
    rear[0]-=Math.min(15,done)*(1-ease(u,.25,.88));
    rear[2]+=9*Math.sin(PI*ease(u,.13,.98))*ease(done,0,12);
    lead[0]+=Math.min(12,left)*ease(u,.58,.83);
    lead[2]+=6*Math.sin(PI*ease(u,.51,1))*ease(left,0,6);
  }
  const hip=local(a,x,0,z);
  const feet=[lead,rear].map(([fx,fy,fz],i)=>{
    const side=i?1:-1,ang=a+(i?35-heel*18:-4)*RAD;
    let toe=local(a,fx,fy,fz);
    if(stride){
      const f=footTrack(walk,side),d=f.along*walk.span*121;
      const q=local(a,7,side*8,1+Math.max(0,f.lift)*121);
      toe=toe.map((v,j)=>mix(v,q[j]+[walk.dx*d,walk.dy*d,0][j],stride));
    }
    const base=add(hip,local(h,0,side*5.15)),roll=i?heel*.36:0;
    const ankle=sub(toe,local(ang,10*Math.cos(roll),0,-3-10*Math.sin(roll)));
    const d=Math.hypot(base[0]-ankle[0],base[1]-ankle[1]);
    hip[2]=Math.min(hip[2],ankle[2]+Math.sqrt(Math.max(1,(THIGH+SHIN-.5)**2-d*d)));
    return {toe,ankle,ang,side};
  });
  const [L,R]=feet.map(({toe,ankle,ang,side})=>{
    const base=add(hip,local(h,0,side*5.15));
    return [...twoBone(base,ankle,local(ang,1,side*.39,-.15),THIGH,SHIN),toe];
  });
  const neck=add(hip,local(a,lean,0,Math.sqrt((33*UPPER_SCALE)**2-lean**2)));
  const head=add(neck,local(a,2.8+nod,0,14.5-nod*.7));
  const arm=(side,f,rise)=>{
    const root=add(neck,local(chest,0,side*6.8,-2.1));
    return twoBone(root,add(root,local(a,f,side*3,rise)),local(a,-.28,side*.59,-1),UPPER*UPPER_SCALE,FORE*UPPER_SCALE);
  };
  const right=arm(-1,reach,high),left=arm(1,back,offZ);
  const hand=right[2],axis=aim3(a-.09*(move==='reply'?0:1-ease(beat,.12,.83))-.09*(move==='first'?0:ease(beat,2.4,3)),pitch*RAD);
  const guard=offset(hand,axis,7),pommel=offset(hand,axis,-10),tip=offset(guard,axis,BLADE);
  const drive=ease(beat,1,1.75)*(1-ease(beat,2.12,2.72));
  return {hip,neck,head,L,R,left,right,hand,guard,pommel,tip,angle:a,clock,nod,drive,
    flow:drive+stride*.62,beat,stage,move};
}
