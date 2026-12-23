// 只供独立提案使用。与战斗共用现有侠客骨骼、握剑点和装备挂点。
import {SWORDS} from '../src/weapons.js';
import {SLOTS} from '../src/outfit.js';
import {baseStats,apply} from '../src/growth.js';
export const kit=[
  ['竹篾斗笠','armor',2,'细篾晒过三秋，挡得住一程风雨。'],
  ['素布短褐','life',6,'粗布缝了两层，衣襟还留着针脚。'],
  ['缠麻护腕','speed',1,'一圈一圈缠紧，最后系一枚红结。'],
  ['束带布靴','armor',1,'鞋底纳得密，踩过浅滩也不打滑。'],
  ['素环玉佩','crit',1,'旧玉无字，行走时只听一声轻响。'],
  ['素铁剑','power',3,'素铁磨成的直剑，招式与青溪相同。']
].map(([name,stat,value,flavor],i)=>({name,stat,value,flavor,...SLOTS[i]}));
export const bonus=[[3,'life',5],[4,'armor',1],[5,'speed',1],[6,'power',2]];
export const labels={life:'生命上限',power:'物理攻击',speed:'攻击速度',armor:'防御力',crit:'暴击率'};
export const unit=stat=>stat==='speed'||stat==='crit'?'%':'';
export const amount=(stat,n)=>(n>0?'+':'')+n+unit(stat);
export const count=on=>on.filter(Boolean).length;
export const bare=[0,1,2,3,4,1,3,0,2,1,0,4,1,2,3,0,1].reduce((s,k)=>apply(s,[k,0]),baseStats());
export function attributes(on){
  const result={...bare};
  kit.forEach((piece,i)=>{if(on[i])result[piece.stat]+=piece.value});
  for(const [n,k,v] of bonus)if(count(on)>=n)result[k]+=v;
  return result;
}
const steel={...SWORDS[0],name:kit[5].name,id:'plain',steel:'#f1ebdf',edge:'#e9e0cc',color:'#534c40',
  hilt:'#2d2a25',spine:'#686664',tassel:'#b83520',trim:'#a69b85'};
export function player(on,weapon){
  const outfit={};
  kit.forEach((piece,i)=>{
    if(on[i]&&i!==5)outfit[piece.key]={name:piece.name};
  });
  const stats=attributes(on);
  return {outfit,weapon:on[5]?steel:SWORDS[weapon],maxHP:stats.life,hp:stats.life-8};
}
