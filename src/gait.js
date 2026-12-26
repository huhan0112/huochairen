import {HERO_SCALE,TAU,cos,sin,frac,mix,ease,keyframe,local,add,blend,hypot} from './math.js';
import {HERO_LEG as LEG,HERO_THIGH as THIGH,HERO_SHIN as SHIN} from './proportions.js';

// One cycle covers two steps. Lengths are ground distances, not model units.
// Short steps at low speed, then a longer flight as the pace picks up.
export function strideSpan(speed){
  return 40+48*ease(speed,0,130)+70*ease(speed,125,329);
}
const walk=[
  // swing progress, fore/aft in units of contact travel, heel lift, toe pitch
  [0,-.52,6.5,-.84],[.14,-.54,11,-1.04],[.37,-.27,12,-.7],
  [.60,.16,6.6,-.17],[.81,.46,3.5,.14],[.94,.504,1.3,.21],[1,.48,0,.19]
];
// The heel folds under the seat, then the knee leads the shin. Reach
// forward in flight and sweep back before landing close to the body.
const run=[
  [0,-.66,22,-1.16],[.11,-.73,34,-1.25],[.25,-.59,41,-1.21],
  [.37,-.38,42,-1.12],[.50,-.05,36,-.96],[.62,.20,31,-.62],
  [.735,.44,23,-.32],[.81,.50,16,-.16],[.90,.46,8.5,.01],
  [.966,.393,2.8,.04],[1,.34,0,.02]
];

// Shared timing for the two feet, pelvis and opposite shoulder. The stride
// clock advances with actual movement, so pushing into a wall cannot march.
export function gaitFrame(p){
  const span=p.strideLength||144;
  const amount=ease(p.run,.012,.31);
  const fast=ease(span,88,154);
  const contact=mix(.575,.32,fast);
  const phase=frac(p.phase),support=frac(phase*2)*.5;
  const weight=cos(TAU*(phase-.14)),swing=cos(TAU*(phase+.044+.055*fast));
  // Slow travel passes over a straight leg. At speed the knee yields on
  // loading and the hips rise through push-off. The reach cap in solve()
  // supplies the exact height on the split step and during direction changes.
  const length=THIGH+SHIN;
  const rest=length-1.87+.16*sin(p.clock*3.35);
  const pass=length-mix(.88+1.1*cos(2*TAU*support),
    3.25+5.4*cos(2*TAU*(support-.109)),fast);
  const rise=mix(rest,pass,amount);
  return {span,amount,fast,contact,weight,swing,drop:45.8-rise/LEG};
}

// All grounded characters use the same normalised heel and toe tracks.
// Their own skeletons supply the leg length, contact distance and facing.
export function strideSample(t,fast,contact=mix(.575,.32,fast)){
  const u=t/contact,front=mix(.48,.34,fast);
  let x,lift,pitch;
  if(t<contact){
    // Roll off the toe before the foot starts to travel forward. Its
    // horizontal lock lasts through extension, even after leaving ground.
    const push=ease(u,mix(.72,.50,fast),1);
    x=front-u;
    lift=mix(6.5,22,fast)*push;
    pitch=mix(.19,.02,fast)*(1-ease(u,0,.2))-mix(.84,1.16,fast)*push;
  }else{
    const f=(t-contact)/(1-contact);
    const slow=keyframe(walk,f),quick=keyframe(run,f);
    x=mix(slow[0],quick[0],fast);
    lift=mix(slow[1],quick[1],fast);
    pitch=mix(slow[2],quick[2],fast);
  }
  return {x,lift,pitch};
}

export function gaitFoot(p,c,g,sign){
  const t=frac(p.phase+(sign<0?.5:0)),{fast,contact,amount}=g;
  const {x,lift,pitch}=strideSample(t,fast,contact);
  const along=x*contact*g.span/HERO_SCALE;
  // The resting feet land under their respective hips. Keep separate
  // tracks through the passing pose instead of crossing the ankles.
  const m=p.motion,stance=sign*10.4*(m?.restSide||1);
  if(m?.brake&&m.stop<.31){
    // The swing foot comes under the body first. The support foot stays
    // on the paper until the other one can take the weight.
    const leg=m.brake[sign<0?0:1],delay=leg.support?.118:0;
    const u=ease(m.stop,delay,delay+.19);
    const from=[(leg.x-p.x)/HERO_SCALE,(leg.y-p.y)/HERO_SCALE,leg.z];
    const to=local(c.feet,stance,sign*9.6,3.2);
    const point=blend(from,to,u);
    point[2]+=sin(Math.PI*u)*Math.min(7,hypot(from[0]-to[0],from[1]-to[1])*.21);
    return {point,pitch:leg.pitch*(1-u)-.26*sin(Math.PI*u)};
  }
  const point=local(c.feet,stance*(1-amount),sign*mix(9.6,7.1,amount),3.2+lift*amount);
  point[0]+=cos(p.moveA)*along*amount;point[1]+=sin(p.moveA)*along*amount;
  return {point,pitch:pitch*amount};
}

// Keep the shoulder and the leg on the same side in counterphase. A heavy
// sword retains both authored grips; its weight only shortens the arm swing.
export function carryStride(p,c,g){
  const {amount,fast,swing,weight}=g;
  const a=p.a,k=amount,s=swing*k;
  const load=cos(2*TAU*(p.phase-.13));
  const lean=mix(2.8,5.7+(12.3+.76*load)*fast,k),shift=k*weight*mix(2.8,1.56,fast);
  c.hip=a-(.125+.065*fast)*s;
  c.chest=a-.22*(1-k)+(.135+.215*fast)*s;
  c.leanX=cos(a)*lean+sin(a)*shift*.51;c.leanY=sin(a)*lean-cos(a)*shift*.51;
  c.shiftX=-sin(a)*shift;c.shiftY=cos(a)*shift;c.drop=g.drop;
  if(p.weapon.twoHanded)return;
  // Let the grip settle into the trailing carry rather than whipping the
  // point through a half-turn as soon as the first foot moves.
  const carry=p.motion?.carry??k;
  c.runArm=carry;
  c.arm=a+mix(.45,2.6-.19*swing,carry);
  c.reach=mix(22,13.4+6*fast+7.2*swing,carry);
  c.handZ=mix(c.handZ,-29+6*fast+2.8*swing,carry);
  c.off=mix(-17,3+5*fast+(14+5*fast)*swing,carry);
  c.sword=a+mix(.21,2.96-.095*swing,carry);
  c.pitch=mix(c.pitch,-.18+.08*fast+.055*sin(p.phase*TAU-.34),carry);
}

// Orient the upper arm before the wrist. A sagittal swing keeps a bent
// elbow pointing down/back even when the hand crosses the shoulder line.
// The sword hand trails the shoulder, the empty hand counterbalances it.
export function armSwing(c,right,upper,fore){
  const v=c.fast,k=c.runArm,beat=c.beat;
  const drive=right?mix(-.52-.27*beat,-.985-.435*beat,v):
    mix(-.245+.425*beat,-.5+1.16*beat,v);
  const pitch=mix(-.39,drive,k);
  const bend=mix(.48,right?mix(.46,.71-.09*beat,v):
    mix(.46+.085*beat,1.47+.25*beat,v),k);
  const reach=(angle,len,side)=>{
    const l=Math.sqrt(len*len-side*side);
    return local(c.face,sin(angle)*l,side,-cos(angle)*l);
  };
  const elbow=reach(pitch,upper,right?3.8:-2.25);
  const wrist=add(elbow,reach(pitch+bend,fore,right?1.3:.83));
  return {elbow,wrist};
}

// Capture the soles one tick before braking. Keep whichever leg was already
// ahead in front at rest, avoiding an arbitrary cross-step on key release.
export function brakeFeet(p,m,dt){
  const q=p.pose.display||p.pose,ankles=[q.L[2],q.R[2]];
  const ahead=ankles.map(v=>v[0]*cos(p.a)+v[1]*sin(p.a));
  m.restSide=ahead[1]>=ahead[0]?1:-1;
  const support=ankles[0][2]-.08*ahead[0]<ankles[1][2]-.08*ahead[1]?0:1;
  m.brake=ankles.map((v,i)=>({x:p.x-p.vx*dt+v[0]*HERO_SCALE,y:p.y-p.vy*dt+v[1]*HERO_SCALE,
    z:v[2],support:i===support,pitch:(i?q.c.toeR:q.c.toeL)||0}));
}
