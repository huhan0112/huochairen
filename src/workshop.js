import {CATALOGUE,SERIES,byId} from './catalogue.js';
import {owned,addPiece,WISH_RATE} from './seal/loot.js';
export {WISH_RATE};

// Save only the ledger. Version 1 prices also price its historical trades.
export const SALVAGE=Object.freeze([1,3,7,15]);
export const COST=Object.freeze([4,10,22,40]);
const isWish=s=>Number.isInteger(s)&&s>=-1&&s<SERIES.length;
export function setWish(b,s){
  if(!isWish(s))return {ok:false,message:'请选择有效的系列'};
  b.wish=s;
  return {ok:true,message:s<0?'已取消祈愿，三系等概率掉落':'已祈愿'+SERIES[s]+'，系列掉率 '+WISH_RATE*100+'%'};
}

const invalid={ok:false,message:'请选择图鉴中的装备',count:0,crystals:0};
// Only the exact same catalogue ID can be a duplicate. Keeping one copy
// preserves best slots, currently worn gear, stored swords and all looks.
function processSalvage(b,id,commit){
  const single=byId(id);
  if(id!==undefined&&!single)return {...invalid};
  let count=0,crystals=0;
  for(const x of single?[single]:CATALOGUE){
    const n=owned(b,x)-1;
    if(n<=0)continue;
    count+=n;crystals+=SALVAGE[x.q]*n;
    if(commit){
      if(x.series===0)b.piles[x.i][x.q]=1;
      else b.variants[x.id]=1;
      b.salvaged[x.q]+=n;
    }
  }
  if(commit)b.crystals+=crystals;
  return {ok:count>0,count,crystals,message:count?
    '分解 '+count+' 件重复装备，墨晶 +'+crystals:'没有可分解的重复装备'};
}
export const salvageInfo=(b,id)=>processSalvage(b,id,false);
export const salvage=(b,id)=>processSalvage(b,id,true);
export function exchangeInfo(b,id){
  const x=byId(id);
  if(!x)return {...invalid};
  const crystals=COST[x.q],short=crystals-b.crystals;
  const reason=owned(b,x)?'已拥有'+x.name:short>0?'还差 '+short+' 墨晶':'';
  return {ok:!reason,count:reason?0:1,crystals,message:reason||'兑取'+x.name+'，墨晶 −'+crystals};
}
export function exchange(b,id){
  const info=exchangeInfo(b,id);
  if(info.ok){
    b.crystals-=info.crystals;
    b.redeemed.push(id);
    addPiece(b,byId(id),1,false);
  }
  return info;
}

export function workshopSnapshot({wish,salvaged,redeemed}){
  if(wish===-1&&!salvaged.some(Boolean)&&!redeemed.length)return;
  return {version:1,wish,salvaged:salvaged.slice(),redeemed:redeemed.slice()};
}

// Call once after the stacks have been read, before checking reward totals.
// "earned" always counts actual drops, including the gift, never purchases.
export function restoreWorkshop(b,data,chestCrystals=0){
  const check=ok=>{if(!ok)throw Error('墨晶与行装记录不符')};
  check(Number.isSafeInteger(chestCrystals)&&chestCrystals>=0);
  b.crystals=chestCrystals;
  if(data===undefined)return;
  check(data?.version===1&&isWish(data.wish)&&data.crystals===undefined);
  const {wish,salvaged,redeemed}=data;
  check(Array.isArray(salvaged)&&salvaged.length===4);
  check(Array.isArray(redeemed)&&redeemed.length<=CATALOGUE.length);
  const purchases=new Set(redeemed);
  check(purchases.size===redeemed.length);
  let crystals=chestCrystals;
  const earned=b.earned.slice();
  // A rank can fund a trade only after at least one original of that rank
  // was acquired. An exchange cannot pay for itself with later duplicates.
  const available=new Set(CATALOGUE.filter(x=>owned(b,x)&&!purchases.has(x.id)).map(x=>x.q));
  for(let q=0;q<4;q++){
    const n=salvaged[q];
    check(Number.isSafeInteger(n)&&n>=0&&n<=4e9+50001&&(!n||earned[q]>0));
    earned[q]+=n;
    if(available.has(q))crystals+=n*SALVAGE[q];
  }
  for(const id of redeemed){
    const x=byId(id);
    check(x&&owned(b,x)>0&&crystals>=COST[x.q]);
    earned[x.q]--;crystals-=COST[x.q];
    if(!available.has(x.q)){
      available.add(x.q);crystals+=salvaged[x.q]*SALVAGE[x.q];
    }
  }
  Object.assign(b,{wish,salvaged:salvaged.slice(),redeemed:redeemed.slice(),earned,crystals});
}
