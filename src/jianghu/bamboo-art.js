import {laneLimit} from '../duel.js';
import {HERO_SCALE} from '../math.js';

const {abs,min,max,hypot}=Math;
const HERO_RADIUS=16*HERO_SCALE;

// Inspect health only when proposing a fresh attack. Damage cannot turn a
// committed thrust into a feint or rotate a blade that is already moving.
export function bambooPhase(e){
  if(e.rank===2)return 1;
  if(e.rank===3)return 2;
  return e.hp>e.maxHp*.70?1:e.hp>e.maxHp*.35?2:3;
}

// The original swept point is the blade tip. Send the hand out first and
// let the stride follow. A short lane cannot send the body backwards.
export function bambooTravel(to,length){
  return to-min(75,max(0,length-52),to*.75);
}

function ready(g,e){
  return !e.dead&&e.hp>0&&!e.withdraw&&!e.dummy&&!(e.open>0)&&
    !(e.brokenUntil>g.time)&&!g.p.down&&!g.waves.returning;
}

// The guard rooms have rectangular walls inside their enclosing ring. A
// parry is optional even in a corner: keep a walkable exit on either side
// of the locked blade, clear of both posts and living guards.
function sideRoom(g,m){
  const {x,y}=g.p,{halfW,halfH}=g.arena;
  const length=min(60,(m.wind-(m.feint||0)-.16)*240);
  // An inward diagonal can be the sole viable exit at a square corner.
  for(const side of [-1,1])for(const slant of [0,-.6,.6,-.75]){
    const lateral=side*Math.sqrt(1-slant*slant);
    if(length*abs(lateral)<=m.radius+HERO_RADIUS)continue;
    const cos=m.cos*slant-m.sin*lateral,sin=m.sin*slant+m.cos*lateral;
    if(abs(x+cos*length)>halfW||abs(y+sin*length)>halfH)continue;
    if(laneLimit(g,{x,y,cos,sin,length},HERO_RADIUS)<length-.01)continue;
    if(g.foes.some(f=>{
      if(f.dead||f.withdraw)return false;
      const dx=f.x-x,dy=f.y-y,along=dx*cos+dy*sin;
      if(along<=0)return false;
      const d=min(length,along);
      return hypot(dx-d*cos,dy-d*sin)<f.r+HERO_RADIUS;
    }))continue;
    return true;
  }
  return false;
}

// Decorate GuardWaves.direct's already locked, clipped pounce. Do not spend
// a reply or advance the sequence until the normal attack slot is granted.
export function bambooPlan(g,e,m){
  if(g.site.kind!=='guard'||g.site.zone!=='bamboo'||!e.boss||e.actor!=='bamboo'||e.rank<2)return m;
  if(!ready(g,e)||!sideRoom(g,m))return null;
  const phase=bambooPhase(e);
  m.bamboo=e.replyUntil>g.time?'reply':phase===1?'straight':
    phase===3&&!e.bambooMix?'feint':'first';
  if(m.bamboo==='feint'){
    m.feint=.30;
    m.wind+=m.feint;
  }
  m.bodyTravel=bambooTravel;
  return m;
}

export function bambooCommit(e,m){
  if(!m.bamboo)return;
  if(m.bamboo!=='reply')e.formPhase=bambooPhase(e);
  e.replyUntil=0;
  if(m.bamboo!=='reply')e.bambooMix=m.bamboo==='feint';
}

export function bambooRecover(g,e,m,parried){
  if(!m.bamboo||!ready(g,e))return;
  if(parried){
    g.waves.nextTell=max(g.waves.nextTell,g.time+e.timer);
    return;
  }
  if(m.bamboo!=='first')return;
  // Settle the lead foot before reacquiring. A broken rhythm, lost sight
  // or a blocked line times out instead of banking a later surprise stab.
  e.timer=e.recoverSpan=.34+.10;
  e.restUntil=g.time+e.timer;
  e.replyUntil=e.restUntil+.25;
  g.waves.nextTell=max(g.waves.nextTell,e.restUntil);
}
