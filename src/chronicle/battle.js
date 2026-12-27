import {GuardTrial} from '../jianghu/guard-trial.js';
import {TideTrial} from '../tide-trial.js';
import {Duo} from '../realms/duo.js';
import {available} from './state.js';
import {effectClocks} from '../realms/journey.js';

const tales={
  tide:['沉船之夜','钟声压进水里，仍有一条船逆流而上。','横锤可弹反，震地时先退开。'],
  wind:['无主的背旗','让你看见的枪痕，足足多了一道。','出枪时侧移，让他撞上止马石。'],
  forge:['锁链尽头','锁上有一道窄缝。试着把炉火引向水声。','第三锤引到水道，趁炉心发白击碎。'],
  field:['纸上的镜像','一只狼拖着红线，踩在你的脚印上。','狼王伏身时向侧面闪避。'],
  hills:['界石的回声','影子举起了原本应当替人指路的石头。','石猿举拳时退开，落拳后靠近。'],
  forest:['倒行的旅人','每一道盾牌后面，都有一双沾着灰的鞋。','侧绕盾牌，或用重剑破盾。'],
  bowl:['余火里的钩','它的尾钩穿过铜环，正往反方向用力。','蝎尾扬起时横闪，收势后再追击。'],
  last:['执笔之影','影子在你跨过门槛之前就拔出了剑。','拆开前两道剑势，看清收势再反击。']
};
export function carryMemory(from,to){
  Object.assign(to.p.cooldown,from.p.cooldown);Object.assign(to.p.recharge,from.p.recharge);
  for(const k of effectClocks)to[k]=from[k]>from.time?to.time+from[k]-from.time:0;
}
// Reuse the actual body timing, defences and arena objectives. This encounter
// owns a separate win receipt and cannot settle formal relics or a chest.
const battles=new WeakMap();
export function enterMemory(field,node,sound=()=>{}){
  if(!node?.duel||!available(field,node)||field.saga.battle?.id!==node.id||field.saga.battle.count||
    field.run.choices||field.p.down||field.ended)return null;
  const kit=field.travel,key=node.duel,[caption,verse,hint]=tales[key];
  const volume=key==='wind'||key==='forge',tide=key==='tide';
  let game;
  if(volume){
    game=new Duo(Number(key==='forge'),2,{sound,reduced:field.fx.reduced,gear:kit.gear,series:kit.series,
      travel:{field,run:field.run.snapshot(),kit,passage:field.passage,look:field.p.look,sword:kit.sword}});
  }else if(tide)game=new TideTrial(2,field,sound);
  else{
    const site={kind:'guard',zone:key==='last'?'bamboo':key,rank:key==='last'?4:Math.min(4,1+Math.floor(field.run.level/10)),variant:node.limit>=60?'b':'a'};
    game=new GuardTrial(field,site,sound);
    if(key==='last')game.waves.boss.name=['抹名使','守门之影','观星楼主','代笔人'][field.saga.world];
  }
  const tune=boss=>{
    const factor=Math.max(1,(field.run.stats.power/100+field.run.stats.speed/100)*.36);
    const hp=Math.round(boss.maxHp*(volume?.87:key==='last'?2.35:1.3)*factor);
    boss.hp=boss.maxHp=hp;
    if(!volume)boss.strength*=1+Math.min(2.1,field.run.level*.022);
  };
  if(tide)game.onKeeperSpawn=tune;
  else tune(volume?game.boss:game.waves.boss);
  game.fx.shakeScale=field.fx.shakeScale;game.feedback.visible=field.feedback.visible;
  game.memory={volume,tide,caption,verse,hint,node};carryMemory(field,game);
  battles.set(game,{field,node,battle:field.saga.battle});return game;
}
export function finishMemory(field,game,save){
  const row=battles.get(game),b=field.saga?.battle;
  if(!row||row.field!==field||row.battle!==b||b.count||!available(field,row.node)||game.status!=='won'||game.p.down||
    !Number.isFinite(game.closing)||game.foes.some(e=>!e.dead)||(!game.memory.volume&&!game.waves.defeated))return false;
  b.count=1;let ok=false;
  try{ok=save('quest/duel/'+b.id)===true}catch{}
  if(!ok){b.count=0;return false}
  battles.delete(game);field.jianghu.change();field.jianghu.refresh(field);return true;
}
