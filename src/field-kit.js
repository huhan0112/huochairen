// All durable rewards belong to one scroll. Derived stats, the actor and the
// current encounter never go into storage. Legacy wardrobe choices are
// checked on import, then retired. New cosmetic overrides never affect stats.
import {CATALOGUE,piece,byId,SERIES} from './catalogue.js';
import {owned,unlocked,addPiece,schoolOf,plainSeries,HERB,collection,empty,dressed,trials,LIMIT,DROUGHT,fieldKill} from './seal/loot.js';
import {player} from './equipment.js';
import {canWear} from './attire.js';
import {applyGlamour,dressAppearance} from './glamour.js';
import {workshopSnapshot,restoreWorkshop} from './workshop.js';
import {SWORDS} from './weapons.js';
import {mountIdle} from './rig.js';
import {setLook} from './drape.js';
import {apply,baseStats} from './growth.js';

export const STEEL=player([false,false,false,false,false,true],0).weapon;
export const REST=90, REACH=135;
export const maskOf=gear=>gear.slice(0,5).reduce((m,q,i)=>q<0?m:m|(1<<i),0);
export const baseOf=run=>run.history.reduce(apply,baseStats());
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e9;
const list=(v,n,valid)=>Array.isArray(v)&&v.length===n&&v.every(valid);
const sum=v=>v.reduce((a,b)=>a+b,0);
const check=v=>{if(!v)throw Error('行囊记录不完整')};

// Store counts only once. Reconstruct the best slots and totals, so a bad
// import can never turn an unowned or simulated item into a usable one.
function readKit(t,schema,journal){
  check(t&&list(t.runs,3,count));
  check(t.crystals===undefined&&t.chestCrystals===undefined);
  check(schema===6||t.workshop===undefined&&t.glamour===undefined);
  const b=collection(),gear=empty(),series=plainSeries();
  b.runs=t.runs.slice();b.total=sum(t.runs);b.gifts=+!!b.total;
  if(schema===4){
    check(t.stacks===undefined&&t.worn===undefined&&t.materials===undefined&&t.blade===undefined);
    check(list(t.piles,6,row=>list(row,4,count)));
    t.piles.forEach((row,i)=>row.forEach((n,q)=>{if(n)addPiece(b,piece(0,q,i),n)}));
    check(list(t.gear,6,(q,i)=>Number.isInteger(q)&&q>=-1&&q<4&&(q<0||b.piles[i][q]>0)));
    t.gear.forEach((q,i)=>gear[i]=q);
  }else{
    check((schema===5||schema===6)&&t.piles===undefined&&t.gear===undefined);
    check(Array.isArray(t.stacks)&&t.stacks.length<=CATALOGUE.length);
    for(const row of t.stacks){
      check(Array.isArray(row)&&row.length===2&&typeof row[0]==='string'&&count(row[1])&&row[1]>0);
      const x=byId(row[0]);check(x&&!owned(b,x));addPiece(b,x,row[1]);
    }
    check(list(t.worn,6,(id,i)=>{
      if(id===null)return true;
      const x=typeof id==='string'&&byId(id);
      if(!x||x.i!==i||!owned(b,x))return false;
      gear[i]=x.q;series[i]=x.series;return true;
    }));
    if(t.blade!==undefined){
      const x=typeof t.blade==='string'&&byId(t.blade);
      check(x&&x.i===5&&owned(b,x)&&gear[5]<0);
    }
    check(Array.isArray(t.materials)&&t.materials.length<=1);
    for(const row of t.materials){
      check(Array.isArray(row)&&row.length===2&&row[0]===HERB.id&&count(row[1])&&row[1]>0);
      b.herbs=row[1];
    }
  }
  // Rebuilding a stack is not a new drop. Archives without a read ledger
  // open quietly, even if every slot in the original save was occupied.
  const unseen=t.unseen===undefined?[]:t.unseen;
  check(Array.isArray(unseen)&&unseen.length<=CATALOGUE.length&&new Set(unseen).size===unseen.length);
  for(const id of unseen){const x=byId(id);check(x&&owned(b,x)>0)}
  b.unseen=new Set(unseen);
  if(schema===6){
    restoreWorkshop(b,t.workshop,journal?.crystals);
    if(t.glamour!==undefined)applyGlamour(b,t.glamour);
  }
  // Legacy v4 counts only trial rewards. A fresh slot may already have
  // accrued combat time or equipment before its first shrine victory.
  const wild=schema===4&&t.fieldDrops===undefined?0:t.fieldDrops;
  const elapsed=schema===4&&t.fieldTime===undefined?0:t.fieldTime;
  check(count(wild)&&Number.isFinite(elapsed)&&elapsed>=0&&elapsed<=DROUGHT);
  b.fieldDrops=wild;b.fieldTime=elapsed;
  const found=t.foundHerbs??0;
  check(count(found)&&found<=100000&&found===(journal?.herbs??0));
  if(found)b.foundHerbs=found;
  check(sum(b.earned)===b.total+b.gifts+wild+(journal?.pieces||0));
  // Old duplicates were only recorded by rank. Deduct all newer per-ID
  // receipts first so no sale can fund two different missing chest items.
  const legacy=b.salvaged.slice(),bought=new Set(b.redeemed);
  for(const [id,n] of Object.entries(b.removed))legacy[byId(id).q]-=n;
  for(const [id,n] of journal?.gear??[]){
    const x=byId(id);check(unlocked(b,x));
    legacy[x.q]-=Math.max(0,n-owned(b,x)-(b.removed[id]??0)+Number(bought.has(id)));
  }
  check(legacy.every(n=>n>=0));
  const spent=b.total+wild+found-b.herbs;
  check(spent>=(journal?.aid||0)&&(!journal?.accounted&&t.spentHerbs===undefined||t.spentHerbs===spent));
  if(spent)b.spentHerbs=spent;
  if(b.total)check(b.earned[0]>0&&new Set(CATALOGUE.filter(x=>unlocked(b,x)).map(x=>x.i)).size>=2);
  else check(!t.repeat&&!t.rest?.length);
  for(const key of ['repeat','dry','rarePity','forced']){check(count(t[key]));b[key]=t[key]}
  check(b.repeat<=b.total&&b.repeat<=2&&b.dry<LIMIT&&b.dry<=b.runs[2]&&b.rarePity*LIMIT<=b.runs[2]&&b.rarePity<=b.earned[3]&&b.forced<=b.total);
  check(typeof t.fitted==='boolean'&&(t.fitted||gear.every(q=>q<0)));
  check(Array.isArray(t.rest)&&t.rest.length<=16&&t.rest.every(row=>Array.isArray(row)&&row.length===2&&
    typeof row[0]==='string'&&/^-?\d{1,8},-?\d{1,8}$/.test(row[0])&&Number.isFinite(row[1])&&row[1]>0&&row[1]<=REST));
  check(new Map(t.rest).size===t.rest.length);
  return {book:b,gear,series};
}
export class FieldKit {
  constructor(data,schema=data?.stacks===undefined?4:data.workshop||data.glamour?6:5,journal){
    this.lastTier=data?.lastTier??0;const legacy=data?.style??0;
    check(Number.isInteger(this.lastTier)&&this.lastTier>=0&&this.lastTier<3);
    check(Number.isInteger(legacy)&&legacy>=0&&legacy<3);
    Object.assign(this,data?readKit(data,schema,journal):{book:collection(),gear:empty(),series:plainSeries()});
    check(canWear(this.book,legacy));
    this.book.quickBlade=this.gear[5]>=0?piece(this.series[5],this.gear[5],5).id:data?.blade;
    this.fitted=data?.fitted??false;this.rest=new Map(data?.rest);this.sword=0;
  }
  // Keep the selection in the transaction draft so dismantling rolls it back too.
  get blade(){return byId(this.book.quickBlade)}
  snapshot(accounted=false){
    const {herbs,runs,repeat,dry,rarePity,forced,total,fieldTime,fieldDrops}=this.book;
    const workshop=workshopSnapshot(this.book),glamour=this.book.glamour?.slice();
    if(!total&&!this.book.foundHerbs&&!this.book.crystals&&!this.book.earned.some(Boolean)&&!fieldDrops&&!fieldTime&&!this.lastTier&&!workshop&&!glamour)return null;
    const stacks=CATALOGUE.filter(x=>owned(this.book,x)).map(x=>[x.id,owned(this.book,x)]);
    const worn=this.gear.map((q,i)=>q<0?null:piece(this.series[i],q,i).id);
    return {...(accounted?{spentHerbs:this.book.spentHerbs||0}:{}),...(this.book.foundHerbs?{foundHerbs:this.book.foundHerbs}:{}),...(workshop?{workshop}:{}),...(glamour?{glamour}:{}),...(this.lastTier?{lastTier:this.lastTier}:{}),stacks,worn,materials:herbs?[[HERB.id,herbs]]:[],
      ...(this.book.unseen.size?{unseen:[...this.book.unseen]}:{}),
      ...(this.blade&&!worn[5]?{blade:this.blade.id}:{}),runs:runs.slice(),repeat,dry,rarePity,forced,fieldTime,fieldDrops,
      fitted:this.fitted,rest:[...this.rest]};
  }
  remaining(id){return this.rest.get(id)||0}
  open(level,id,d){return !!id&&trials[d]?.level<=level&&!this.remaining(id)}
  finish(id){this.rest.set(id,REST)}
  // Only active field play counts. Neither a wall clock nor a timer in a
  // sleeping tab can make a tree ready, and a different tree is independent.
  advance(dt){
    for(const [id,t] of this.rest)if(t<=dt+1e-8)this.rest.delete(id);else this.rest.set(id,t-dt);
  }
  combat(dt){
    this.book.fieldTime=Math.min(DROUGHT,this.book.fieldTime+dt);
    if(this.book.fieldTime>DROUGHT-1e-7)this.book.fieldTime=DROUGHT;
  }
  kill(g,foe,rng=Math.random){
    if(foe.mat!=='shade'||!foe.dead||foe.looted)return;
    foe.looted=true;
    const drop=fieldKill(this.book,foe.kind,0,rng,foe.credit??1,foe.spawnLevel??g.run.level);
    if(drop)this.find={...drop,when:g.time,x:foe.x,y:foe.y};
    return drop;
  }
  useHerb(g){
    if(!this.book.herbs||g.p.down||g.p.hp>=g.p.maxHP)return 0;
    const healed=Math.min(HERB.heal,g.p.maxHP-g.p.hp);
    this.book.herbs--;this.book.spentHerbs=(this.book.spentHerbs||0)+1;g.p.hp+=healed;return healed;
  }
  dress(p){
    const mask=dressAppearance(p,this.gear,this.series,this.book.glamour);
    p.school=schoolOf(this.gear,this.series);
    return mask;
  }
  restyle(p){
    const mask=this.dress(p);
    setLook(p,mask);
  }
  attach(g,refresh=true){
    g.travel=this;this.dress(g.p);this.sword=Math.max(0,SWORDS.indexOf(g.p.weapon));
    if(this.fitted){if(this.gear[5]>=0)g.p.weapon=STEEL;if(refresh)this.refresh(g)}
    else if(refresh)this.restyle(g.p);
  }
  attributes(run,card){const base=baseOf(run);return dressed(card?apply(base,card):base,this.gear)}
  refresh(g){
    const {p,run}=g;
    run.stats=this.attributes(run);p.maxHP=run.stats.life;
    p.hp=Math.min(p.maxHP,p.hp); // swapping a jacket never heals
    if(this.fitted||this.book.glamour)this.restyle(p);
  }
  equip(g,next,sword=this.sword,series){
    check(Number.isInteger(sword)&&!!SWORDS[sword]);
    check(list(next,6,q=>Number.isInteger(q)&&q>=-1&&q<4));
    series??=next.map((q,i)=>q<0?0:q===this.gear[i]?this.series[i]:
      SERIES.findIndex((_,s)=>owned(this.book,piece(s,q,i))>0));
    check(list(series,6,(s,i)=>Number.isInteger(s)&&s>=0&&s<SERIES.length&&
      (next[i]<0||owned(this.book,piece(s,next[i],i))>0)));
    const previous=g.p.weapon;
    this.sword=sword;this.gear=next.slice();this.series=series.map((s,i)=>next[i]<0?0:s);
    if(next[5]>=0)this.book.quickBlade=piece(this.series[5],next[5],5).id;
    // Switching among the three base blades does not equip an armour slot.
    if(!this.fitted&&!next.some(q=>q>=0)){
      if(g.p.action&&g.p.weapon!==SWORDS[sword])g.p.swap=g.p.wearSwap=SWORDS[sword];
      else {g.p.weapon=SWORDS[sword];g.p.swap=g.p.wearSwap=null}
      if(g.p.weapon!==previous)mountIdle(g.p);
      return;
    }
    this.fitted=true;
    const weapon=this.gear[5]>=0?STEEL:SWORDS[this.sword];
    // The active cut still owns its sword until the normal swap point.
    if(g.p.action&&g.p.weapon!==weapon)g.p.swap=g.p.wearSwap=weapon;
    else {g.p.weapon=weapon;g.p.swap=g.p.wearSwap=null}
    if(g.p.weapon!==previous)mountIdle(g.p);
    this.refresh(g);
  }
  swapped(g){
    const i=SWORDS.indexOf(g.p.weapon);
    if(i>=0)this.sword=i;
    const q=i<0?(this.blade?.q??this.book.best[5]):-1;
    if(q===this.gear[5])return;
    this.series[5]=q<0?0:this.blade?.series??SERIES.findIndex((_,s)=>owned(this.book,piece(s,q,5))>0);
    this.gear[5]=q;
    if(q>=0){
      this.book.quickBlade=piece(this.series[5],q,5).id;
      this.book.unseen.delete(this.book.quickBlade);
    }
    this.fitted=true;this.refresh(g);
  }
  quickSword(){return this.book.best[5]>=0?STEEL:null}
}
