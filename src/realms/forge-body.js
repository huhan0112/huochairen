import {HEAD,THIGH,SHIN,UPPER_SCALE} from '../proportions.js';
import {UPPER,FORE} from '../release.js';
import {STEP,clamp,decay,mix} from '../math.js';

// The original hammer and all weapon tracks are in 1.20 arena units.
// Remap only the skeleton into that space. A worn suit measures .96 of
// the shared boss rig (Yan wears .91). Weapon reach remains untouched.
const fit=.96/1.20;
export const forgeBody={
  thigh:THIGH*fit,shin:SHIN*fit,torso:33*UPPER_SCALE*fit,
  arm:UPPER*UPPER_SCALE*fit,fore:FORE*UPPER_SCALE*fit,
  head:HEAD*fit,neck:14.5*fit,foot:9.2,height:99
};
export const regularBody={thigh:25,shin:25,torso:27,arm:18,fore:18,head:9.65,neck:15.8,foot:6,height:87};

// Suspended metal follows the shoulder at different rates. Neither
// scrubbing nor drawing an extra frame advances these angular springs.
export function fitForge(r,t){
  const [,lean,drop,twist,,,,,,jump]=r.controls;
  const turn=clamp(Math.cos(r.a)*3,-1,1);
  const q=r.trim??={flow:turn||1,red:0,tail:0,ring:0,skirt:0};
  q.flow=mix(q.flow,Math.abs(turn)<.14?q.flow:turn,decay(15,STEP));
  const wind=clamp(r.lean/172,-1,1);
  q.red=mix(q.red,lean*.39+wind*6-jump*.25+Math.sin(t*4)*1.8,decay(16,STEP));
  q.tail=mix(q.tail,q.red,decay(6,STEP));
  q.ring=mix(q.ring,twist*.067+drop*.075,decay(14,STEP));
  q.skirt=mix(q.skirt,wind*.29+lean*.008+jump*.01,decay(12,STEP));
}
