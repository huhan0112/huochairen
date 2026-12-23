// The portrait faces the viewer. Its joints use the same X / depth / Z
// convention, two-bone solver and blade socket as the overhead view. Display
// coordinates are in the 1672 × 941 design space, with the water at y=650.
import {twoBone,keyframe,cos,sin,PI,ease,mix,clamp} from './math.js';
import {mountSword} from './outfit.js';

export const portraitPoint=p=>[p[0],650-p[2]];
const at=(x,y,d=0)=>[x,d,650-y];
const gesture=[
  // time, arm lift, blade lift, head inclination, wrist regrip
  [0,0,0,0,0],[3.52,0,0,0,0],[3.95,-.022,-.026,.08,0],
  [4.49,.59,.32,.38,.19],[5.1,1,1,.86,0],[5.67,.98,1.03,1,.05],
  [6.14,.96,.955,.78,.21],[6.46,.984,.986,.5,0],[7.0,.44,.58,.13,.08],
  [7.65,-.018,-.038,0,0],[8.1,0,0,0,0],
  [10.73,0,0,0,0],[11.12,.035,.018,.03,1],[11.56,.006,.007,0,.14],
  [11.93,.017,.018,0,.34],[12.41,0,0,0,0],[14.5,0,0,0,0]
];
export function portraitPose(t,w,reduced=false,compact=false){
  const rate=reduced?.33:1,breath=sin(t*1.84)*rate;
  const [lift,turn,tip,grip]=keyframe(gesture,reduced?0:t%14.5);
  const shift=sin(t*.91)*5.6*rate,lean=2.5*sin(t*1.08)*rate+5.5*tip;
  const x=834+shift,y=408-breath*1.8+3.5*lift;
  const hip=at(x,y),nx=x+lean,ny=y-118-breath*2.6+tip*2;
  const neck=at(nx,ny),head=at(nx+3+tip*4,ny-67+tip*4);
  // Feet stay planted while the knees and waist take the weight change.
  const L=twoBone(at(x-3,y+2),at(705,642,-13),[-.11,1,.01],139,134);
  const R=twoBone(at(x+3,y+1),at(898,637,99),[.23,-1,0],139,134);
  const left=twoBone(at(nx-9,ny+6,-6),
    at(742+shift*.63+sin(1.51*t)*2.4*rate-9*lift,441-breath*3-6*lift,6),[-.27,-1,.02],91,84);
  const wristX=915+shift*.91+sin(t*1.42)*3.4*rate+23*lift+2*grip;
  const wristY=441-2*breath+cos(t*1.42)*3.3*rate-129*lift-7*grip;
  const right=twoBone(at(nx+8,ny+6,4),at(wristX,wristY,11+66*lift),[.4-.4*lift,-1+.79*lift,-.86-.32*lift],91,84);
  const scale=2.32,rest=(w.profile==='heavy'?.735:.86)+(compact?.018:0);
  const a=mix(rest,-1.215,turn)+(.031*sin(t*1.91)-.02*breath)*rate-.034*grip;
  // In a narrow portrait, turn the wrist toward the viewer while the blade
  // crosses horizontal. The sword stays full length and clears the side slots.
  const depth=compact?1.015*ease(cos(a),.31,.96):0;
  const dir=[cos(a)*cos(depth),sin(depth)*cos(a),-sin(a)];
  const blade=mountSword(right[2],dir,w,1,scale);
  return {hip,neck,head,L,R,left,right,blade,scale,turn,lift,grip,tip,breath,
    sway:.23*sin(PI*clamp(turn))*cos(t*2.68)+.024*breath};
}
