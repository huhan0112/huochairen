import {RAD,PI,STEP,clamp,cos,sin,sub,add,unit,offset,blend,local,aim3,
  keyframe,mix,ease,twoBone,hypot,wrap} from '../../math.js';
import {UPPER,FORE} from '../../release.js';
import {body,weapon,lead,rear,duration} from './score.js';
export const LENGTH=188,frames=Math.round(duration/STEP);
const {max,min,sqrt}=Math;
const length=v=>hypot(...v);
// Ease into a reach limit. A hard min makes a nearly straight knee pop.
function softLimit(a,b,w){
  return min(a,b)-max(0,w-Math.abs(a-b))**2/(4*w);
}
function cap(p,q,d){
  const v=sub(q,p),n=length(v);
  return n<d-2?q:offset(p,unit(v),softLimit(n,d,2));
}
const bootAngle=Math.atan2(2.28,8.4),bootLength=hypot(2.28,8.4);
function ankle(track,t,sign){
  let current=track[0],next=null;
  for(let i=1;i<track.length;i++){
    if(t<track[i][1]){next=track[i];break}
    current=track[i];
  }
  const up=next?next[0]:Infinity,down=next?next[1]:Infinity;
  const u=t>up?(t-up)/(down-up):0,flight=sin(u*PI)**1.52;
  const f=ease(u,.015,.99),turn=ease(u,.02,.88);
  // Roll over the planted toe before taking off. Open the foot in the air
  // and tip the toes up slightly on approach, so contact is never a slide.
  const load=min(.128,up-current[1]);
  const push=next?(next[2]>current[2]?.47:.29)*(load/.128)*ease(t,up-load,up)*ease(u,.61,0):0;
  const angle=mix(current[4],(next||current)[4],turn)*RAD;
  const roll=push-.35*flight*ease(u,.33,.72),pitch=bootAngle+roll;
  const toe=local(angle,bootLength*cos(pitch),sign*.95,-bootLength*sin(pitch));
  const offsetHeel=local(angle,8.4-bootLength*cos(bootAngle+push),0,bootLength*sin(bootAngle+push)-2.28);
  const to=next||current;
  const pos=add(offsetHeel,[mix(current[2],to[2],f),mix(current[3],to[3],f)+to[6]*flight,3.2+to[5]*flight]);
  return {pos,angle,roll,toe,sign,planted:t<=up};
}
function leg(hip,h,foot,sign){
  const base=add(hip,local(h,0,4*sign));
  const yaw=h+wrap(foot.angle-h)*.53;
  const pole=local(yaw,1,sign*.38,-.15);
  const bones=twoBone(base,foot.pos,pole,25,26);
  bones.push(add(bones[2],foot.toe));return bones;
}
export function pose(t){
  const [x,y,z,hipDeg,lean,side,chestDeg,look,nod]=keyframe(body,t);
  const [ax,ay,az,yaw,pitch,gap,tail]=keyframe(weapon,t);
  const h=hipDeg*RAD,turn=chestDeg*RAD,f=look*RAD;
  const feet=[ankle(lead,t,-1),ankle(rear,t,1)];
  const hip=[x,y,z];
  // Keep the toes fixed, sink the pelvis instead of extending the tibia.
  for(const foot of feet){
    const base=add(hip,local(h,0,foot.sign*4));
    const d=hypot(base[0]-foot.pos[0],base[1]-foot.pos[1]);
    hip[2]=softLimit(hip[2],foot.pos[2]+sqrt(max(1,50.65**2-d*d)),4.65);
  }
  const neck=add(hip,[lean,side,sqrt(33*33-lean*lean-side*side)]);
  const head=add(neck,local(f,3.5+nod*.98,0,16-nod*.68));
  const L=leg(hip,h,feet[0],-1),R=leg(hip,h,feet[1],1);
  const axis=aim3(yaw*RAD,pitch*RAD);
  // The guide hand stays on the wood. The rear hand feeds it through
  // the leading palm on a thrust. Both wrists constrain the same shaft.
  const A=add(neck,local(turn,0,-6,-1.8)),B=add(neck,local(turn,0,6,-1.8));
  let palm=[x+ax,y+ay,neck[2]+az];
  for(let i=0;i<4;i++){
    palm=cap(A,palm,42.35);
    palm=cap(offset(B,axis,gap),palm,42.2);
  }
  const back=offset(palm,axis,-gap);
  const left=twoBone(A,palm,local(mix(turn,h,.35),.16,-1,-.82),UPPER,FORE);
  const right=twoBone(B,back,local(h,.21,1,-.28),UPPER,FORE);
  const butt=offset(back,axis,-tail),tip=offset(butt,axis,LENGTH);
  const ferrule=offset(tip,axis,-25);
  const helm=add(head,local(f,-4,0,17));
  const pin=add(neck,local(turn,-6,0,3));
  const c={hip:h,chest:turn,face:f,roll:0};
  return {t,hip,neck,head,L,R,left,right,axis,tip,butt,ferrule,helm,pin,c,feet,gap,tail};
}
// Verlet ribbons are integrated once per simulation tick. Scrubbing uses
// the baked samples in either direction, with the same lag at every FPS.
function stream(n,segment,kind){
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
export function bake(){
  const plume=stream(17,3.15,'plume');
  const flag=stream(21,4.4,'flag');
  const tuft=stream(11,2.6,'tuft');
  const samples=[];
  for(let j=-210;j<frames;j++){
    const t=j*STEP,q=pose(max(0,t));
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
