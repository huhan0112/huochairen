import {copyBook} from './seal/loot.js';
import {need} from './growth.js';

// Rolls belong to a victory, never to a click on "save again". Drafts have
// no references to the live piles, pity counters, wish or workshop arrays.
export function commitSeal(trial,travel,save){
  const {kit,id}=travel;
  if(trial.status!=='won'||!id)return false;
  if(trial.paid)return true;
  if(!trial.draft){
    const book=copyBook(kit.book);
    if(!trial.collect(book))return false;
    trial.draft={id,book,tag:'maple/'+id+'/'+trial.tier+'/'+book.total};
  }
  const draft=trial.draft,live=kit.book;
  if(draft.id!==id||draft.book.total!==live.total+1||kit.remaining(id))return false;
  // The world is stopped. Only the synchronous serializer sees this draft.
  kit.book=draft.book;kit.finish(id);
  let saved=false;
  try{saved=save(draft.tag)===true}catch{}
  finally{kit.book=live;if(!saved)kit.rest.delete(id)}
  if(!saved)return false;
  Object.assign(live,draft.book);trial.paid=true;trial.draft=null;return true;
}

// Keep the same three cards through quota errors even if the user backs out
// of the gate. A new life has its own Journey and cannot inherit the offer.
export function advanceOnce(run){
  const rank=run.level;
  if(run.choices||rank>=100||run.xp<need(rank))return false;
  if(run.offerDraft?.rank===rank){
    run.xp-=need(rank);run.choices=run.offerDraft.choices;
    if(run.level===100)run.xp=0;
  }else{
    if(!run.advance())return false;
    run.offerDraft={rank,choices:run.choices};
  }
  return true;
}
export function commitTideBreak(g,save){
  const p=g.passage,r=g.run,xp=r.xp,epoch=p.epoch;
  if(!p.ready(r))return false;
  save.preserve?.();
  if(!p.ascend(g))return false;
  let saved=false;
  try{saved=save('break/10')===true}catch{}
  if(saved){delete r.offerDraft;return true}
  p.stage=3;p.epoch=epoch;r.xp=xp;r.choices=null;
  return false;
}
