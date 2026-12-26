// Timelines are in actor time. A hidden tab, a resize or a static preview
// never needs a timer, an input lock, or writes to the actual loadout.
import {HEAD_SCALE} from './proportions.js';
import {ease,keyframe,mix,PI,sin} from './math.js';

export const gestures=['整巾','扶笠','拈枫','放燕','引鹤','听月','警风','接叶','扶狮','试翼','拨潮','牵刃','摘星'];
const durations=[3.1,3.34,3.89,3.8,4.18,3.38,3.06,4.55,3.72,3.55,3.64,4.04,4.31];
export function signature(p){
  const {outfit:o={},parts,style=0}=p||{};
  const head=o.head?(parts?.[0]??style):0,body=o.body?(parts?.[1]??style):0;
  // A ring needs its back mount, a mask needs its wearer. A lone boot
  // should never cause the actor to reach for an invisible accessory.
  if(body>=9)return body;
  if(head>=5&&head<=8)return head;
  if(head>0&&head<=4)return head;
  if(body>=2&&body<=4)return body;
  return 0;
}
const slots=['head','body','arms','feet','charm'];
const identity=p=>slots.map((slot,i)=>p.outfit?.[slot]?p.parts?.[i]??p.style??0:'-')
  .concat(p.weapon.id,!!p.glamourBlade,p.parts?.[5]??p.style??0).join('/');
const snapshot=p=>({outfit:{...p.outfit},parts:p.parts?.slice(),style:p.style,weapon:p.weapon,glamourBlade:p.glamourBlade});
const exchangeTime=.84;

export class PortraitMotion{
  perform(t){
    if(this.static||!this.current)return false;
    if(this.start!==undefined&&t>=this.start&&t<this.start+this.duration)return false;
    this.start=Math.max(t,this.changed+exchangeTime+.04);
    return true;
  }
  sample(p,t,reduced=false,weak=false){
    const key=identity(p);
    if(key!==this.key||t<this.time||this.static!==reduced){
      const changing=this.current&&!this.static&&!reduced&&t>=this.time;
      // Arrow-key browsing can replace an unseen destination. Keep the
      // current wind-up instead of pulling the arms back to rest on every key.
      if(!changing||!this.before||(t-this.changed)/exchangeTime>=.25){
        this.before=changing?this.shown:null;
        this.changed=changing?t:-Infinity;
        this.entry=changing?this.channels:null;
        this.entryProp=changing?this.prop:null;
        this.entrySteel=changing?this.steel??1:1;
      }
      this.static=reduced;
      this.key=key;this.current=snapshot(p);
      this.style=signature(p);
      this.duration=durations[this.style];
      this.start=t+(changing?2.38:1.76)+.12*(this.style%4);
      this.cycle=0;
    }
    this.time=t;
    const e=(t-this.changed)/exchangeTime;
    if(e>=1)this.before=null;
    this.shown=this.before&&e<.46?this.before:this.current;
    if(reduced){this.channels=this.prop=null;return null}
    if(this.before){
      const swap=this.before.weapon.id!==p.weapon.id;
      return this.track({id:-1,u:e,weak,swap,before:this.before,shown:this.shown,
        entry:this.entry,entryProp:this.entryProp,wipe:ease(e,.21,.74),
        steel:mix(this.entrySteel,swap?1-windowed(e,.17,.435,.485,.78):1,ease(e,0,.3))});
    }
    if(t>=this.start+this.duration){
      this.start=t+7.8+1.7*sin(++this.cycle*2.4+this.style);
    }
    return this.track(t<this.start?null:{id:this.style,u:(t-this.start)/this.duration,weak,steel:1});
  }
  track(action){
    this.steel=action?.steel??1;
    this.channels=action&&gestureChannels(action);
    this.prop=propMotion(action);
    if(action){action.channels=this.channels;action.prop=this.prop}
    return action;
  }
}
export const windowed=(u,a,b,c,d)=>ease(u,a,b)*(1-ease(u,c,d));

// Distance right of collar / height below collar / wrist rotation / finger
// extension. The elbow is solved separately. Holds retain a slight drift.
const hands=[
  [[.29,47,30,-3,.38],[.42,23,2,-3.6,.22],[.6,67,-4,-2.22,.63],[.76,92,32,-1.63,.85]],
  [[.3,115,-35,-2.7,.7],[.42,90,-84,-3.29,.4],[.54,88,-92,-3.4,.31],[.67,93,-89,-3.27,.54],[.75,116,-54,-2.76,.74]],
  [[.29,140,43,-1.76,.72],[.43,115,4,-2.33,.36],[.52,104,-9,-2.18,.19],[.63,120,10,-1.93,.56],[.71,145,-24,-1.98,1]],
  [[.27,70,31,-2.5,.35],[.42,92,10,-1.78,.39],[.53,131,-9,-1.7,.66],[.62,145,-44,-2.12,1],[.75,154,-16,-1.72,.82]],
  [[.29,139,42,-1.16,.74],[.41,160,4,-1.62,.93],[.58,137,-65,-2.46,1],[.72,101,-74,-2.76,.87]],
  [[.27,99,-7,-2.31,.84],[.39,59,-58,-3.32,.78],[.5,67,-60,-3.03,.95],[.63,57,-53,-3.35,.72],[.75,90,-19,-2.39,.65]],
  [[.31,63,39,-2.8,.3],[.41,49,21,-3.93,.16],[.54,52,20,-3.76,.21],[.61,92,18,-1.98,.78],[.73,126,31,-1.46,.61]],
  [[.28,124,46,-1.41,.81],[.42,149,-2,-1.69,1],[.48,145,10,-1.54,.87],[.59,120,-8,-1.86,.74],[.66,127,3,-1.63,.87],[.714,148,-24,-1.84,1],[.78,151,-12,-1.53,.89]],
  [[.29,101,-18,-2.8,.67],[.4,71,-86,-3.53,.5],[.5,67,-101,-3.54,.37],[.56,72,-94,-3.44,.43],[.645,70,-99,-3.52,.39],[.705,77,-91,-3.37,.49],[.79,117,-36,-2.62,.74]],
  [[.3,84,36,-2.72,.27],[.42,132,26,-1.69,.73],[.52,113,43,-1.42,.24],[.67,157,-3,-1.81,1],[.76,141,18,-1.43,.64]],
  [[.31,136,76,-1.36,.65],[.43,153,24,-2.36,.73],[.52,138,-9,-2.62,.83],[.63,96,-29,-2.96,.97],[.74,121,-7,-1.72,.78]],
  [[.3,98,36,-1.7,.43],[.37,126,-27,-2.23,.87],[.46,135,9,-1.16,.4],[.57,105,-43,-2.62,.92],[.65,147,-14,-1.7,.81],[.74,129,16,-1.31,.37]],
  [[.29,117,57,-1.46,.57],[.39,126,22,-1.75,.83],[.49,134,-16,-2.08,.96],[.58,113,-88,-2.72,1],[.68,85,-105,-2.66,.84],[.76,133,-50,-1.88,.79]]
];
const sweep=[[.18,77,88,-2,.52],[.32,7,46,-3.72,.72],[.42,22,14,-3,.74],
  [.58,132,22,-1.3,1],[.68,154,46,-1.17,.87],[.8,116,88,-.68,.52]];
const nod=[[0,0],[.27,.14],[.39,.77],[.5,-.44],[.562,.31],[.64,-.27],[.72,.16],[.88,0]];
export function gestureChannels(action){
  const {id,u}=action,change=id<0;
  const [x,y,turn,open]=keyframe(change?sweep:hands[id],u);
  const reach=change?windowed(u,.105,.35,.65,.923):windowed(u,.155,.375,.715,.921);
  const brace=change?windowed(u,0,.12,.92,1):windowed(u,.017,.143,.932,.997);
  const look=windowed(u,.035,.238,.722,.95);
  const flick=change?windowed(u,.32,.56,.59,.89):windowed(u,.35,.57,.63,.91);
  const bob=id===8?keyframe(nod,u)[0]:0;
  const dip=change?-.18*flick:id===6?-.43*look:id===5?.51*look:
    id===7?.11*look+.27*sin((u-.36)*11)*look:id===8?.31*bob:look*.13;
  const twist=change?14*look-22*flick:look*(id===6?-9:6)+flick*(id===9?8:3);
  const bridge=action.swap?windowed(u,.05,.43,.49,.98):0;
  // These gestures touch the brim, ear or lion mask. Keep the free hand
  // on its prop after refitting the head. The rest still use arm space.
  const fitHat=id===1||id===5||id===8?HEAD_SCALE:1;
  const result={reach,brace,look,flick,bob,dip,twist,x:x*fitHat,y:y*fitHat,turn,open,bridge};
  if(action.entry){
    const blend=ease(u,0,.36);
    for(const k in result)result[k]=mix(action.entry[k],result[k],blend);
  }
  return result;
}

// Mechanical accents settle at an equivalent orientation. Their velocity
// reaches zero before the prop rejoins its underlying idle track.
export function propMotion(action){
  if(!action)return null;
  if(action.id<0){
    const {entryProp:prev,u}=action;
    if(!prev||u>=.4)return null;
    const scale=1-ease(u,0,.4);
    const spin=mix(Math.round(prev.spin/(2*PI))*2*PI,prev.spin,scale);
    return {...prev,spin,pull:prev.pull*scale,wing:prev.wing*scale,lift:prev.lift*scale,fade:scale*(prev.fade??1)};
  }
  const {id,u}=action;
  const pull=keyframe([[.19,0],[.355,.79],[.462,-.16],[.57,1],[.69,.21],[.78,.33],[.92,0]],u)[0];
  const spin=ease(u,.39,.88);
  return {id,u,pull,spin:spin*PI*2,weak:action.weak,
    lift:id===8?keyframe(nod,u)[0]:windowed(u,.28,.46,.67,.81),
    wing:windowed(u,.33,.47,.58,.87)};
}
