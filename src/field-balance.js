import {cos,sin,PI,hypot} from './math.js';

export const BASIC_DAMAGE=.90, CRITICAL_DAMAGE=1.65, WOUND_GUARD=.85;
export const HEAL_AMOUNT=12, REGEN_DELAY=10;
export const inField=g=>!g.ring&&!g.rule&&!g.practice;
export const basicCut=ac=>!ac.cut.slot&&!ac.cut.reply&&!ac.cut.finish&&!ac.counter&&!ac.answered;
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
export function clearResponse(e){
  e.pendingStand=null;e.waitingSince=null;
  e.standUntil=e.stepUntil=e.answerUntil=e.returnUntil=e.pressureHits=e.feintUntil=0;
  e.pressureAt=-10;e.retryThreat=0;
}
function brace(e,t,blocked){
  e.pressureHits=0;e.pendingStand=null;e.standUntil=t+1.12;e.braceReady=t+2.45;
  e.answerUntil=e.standUntil;e.standStart=t;e.caught=false;
  if(e.kind===0||e.kind===1)e.stepUntil=t+(e.kind===1?.25:.17);
  if(!blocked){e.guardNote='稳身';e.guardAt=t}
}
export function advanceResponse(e,t){
  if(e.withdraw||e.lastChance||e.dead||e.brokenUntil>t||e.open>0){
    clearResponse(e);return;
  }
  const next=e.pendingStand;
  if(!next)return;
  if(t>next.expires||e.move||e.state==='wind'||e.state==='rush'){e.pendingStand=null;return}
  if(t+1e-7<next.at)return;
  if(e.state==='recover'&&e.timer<=.01)e.state='chase';
  if(e.state==='chase'&&!(e.stun>0)&&!(e.restUntil>t))brace(e,t,false);
}

// A full sword form counts once, even for a twin-blade double pass. The
// resistance window has a hard end and cannot be refreshed by holding fire.
export function contactResponse(g,e,ac,blocked){
  const t=g.time;
  if(!inField(g)||e.boss||e.dummy)return 1;
  if(e.dead||e.withdraw||e.lastChance||e.brokenUntil>t||e.open>0||!basicCut(ac)||ac.executed===e||ac.cut.charged===2){clearResponse(e);return 1}
  if(e.standUntil>t){
    if(g.p.formIndex!==e.pressureForm&&openingBlow(g,ac)){
      e.pressureForm=g.p.formIndex;e.standUntil=Math.max(t,e.standUntil-.25);
      e.answerUntil=Math.min(e.answerUntil,e.standUntil);
    }
    return resisting(e,t)?.08:1;
  }
  if(e.pendingStand){
    // Later taps still move the model. They cannot keep stopping its recovery clock.
    e.stun=Math.min(e.stun||0,Math.max(0,e.pendingStand.at-t));
    return 1;
  }
  if(e.state==='wind'||e.state==='rush'||e.move){e.pressureHits=0;return 1}
  if(e.pressureForm!==g.p.formIndex){
    e.pressureForm=g.p.formIndex;
    e.pressureHits=t-e.pressureAt<.92?e.pressureHits+1:1;
    e.pressureAt=t;
    if(e.pressureHits>=3&&t>=(e.braceReady||0)){
      if(e.state==='recover'||e.restUntil>t){
        const resumeAt=t+(e.stun||0);
        const at=Math.max(resumeAt+(e.state==='recover'?Math.max(0,e.timer||0):0),e.restUntil||0);
        e.pendingStand={at,resumeAt,expires:t+.75};e.pressureHits=0;
        return 1;
      }
      if(e.state==='chase')brace(e,t,blocked);
    }
    if(e.pressureHits===2)e.setFeetAt=t;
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
  if(e.kind===0&&resisting(e,t)&&!e.caught&&
    (e.state==='chase'||e.state==='wind')&&cos(a+PI-e.a)>.58){
    guard=e;e.caught=true;
  }else if(e.kind!==4&&!e.elite){
    const dx=e.x-g.p.x,dy=e.y-g.p.y,range=hypot(dx,dy);
    if(range<43)return false;
    for(const b of g.foes){
      if(b.kind!==4||b.dead||b.withdraw||b.open>0||b.brokenUntil>t||b.coverTarget!=null&&b.coverTarget!==e.id||
        b.state!=='chase'||cos(b.a-a-PI)<.64)continue;
      const x=e.x-b.x,y=e.y-b.y,depth=(x*dx+y*dy)/range;
      if(depth>12&&depth<Math.min(range-14,94)&&Math.abs(x*dy-y*dx)<range*b.r*.94){
        guard=b;b.coverTarget=e.id;break;
      }
    }
  }
  if(!guard)return false;
  guard.blockAt=guard.guardAt=t;guard.guardNote=guard===e?'架刀':'掩护';
  g.fx.flash(guard.x+cos(guard.a)*guard.r,guard.y+sin(guard.a)*guard.r,22,31,a,'#ffdb8b',.11);
  g.sound('clink',.9);
  return true;
}
