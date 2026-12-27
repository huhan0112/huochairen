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
function removeCopies(b,x,n){
  const left=owned(b,x)-n;
  if(x.series===0)b.piles[x.i][x.q]=left;
  else if(left)b.variants[x.id]=left;
  else delete b.variants[x.id];
  b.salvaged[x.q]+=n;
  b.removed[x.id]=(b.removed[x.id]??0)+n;
  if(!left){
    b.unseen.delete(x.id);
    if(b.quickBlade===x.id)b.quickBlade=undefined;
    b.best[x.i]=CATALOGUE.reduce((q,y)=>y.i===x.i&&owned(b,y)?Math.max(q,y.q):q,-1);
  }
}

// Bulk dismantling always leaves one of each exact design. Only an explicit
// single-item confirmation can consume the last unworn copy.
function processSalvage(b,id,commit){
  const single=byId(id);
  if(id!==undefined&&!single)return {...invalid};
  let count=0,crystals=0;
  for(const x of single?[single]:CATALOGUE){
    const n=owned(b,x)-1;
    if(n<=0)continue;
    count+=n;crystals+=SALVAGE[x.q]*n;
    if(commit)removeCopies(b,x,n);
  }
  if(commit)b.crystals+=crystals;
  return {ok:count>0,count,crystals,message:count?
    '分解 '+count+' 件重复装备，墨晶 +'+crystals:'没有可分解的重复装备'};
}
export const salvageInfo=(b,id)=>processSalvage(b,id,false);
export const salvage=(b,id)=>processSalvage(b,id,true);
export function singleInfo(b,id,loadout){
  const x=byId(id);
  if(!x||!owned(b,x)||!loadout?.gear)return {...invalid};
  const worn=loadout.gear[x.i]===x.q&&(loadout.series?.[x.i]??0)===x.series;
  if(worn&&owned(b,x)===1)return {...invalid,message:'正在穿戴，请先卸下'};
  return {ok:true,count:1,crystals:SALVAGE[x.q],message:'分解 '+x.name+' ×1，墨晶 +'+SALVAGE[x.q]};
}
export function salvageOne(b,id,loadout){
  const info=singleInfo(b,id,loadout);
  if(info.ok){
    removeCopies(b,byId(id),1);
    b.crystals+=info.crystals;
  }
  return info;
}
export function exchangeInfo(b,id){
  const x=byId(id);
  if(!x)return {...invalid};
  const crystals=COST[x.q],short=crystals-b.crystals;
  const reason=owned(b,x)?'已拥有'+x.name:b.redeemed.includes(id)?'本款已兑换过，可再次拾得':short>0?'还差 '+short+' 墨晶':'';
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

export function workshopSnapshot({wish,salvaged,redeemed,removed}){
  if(wish===-1&&!salvaged.some(Boolean)&&!redeemed.length)return;
  const records=Object.entries(removed);
  return {version:1,wish,salvaged:salvaged.slice(),redeemed:redeemed.slice(),...(records.length?{removed:records}:{})};
}

// Call once after the stacks have been read, before checking reward totals.
// "earned" always counts actual drops, including the gift, never purchases.
export function restoreWorkshop(b,data,chestCrystals=0){
  const check=ok=>{if(!ok)throw Error('墨晶与行装记录不符')};
  check(Number.isSafeInteger(chestCrystals)&&chestCrystals>=0);
  if(data===undefined){b.crystals=chestCrystals;return}
  check(data?.version===1&&isWish(data.wish)&&data.crystals===undefined);
  const {wish,salvaged,redeemed,removed:rows=[]}=data;
  check(Array.isArray(salvaged)&&salvaged.length===4);
  check(Array.isArray(redeemed)&&redeemed.length<=CATALOGUE.length);
  const purchases=new Set(redeemed);
  check(purchases.size===redeemed.length);
  check(Array.isArray(rows)&&rows.length<=CATALOGUE.length);
  const removed={},legacy=salvaged.slice(),earned=b.earned.slice();
  let crystals=chestCrystals;
  for(const row of rows){
    check(Array.isArray(row)&&row.length===2);
    const [id,n]=row,x=byId(id);
    check(x&&!removed[id]&&Number.isSafeInteger(n)&&n>0&&n<=legacy[x.q]);
    removed[id]=n;legacy[x.q]-=n;
    // When a bought design is gone, one sale must follow its purchase.
    // Reserve that unit until the trade has been paid in full.
    crystals+=(n-Number(purchases.has(id)&&!owned(b,x)))*SALVAGE[x.q];
  }
  const available=new Set(CATALOGUE.filter(x=>!purchases.has(x.id)&&(owned(b,x)||removed[x.id])).map(x=>x.q));
  for(let q=0;q<4;q++){
    const n=salvaged[q];
    check(Number.isSafeInteger(n)&&n>=0&&n<=4e9+50001&&(!legacy[q]||earned[q]+n-legacy[q]>0));
    earned[q]+=n;
    if(available.has(q))crystals+=legacy[q]*SALVAGE[q];
  }
  for(const id of redeemed){
    const x=byId(id);
    check(x&&(owned(b,x)||removed[id])&&crystals>=COST[x.q]);
    earned[x.q]--;crystals-=COST[x.q];
    if(!owned(b,x))crystals+=SALVAGE[x.q];
    if(!available.has(x.q)){
      available.add(x.q);crystals+=legacy[x.q]*SALVAGE[x.q];
    }
  }
  Object.assign(b,{wish,salvaged:salvaged.slice(),redeemed:redeemed.slice(),removed,earned,crystals});
}
