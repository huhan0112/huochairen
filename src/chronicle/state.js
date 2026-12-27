import {campaigns,copy,oral,opening,table,actionText,roadChapters} from './script.js';
import {piece} from '../catalogue.js';
import {Journey,need} from '../growth.js';
import {advanceOnce} from '../settlement.js';
import {unlocked} from '../seal/loot.js';
import {grantTreasure} from '../jianghu/treasure.js';

// The save contains IDs and choices only. Rebuild every reward from the
// authored script. A prefix recognised on old scrolls never pays retroactively.
const check=ok=>{if(!ok)throw Error('主线经历与画卷不符')};
const has=(j,code)=>Array.from(j?.notes?.values()??[]).some(n=>n.code===code);
function evidence(j,pass,maple){
  return {letter:!!j?.letter,answered:!!j?.notes?.has('letter:reply'),herb:has(j,'herb'),fire:has(j,'fire'),
    maple:!!maple,bell:pass?.stage===4,wind:!!pass?.volumes?.wind?.advanced,forge:!!pass?.volumes?.forge?.advanced};
}
export const deeds=g=>evidence(g.jianghu,g.passage,g.travel?.book?.total);
function recognised(e){
  if(e.forge)return 13;
  if(e.wind)return 11;
  if(e.bell)return 9;
  if(e.maple)return 7;
  return e.letter||e.answered?2:0;
}
const previousMark=n=>Math.floor((n-1)/10)*10;
export function newSaga(g,existing=false){
  const old=existing?Math.max(30,previousMark(g.run.level)):30;
  return {world:0,visit:0,opening:2,skip:existing?recognised(deeds(g)):0,legacy:old,open:old,log:new Map(),battle:null,volumes:[],patrol:null};
}
export function sagaSnapshot(s){
  return {world:s.world,visit:s.visit,...(s.opening===2?{opening:2}:{}),skip:s.skip,legacy:s.legacy,open:s.open,log:Array.from(s.log),
    battle:s.battle?{...s.battle}:null,patrol:s.patrol?{...s.patrol}:null,volumes:s.volumes.map(v=>v.map(pair=>pair.slice()))};
}
export function loadSaga(v){return {...v,log:new Map(v.log),battle:v.battle?{...v.battle}:null,patrol:v.patrol?{...v.patrol}:null,volumes:v.volumes.map(v=>v.map(pair=>pair.slice()))}}
// Count only new, ordinary field defeats. A half-finished round keeps the
// size agreed on at the start even if exploration grants another fragment.
export const patrolSize=n=>n<5?5:n<10?7:n<20?9:n<30?11:Math.min(18,10+Math.floor(n/10));
export function patrolDefeat(g,e){
  const s=g.saga,l=g.run.level;
  if(!s||!g.jianghu?.towns||g.ring||g.ended||g.p.down||l>=100||
     !e.dead||e.mission||e.withdraw||e.patrolPaid||e.mat!=='shade'||!(e.xp>0))return 0;
  e.patrolPaid=true;
  const round=s.patrol??={count:0,size:patrolSize(l)};
  if(++round.count<round.size)return 0;
  s.patrol=null;
  const retracing=l<=(s.world?s.open:Math.max(s.open>30?s.open:0,g.passage.volumes.forge.advanced?30:g.passage.volumes.wind.advanced?20:g.passage.done?10:0));
  const xp=Math.round(need(l)*(retracing?.60:l<10?.19:l<30?.25:.32));
  g.jianghu.message='护路 '+round.size+' / '+round.size+' · 修为 +'+xp+(retracing?'　旧路重修':'');
  return xp;
}
export const present=(s,n)=>s.log.has(n.id)||(!n.world&&opening.indexOf(n)>=0&&opening.indexOf(n)<s.skip);
export const pending=s=>campaigns[s.world].find(n=>!present(s,n));
export const questBarrier=(s,level)=>!!s&&level>0&&level<100&&level%10===0&&level>s.open;
export const fullAt=(g,n)=>g.run.level>n||g.run.level===n&&(n===100||g.run.xp>=need(n));
export function closingScene(s,level){
  const arc=campaigns[s.world].filter(n=>n.limit===level);
  return arc.length?arc[arc.length-1]:null;
}
export function nextStory(s,e){
  const n=pending(s);
  if(n?.id==='wayfarer'&&!e.answered){
    if(!e.letter&&!s.log.has('copy'))return e.herb?copy:'letter';
    if(!e.fire||e.letter)return 'fire';
    if(!s.log.has('oral'))return oral;
  }
  const key={mapleSeal:'maple',ferryman:'bell',windSeal:'wind',join:'forge'}[n?.id];
  if(key&&!e[key])return key;
  if(n?.limit&&n.limit>s.open+10)return 'break';
  return n??(s.world<3?'ascend':'ending');
}
export function storyNow(g){
  const s=g.saga;
  if(s.visit!==s.world)return 'return';
  const next=nextStory(s,deeds(g));
  const fight=s.battle&&table.get(s.battle.id);
  if(fight?.gate)return fight;
  const route=typeof next==='string'&&roadChapters[next];
  if(!route)return next;
  const level=route[0].atLevel,pass=g.passage;
  // Enough cultivation opens the gate immediately. If the three relics
  // arrived first, offer the remaining commissions instead of a dead end.
  const paid=next==='bell'?pass.stage===3:pass.volumes[next]?.seals===7;
  if(g.run.level<level||paid&&!fullAt(g,level))return route.find(n=>!s.log.has(n.id))||next;
  return next;
}
export function available(g,node){
  const s=g.saga;
  if(!s||!node||table.get(node.id)!==node||s.log.has(node.id)||s.visit!==(node.world||0))return false;
  if(node.chapter==='side')return !node.requires||s.log.has(node.requires);
  return storyNow(g)===node;
}
export const targetCount=n=>n.duel?1:n.fight||0;
export const fought=(s,n)=>!targetCount(n)||s.battle?.id===n.id&&s.battle.count===targetCount(n);
// The original edition paid a wrist wrap at the courier. Never reinterpret
// that receipt, including when the player saved halfway through the escort.
export function lootFor(node,book,saga){
  const gift=saga?.opening===2&&node.id==='post'?null:
    saga?.opening===2&&node.id==='spool'?[2,0,1]:node.gift;
  const x=gift&&piece(...gift);
  return {itemId:x?.id??null,duplicate:!!(book&&x&&unlocked(book,x)),crystals:node.crystals||0,herbs:node.herbs||0};
}
const bounds=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi;
const ranks=h=>Array.isArray(h)&&h.length===99&&h.every(a=>Array.isArray(a)&&a.length===2&&bounds(a[0],0,4)&&bounds(a[1],0,3));
function allowed(n,e,s){
  if(n.chapter==='side')return !n.requires||s.log.has(n.requires);
  if(n.gate)return !s.world&&pending(s)?.id===n.before&&(!n.prior||s.log.has(n.prior));
  if(n===copy)return e.herb&&pending(s)?.id==='wayfarer';
  if(n===oral)return e.fire&&s.log.has('copy')&&pending(s)?.id==='wayfarer';
  if(n.id==='wayfarer'&&!(e.answered||s.log.has('oral')))return false;
  if(n.id==='mapleSeal'&&!e.maple||n.id==='ferryman'&&!e.bell||n.id==='windSeal'&&!e.wind||n.id==='join'&&!e.forge)return false;
  return pending(s)===n;
}
// The history of an ascended world has 99 choices and a completed chapter.
// Merely changing a world number never unlocks a gate or imports a reward.
export function auditSaga(data,audit){
  const v=data.saga;
  if(v===undefined)return;
  check(data.schema===8&&data.jianghu?.version===2&&v&&bounds(v.world,0,3)&&bounds(v.visit,0,v.world));
  check(v.opening===undefined||v.opening===2);
  check(Array.isArray(v.volumes)&&v.volumes.length===v.world&&v.volumes.every(ranks));
  check(Array.isArray(v.log)&&v.log.length<=table.size);
  if(v.patrol!=null)check(bounds(v.patrol.size,5,18)&&bounds(v.patrol.count,1,v.patrol.size-1)&&v.patrol.count<=data.kills);
  const notes=new Map(data.jianghu.notes.map(([id,kind,code])=>[id,{kind,code}]));
  const e=evidence({notes,letter:has({notes},'letter')},data.passage,data.kit?.runs?.some(Boolean));
  const level=data.run.history.length+1+Number(!!data.run.choices);
  check([0,2,7,9,11,13].includes(v.skip)&&v.skip<=recognised(e));
  check(bounds(v.legacy,30,90)&&v.legacy%10===0&&(v.legacy===30||v.world||data.downs||level>v.legacy));
  check(bounds(v.open,v.world?0:v.legacy,90)&&v.open%10===0);
  const s={world:0,skip:v.skip,log:new Map()};
  let requiredKills=0;
  for(const row of v.log){
    check(Array.isArray(row)&&row.length===2);
    const [id,option]=row,n=table.get(id);
    check(n&&!s.log.has(id)&&bounds(option,0,2)&&actionText(n,option));
    if(n.chapter!=='side'&&(n.world||0)!==s.world){
      check(!pending(s)&&n.world===s.world+1&&n.world<=v.world);s.world++;
    }
    check(allowed(n,e,s));
    if(n.world===v.world||!v.world){
      if(n.limit)check(n.limit<=v.open+10);
    }
    if(n.fight)requiredKills+=n.fight;
    s.log.set(id,option);
    const {itemId,herbs,crystals}=lootFor(n,null,v);
    if(herbs||crystals||itemId)check(data.kit);
    audit.herbs+=herbs;audit.crystals+=crystals;
    if(itemId){audit.gear.set(itemId,(audit.gear.get(itemId)||0)+1);audit.pieces++}
  }
  if(s.world!==v.world){check(s.world===v.world-1&&!pending(s));s.world++}
  if(v.world)check(e.wind&&e.forge&&e.bell);
  const base=v.world?0:v.legacy;
  if(v.open>base)check(s.log.has(closingScene(s,v.open)?.id)&&(data.downs||level>v.open));
  check(level<=v.open+10);
  if(v.battle!==null){
    const b=v.battle,n=table.get(b?.id);
    check(n&&targetCount(n)&&bounds(b.count,0,targetCount(n))&&!s.log.has(n.id)&&allowed(n,e,s));
    check((n.world||0)===v.visit&&(!n.limit||n.limit<=v.open+10));
    if(n.fight)requiredKills+=b.count;
  }
  check(data.kills>=requiredKills);
}

// Keep chapter, choice, resource totals and the exact card offer in the same
// write. On failure no item remains in the bag and the choice is retryable.
function transact(g,save,tag,change){
  const s=g.saga,xp=g.run.xp,choices=g.run.choices,last=g.lastEarn;
  g.saga={...s,log:new Map(s.log),battle:s.battle&&{...s.battle}};
  const ok=g.jianghu.transact(g,()=>save(tag),change);
  if(!ok){g.saga=s;g.run.xp=xp;g.run.choices=choices;g.lastEarn=last}
  else if(g.run.choices)delete g.run.offerDraft;
  return ok;
}
export function takeCommission(g,node,save){
  if(!available(g,node)||!targetCount(node)||g.saga.battle||g.p.down||g.ended)return false;
  return transact(g,save,'quest/start/'+node.id,()=>{g.saga.battle={id:node.id,count:0}});
}
export const storyRate=node=>node.rate??(node.chapter==='side'?.16:node.id==='post'?.28:node.duel?1:node.limit?.83:node.fight?.55:.36);
export function awardStory(g,node,option,save){
  if(!available(g,node)||!fought(g.saga,node)||g.p.down||g.ended||g.run.choices||!bounds(option,0,2)||!actionText(node,option))return false;
  const reward=lootFor(node,g.travel.book,g.saga);
  const n=g.run.level;
  const factor=storyRate(node);
  const xp=n===100?0:Math.round(need(n)*factor);
  const ok=transact(g,save,'quest/'+node.id+'/'+option,()=>{
    g.saga.log.set(node.id,option);
    if(g.saga.battle?.id===node.id)g.saga.battle=null;
    grantTreasure(g.travel.book,reward);
    if(xp){g.run.earn(xp);g.lastEarn=g.time;g.advanceLevel(true)}
  });
  return ok?{...reward,xp}:false;
}
export function confirmRise(g,save){
  const s=g.saga,cap=s.open+10,n=closingScene(s,cap);
  if(g.p.down||g.ended||!n||s.world!==s.visit||!s.log.has(n.id)||g.run.choices||
    g.run.level!==cap||cap>=100||g.run.xp<need(cap))return false;
  save.preserve?.();
  return transact(g,save,'quest/rise/'+s.world+'/'+cap,()=>{
    if(!advanceOnce(g.run))throw Error('修为尚未圆满');g.saga.open=cap;
  });
}
export function readyToCross(g){
  const s=g.saga;
  return !!s&&s.world<3&&s.visit===s.world&&g.run.level===100&&!g.run.choices&&!pending(s)&&!s.battle&&!g.p.down&&!g.ended;
}
export function newWorld(g){
  const s=g.saga;
  g.saga={...s,world:s.world+1,visit:s.world+1,open:0,patrol:null,volumes:[...s.volumes,g.run.snapshot().history]};
  g.run=new Journey();
  g.travel.refresh(g);g.p.hp=g.p.maxHP;g.age=0;g.killsToHeal=0;
}
