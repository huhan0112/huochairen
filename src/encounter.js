import {inField} from './field-balance.js';
// Fixed curves by area level, never by the current build or equipment.
// The trial supplies its own, fixed threat level. Damage later goes through
// real armour, the existing invulnerability window and the single-hit cap.
export const ROLES=['圆面短刀','双尾狐影','大型墨灵','鹤面弓手','断环盾卫'];
export const WEIGHTS=[1,1.3,3,1.4,2];
export const ROLE_HP=[7.7,8.5,27,6.9,12.5];
// Experience is calibrated to the new pack cadence. Do not scale enemy HP,
// incoming damage, healing credit or the independent field loot roll.
const xpTable=[[1,6],[4,6],[5,7],[9,8],[10,9],[12,9],[20,10],[30,11],[40,12],[60,16],[80,19],[100,23]];
export function rewardUnit(level){
  const j=xpTable.findIndex(([k])=>level<=k);
  if(j<=0)return xpTable[j===0?0:xpTable.length-1][1];
  const [a,lo]=xpTable[j-1],[b,hi]=xpTable[j];
  return lo+(hi-lo)*(level-a)/(b-a);
}
export const killXP=(level,kind)=>Math.round(rewardUnit(level)*(WEIGHTS[kind]??0));
export const band=level=>level<10?0:level<30?1:level<60?2:3;
export function encounterLevel(g){return g.rule?.level??g.run.level}
export function lifeScale(level){
  const n=level-1;
  return (1+n*.024)*(1+Math.min(n*.014,1.37))*(1+Math.min(n*.0053,.65));
}
export function enemyProfile(g,kind){
  const level=encounterLevel(g),n=level-1;
  const base=(100+n*3.7)*(100+n*1.52)/2000;
  const wild=inField(g);
  const hp=ROLE_HP[kind]*lifeScale(level)*(wild?1.15:1);
  return {spawnLevel:level,hp,strength:base*[.163,.225,.23,.185,.197][kind]*(wild?1.1:1),
    resolve:Math.min(1,.12+.88*n/99),xp:killXP(level,kind),
    credit:Math.max(1,Math.round((14+.04*n)*WEIGHTS[kind]))};
}
export function canBlock(e){
  return e.kind===4&&!e.dead&&!e.withdraw&&e.state!=='born'&&e.state!=='recover'&&!(e.open>0);
}
export function covered(e,angle){return canBlock(e)&&Math.cos(angle+Math.PI-e.a)>=.57357644}
export function defend(g,e,angle,cut){
  if(!covered(e,angle)){
    if(canBlock(e)){
      e.guardNote='绕侧';e.guardAt=g.time;
      g.fx.flash(e.x,e.y,26,34,angle,'#aefff2',.12);
    }
    return false;
  }
  const heavy=g.p.weapon.art==='weight'&&cut.charged!==1&&(cut.strong||cut.brace||cut.drop);
  const edge=Math.cos(angle+Math.PI-e.a)<.87;
  e.blockAt=g.time;
  e.guardNote='盾挡';e.guardAt=g.time;
  if(heavy&&(edge||cut.breach||cut.brace||e.guardHits>=1)){
    e.open=cut.charged===2?1.15:1.14+(edge&&cut.brace&&g.p.action?.sample===2?.20:0);e.guardHits=0;e.move=null;e.state='recover';e.timer=.88;
    e.guardNote='破盾';
    g.fx.flash(e.x,e.y,34,76,angle,'#ffbf54',.2);
  }else if(heavy)e.guardHits=(e.guardHits||0)+1;
  g.fx.flash(e.x-Math.cos(angle)*e.r,e.y-Math.sin(angle)*e.r,24,43,angle,'#ffdb8b',.15);
  g.sound('clink',.9);
  // This committed diagonal cleaves the shield on the first impact.
  return !cut.breach;
}
// Only a room that explicitly fits all its actors may skip the sight check.
// A scrolling arena needs the same space for a readable wind-up as the field.
export const foeVisible=(g,e)=>g.ring>0&&!g.land?.limitSight||(
  Math.abs(e.x-g.cam.x)<g.cam.halfW-e.r-9&&
  e.y-g.cam.y > -g.cam.halfH+e.r*2.45+10&&e.y-g.cam.y<g.cam.halfH-e.r);
