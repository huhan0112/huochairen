// Portrait coordinates use the battle rig's X / depth / Z convention. The
// paper is 1672 × 941 design units, with the waterline at y=650.
import {twoBone,cos,sin,PI,offset} from './math.js';
import {mountSword} from './outfit.js';

export const portraitPoint=p=>[p[0],650-p[2]];
const at=(x,y,d=0)=>[x,d,650-y];
const axis=(angle,depth=0)=>[cos(angle)*cos(depth),cos(angle)*sin(depth),-sin(angle)];
export function portraitPose(t,w,reduced=false,compact=false){
  if(reduced)t=0;
  const rate=reduced?0:1,breath=sin(t*1.84)*rate;
  const heavy=w.twoHanded,dual=w.dual,scale=2.32;
  const shift=sin(t*.91)*(heavy?3:5.6)*rate;
  const x=834+shift,y=408-breath*1.8+(heavy?3:0);
  const nx=x+2.5*sin(t*1.08)*rate+(heavy?6:0),ny=y-118-breath*2.6;
  const tip=(heavy?.17:.07)+sin(t*.83)*.054*rate;
  const hip=at(x,y),neck=at(nx,ny),head=at(nx+3+tip*4,ny-67+tip*4);
  const L=twoBone(at(x-3,y+2),at(705,642,-13),[-.11,1,.01],139,134);
  const R=twoBone(at(x+3,y+1),at(898,637,99),[.23,-1,0],139,134);
  const flutter=sin(t*1.42)*rate;
  // Lock the leading hand first. On the heavy blade both hands are solved
  // against the very same axis, including depth in a compact layout.
  const goal=heavy?at(x+50+flutter*1.4,409-2*breath,79):
    at((dual?929:915)+shift*.91+flutter*3.4,(dual?433:441)-2*breath+cos(t*1.42)*3.3*rate,11);
  const right=twoBone(at(nx+8,ny+6,4),goal,heavy?[1,-.46,-.31]:[.4,-1,-.86],91,84);
  const angle=heavy?.71+.009*flutter:(dual?.81:.86)+(compact?.018:0)+.031*sin(t*1.91)*rate-.02*breath;
  const blade=mountSword(right[2],axis(angle,heavy&&compact?.57:0),w,1,scale);
  const counter=heavy?offset(blade.hand,blade.dir,-w.gripGap*scale):
    at((dual?740:742)+shift*.63+sin(1.51*t)*2.4*rate,(dual?424:441)-breath*3,dual?25:6);
  const left=twoBone(at(nx-9,ny+6,-6),counter,heavy?[-1,-.56,-.34]:[-.27,-1,.02],91,84);
  const offBlade=dual?mountSword(left[2],axis(PI-.74-.026*sin(t*1.6+1)*rate),w,1,scale):null;
  return {hip,neck,head,L,R,left,right,blade,offBlade,twoHanded:!!heavy,scale,tip,breath,
    sway:.024*breath+.021*sin(t*1.31)*rate};
}
