import {cos,sin,abs,hypot,atan2,min,max,clamp,wrap,PI,TAU,HERO_SCALE} from './math.js';
import {encounterLevel,foeVisible} from './encounter.js';
import {attackSlots,inField,resisting} from './field-balance.js';

// Attack geometry stays in world coordinates for AI and collision only.
// Aim is locked once committed. Solid cover is retested for travelling shafts.
export function laneLimit(g,m,radius){
  let end=m.length;
  for(const o of g.land.near(m.x,m.y,end+radius+4)){
    if(!o.solid||o.dead||o.germ!=null)continue;
    const x=o.x-m.x,y=o.y-m.y,u=x*m.cos+y*m.sin,v=y*m.cos-x*m.sin,r=o.r+radius;
    if(abs(v)>=r||u<0)continue;
    end=min(end,max(0,u-Math.sqrt(r*r-v*v)));
  }
  if(g.ring){
    const a=m.x*m.cos+m.y*m.sin,b=m.x*m.sin-m.y*m.cos;
    end=min(end,max(0,Math.sqrt(max(0,(g.ring-radius)**2-b*b))-a));
  }
  return end;
}
export function pathOpen(g,e,p){
  const a=atan2(p.y-e.y,p.x-e.x),length=hypot(p.x-e.x,p.y-e.y);
  return laneLimit(g,{x:e.x,y:e.y,length,cos:cos(a),sin:sin(a)},3)>=length-2;
}
export function openAttack(g,e,d){
  const p=g.p,t=g.time,k=e.kind,fox=k===1,arrow=k===3,bash=k===4;
  if(!foeVisible(g,e)||p.down||d<1||t<(e.restUntil||0)||t<g.waves.nextTell||e.withdraw||e.open>0)return null;
  const lv=encounterLevel(g),wild=inField(g),short=wild&&fox&&lv<23;
  const follow=wild&&fox&&e.returnUntil>t;
  const counter=wild&&k===0&&e.answerUntil>t&&resisting(e,t);
  if(arrow&&(d>485||t<(g.waves.nextBow||0)))return null;
  if(!arrow&&d>(bash?192:fox?(short&&!follow?133:250):116))return null;
  const q=clamp((lv-10)/85);
  const eta=arrow?.28:fox&&!short?.19:0;
  const dir=atan2(p.y-e.y,p.x-e.x);
  const track=atan2(p.y+p.vy*eta-e.y,p.x+p.vx*eta-e.x);
  const a=dir+clamp(wrap(track-dir),-.49,.49);
  if(bash&&abs(wrap(a-e.a))>.69)return null;
  const m={kind:arrow?'arrow':bash?'shield':fox?'pounce':'knife',x:e.x,y:e.y,a,cos:cos(a),sin:sin(a),
    line:arrow||bash||fox,side:e.side,half:1.03,spent:false,
    wind:arrow?1.05-.13*q:bash?.82-.08*q:fox?.72-.08*q:.52-.048*q,
    radius:arrow?15:bash?43:fox?35:137,
    length:arrow?min(600,d+164):bash?min(273,d+73):fox?min(335,d+75):0,
    rest:arrow?.85:bash?1.1:fox?.78:.48,power:1,active:.16};
  if(short){m.wind=.56;m.length=min(168,d+45);m.rest=.48}
  if(follow){m.follow=true;m.wind=.61;m.power=.86;m.rest=.88}
  if(counter){m.counter=true;m.wind=.44;m.rest=.67}
  if(wild&&bash&&resisting(e,t)){m.counter=true;m.wind=.68;m.rest=1.18}
  if(m.line){
    m.length=laneLimit(g,m,arrow?4:e.r*.9);
    if(m.length<d-(arrow?0:m.radius*.6)||m.length<8)return null;
    m.active=m.length/(arrow?796:bash?686:short?792:944);
    if(arrow&& !pathOpen(g,e,p))return null;
  }else if(!pathOpen(g,e,p))return null;
  return m;
}
export function reserve(g,e,m,contains){
  if(!m||!foeVisible(g,e))return false;
  const cap=attackSlots(g);
  const others=g.foes.filter(f=>f!==e&&!f.dead&&!f.withdraw&&(f.state==='wind'||f.state==='rush'));
  for(const arrow of g.arrows||[])if(arrow.move&&!arrow.move.spent)others.push(arrow);
  const busy=others.filter(f=>f.move);
  if(others.length>=cap)return false;
  // Legacy short rushes do not have a frozen footprint. Never combine an
  // unknown area with another attack, even when a slot is still available.
  if(inField(g)&&busy.length!==others.length)return false;
  if(busy.some(f=>e.elite&&f.elite))return false;
  if(inField(g)&&busy.some(f=>f.elite||e.elite))return false;
  if(!busy.length&&!inField(g))return true;
  if(m.kind==='arrow'&&busy.some(f=>f.move.kind==='arrow'))return false;
  if(inField(g)){
    const arrival=impactAfter(g.p,m,m.wind);
    for(const f of busy){
      const b=f.move;
      if(b.spent)continue;
      const when=impactAfter(g.p,b,f.state==='wind'?f.timer:f.timer-b.active);
      if(!Number.isFinite(when)||!Number.isFinite(arrival))return false;
      const split=e.elite||f.elite||cos(m.a-b.a)<.67;
      if(Math.abs(when-arrival)<(split?.35:.22))return false;
      if(f.elite&&e.kind===0&&b.kind==='quake')return false;
    }
  }
  if(escapeRoute(g,m,busy,contains))return true;
  if(!busy.length&&['knife','arrow','shield','pounce','sweep'].includes(m.kind)&&
     canGuard(g.p,m.wind))return true;
  if(inField(g)&&!busy.length){
    const nearest=g.foes.filter(f=>f!==e&&!f.dead&&!f.withdraw&&f.state==='chase'&&!f.move)
      .sort((a,b)=>hypot(g.p.x-a.x,g.p.y-a.y)-hypot(g.p.x-b.x,g.p.y-b.y)||a.id-b.id)[0];
    if(nearest)nearest.yieldUntil=g.time+.32;
    else e.yieldUntil=g.time+.24;
  }
  return false;
}
function canGuard(p,wind){
  const a=p.action;
  let delay=Math.max(p.guardCD||0,p.freeze||0);
  if(a?.cut?.charged||a?.kind==='lower')delay=Math.max(delay,a.dur-a.t);
  if(a?.kind==='herb'&&a.t>=.30)delay=Math.max(delay,.85-a.t);
  return !p.down&&delay<wind-.08;
}
function impactAfter(p,m,wind){
  if(!m.line||!m.length)return wind;
  const along=(p.x-m.x)*m.cos+(p.y-m.y)*m.sin;
  return wind+clamp(along-m.radius,0,m.length)*m.active/m.length;
}
export function escapeRoute(g,m,busy,contains){
  // For overlapping threats require an unobstructed footwork exit, including
  // the hero's full collision radius and the rim. A short side step can
  // fit between bridge posts even when a full roll would be blocked.
  const p=g.p,r=16*HERO_SCALE,wild=inField(g),room=wild?min(232,(m.wind-.105)*240):min(144,(m.wind-.16)*240);
  const crossfire=busy.find(({move:b})=>((m.kind==='arrow'&&b.kind==='shield')||
    (m.kind==='shield'&&b.kind==='arrow'))&&cos(m.a-b.a)<.86);
  if(crossfire){
    // Leave time to turn after the first crossing. Compare arrival at the
    // player, not merely bow release vs the start of the shield rush.
    const f=crossfire,impact=impactAfter(p,f.move,f.state==='wind'?f.timer:f.timer-f.move.active);
    if(abs(impact-impactAfter(p,m,m.wind))<.20)return null;
  }
  for(const length of [room,room*.66,room*.42])for(let k=0;k<24;k++){
    const a=k*TAU/24,x=p.x+cos(a)*length,y=p.y+sin(a)*length;
    if(g.ring&&hypot(x,y)>g.ring-r)continue;
    if(contains(m,x,y)||busy.some(f=>!f.move.spent&&contains(f.move,x,y)))continue;
    if(g.mark&&hypot(x-g.mark.x,y-g.mark.y)<g.mark.r+10)continue;
    if(wild&&g.foes.some(f=>{
      if(f.dead||f.withdraw||f.state==='born')return false;
      const dx=f.x-p.x,dy=f.y-p.y,along=dx*cos(a)+dy*sin(a);
      if(along<=0)return false;
      const step=min(length,along);
      return (dx-step*cos(a))**2+(dy-step*sin(a))**2<(f.r+r)**2;
    }))continue;
    if(laneLimit(g,{x:p.x,y:p.y,cos:cos(a),sin:sin(a),length},r)<length-.01)continue;
    return {x,y,a,length};
  }
  return null;
}
export function finishMove(g,e,m){
  if(e.elite){
    e.lastMove=m.kind;
    e.turnBack=m.kind==='charge'&&!m.struck;
    e.recoverSpan=m.rest;
  }
  e.state='recover';e.timer=m.rest;e.restUntil=g.time+m.rest+(e.elite&&!e.boss?1.1:.1);
  if(inField(g)){e.answerUntil=0;e.waitingSince=null}
  if(inField(g)&&e.kind===1&&m.kind==='pounce'&&!m.follow&&!m.struck&&
    g.run.level>=5&&g.time>=(e.nextReturn||0)){
    // A missed leap can lead to one more. The fox must withdraw first,
    // reacquire sight, reserve a lane and tell the second leap from scratch.
    e.timer=.32;e.restUntil=g.time+.49;e.returnUntil=g.time+1.34;
    e.nextReturn=g.time+5.8;e.side*=-1;
  }
  if(e.kind===3){e.retreatA=null;e.retreatUntil=g.time+.28;e.nextRetreat=max(e.nextRetreat||0,g.time+1)}
  e.move=null;e.kx=e.ky=0;
}
export function cancelMove(e,time=.28){
  e.state='recover';e.timer=time;e.move=null;e.vx=e.vy=0;
}
// A missed charge primes the next sweep. It travels back across the fan
// from the opposite side, with a narrower arc and a longer readable tell.
export function returningSweep(m){
  m.reverse=true;m.branch=true;m.side*=-1;
  m.half=1.31;m.wind+=.12;m.active=.365;
  return m;
}
export function flight(g,e,m){
  const p=g.p,x0=m.tip||0,x1=min(m.length*clamp(1-e.timer/m.active),laneLimit(g,m,4));
  m.tip=x1;
  const u=(p.x-m.x)*m.cos+(p.y-m.y)*m.sin,h=clamp(u,x0,x1);
  if(x1>=x0&&u<=x1+m.radius&&hypot(p.x-m.x-h*m.cos,p.y-m.y-h*m.sin)<=m.radius){
    m.spent=true;g.wound(e,m.power);
  }
  if(m.spent||x1<m.length*clamp(1-e.timer/m.active)-.001||e.timer<=0){
    g.fx.flash(m.x+m.cos*x1,m.y+m.sin*x1,12,19,m.a,'#ae6135',.085);
    finishMove(g,e,m);
  }
}
export function prepareMask(g,e,m){
  const w=g.waves;
  e.state='wind';e.timer=m.wind;e.move=m;e.a=m.a;e.vx=e.vy=e.kx=e.ky=0;
  const slots=attackSlots(g);
  w.nextTell=g.time+(g.rule?.38:slots===4?.24:slots===3?.29:.42);
  if(m.counter)e.answerUntil=0;
  if(m.follow)e.returnUntil=0;
  if(m.kind==='arrow')w.nextBow=g.time+1.58;
  g.sound('warn',m.kind==='arrow'?1.27:e.kind===4?.72:1);
}
