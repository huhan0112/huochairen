import {RAD,PI,STEP,clamp,cos,sin,sub,add,unit,offset,blend,local,aim3,
  keyframe,mix,ease,twoBone,hypot,wrap} from '../../math.js';
import {UPPER,FORE} from '../../release.js';
import {body,weapon,lead,rear,leadRoll,rearRoll,duration} from './score.js';
import {LEG,UPPER_SCALE,HEAD,THIGH,SHIN} from '../../proportions.js';

// Retarget the approved joint angles rather than stretching the drawing.
// Scale leg space about the floor, and upper-body space about the pelvis.
export {LEG,UPPER_SCALE,HEAD};
export const LENGTH=188*UPPER_SCALE,frames=Math.round(duration/STEP);
const legPoint=([x,y,z])=>[x*LEG,y*LEG,.92+(z-.92)*LEG];
const upper=([x,y,z])=>[x*UPPER_SCALE,y*UPPER_SCALE,z*UPPER_SCALE];
const {max,min,sqrt}=Math;
const length=v=>hypot(...v);
// Ease into a reach limit. A hard min makes a nearly straight knee pop.
function softLimit(a,b,w){
  return min(a,b)-max(0,w-Math.abs(a-b))**2/(4*w);
}
function cap(p,q,d){
  const v=sub(q,p),n=length(v);
  return n<d-2*UPPER_SCALE?q:offset(p,unit(v),softLimit(n,d,2*UPPER_SCALE));
}
const bootAngle=Math.atan2(2.28,8.4),bootLength=hypot(2.28,8.4);
function ankle(flights,rollTrack,t,sign){
  let path=flights[0];
  for(const arc of flights){
    if(t<arc[0][0])break;
    path=arc;
  }
  // Clamping outside each flight holds the toe, including through a
  // planted turn. The heel inherits neither the hip's translation nor yaw.
  const [x,y,lift]=keyframe(path,t);
  const [yaw,heel]=keyframe(rollTrack,t);
  const angle=yaw*RAD,roll=heel*RAD,pitch=bootAngle+roll;
  const toe=local(angle,LEG*bootLength*cos(pitch),sign*.95*LEG,-LEG*bootLength*sin(pitch));
  const pos=sub(legPoint([x,y,lift+.92]),toe);
  return {pos,angle,roll,toe,sign,planted:t<=path[0][0]||t>=path[path.length-1][0]};
}
function leg(hip,h,foot,sign){
  const base=add(hip,local(h,0,4*sign*LEG));
  const yaw=h+wrap(foot.angle-h)*.53;
  const pole=local(yaw,1,sign*.38,-.15);
  const bones=twoBone(base,foot.pos,pole,THIGH,SHIN);
  bones.push(add(bones[2],foot.toe));return bones;
}
export const toeTracks=t=>[ankle(lead,leadRoll,t,-1),ankle(rear,rearRoll,t,1)];
export function pose(t){
  return solvePose(t,keyframe(body,t),keyframe(weapon,t),toeTracks(t));
}
// The live encounter supplies a travelling pelvis, planted feet and the same
// hand constraints as the authored take. Never blend solved joint positions.
export function solvePose(t,bodyFrame,weaponFrame,feet){
  const [x,y,z,hipDeg,lean,side,chestDeg,look,nod]=bodyFrame;
  const [ax,ay,az,yaw,pitch,spread,end]=weaponFrame;
  const gap=spread*UPPER_SCALE,tail=end*UPPER_SCALE;
  const h=hipDeg*RAD,turn=chestDeg*RAD,f=look*RAD;
  const hip=legPoint([x,y,z]);
  // Keep the toes fixed, sink the pelvis instead of extending the tibia.
  for(const foot of feet){
    const base=add(hip,local(h,0,foot.sign*4*LEG));
    const d=hypot(base[0]-foot.pos[0],base[1]-foot.pos[1]);
    hip[2]=softLimit(hip[2],foot.pos[2]+sqrt(max(1,(50.65*LEG)**2-d*d)),4.65*LEG);
  }
  const neck=add(hip,upper([lean,side,sqrt(33*33-lean*lean-side*side)]));
  const head=add(neck,local(f,2.75+nod*.95,0,14.5-nod*.6));
  const L=leg(hip,h,feet[0],-1),R=leg(hip,h,feet[1],1);
  const axis=aim3(yaw*RAD,pitch*RAD);
  // The guide hand stays on the wood. The rear hand feeds it through
  // the leading palm on a thrust. Both wrists constrain the same shaft.
  const A=add(neck,upper(local(turn,0,-6,-1.8))),B=add(neck,upper(local(turn,0,6,-1.8)));
  let palm=add([hip[0],hip[1],neck[2]],upper([ax,ay,az]));
  for(let i=0;i<4;i++){
    palm=cap(A,palm,42.35*UPPER_SCALE);
    palm=cap(offset(B,axis,gap),palm,42.2*UPPER_SCALE);
  }
  const back=offset(palm,axis,-gap);
  const left=twoBone(A,palm,local(mix(turn,h,.35),.16,-1,-.82),UPPER*UPPER_SCALE,FORE*UPPER_SCALE);
  const right=twoBone(B,back,local(h,.21,1,-.28),UPPER*UPPER_SCALE,FORE*UPPER_SCALE);
  const butt=offset(back,axis,-tail),tip=offset(butt,axis,LENGTH);
  const ferrule=offset(tip,axis,-30);
  const helm=add(head,local(f,-.75,0,19.8));
  const pin=add(neck,local(turn,-5,0,1.4));
  const c={hip:h,chest:turn,face:f,roll:0};
  return {t,hip,neck,head,L,R,left,right,axis,tip,butt,ferrule,helm,pin,c,feet,gap,tail};
}
// Verlet ribbons are integrated once per simulation tick. Scrubbing uses
// the baked samples in either direction, with the same lag at every FPS.
export function stream(n,segment,kind){
  const isFlag=kind==='flag',isPlume=kind==='plume';
  const damping=isFlag?.89:isPlume?.883:.84;
  let p,old;
  return (root,clock,yaw)=>{
    if(!p){
      p=Array.from({length:n},(_,i)=>add(root,[-i*segment,0,isPlume?i*.18:-i*.55]));
      old=p.slice();
    }
    // Same damped Verlet step as the hero's scarf. The plume has a bent
    // quill, the heavy flag hangs below the shoulder, the silk tuft is loose.
    const delta=sub(root,p[0]),rush=clamp(delta[0]/2.15);
    const next=[root];
    for(let j=1;j<n;j++){
      const q=offset(p[j],sub(p[j],old[j]),damping),k=j/(n-1);
      const wave=clock*(isFlag?6:8)-6.8*k,flutter=sin(wave);
      const wind=isFlag?1230:isPlume?1260:490;
      const lift=isFlag?-1140+760*flutter+1520*rush:
        isPlume?-180+625*flutter+3310*(1-k)**5+360*rush:-1160+120*flutter;
      const swing=sin(yaw),pull=isFlag?29:isPlume?56:25;
      q[0]+=STEP**2*(-wind*(1-.18*flutter)-rush*980-350*cos(yaw));
      q[1]+=STEP**2*(310*sin(wave*.8)-wind*swing*.36+(root[1]-q[1])*23);
      q[2]=max(2,q[2]+STEP**2*(lift+(root[2]-q[2])*pull));
      // The sewn or wired part follows the pin. Air resistance reduces
      // this influence continuously along the unsupported end.
      const follow=(isFlag?.076:isPlume?.166:.2)*(1-k*.74);
      for(let d=0;d<3;d++)q[d]+=follow*(delta[d]-(p[j][d]-old[j][d]));
      next.push(q);
    }
    old=p;p=next;
    for(let iter=0;iter<6;iter++){
      for(let j=1;j<n;j++){
        const target=offset(p[j-1],unit(sub(p[j],p[j-1])),segment);
        if(j===1||iter===5)p[j]=target;
        else {
          const delta=sub(target,p[j]);p[j]=offset(p[j],delta,.5);p[j-1]=offset(p[j-1],delta,-.5);
        }
      }
    }
    return p;
  };
}
export function bake(sample=pose){
  const plume=stream(21,3.7,'plume');
  const flag=stream(25,5.05,'flag');
  const tuft=stream(14,2.85,'tuft');
  const samples=[];
  for(let j=-210;j<frames;j++){
    const t=j*STEP,q=sample(max(0,t));
    const silk=flag(q.pin,t,q.c.chest),hair=plume(q.helm,t,q.c.face),fringe=tuft(q.ferrule,t,q.c.face);
    if(j>=0)samples.push({...q,silk,hair,fringe});
  }
  // Resolve the last quiet half-beat onto the already settled first pose.
  const first=samples[0];
  for(const q of samples.slice(-62)){
    const k=ease(q.t,duration-.5,duration);
    for(const key of ['hair','silk','fringe']){
      const shift=sub(q[key][0],first[key][0]);
      q[key]=q[key].map((v,j)=>blend(v,add(first[key][j],shift),k));
    }
  }
  return samples;
}

// A separate display stance for comparing costume proportions with the
// entrance art. It does not add a pause, a sixth step or a hit to the take.
export function portrait(t){
  const phase=t*PI*2/duration,breath=sin(phase*2)*.84;
  const h=46*RAD,turn=85*RAD,f=12*RAD;
  const hip=[0,0,39.5+breath],lean=5+breath*.45;
  const neck=add(hip,[lean,0,sqrt((33*UPPER_SCALE)**2-lean**2)]);
  const head=add(neck,local(f,2.88,0,14.5+breath*.15));
  const foot=(x,y,angle)=>({pos:[x,y,3.9],angle,toe:local(angle,11.3,0,-2.98)});
  const L=leg(hip,h,foot(51,-4,-.1),-1),R=leg(hip,h,foot(-62.2,4,PI-.2),1);
  const A=add(neck,upper(local(turn,0,-6,-1.8))),B=add(neck,upper(local(turn,0,6,-1.8)));
  const axis=aim3(-.01,-.035+.009*sin(phase*2-.4));
  const palm=offset(A,axis,48.37),back=offset(palm,axis,-110.21);
  const left=twoBone(A,palm,[0,-1,-.37],UPPER*UPPER_SCALE,FORE*UPPER_SCALE);
  const right=twoBone(B,back,[0,1,-.27],UPPER*UPPER_SCALE,FORE*UPPER_SCALE);
  const butt=offset(back,axis,-8),tip=offset(butt,axis,LENGTH);
  return {t,displayStance:true,hip,neck,head,L,R,left,right,butt,tip,ferrule:offset(tip,axis,-30),
    pin:add(neck,local(turn,-5,0,1.4)),helm:add(head,local(f,-.75,0,19.8)),
    c:{hip:h,chest:turn,face:f,roll:0}};
}
