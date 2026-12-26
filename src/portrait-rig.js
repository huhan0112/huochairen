// The viewer looks towards the actor. Lateral coordinates are mirrored by
// Portrait; every socket otherwise uses the battle rig's X / depth / Z basis.
import {twoBone,cos,sin,PI,offset,keyframe,ease,blend,mix} from './math.js';
import {gestureChannels,propMotion,windowed} from './portrait-motion.js';
import {LEG,UPPER_SCALE,HEAD_SCALE} from './proportions.js';
import {mountSword} from './outfit.js';
export const portraitPoint=p=>[p[0],650-p[2]];
// This orthographic stage has a fixed waterline and a fixed sword frame.
// Fit the additional leg length into its headroom. Keep the planted feet,
// original arm IK lengths and every weapon socket in portrait units.
const rise=Math.round(150*(LEG/UPPER_SCALE-1));
export {rise as portraitRise};
const at=(x,y,d=0)=>[x,d,650-y];
const axis=(angle,depth=0)=>[cos(angle)*cos(depth),cos(angle)*sin(depth),-sin(angle)];
// A glance precedes the wrist by a few frames. The small follow-through
// settles before the next breath. No animation state or accumulated dt.
const relax=[[0,0,0,0],[.22,1,-.15,.13],[.53,1,.87,.87],[.76,.89,1,1],
  [1.23,.08,.14,.27],[1.51,0,-.055,0],[1.86,0,0,0]];
const transfer=[[0,-.25],[1.6,-.6],[2.7,-.38],[3.9,.94],[5.4,.76],[6.6,.21],
  [7.9,-.86],[9.1,-.9],[10.9,.35],[12,.42],[13.8,-.25]];
export function portraitPose(t,w,reduced=false,compact=false,action=null){
  if(reduced){t=0;action=null}
  const a=action&&(action.channels||gestureChannels(action)),bridge=a?.bridge||0;
  const rate=reduced?0:1,heavy=!!w.twoHanded,dual=!!w.dual,raised=w.id==='plain';
  const scale=2.32,cycle=t%13.8;
  // Three quiet accents: inspect the guard, release the free fingers, then
  // glance past the shoulder. Different cadences keep them off the breath.
  const beat=cycle<4?0:cycle<9?1:2;
  const phase=(cycle-[1.05,5.46,10.31][beat])*[1,.81,1.19][beat];
  const [look,lift,squeeze]=keyframe(relax,phase);
  // A quiet weapon phrase lives between the costume gestures. Four
  // envelopes run in sequence, so the eyes, weight, wrists and point
  // never hit their extrema on the same frame. Hand off to a signature
  // gesture through its brace channel, even on an interrupted exchange.
  const quiet=rate*(1-(a?.brace||0));
  const eyes=quiet*windowed(cycle,5.12,5.54,6.74,7.29);
  const settle=quiet*windowed(cycle,5.31,5.78,6.94,7.95);
  const draw=quiet*windowed(cycle,5.51,6.19,6.54,7.53);
  const counterDraw=quiet*windowed(cycle,5.84,6.49,6.96,7.93);
  const rebound=quiet*windowed(cycle,7.14,7.62,7.75,8.18);
  const edge=draw-.123*rebound;
  const glance=mix(look*rate*[1,.58,-.68][beat]+eyes*(dual?.51:.34)-counterDraw*(dual?.63:.09),-.92,a?.look||0),check=lift*rate*[1,.44,.72][beat];
  const grip=squeeze*rate+.38*draw,release=beat===1&&!dual&&!heavy?squeeze*rate:0;
  // The support hand takes the weight first on a long hilt. A second,
  // independent sabre follows the lead wrist instead of copying its beat.
  const [,counterLift,counterGrip]=keyframe(relax,phase+(heavy?.096:-.157));
  const offCheck=dual?counterLift*rate*[.56,1,.83][beat]:0;
  const supportGrip=(dual||heavy)?counterGrip*rate+.43*(heavy?settle:counterDraw):0;
  const weight=keyframe(transfer,cycle)[0]*rate;
  const breath=(sin(t*1.83)+.14*sin(t*3.66-.29))*rate;
  const shift=weight*mix(heavy?6.1:9.3,8,bridge)+2.3*sin(t*1.08)*rate-(a?.twist||0)*.48+(heavy?-4.7:dual?-2.1:3.3)*settle;
  const x=822+shift,y=409-rise-1.95*breath+3.1*(1-weight*weight)+(heavy?3:0)*(1-bridge)+(a?3*a.flick+5*a.bob:0)+(heavy?6.8*settle-4.8*edge:1.6*settle);
  const nx=x+3.5*weight+1.7*breath+mix(heavy?7:1,2,bridge)-2.8*release*(1-bridge)-(a?.twist||0)+settle*(heavy?3:-2.8),ny=y-115-breath*2.18+check*1.4+2.3*eyes;
  const tip=.09+.071*weight+glance*.28+.03*breath+(a?.dip||0);
  const hip=at(x,y),neck=at(nx,ny),head=at(nx+1+tip*13,ny-66*HEAD_SCALE+glance*3+.63*breath);
  const L=twoBone(at(x-3,y+2),at(705,642,-13),[-.37,1,.01],139+rise*.5,134+rise*.5);
  const R=twoBone(at(x+3,y+1),at(898,637,99),[.34,-1,0],139+rise*.5,134+rise*.5);
  const flutter=sin(t*1.42)*rate,wrist=sin(t*1.87+.34)*rate;
  const shoulder=at(nx+13,ny+7-check*2.8,4);
  let goal=heavy?at(x+56+flutter*1.9+check*4,409-rise-2*breath-check*4,74):
    raised?at(nx+124+flutter*3.3-check*5.8,ny+24+2.8*wrist-13*check,20):
    at((dual?924:917)+shift*.81+flutter*3.4+check*3,(dual?428:438)-rise-2*breath+wrist*2.9-check*4,11);
  // Straight sword turns to show the edge, a heavy grip settles back
  // towards the ribs, and the two sabres uncurl on staggered wrists.
  goal[0]+=(heavy?-11:raised?-6:dual?14:12)*edge;
  goal[1]+=(heavy?9:dual?8:4)*edge;
  goal[2]+=edge*(raised?6:heavy?6:dual?2:5);
  const pole=raised?[-.24,-.24,-1]:heavy?[1,-.46,-.31]:[.4,-1,-.86];
  if(a){
    // Take the load onto the sword arm before the support fingers open.
    goal=blend(goal,at(nx+(heavy?74:raised?122:106),ny+(heavy?102:raised?32:122),heavy?65:24),a.brace*.82);
    goal=blend(goal,at(nx+93,ny+71,39),bridge);
  }
  const right=twoBone(shoulder,goal,blend(pole,[.48,-.74,-.87],bridge),91,84);
  let angle=raised?-1.194-.044*breath+.026*flutter-.108*check:
    heavy?.71+.011*flutter-.02*check:(dual?.81:.86)+(compact?.018:0)+.031*wrist-.02*breath-.043*check;
  angle+=(raised?.127:heavy?-.052:dual?-.066:-.088)*edge;
  if(a)angle=mix(angle+(heavy?.041:raised?.065:-.053)*a.brace,.34,bridge);
  // Turn the hilt slightly towards the viewer as it rises. Both hands
  // stay distinct in projection, especially in the compact inventory.
  const depth=heavy?((compact?.62:.39)-edge*(compact?.082:.026))*(1-bridge):0;
  const blade=mountSword(right[2],axis(angle,depth),w,1,scale);
  let counter=heavy?offset(blade.hand,blade.dir,-w.gripGap*scale):
    at(nx-(dual?97:100)+sin(1.51*t)*2.4*rate-3*weight-16*release-3.2*offCheck,
      (dual?425:442)-rise-breath*3-1.5*check-18*release-7.6*offCheck,dual?25:6);
  let offAngle=PI-.74-.028*sin(t*1.6+1)*rate+.051*offCheck;
  if(dual){
    counter[0]-=11*counterDraw;counter[1]+=7*counterDraw;counter[2]+=3*counterDraw;
    offAngle+=.112*counterDraw-.032*rebound;
  }
  if(dual&&a){
    // Clip the spare hilt to the right side of the belt first. It follows
    // the pelvis until the wrist has returned and closed around it.
    counter=blend(counter,at(x-50,y-13,20),a.brace);
    offAngle=mix(offAngle,PI-.71,a.brace);
  }
  const resting=counter,free=a?.reach||0;
  let elbow=heavy?[-1,-.56,-.34]:[-.43,-1,.09];
  if(a){
    // An outward arc on the approach keeps the forearm clear of the face.
    const arc=sin(PI*free)*(23+(heavy?14*(1-bridge):0));
    counter=blend(counter,at(nx-a.x,ny+a.y,21),free);
    counter[0]-=arc;
    elbow=blend(elbow,[-1,-.53,-.87],free);
  }
  const left=twoBone(at(nx-13,ny+7,-6),counter,elbow,91,84);
  const offBlade=dual?mountSword(free?resting:left[2],axis(offAngle),w,1,scale):null;
  const blink=rate?Math.min(...[1.08,4.99,8.47,8.77,12.52].map(k=>ease(Math.abs(cycle-k),.011,.103))):1;
  // Let the loose knot follow the hand-off a beat after the wrist. Its
  // mount remains on the solved hilt, including during a rapid outfit change.
  const silk=action?.swap&&!action.weak?windowed(action.u,.48,.63,.72,1):0;
  return {hip,neck,head,L,R,left,right,blade,offBlade,twoHanded:heavy,scale,tip,breath,weight,
    action,prop:action?.prop??propMotion(action),motion:a,free,
    glance,grip,supportGrip,blink,raised,release,
    offSway:-.037*breath+.051*sin(t*1.55-.78)*rate+.12*offCheck+.14*(draw-counterDraw)-silk*.115,
    sway:.045*breath+.031*sin(t*1.31)*rate-.103*check+.17*(settle-draw)-.14*(draw-counterDraw)+silk*.135};
}
