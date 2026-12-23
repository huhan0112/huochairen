// The valley's small movement accents follow the actor clock. Leave the
// Verlet solver and the gameplay particle/random streams untouched.
import {DEPTH,HERO_SCALE,clamp,ease,sin,cos,hypot,sub,blend,offset,add} from '../../src/math.js';

function wake(s,silk){
  if(!s.loose){s.silk=null;return}
  const previous=s.silk;
  if(!previous){s.silk=silk.slice();return}
  // Delay changes of direction toward the tip, while keeping the knot
  // attached to the neck and each segment at its measured length.
  const ribbon=[silk[0]];
  for(let i=1;i<silk.length;i++){
    const segment=sub(silk[i],silk[i-1]);
    const lag=s.loose*(.16+.58*i/(silk.length-1));
    const v=blend(segment,sub(previous[i],previous[i-1]),lag),len=hypot(...v);
    const anchor=ribbon[i-1],span=hypot(...segment);
    let next=len>.01?offset(anchor,v,span/len):add(anchor,segment);
    if(next[2]<0){
      // A reversal can pull the delayed tip below the paper. Lay the
      // remaining length along the ground rather than clipping it short.
      const a=Math.atan2(v[1],v[0]),run=Math.sqrt(Math.max(0,span*span-anchor[2]**2));
      next=[anchor[0]+cos(a)*run,anchor[1]+sin(a)*run,0];
    }
    ribbon.push(next);
  }
  s.silk=ribbon;
}
export function advanceFootfalls(g){
  const p=g.p,t=p.clock;
  if(g.fx.reduced||p.down){p.stepFlow=null;return}
  const s=p.stepFlow??={clock:-1,step:p.stepIndex,speed:0,landed:-1,braked:-1,marks:[]};
  if(t===s.clock)return;
  s.clock=t;
  const kind=p.action?.kind,evading=kind==='dash'||kind==='roll';
  const landed=s.evading&&!evading,speed=hypot(p.vx,p.vy);
  if(landed)s.landed=t;
  if(landed||(!evading&&p.run>.6&&s.speed>200&&speed<s.speed*.81))s.braked=t;
  s.loose=evading?1:ease(t-s.landed,.19,.04);
  s.brake=ease(t-s.braked,.36,.08);
  s.speed=speed;s.evading=evading;
  if(evading)s.dir=p.action.dir;
  wake(s,p.silk);
  while(s.marks.length&&t-s.marks[0].at>=.48)s.marks.shift();
  const i=p.stepIndex,footfall=s.step!==i;
  s.step=i;
  if(!landed&&(!footfall||p.run<.5||evading||i%5!==1&&i%5!==4))return;
  // Match the foot used by Game.player for the step sound. On a dodge,
  // use the lower ankle as it comes back down from the tuck.
  const {L,R}=p.pose,left=landed?L[2][2]<R[2][2]:i%2;
  const foot=(left?L:R)[2];
  s.marks.push({at:t,x:p.x+foot[0]*HERO_SCALE,y:p.y+foot[1]*HERO_SCALE,
    dir:landed?s.dir:p.moveA,side:left?-1:1,landed});
}
export function paintFootfalls(c,g,leaf){
  const p=g.p,marks=p.stepFlow?.marks;
  if(!marks?.length)return;
  c.save();
  for(const m of marks){
    const u=clamp((p.clock-m.at)/.48),fall=1-(1-u)**2;
    const dx=cos(m.dir),dy=sin(m.dir);
    for(let j=0;j<(m.landed?2:1);j++){
      const side=m.side*(j?-1:1),d=(m.landed?36:24)*fall*(j?.61:1);
      const w=side*(3+fall*(j?21:14)),x=m.x-d*dx-w*dy,y=(m.y-d*dy+w*dx)*DEPTH;
      c.globalAlpha=.78*ease(u,1,.44);
      c.beginPath();c.ellipse(x,y,4.7,1.6,0,0,Math.PI*2);c.fillStyle='#503c274a';c.fill();
      const height=(j?9:m.landed?17:12)*sin(u*Math.PI);
      leaf(c,x,y-height,4.3+.7*sin(u*7),m.dir+side*(.72+4.4*u),side>0?'#a24a21':'#c07a1f');
    }
  }
  c.restore();
}
