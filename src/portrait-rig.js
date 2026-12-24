// The viewer looks towards the actor. Lateral coordinates are mirrored by
// Portrait; every socket otherwise uses the battle rig's X / depth / Z basis.
import {twoBone,cos,sin,PI,offset,keyframe,ease} from './math.js';
import {mountSword} from './outfit.js';
export const portraitPoint=p=>[p[0],650-p[2]];
const at=(x,y,d=0)=>[x,d,650-y];
const axis=(angle,depth=0)=>[cos(angle)*cos(depth),cos(angle)*sin(depth),-sin(angle)];
// A glance precedes the wrist by a few frames. The small follow-through
// settles before the next breath. No animation state or accumulated dt.
const relax=[[0,0,0,0],[.22,1,-.15,.13],[.53,1,.87,.87],[.76,.89,1,1],
  [1.23,.08,.14,.27],[1.51,0,-.055,0],[1.86,0,0,0]];
const transfer=[[0,-.25],[1.6,-.6],[2.7,-.38],[3.9,.94],[5.4,.76],[6.6,.21],
  [7.9,-.86],[9.1,-.9],[10.9,.35],[12,.42],[13.8,-.25]];
export function portraitPose(t,w,reduced=false,compact=false){
  if(reduced)t=0;
  const rate=reduced?0:1,heavy=!!w.twoHanded,dual=!!w.dual,raised=w.id==='plain';
  const scale=2.32,cycle=t%13.8;
  // Three quiet accents: inspect the guard, release the free fingers, then
  // glance past the shoulder. Different cadences keep them off the breath.
  const beat=cycle<4?0:cycle<9?1:2;
  const phase=(cycle-[1.05,5.46,10.31][beat])*[1,.81,1.19][beat];
  const [look,lift,squeeze]=keyframe(relax,phase);
  const glance=look*rate*[1,.58,-.68][beat],check=lift*rate*[1,.44,.72][beat];
  const grip=squeeze*rate,release=beat===1&&!dual&&!heavy?grip:0;
  // The support hand takes the weight first on a long hilt. A second,
  // independent sabre follows the lead wrist instead of copying its beat.
  const [,counterLift,counterGrip]=keyframe(relax,phase+(heavy?.096:-.157));
  const offCheck=dual?counterLift*rate*[.56,1,.83][beat]:0;
  const supportGrip=(dual||heavy)?counterGrip*rate:0;
  const weight=keyframe(transfer,cycle)[0]*rate;
  const breath=(sin(t*1.83)+.14*sin(t*3.66-.29))*rate;
  const shift=weight*(heavy?6.1:9.3)+2.3*sin(t*1.08)*rate;
  const x=822+shift,y=409-1.95*breath+3.1*(1-weight*weight)+(heavy?3:0);
  const nx=x+3.5*weight+1.7*breath+(heavy?7:1)-2.8*release,ny=y-115-breath*2.18+check*1.4;
  const tip=.09+.071*weight+glance*.28+.03*breath;
  const hip=at(x,y),neck=at(nx,ny),head=at(nx+1+tip*13,ny-66+glance*3+.63*breath);
  const L=twoBone(at(x-3,y+2),at(705,642,-13),[-.37,1,.01],139,134);
  const R=twoBone(at(x+3,y+1),at(898,637,99),[.34,-1,0],139,134);
  const flutter=sin(t*1.42)*rate,wrist=sin(t*1.87+.34)*rate;
  const shoulder=at(nx+13,ny+7-check*2.8,4);
  const goal=heavy?at(x+56+flutter*1.9+check*4,409-2*breath-check*4,74):
    raised?at(nx+124+flutter*3.3-check*5.8,ny+24+2.8*wrist-13*check,20):
    at((dual?924:917)+shift*.81+flutter*3.4+check*3,(dual?428:438)-2*breath+wrist*2.9-check*4,11);
  const right=twoBone(shoulder,goal,raised?[-.24,-.24,-1]:heavy?[1,-.46,-.31]:[.4,-1,-.86],91,84);
  const angle=raised?-1.194-.044*breath+.026*flutter-.108*check:
    heavy?.71+.011*flutter-.02*check:(dual?.81:.86)+(compact?.018:0)+.031*wrist-.02*breath-.043*check;
  const blade=mountSword(right[2],axis(angle,heavy&&compact?.57:0),w,1,scale);
  const counter=heavy?offset(blade.hand,blade.dir,-w.gripGap*scale):
    at(nx-(dual?97:100)+sin(1.51*t)*2.4*rate-3*weight-16*release-3.2*offCheck,
      (dual?425:442)-breath*3-1.5*check-18*release-7.6*offCheck,dual?25:6);
  const left=twoBone(at(nx-13,ny+7,-6),counter,heavy?[-1,-.56,-.34]:[-.43,-1,.09],91,84);
  const offBlade=dual?mountSword(left[2],axis(PI-.74-.028*sin(t*1.6+1)*rate+.051*offCheck),w,1,scale):null;
  const blink=rate?Math.min(...[1.08,4.99,8.47,8.77,12.52].map(k=>ease(Math.abs(cycle-k),.011,.103))):1;
  return {hip,neck,head,L,R,left,right,blade,offBlade,twoHanded:heavy,scale,tip,breath,weight,
    glance,grip,supportGrip,blink,raised,release,
    offSway:-.037*breath+.051*sin(t*1.55-.78)*rate+.12*offCheck,
    sway:.045*breath+.031*sin(t*1.31)*rate-.103*check};
}
