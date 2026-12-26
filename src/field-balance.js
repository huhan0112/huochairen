import {cos,sin,PI,hypot} from './math.js';

export const BASIC_DAMAGE=.90, CRITICAL_DAMAGE=1.65, WOUND_GUARD=.85;
export const HEAL_AMOUNT=12, REGEN_DELAY=10;
export const inField=g=>!g.ring&&!g.rule&&!g.practice;
export const basicCut=ac=>!ac.cut.slot&&!ac.cut.reply&&!ac.cut.finish&&!ac.counter;
export const openingBlow=(g,ac)=>!basicCut(ac)||ac.cut.breach||
  (g.p.weapon.twoHanded&&(ac.cut.strong||ac.cut.brace||ac.cut.drop));
export const resisting=(e,t)=>e.standUntil>t&&!(e.brokenUntil>t)&&!e.withdraw&&
  !e.dead&&!e.dummy&&!(e.open>0)&&e.state!=='recover';

export function attackSlots(g){
  if(g.rule)return g.tier===2?2:1;
  const level=g.run.level;
  if(!inField(g))return level<30?1:2;
  return level<5?1:level<30?2:level>=60&&g.waves.phase===3?4:3;
}

// A full sword form counts once, even for a twin-blade double pass. The
// resistance window has a hard end and cannot be refreshed by holding fire.
export function contactResponse(g,e,ac,blocked){
  const t=g.time;
  if(!inField(g)||e.dead||e.boss||e.dummy||e.withdraw||e.brokenUntil>t||e.open>0)return 1;
  if(openingBlow(g,ac)){
    e.pressureHits=0;e.standUntil=e.stepUntil=e.answerUntil=0;
    return 1;
  }
  if(e.standUntil>t)return resisting(e,t)?.08:1;
  if(e.pressureForm!==g.p.formIndex){
    e.pressureForm=g.p.formIndex;
    e.pressureHits=t-e.pressureAt<.92?e.pressureHits+1:1;
    e.pressureAt=t;
    if(e.pressureHits>=3&&t>=(e.braceReady||0)){
      e.pressureHits=0;e.standUntil=t+1.12;e.braceReady=t+2.45;
      e.answerUntil=t+1.12;
      if(e.state==='chase'){
        if(e.kind===0||e.kind===1)e.stepUntil=t+(e.kind===1?.25:.17);
        if(e.kind===3){e.retreatUntil=t+.39;e.nextRetreat=t+2.1}
      }
      if(!blocked&&resisting(e,t)){e.guardNote='稳身';e.guardAt=t}
    }
  }
  if(resisting(e,t))return .08;
  return e.pressureHits>=2?.48:1;
}

// A knife catches one frontal light attack. Shields can intercept an edge
// reaching a nearby ally directly behind them, never a flank or a heavy blow.
export function fieldBlock(g,e,a,ac){
  if(!inField(g)||e.boss||e.dummy||e.withdraw||e.dead||e.open>0||
    e.brokenUntil>g.time||openingBlow(g,ac))return false;
  const t=g.time;
  let guard=null;
  if(e.kind===0&&resisting(e,t)&&e.parriedStand!==e.standUntil&&
    (e.state==='chase'||e.state==='wind')&&cos(a+PI-e.a)>.58){
    guard=e;e.parriedStand=e.standUntil;
  }else if(e.kind!==4&&!e.elite){
    const dx=e.x-g.p.x,dy=e.y-g.p.y,range=hypot(dx,dy);
    if(range<43)return false;
    for(const b of g.foes){
      if(b.kind!==4||b.dead||b.withdraw||b.open>0||b.brokenUntil>t||
        b.state!=='chase'||cos(b.a-a-PI)<.64)continue;
      const x=e.x-b.x,y=e.y-b.y,depth=(x*dx+y*dy)/range;
      if(depth>12&&depth<Math.min(range-14,94)&&Math.abs(x*dy-y*dx)<range*b.r*.94){
        guard=b;break;
      }
    }
  }
  if(!guard)return false;
  guard.blockAt=guard.guardAt=t;guard.guardNote=guard===e?'架刀':'掩护';
  g.fx.flash(guard.x+cos(guard.a)*guard.r,guard.y+sin(guard.a)*guard.r,22,31,a,'#ffdb8b',.11);
  g.sound('clink',.9);
  return true;
}
