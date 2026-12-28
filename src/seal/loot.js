// All per-item weights use basis points. A roll chooses quality first. Slot
// protection never rerolls quality. This module does not import the archive.
import {piece,SERIES} from '../catalogue.js';
import {kit,bonus,labels,amount} from '../equipment.js';
import {RANKS} from '../growth.js';

export const qualities=RANKS.map((r,i)=>({...r,ink:['#5f5646','#206589','#7b4784','#ad5514'][i],
  paper:['#efe9da','#a9d4ec','#d8b8e6','#f4cc7b'][i],
  light:['#fff7e3','#86dcff','#efacff','#ffcb70'][i],pigment:['白','蓝','紫','金'][i]}));
export const trials=[
  {name:'初印',level:5,odds:[8200,1700,100,0],boss:148,
    copy:'短刀与狐影守关，避开山魈的震地与冲撞。'},
  {name:'深印',level:30,odds:[5800,3400,750,50],boss:349,
    copy:'弓盾夹击，提防山魈折枝横扫。'},
  {name:'烬印',level:60,odds:[2600,4800,2000,600],boss:1185,
    copy:'刀盾弓三人阵，接连落枫与地裂。'}
];
export const field=[
  {name:'短刀、狐影、弓手与盾卫',chance:15,odds:[9000,950,50,0]},
  {name:'野外精英',chance:200,odds:[7800,2000,190,10]}
];
export const LIMIT=60, COOLDOWN=45, DROUGHT=180, DUPLICATES=2;
export const FIND_SECONDS=4.4;
export const WISH_RATE=.8;
export const MAX_CLEARS=1+(kit.length-2)*(DUPLICATES+1);
export const slots=kit.map((k,i)=>({...k,values:[k.value,...[
  [3,5,7],[10,16,24],[2,3,4],[2,3,5],[2,3,4],[5,8,12]
][i]]}));
// Reward cards compare a single slot. The fitting room applies set bonuses,
// caps and blade multipliers to the whole proposed outfit separately.
export function pieceChange({i,q},gear){
  const {values,stat}=slots[i],before=values[gear[i]]??0,after=values[q];
  const delta=after-before;
  return {label:labels[stat],before:amount(stat,before),after:amount(stat,after),
    delta,change:delta?amount(stat,delta)+(delta>0?' ↑':' ↓'):'持平'};
}
export const pct=bp=>Number((bp/100).toFixed(4))+'%';
const six=fn=>Array.from({length:6},(_,i)=>fn(i));
export const empty=()=>six(()=>-1);
export const filled=best=>best.reduce((v,x)=>v+(x>=0),0);
export function collection(){
  return {best:empty(),variants:{},herbs:0,piles:six(()=>[0,0,0,0]),runs:[0,0,0],total:0,repeat:0,dry:0,
    gifts:0,rarePity:0,earned:[0,0,0,0],forced:0,fieldTime:0,fieldDrops:0,
    wish:-1,crystals:0,salvaged:[0,0,0,0],redeemed:[],removed:{},unseen:new Set()};
}
// Inventory drafts also run on offline browsers without structuredClone.
// Keep Set membership and nested receipts intact across a failed transaction.
export function copyBook(value){
  if(!value||typeof value!=='object')return value;
  if(value instanceof Set)return new Set(value);
  if(Array.isArray(value))return value.map(copyBook);
  return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,copyBook(v)]));
}
export function quality(odds,random){
  let x=Math.floor(random()*10000);
  for(let i=0;i<4;i++){x-=odds[i];if(x<0)return i}
  throw RangeError('Invalid drop weights');
}
// The original six rows remain the in-memory store for the travel series.
// Only stable IDs cross the save boundary. Never count supplies as equipment.
export const HERB={id:'maple-herb',name:'枫露草',heal:15,description:'战中按 R 服用，入口前受伤会被打断。脱战后也可在行囊服用，共用 18 秒冷却。首领战限一株，重试不返还。'};
export const owned=(book,x)=>x.series===0?book.piles[x.i][x.q]:book.variants[x.id]??0;
// Each design is backed by a real stack or an exact dismantling receipt.
// Historical, rank-only salvage totals never grant a design by themselves.
export const unlocked=(book,x)=>owned(book,x)>0||book.removed[x.id]>0;
export function addPiece(book,x,n=1,reward=true){
  if(x.series===0)book.piles[x.i][x.q]+=n;
  else book.variants[x.id]=owned(book,x)+n;
  book.best[x.i]=Math.max(book.best[x.i],x.q);
  book.unseen.add(x.id);
  if(reward)book.earned[x.q]+=n;
}
export const plainSeries=()=>six(()=>0);
export function schoolOf(gear,series){
  const counts=SERIES.map((_,s)=>gear.filter((q,i)=>q>=0&&series[i]===s).length);
  const max=Math.max(...counts);
  if(max<3)return -1;
  return gear[1]>=0&&counts[series[1]]===max?series[1]:counts.indexOf(max);
}
// Prefer an already worn piece on ties. A series filter only changes the
// slots it can fill, so a partial set cannot strip unrelated equipment.
export function bestOutfit(book,gear,series,only=-1){
  const next=gear.slice(),styles=series.slice();
  for(let i=0;i<6;i++){
    if(only<0){
      const q=book.best[i];
      if(q===gear[i])continue;
      next[i]=q;
      styles[i]=SERIES.findIndex((_,s)=>owned(book,piece(s,q,i))>0);
    }else for(let q=3;q>=0;q--)if(owned(book,piece(only,q,i))){
      next[i]=q;styles[i]=only;break;
    }
  }
  return {gear:next,series:styles};
}
const all=[0,1,2,3,4,5];
// Reuse the fractional slot draw. A wish changes neither quality nor the
// number of RNG calls, including on a first-clear gift or a forced drop.
export function rollSeries(wish,r){
  if(!(wish>=0))return Math.floor(r*SERIES.length);
  if(r<WISH_RATE)return wish;
  const other=Math.floor((r-WISH_RATE)/(1-WISH_RATE)*(SERIES.length-1));
  return other>=wish?other+1:other;
}
function receive(b,q,source,rng,pity=false,except=-1){
  const missing=all.filter(i=>b.best[i]===-1);
  const main=source==='守印',gift=source==='首胜';
  const force=main&&b.repeat>=DUPLICATES&&missing.length>0;
  // Gold always favours a slot still lacking gold. A forced missing slot is
  // itself eligible for that rule, so both protections can fire together.
  const gold=q===3?all.filter(i=>b.best[i]<3):[];
  const pool=(gift||force)&&missing.length?missing:gold.length?gold:gift?all.filter(i=>i!==except):all;
  const draw=rng()*pool.length,slot=Math.floor(draw),series=rollSeries(b.wish,draw-slot);
  const i=pool[slot],before=b.best[i],x=piece(series,q,i),duplicate=unlocked(b,x);
  addPiece(b,x);
  if(!gift)b.herbs++;
  if(main){
    b.repeat=before<0||filled(b.best)===6?0:b.repeat+1;
    if(force)b.forced++;
  }
  if(gift)b.gifts++;
  return {...x,before,source,pity,force,duplicate,upgrade:q>before};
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
// Convert a rare real kill to one chance, not to repeated rewards. The low
// bands have no elite rolls and very little active time between packs.
// Calibrated against fixed route logs; gear, current HP and wins are irrelevant.
export function wildChance(kind,credit=1,level=1){
  const elite=kind===2,base=field[elite?1:0].chance/10000;
  if(credit<=1)return base;
  const phase=Math.max(0,Math.min(1,(level-20)/80));
  const scale=elite ? .8+1.75*phase :
    level<5 ? 2.4 : level<10 ? 7.5 : level<16 ? 2.2 : 1.2+.3*phase;
  return 1-(1-base)**Math.max(1,credit*scale);
}
export function fieldKill(b,kind,activeSeconds,rng=Math.random,credit=1,level=1){
  if(!Number.isInteger(kind)||kind<0||kind>4)return null;
  b.fieldTime+=Math.max(0,activeSeconds);
  if(b.fieldDrops&&b.fieldTime+1e-7<COOLDOWN)return null;
  const elite=kind===2,tier=field[elite?1:0],pity=elite&&b.fieldTime+1e-7>=DROUGHT;
  const chance=wildChance(kind,credit,level);
  if(!pity&&rng()>=chance)return null;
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

// The numeral is only the gear contribution. Blade power is a separate
// multiplier and is never folded into the displayed equipment delta.
export function switchLabel(before,after,gear,best=-1,bladeName){
  if(!gear||before.id!=='plain'&&after.id!=='plain')return after.name;
  const next=after.id==='plain',q=gear[5]<0?best:gear[5];
  if(q<0)return after.name;
  const pieces=filled(gear.slice(0,5)),gain=slots[5].values[q]+(pieces===5?bonus[bonus.length-1][2]:0);
  return (next&&bladeName||after.name)+'　行装 '+(pieces+Number(!next))+' → '+(pieces+Number(next))+'　装备物攻 '+(next?'+':'−')+gain;
}
