// All per-item weights use basis points. A roll chooses quality first. Slot
// protection never rerolls quality. This module does not import the archive.
import {kit,bonus} from '../试装.js';
import {RANKS} from '../../src/growth.js';

export const qualities=RANKS.map((r,i)=>({...r,ink:['#5f5646','#206589','#7b4784','#ad5514'][i],
  light:['#fff7e3','#86dcff','#efacff','#ffcb70'][i],pigment:['白','蓝','紫','金'][i]}));
export const trials=[
  {name:'初印',level:12,odds:[8200,1700,100,0],caps:[9,11],pulse:[6.4,14.5,25.2],boss:32,
    copy:'溪畔墨灵先至，留意狐影扑来的红线。'},
  {name:'深印',level:30,odds:[5800,3400,750,50],caps:[12,15],pulse:[4.9,12.5,16.3,23.4,27.4],boss:62,
    copy:'狐影两翼夹击，山魈会沿直线冲阵。'},
  {name:'烬印',level:60,odds:[3000,4800,2000,200],caps:[15,19],pulse:[4.3,7.3,11.3,14.1,17.2,22.8,25.7,28.7],boss:119,
    copy:'落枫连环，山魈的震地与挥扫交错而来。'}
];
export const field=[
  {name:'墨灵、狐影',chance:15,odds:[9000,950,50,0]},
  {name:'野外精英',chance:200,odds:[7800,2000,190,10]}
];
export const LIMIT=60, COOLDOWN=45, DROUGHT=180, DUPLICATES=2;
export const MAX_CLEARS=1+(kit.length-2)*(DUPLICATES+1);
export const slots=kit.map((k,i)=>({...k,values:[k.value,...[
  [3,5,7],[10,16,24],[2,3,4],[2,3,5],[2,3,4],[5,8,12]
][i]]}));
export const pct=bp=>Number((bp/100).toFixed(4))+'%';
const six=fn=>Array.from({length:6},(_,i)=>fn(i));
export const empty=()=>six(()=>-1);
export const filled=best=>best.reduce((v,x)=>v+(x>=0),0);
export function collection(){
  return {best:empty(),piles:six(()=>[0,0,0,0]),runs:[0,0,0],total:0,repeat:0,dry:0,
    gifts:0,rarePity:0,earned:[0,0,0,0],forced:0,fieldTime:0,fieldDrops:0};
}
export function quality(odds,random){
  let x=Math.floor(random()*10000);
  for(let i=0;i<4;i++){x-=odds[i];if(x<0)return i}
  throw RangeError('Invalid drop weights');
}
const pick=(items,rng)=>items[Math.floor(rng()*items.length)];
const all=[0,1,2,3,4,5];
function receive(b,q,source,rng,pity=false,except=-1){
  const missing=all.filter(i=>b.best[i]===-1);
  const main=source==='守印',gift=source==='首胜';
  const force=main&&b.repeat>=DUPLICATES&&missing.length>0;
  // Gold always favours a slot still lacking gold. A forced missing slot is
  // itself eligible for that rule, so both protections can fire together.
  const gold=q===3?all.filter(i=>b.best[i]<3):[];
  const pool=(gift||force)&&missing.length?missing:gold.length?gold:gift?all.filter(i=>i!==except):all;
  const i=pick(pool,rng),before=b.best[i];
  b.piles[i][q]++;b.best[i]=Math.max(before,q);b.earned[q]++;
  if(main){
    b.repeat=before<0||filled(b.best)===6?0:b.repeat+1;
    if(force)b.forced++;
  }
  if(gift)b.gifts++;
  return {i,q,before,source,pity,force,upgrade:q>before};
}
export function settle(b,d,rng=Math.random){
  const tier=trials[d],pity=d===2&&b.dry>=LIMIT-1;
  const q=pity?3:quality(tier.odds,rng);
  if(d===2)b.dry=q===3?0:b.dry+1;
  if(pity)b.rarePity++;
  const result=[receive(b,q,'守印',rng,pity)];
  b.runs[d]++;b.total++;
  if(b.total===1)result.push(receive(b,0,'首胜',rng,false,result[0].i));
  return result;
}
// Wild rewards are independent of completions. Time is measured by the
// caller in *active combat seconds*, including the 45 s lockout.
export function fieldKill(b,kind,activeSeconds,rng=Math.random){
  if(kind<0||kind>2)return null;
  b.fieldTime+=Math.max(0,activeSeconds);
  if(b.fieldDrops&&b.fieldTime<COOLDOWN)return null;
  const elite=kind===2,tier=field[elite?1:0],pity=elite&&b.fieldTime>=DROUGHT;
  if(!pity&&rng()*10000>=tier.chance)return null;
  b.fieldTime=0;b.fieldDrops++;
  return receive(b,quality(tier.odds,rng),'野外',rng,pity);
}
// Rebuild from the immutable pre-equipment sheet. Caps apply once to the sum.
export function dressed(base,on){
  const s={...base},add={life:0,power:0,speed:0,armor:0,crit:0};
  slots.forEach(({values,stat},i)=>{if(on[i]>=0)add[stat]+=values[on[i]]});
  for(const [n,name,value] of bonus)if(filled(on)>=n)add[name]+=value;
  const extra=Math.max(0,s.crit+add.crit-100),fast=Math.min(add.speed,Math.max(0,200-s.speed));
  s.crit=Math.min(100,s.crit+add.crit);s.overflow+=extra;
  s.speed=Math.min(250,s.speed+fast+(add.speed-fast)*.5);
  s.power=Math.round((s.power+add.power+extra*11.5/3)*1e6)/1e6;
  s.life+=add.life;s.armor+=add.armor;
  return s;
}
export const goldMean=()=>{const p=trials[2].odds[3]/10000;return (1-(1-p)**LIMIT)/p};
