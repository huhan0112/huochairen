// All durable rewards belong to one scroll. Derived stats, the actor and the
// current encounter never go into storage. Keep the old cosmetic wardrobe
// available until the player explicitly confirms their first real item.
import {collection,empty,dressed,trials,LIMIT} from '../设计提案/守印/掉落.js';
import {player} from '../设计提案/试装.js';
import {SWORDS} from './weapons.js';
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
function readKit(t){
  check(t&&list(t.runs,3,count)&&list(t.piles,6,v=>list(v,4,count)));
  const b=collection();b.runs=t.runs.slice();b.total=sum(t.runs);b.gifts=+!!b.total;
  b.piles=t.piles.map(row=>row.slice());
  b.piles.forEach((row,i)=>row.forEach((n,q)=>{if(n){b.best[i]=q;b.earned[q]+=n}}));
  check(b.total>0&&sum(b.earned)===b.total+1&&b.earned[0]>0&&b.best.filter(q=>q>=0).length>=2);
  for(const key of ['repeat','dry','rarePity','forced']){check(count(t[key]));b[key]=t[key]}
  check(b.repeat<=2&&b.dry<LIMIT&&b.dry<=b.runs[2]&&b.rarePity*LIMIT<=b.runs[2]&&b.rarePity<=b.earned[3]&&b.forced<=b.total);
  check(list(t.gear,6,(q,i)=>Number.isInteger(q)&&q>=-1&&q<4&&(q<0||b.piles[i][q]>0)));
  check(typeof t.fitted==='boolean'&&(t.fitted||t.gear.every(q=>q<0)));
  check(Array.isArray(t.rest)&&t.rest.length<=16&&t.rest.every(row=>Array.isArray(row)&&row.length===2&&
    typeof row[0]==='string'&&/^-?\d{1,8},-?\d{1,8}$/.test(row[0])&&Number.isFinite(row[1])&&row[1]>0&&row[1]<=REST));
  check(new Map(t.rest).size===t.rest.length);
  return b;
}
export class FieldKit {
  constructor(data){
    this.book=data?readKit(data):collection();this.gear=data?data.gear.slice():empty();
    this.fitted=data?.fitted??false;this.rest=new Map(data?.rest);this.sword=0;
  }
  snapshot(){
    const {piles,runs,repeat,dry,rarePity,forced,total}=this.book;
    if(!total)return null;
    return {piles:piles.map(a=>a.slice()),runs:runs.slice(),repeat,dry,rarePity,forced,
      gear:this.gear.slice(),fitted:this.fitted,rest:[...this.rest]};
  }
  remaining(id){return this.rest.get(id)||0}
  open(level,id,d){return !!id&&trials[d]?.level<=level&&!this.remaining(id)}
  finish(id){this.rest.set(id,REST)}
  // Only active field play counts. Neither a wall clock nor a timer in a
  // sleeping tab can make a tree ready, and a different tree is independent.
  advance(dt){
    for(const [id,t] of this.rest)if(t<=dt+1e-8)this.rest.delete(id);else this.rest.set(id,t-dt);
  }
  attach(g){
    g.travel=this;this.sword=Math.max(0,SWORDS.indexOf(g.p.weapon));
    if(this.fitted){if(this.gear[5]>=0)g.p.weapon=STEEL;this.refresh(g)}
  }
  attributes(run){return dressed(baseOf(run),this.gear)}
  refresh(g){
    const {p,run}=g;
    run.stats=this.attributes(run);p.maxHP=run.stats.life;
    p.hp=Math.min(p.maxHP,p.hp); // swapping a jacket never heals
    if(this.fitted)setLook(p,maskOf(this.gear));
  }
  equip(g,next){
    this.gear=next.slice();this.fitted=true;
    const weapon=this.gear[5]>=0?STEEL:SWORDS[this.sword];
    // The active cut still owns its sword until the normal swap point.
    if(g.p.action&&g.p.weapon!==weapon)g.p.swap=weapon;
    else {g.p.weapon=weapon;g.p.swap=null}
    this.refresh(g);
  }
  swapped(g){
    const i=SWORDS.indexOf(g.p.weapon);
    if(i>=0)this.sword=i;
    const q=i<0?(this.gear[5]<0?this.book.best[5]:this.gear[5]):-1;
    if(q===this.gear[5])return;
    this.gear[5]=q;this.fitted=true;this.refresh(g);
  }
  quickSword(){return this.book.best[5]>=0?STEEL:null}
}
