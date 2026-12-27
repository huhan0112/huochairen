import {need} from '../growth.js';
import {advanceOnce} from '../settlement.js';
import {books,blank,nextRoom,ascend} from './scrolls.js';

// The formal scroll owns its receipts. No lookup in the practice ledger.
// Older heroes past a threshold keep that unlock without a fictitious win.
export const volumeFor=kind=>books.find(b=>b.id===kind);
export const volumeAt=level=>books.find(b=>b.level===level);
export function records(level,saved){
  return Object.fromEntries(books.map(({id,level:rank})=>{
    const old=level>rank;
    return [id,saved?{...saved[id]}:{...blank(),elapsed:-1,advanced:old,inherited:old}];
  }));
}
export function validRecords(data,level,downs,ascended=false){
  const v=data.volumes;
  if(v===undefined)return !data.known.some(k=>/^(wind|forge):/.test(k));
  if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==books.length)return false;
  for(const b of books){
    const x=v[b.id];
    if(!x||Array.isArray(x)||![0,1,3,7].includes(x.seals)||typeof x.advanced!=='boolean'||
       typeof x.inherited!=='boolean'||!Number.isFinite(x.elapsed)||
       !(x.elapsed===-1||x.elapsed>=0&&x.elapsed<900))return false;
    if(x.inherited?(!x.advanced||x.seals!==0||x.elapsed!==-1):x.advanced&&x.seals!==7)return false;
    if(x.elapsed>=0&&!data.known.some(k=>k.startsWith(b.id+':')))return false;
    if(x.seals&&x.elapsed<0||level>b.level&&!x.advanced)return false;
    if((x.advanced||x.elapsed>=0)&&(data.stage!==4||b.id==='forge'&&!v.wind.advanced))return false;
    // Existing death rules reset level, while keeping the same scroll and receipts.
    if(!ascended&&downs===0&&(level<b.level&&x.elapsed>=0||level<=b.level&&x.advanced))return false;
  }
  return true;
}
export function barrier(pass,level){
  if(!pass)return false;
  if(level===10)return pass.stage<4;
  const b=volumeAt(level);
  return !!b&&!pass.volumes[b.id].advanced;
}
export const giftsOf=pass=>books.map(b=>!!pass?.volumes?.[b.id]?.advanced);
export const effectClocks=['tailwind','windCD','ward','wardCD'];
export const remainingEffects=g=>effectClocks.map(k=>Math.max(0,g[k]-g.time));
export const complete=x=>x.advanced||x.seals===7;
export const opened=x=>!complete(x)&&x.elapsed>=0&&x.elapsed<300;
export const secondsLeft=x=>x.elapsed<0?0:(opened(x)?300:900)-x.elapsed;
export function tickWindows(pass,dt){
  for(const b of books){
    const x=pass.volumes[b.id];
    if(x.elapsed<0||complete(x))continue;
    const prev=x.elapsed;
    x.elapsed=(prev+dt)%900;
    if(x.elapsed>900-1e-7)x.elapsed=0;
    if(Math.abs(x.elapsed-300)<1e-7)x.elapsed=300;
    if(prev>x.elapsed||dt>=900)pass.message=b.name+'已开 · 五分钟后闭门';
    else if(prev<840&&x.elapsed>=840)pass.message=b.name+'将在一分钟后开门';
  }
}
export function canChallenge(g,b){
  const p=g.passage,x=p.volumes[b.id],s=p.gates[b.id];
  return p.done&&(b.id!=='forge'||p.volumes.wind.advanced)&&
    g.run.level===b.level&&!g.run.choices&&!g.p.down&&opened(x)&&
    p.known.has(b.id+':'+s.id)&&Math.hypot(s.x-g.p.x,s.y-g.p.y)<=150;
}
export function canBreak(g,b){
  const x=g.passage.volumes[b.id];
  return g.passage.done&&(b.id!=='forge'||g.passage.volumes.wind.advanced)&&
    g.run.level===b.level&&!g.run.choices&&!g.p.down&&!x.advanced&&x.seals===7&&g.run.xp>=need(b.level);
}
// A failed write leaves the result screen retryable. The archive writes the
// full scroll in one operation, including the post-breakthrough card offer.
export function persist(pass,save,rollback){
  pass.epoch++;
  try{if(save())return true}catch{ /* A failing storage adapter is retryable. */ }
  rollback();pass.epoch--;
  return false;
}
export function breakthrough(g,b,save){
  if(!canBreak(g,b))return false;
  const p=g.passage,x=p.volumes[b.id],run=g.run,xp=run.xp;
  save.preserve?.();
  if(!advanceOnce(run))return false;
  ascend(x);
  const ok=persist(p,()=>save('break/'+b.level),()=>{x.advanced=false;run.xp=xp;run.choices=null});
  if(ok)delete run.offerDraft;
  return ok;
}
export function progressLabel(pass,b){
  const x=pass.volumes[b.id];
  return complete(x)?'齐备 · '+b.realm:'圆满 · '+b.rooms[nextRoom(x)][0];
}
