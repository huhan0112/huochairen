import {BY_ID} from './weapons.js';
import {changePose} from './rig.js';
import {cos,sin,hypot} from './math.js';

// A weapon family is independent of glamour, quality and equipment ID.
export function resetArt(p){
  p.intent=0;p.links=0;p.linkHeld=false;p.intentFade=p.linkUntil=0;
  p.artFamily=p.weapon.art;
}
export function updateArt(p,t){
  if(p.weapon.art!==p.artFamily)resetArt(p);
  while(p.intent>0&&t>=p.intentFade){p.intent--;p.intentFade+=2}
  if(t>p.linkUntil){p.links=0;p.linkHeld=false}
}
export function earnIntent(g){
  const p=g.p;updateArt(p,g.time);
  if(p.weapon.art!=='flow')return;
  p.intent=Math.min(3,p.intent+1);p.intentFade=g.time+6;
}
export function extendChain(g){
  const p=g.p;updateArt(p,g.time);
  if(p.links&&!p.linkHeld){p.linkUntil+=.6;p.linkHeld=true}
}

// Return additive pressure separately. School multipliers, armour, weapon
// power and critical damage must never multiply a stored resource twice.
export function artPressure(g,e,ac,blocked){
  const p=g.p,cut=ac.cut;
  if(blocked||ac.artSpent||cut.finish||ac.executed===e||e.coal||e.mat!=='shade'||ac.noPressure)return null;
  updateArt(p,g.time);
  if(p.weapon.art==='flow'){
    if(!p.intent||cut.slot==='e')return null;
    const extra=12*p.intent;
    p.intent=0;ac.artSpent=true;
    return {extra,scale:1};
  }
  if(p.weapon.art==='weight'){
    return cut.charged?{extra:0,scale:cut.charged===2?1.60:1.10}:null;
  }
  if(p.weapon.art!=='speed')return null;
  const dx=p.x-e.x,dy=p.y-e.y;
  const behind=(dx*cos(e.a)+dy*sin(e.a))/(hypot(dx,dy)||1)<-.28;
  const n=p.links;
  ac.artSpent=true;
  if(n===6&&(behind||cut.slot)){
    p.links=0;p.linkUntil=0;p.linkHeld=false;
    ac.accent=true;g.sound('clink',1.35);g.sound('ring',1.12);
    return {extra:24,scale:1};
  }
  p.links=Math.min(6,n+(behind?2:1));p.linkUntil=g.time+1.6;p.linkHeld=false;
  if(behind){ac.accent=true;g.sound('mote',1.19)}
  return {extra:0,scale:n>=3&&n<6&&behind?1.15:1};
}

// Re-time the original two-handed grip and descent. The held pose blends
// directly into the high guard, with no second lift after releasing Space.
export function chargedCut(full){
  const base=BY_ID.break,wind=full?.26:.22,span=full?.16:.14;
  const dur=wind+span+(full?.52:.38),a=wind/dur,b=(wind+span)/dur;
  const keys=base.keys.slice(2).map(([t,...v])=>{
    const u=t<=.51?(t-.24)/.27*a:t<=.67?a+(t-.51)/.16*(b-a):b+(t-.67)/.33*(1-b);
    return [u,...v];
  });
  return {...base,name:full?'破岳 · 满蓄':'破岳 · 蓄势',charged:full?2:1,
    damage:base.damage*(full?1.10:.85),breach:full,dur,active:[a,b],chain:1,keys};
}
export function startCharge(g,dir){
  const p=g.p;
  if(p.weapon.art!=='weight'||p.chargeRest>0||p.wound>0||p.down)return false;
  changePose(p,.13);p.a=dir;p.action={kind:'charge',t:0,dur:1.4,dir};
  p.queued=0;p.swap=null;p.wait=0;return true;
}
export function releaseCharge(g){
  const p=g.p,hold=p.action;
  p.action=null;
  if(hold.t<.25-1e-6){
    changePose(p,.09);p.action={kind:'lower',dir:hold.dir,t:0,dur:.12};return;
  }
  g.beginCut(chargedCut(hold.t>=.80-1e-6),hold.dir);
}
export function interruptCharge(p){
  if(p.action?.kind!=='charge')return;
  changePose(p,.12);p.action=null;p.chargeRest=.35;p.queued=0;
}
