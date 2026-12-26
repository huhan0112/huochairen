import {STEP,angleMix,dist,toward,clamp,ease,mix} from '../math.js';
const {sin,cos,hypot,PI,min,max}=Math;
// Desired range, closing speed, lateral speed, separation after release.
// Decisions are deliberately slower than rendering or the blade collision.
export const style={
  bow:[238,112,94,107],guard:[121,141,47,42],saber:[89,203,128,99],
  pike:[185,152,82,90],wind:[141,211,109,87],coal:[208,119,82,118],
  hook:[200,116,94,82],shield:[156,131,58,45],forge:[118,153,57,42]
};
const pair=(a,b)=>[cos(a)*b,sin(a)*b];
const plus=(p,q)=>[p[0]+q[0],p[1]+q[1]];
function observe(g,e){
  const u=e.steps,p=g.p,t=g.time;
  if(t<u.observe)return;
  u.observe=t+.135;
  u.range=dist(e,p);u.bearing=toward(e,p);
  if(t>u.change){
    u.side*=-1;u.change=t+(e.role==='saber'?.95:1.53)+.12*(e.id%3);
  }
  const cross=e.x*sin(u.bearing)-e.y*cos(u.bearing);
  if(hypot(e.x,e.y)>g.ring-72&&Math.abs(cross)>99)u.side=Math.sign(cross);
}
// No grid is needed on an open disk. Steer only free locomotion, never a
// committed attack, so a previously locked arrow lane stays trustworthy.
export function footwork(g,e,mode){
  const t=g.time;
  const u=e.steps??={side:e.id%2?-1:1,change:.83+e.id*.2,observe:0,x:0,y:0};
  observe(g,e);
  const [ideal,close,orbit,retreat]=style[e.role];
  const a=u.bearing,d=u.range,err=d-ideal;
  let advance=clamp(err*1.75,-retreat,close),across=orbit*u.side;
  if(mode==='close'){advance=close;across*=.28}
  if(mode==='recover'){
    const ranged=['bow','coal','hook'].includes(e.role);
    const late=t-(e.stroke?.at??-1);
    const hold=e.boss?.54:ranged?.27:.33;
    if(late<hold)return;
    if(!ranged){advance=clamp(advance,-retreat,close*.53);across*=.74}
    if(d<93&&ranged){advance=-retreat;across*=1.12}
    if(e.role==='saber'){across*=1.24;advance=-retreat*.8}
  }
  if(mode==='track'){
    const m=e.plan;
    advance=clamp(advance,-60,74);across*=.35;
    if(m.clip==='slipShot'){advance=-119;across*=1.5}
    if(m.clip==='vault'||m.clip==='fleche'||m.clip==='reverse'){across=157*u.side;advance=18}
    if(m.clip==='lift'){across=-119*u.side;advance=-45}
    if(m.kind==='rush'){advance=-59;across*=.9}
    if(m.kind==='hammer'){across*=.33;advance=clamp(advance,-28,56)}
  }
  if(mode==='cast'){advance=-44;across*=.48}
  let v=plus(pair(a,advance),pair(a+PI/2,across));
  for(const other of g.foes){
    if(e===other||other.dead)continue;
    const gap=dist(e,other);
    if(gap<82)v=plus(v,pair(toward(other,e),(82-gap)*2.75));
  }
  const radius=hypot(e.x,e.y);
  if(radius>g.ring-95){
    const n=[e.x/radius,e.y/radius],out=n[0]*v[0]+n[1]*v[1];
    const pull=ease(radius,g.ring-95,g.ring-29)*(max(0,out)+62);
    v[0]-=n[0]*pull;v[1]-=n[1]*pull;
  }
  const k=mode==='track'?.17:.097;
  u.x=mix(u.x,v[0],k);u.y=mix(u.y,v[1],k);
  const speed=hypot(u.x,u.y),dt=STEP*min(1,(close+28)/(speed||1));
  e.x+=u.x*dt;e.y+=u.y*dt;
  if(mode!=='track')e.a=angleMix(e.a,a,.132);
  g.land.separate(e,e.r);
}
const lunges={pierce:42,lift:59,vault:89,return:63,wheel:32,slice:48,reverse:31,fleche:104,
  handle:27,upper:47,bash:39,chain:22,underarm:12,toss:16};
// Lock one endpoint. Keep weapon impact and the last planted step in sync.
export function commitStep(g,e,m){
  m.base={x:e.x,y:e.y};m.origin={...m.base};
  const amount=lunges[m.clip]||0;
  if(m.kind==='hammer')m.origin={...m.to};
  else if(m.kind!=='rush'&&amount){
    const walk=min(amount,max(0,dist(e,m.q)-(e.boss?64:47)));
    const side=m.clip==='vault'||m.clip==='fleche'?(e.id%2?1:-1)*min(22,walk*.32):0;
    m.origin.x+=cos(m.a)*walk-sin(m.a)*side;
    m.origin.y+=sin(m.a)*walk+cos(m.a)*side;
    g.land.separate(m.origin,e.r);
  }
  if(e.steps)e.steps.x=e.steps.y=0;
}
export function travelStep(g,e,m){
  if(!m.base)commitStep(g,e,m);
  const v=clamp((g.time-m.lock)/(m.hit-m.lock));
  const leap=['leap','vault','fleche','cross'].includes(m.clip);
  // On a short third strike the back foot carries the weight through
  // the false pause. A long step needs more of the same locked interval.
  const lead=m.clip==='suspend'?mix(.49,.08,ease(dist(m.base,m.origin),62,190)):
    m.kind==='hammer'?.04:leap?.1:.43;
  const k=ease(v,lead,leap?.96:1);
  e.x=mix(m.base.x,m.origin.x,k);e.y=mix(m.base.y,m.origin.y,k);
}
