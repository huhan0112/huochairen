// Elbow angle (degrees), not a scale on the sword. A separate curve lets the
// sword wrist and the blade complete the arc at different instants. Leave a
// few degrees of softness at maximum extension to avoid an elbow flip.
import {RAD,cos,sin,clamp,hypot,keyframe,angleMix} from './math.js';

export const UPPER=21, FORE=22, ARM=UPPER+FORE;
const open={
  cut:[[0,83],[.125,75],[.245,132],[.349,168],[.49,173],[.596,163],[.704,141],[.875,85],[1,91]],
  return:[[0,100],[.13,86],[.29,151],[.39,171],[.493,172],[.64,157],[.755,133],[.9,88],[1,84]],
  rise:[[0,84],[.128,97],[.237,142],[.385,171],[.49,173],[.603,160],[.749,135],[1,85]],
  fall:[[0,84],[.135,103],[.266,132],[.402,160],[.483,173],[.607,168],[.717,138],[.89,83],[1,83]],
  skim:[[0,89],[.09,103],[.242,153],[.351,169],[.445,172],[.605,156],[.702,139],[.9,83],[1,75]],
  retreat:[[0,86],[.16,71],[.24,94],[.37,165],[.49,173],[.61,161],[.734,140],[.88,95],[1,84]],
  cross:[[0,83],[.09,88],[.19,149],[.272,171],[.342,157],[.455,85],[.532,100],[.619,162],[.69,172],[.796,154],[.93,92],[1,83]],
  wheel:[[0,78],[.146,101],[.24,146],[.34,170],[.498,166],[.603,163],[.734,173],[.817,163],[.91,134],[1,89]],
  thrust:[[0,96],[.166,63],[.223,58],[.297,114],[.397,171],[.445,174],[.595,173],[.681,146],[.77,87],[1,74]],
  dash:[[0,85],[.11,112],[.238,168],[.337,174],[.615,173],[.713,154],[.904,101],[1,84]],
  roll:[[0,82],[.134,96],[.26,149],[.377,171],[.46,173],[.605,163],[.74,139],[.927,90],[1,84]],
  break:[[0,78],[.13,87],[.251,105],[.335,116],[.423,148],[.502,169],[.578,171],[.666,169],[.731,157],[.795,124],[.917,86],[1,84]]
};
const lowHand={cut:-17,return:-12,rise:-23,fall:-7,skim:2,retreat:-20,cross:-18,
  wheel:-11,thrust:-14,dash:-5,roll:-17,break:-15};
export function release(c,cut,t,a){
  const curve=open[cut.id];
  if(!curve)return;
  const bend=keyframe(curve,t)[0]*RAD;
  // Measure the authored direction first. The front arm straightens in
  // this plane, with the shoulder advancing just ahead of the hand.
  const drive=clamp((bend/RAD-86)/85);
  const length=Math.sqrt(UPPER**2+FORE**2-2*UPPER*FORE*cos(bend));
  const dy=c.reach,dz=c.handZ,ratio=length/Math.max(.1,hypot(dy,dz));
  c.handZ*=ratio;
  c.reach*=ratio;
  c.open=drive;
  const wide=cut.brace?.23:cut.turn?.67:cut.twin?.72:cut.counter?.85:1;
  // Let the wrist follow the line of the sword through the target instead
  // of retracting the hand while the long blade is still moving.
  if(!cut.thrust&&!cut.brace){
    c.arm=angleMix(c.arm,c.sword,drive*.20*wide);
  }
  const sense=cut.turn?c.hip:a;
  const shift=(cut.lift?1.1:cut.counter?1.65:cut.thrust?1.3:2.7)*drive;
  c.leanX+=cos(sense)*shift;c.leanY+=sin(sense)*shift;
  // The balance hand opens a little later and traces the opposing diagonal.
  // Keep it under the raised sword, then open it out as weight transfers.
  const behind=keyframe(curve,Math.max(0,t-(cut.twin?.026:.036)))[0];
  c.balance=clamp((behind-97)/73)*wide;
  c.offLift=lowHand[cut.id]+(cut.lift?-.14:-.23)*c.handZ+3.6*sin(t*5.7-.84);
  c.open*=cut.brace?.18:1;
}
