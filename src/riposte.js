import {cancelMove} from './duel.js';
import {clearResponse} from './field-balance.js';
import {artPressure,earnIntent} from './weapon-art.js';
import {changePose} from './rig.js';
import {HERO_SCALE,cos,sin} from './math.js';

// The same live contacts that would wound the player earn a counter. Neither
// pressing a key in empty space nor standing inside a forecast is sufficient.
// At 120 Hz the first 24 steps parry, then steps 25–34 only soften a hit.
// The small extension gives a visible input a fair landing frame without
// changing reach, damage, enemy commitment or the guard cooldown.
export const PARRY=.205, GUARD=.290, GUARD_CD=.68;
export const glanceable=m=>['arrow','knife','shield','pounce','sweep'].includes(m);
export const kindOf=e=>e.cause||e.move?.kind||(e.kind===1?'pounce':e.kind===0?'knife':null);
export function guard(g,dir){
  const p=g.p;
  changePose(p,.056);
  p.action={kind:'guard',dir,t:0,dur:.34};
  p.a=dir;p.guardCD=GUARD_CD;p.guardBuffer=0;p.freeze=p.special=p.wait=0;
  p.evade=null;p.dodgeBuffer=0;
  g.sound('cloth',1.16);
}
function signal(g,label,span=.52){
  g.p.answer={label,until:g.time+span};
}
function ready(g,label,time){
  const p=g.p;
  p.counterUntil=g.time+time;
  p.answer=null;
  p.counterName=label;
  g.fx.ring(p.x,p.y,4,63,'#abfff2',.24);
}
export function slip(g,e){
  const p=g.p,ac=p.action;
  if(ac.t>.117||ac.inherited||ac.parried||(!kindOf(e)&&e.mat!=='shade'))return;
  g.stats.perfect++;
  earnIntent(g);
  ready(g,'极闪',p.school===1?1.25:.85);
  if((g.passage?.volumes?.wind.advanced||g.gifts?.[0])&&g.windCD<=g.time){
    g.tailwind=g.time+1.2;g.windCD=g.time+4;
    if(g.note)g.note('踏风');else signal(g,'踏风',1.2);
  }
}
// Return the damage fraction. The blade catches a single incoming attack.
// A slightly early input cushions it, but does not grant a riposte.
export function deflect(g,e){
  const p=g.p,ac=p.action;
  if(ac?.kind!=='guard'||ac.used||ac.t>GUARD||!glanceable(kindOf(e)))return 1;
  ac.used=true;
  const perfect=ac.t<=PARRY;
  if(perfect)g.sound('parry',1.23);
  else g.sound('clink',.89);
  g.fx.flash(p.x+cos(ac.dir)*26,p.y+sin(ac.dir)*26,61*HERO_SCALE,
    perfect?54:27,ac.dir,perfect?'#b8fff4':'#ffd480',.13);
  if(!perfect){signal(g,'格挡');return .4}
  ac.deflected=ac.t;
  p.freeze=Math.max(p.freeze,.045);earnIntent(g);
  g.stats.parries++;g.stats.blocked++;
  g.lastCombat=g.time;
  ready(g,'弹剑',.85);
  // An arrow is spent in flight. Its shooter does not stagger at a distance.
  if(kindOf(e)!=='arrow'&&e.mat==='shade'){
    if(e.move)e.move.spent=true;
    clearResponse(e);
    cancelMove(e,e.boss?.77:.61);
    e.kx=e.ky=0;
    if(e.kind===4)e.open=.85;
  }
  return 0;
}

// Keep one meter per foe, decaying after disengagement without an extra
// per-frame timer. A committed attack can be broken only by an actual parry.
export const posture=(e,t)=>Math.max(0,(e.posture||0)-Math.max(0,t-(e.postureAt||0)-2)*24);
export function specialHit(g,e,ac,blocked){
  if(blocked)return 0;
  const execute=e.brokenUntil>g.time&&e.breakForm!==g.p.formIndex;
  const counter=ac.counter;
  if(!execute&&!counter)return 0;
  if(counter){
    ac.counter=false;ac.answered=e;g.stats.counters++;
    if((g.passage?.volumes?.forge.advanced||g.gifts?.[1])&&g.wardCD<=g.time){
      g.ward=g.time+5;g.wardCD=g.time+12;
      g.note?.('淬骨 · 护劲');g.fx.ring(g.p.x,g.p.y,3,47,'#70ffff',.32);
    }
  }
  if(execute){
    ac.executed=e;
    e.brokenUntil=0;e.bracedUntil=g.time+(e.elite?2.8:1.45);
    g.stats.executions++;
  }
  signal(g,(execute?'处决':g.p.counterName+'反击')+(g.ward>g.time?' · 护劲':''));
  const a=ac.dir;
  g.fx.flash(e.x,e.y,e.r+8,execute?72:46,a,execute?'#ffd175':'#8bfff4',.16);
  g.sound('ring',execute?.86:1.2);
  // Flat weapon-power units keep the finishing blow meaningful against
  // ordinary masks without bypassing a boss's remaining health or phases.
  return execute?3.25:.95;
}
export function press(g,e,ac,blocked){
  if(e.dead||e.withdraw||e.brokenUntil>g.time||e.bracedUntil>g.time){
    if(g.p.weapon.dual&&!e.dummy&&e.dead)artPressure(g,e,ac,blocked);
    return;
  }
  const w=g.p.weapon,c=ac.cut;
  const gain=(c.twin?12:c.strong?26:18)*(w.twoHanded?1.45:w.dual?.92:1);
  const art=artPressure(g,e,ac,blocked);
  const debt=(gain*(blocked?.55:1)*(art?.scale??1)+(ac.answered===e?38:0))*(ac.school===2?1.3:1)+(art?.extra??0);
  e.posture=Math.min(100,posture(e,g.time)+debt*(e.boss?.56:e.elite?.77:1));
  e.postureAt=g.time;
  if(e.posture<100||e.move||e.plan||e.casting||blocked||e.state==='wind'||e.state==='rush')return;
  e.posture=0;e.breakForm=g.p.formIndex;e.brokenUntil=g.time+1.15;
  clearResponse(e);
  cancelMove(e,Math.max(e.state==='recover'?e.timer:0,1.15));
  if(e.kind===4)e.open=Math.max(e.open||0,1.15);
  g.stats.breaks++;
  g.fx.ring(e.x,e.y,5,e.r+42,'#ffcf79',.25);
  g.sound('clink',.71);
}
