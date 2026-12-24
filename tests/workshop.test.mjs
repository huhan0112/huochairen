import test from 'node:test';
import assert from 'node:assert/strict';
import alea from 'alea';
import {CATALOGUE,piece} from '../src/catalogue.js';
import {FieldKit} from '../src/field-kit.js';
import {Game} from '../src/game.js';
import {snapshot,restore,validate} from '../src/archive.js';
import {applyGlamour} from '../src/glamour.js';
import {addPiece,collection,settle,fieldKill,owned,LIMIT,DROUGHT,trials} from '../src/seal/loot.js';
import {SALVAGE,COST,WISH_RATE,setWish,salvageInfo,salvage,exchangeInfo,exchange,
  workshopSnapshot,restoreWorkshop} from '../src/workshop.js';

const copy=structuredClone;
function fromStacks(b){
  const c=collection();
  for(const x of CATALOGUE)if(owned(b,x))addPiece(c,x,owned(b,x));
  return c;
}
test('each wish weights all six slots 80/10/10, and clearing it restores equal thirds',()=>{
  assert.deepEqual(trials[2].odds,[2600,4800,2000,600]);
  assert.equal(WISH_RATE,.8);
  for(const s of [0,1,2,-1]){
    const counts=[0,0,0];
    for(let i=0;i<6;i++)for(let j=0;j<30;j++){
      const b=collection(),roll=(i+(j+.5)/30)/6;
      setWish(b,1);assert.equal(setWish(b,s).ok,true);
      const draws=[0,roll,0];
      const [item,gift]=settle(b,0,()=>draws.shift());
      assert.equal(draws.length,0);assert.equal(item.i,i);
      assert.notEqual(gift.i,i);assert.equal(gift.q,0);
      assert.equal(gift.series,s<0?0:s);
      counts[item.series]++;
      const rng=[0,0,roll];
      const wild=fieldKill(b,0,0,()=>rng.shift());
      assert.equal(rng.length,0);assert.equal(wild.id,item.id);
      assert.ok(wild.duplicate);assert.equal(b.herbs,2);
    }
    assert.deepEqual(counts,counts.map((_,k)=>s<0?60:k===s?144:18));
  }
});
test('switches do not affect pity, duplicate protection, field drought, gift or RNG cadence',()=>{
  const a=collection(),b=collection();setWish(b,2);
  for(let i=0;i<LIMIT-1;i++){
    const left=settle(a,2,()=>0),right=settle(b,2,()=>0);
    assert.deepEqual(left.map(x=>[x.i,x.force]),right.map(x=>[x.i,x.force]));
  }
  assert.equal(b.forced,4);assert.equal(b.gifts,1);
  const wild=fieldKill(b,2,DROUGHT,()=>0);
  assert.ok(wild.pity);assert.equal(wild.series,2);assert.equal(b.dry,LIMIT-1);
  const before=copy(b);
  for(const s of [-2,3,1.1,'1',undefined,null,NaN])assert.equal(setWish(b,s).ok,false);
  assert.deepEqual(b,before);
  setWish(b,0);salvage(b);
  const prize=settle(b,2,()=>0)[0];
  assert.equal(prize.series,0);assert.ok(prize.pity);assert.equal(b.rarePity,1);
});
test('preview, single-ID and bulk salvage retain one of every exact item and keep all rewards',()=>{
  const b=collection();
  for(const x of CATALOGUE)addPiece(b,x,3);
  const before=copy(b),id=piece(2,3,5).id;
  const one=salvageInfo(b,id),bulk=salvageInfo(b);
  assert.deepEqual(b,before);assert.equal(one.count,2);assert.equal(one.crystals,30);
  assert.equal(bulk.count,144);assert.equal(bulk.crystals,36*SALVAGE.reduce((a,b)=>a+b));
  assert.deepEqual(salvage(b,id),one);assert.equal(owned(b,piece(1,3,5)),3);
  assert.equal(salvage(b).count,142);
  assert.deepEqual(b.best,before.best);assert.deepEqual(b.earned,before.earned);
  assert.equal(b.crystals,bulk.crystals);assert.deepEqual(b.salvaged,[36,36,36,36]);
  for(const x of CATALOGUE)assert.equal(owned(b,x),1);
  const after=copy(b);
  for(const key of [id,null,'','maple-herb','missing',undefined])assert.equal(salvage(b,key).ok,false);
  assert.deepEqual(b,after);
});
test('any missing catalogue item can be bought once with no drops, herbs or pity credited',()=>{
  for(const x of CATALOGUE){
    const b=collection(),spare=piece((x.series+1)%3,0,0);
    addPiece(b,spare,COST[x.q]+1);salvage(b);
    const before=copy(b),quote=exchangeInfo(b,x.id);
    assert.ok(quote.ok);assert.deepEqual(b,before);
    assert.deepEqual(exchange(b,x.id),quote);
    assert.equal(owned(b,x),1);assert.equal(b.crystals,0);
    assert.equal(b.best[x.i],x.q);assert.deepEqual(b.earned,before.earned);
    assert.deepEqual([b.total,b.herbs,b.gifts,b.fieldDrops,b.dry,b.rarePity],[0,0,0,0,0,0]);
    assert.ok(COST[x.q]>SALVAGE[x.q]);
    addPiece(b,x);salvage(b,x.id);
    assert.equal(b.crystals,SALVAGE[x.q]);assert.equal(owned(b,x),1);
    const after=copy(b);
    for(const id of [x.id,'maple-herb','bogus',undefined,piece(x.series,3,(x.i+1)%6).id])
      assert.equal(exchange(b,id).ok,false);
    assert.deepEqual(b,after);
    const c=fromStacks(b);restoreWorkshop(c,workshopSnapshot(b));assert.deepEqual(c,b);
  }
});
test('the ledger preserves empty wishes and rejects invalid, unfunded or circular trades atomically',()=>{
  const b=collection();restoreWorkshop(b,undefined);
  assert.equal(workshopSnapshot(b),undefined);
  setWish(b,0);const saved=workshopSnapshot(b);
  const c=collection();restoreWorkshop(c,saved);assert.deepEqual(c,b);
  const a=piece(1,0,2),gold=piece(2,3,5);
  addPiece(b,a,41);salvage(b);exchange(b,gold.id);
  const ledger=workshopSnapshot(b);
  const bad=[null,{...ledger,version:2},{...ledger,wish:'2'},{...ledger,crystals:10},
    ...[[],[-1,0,0,0],[40.5,0,0,0],[39,0,0,0],[40,1,0,0],[0,0,0,3]].map(salvaged=>({...ledger,salvaged})),
    ...[[gold.id,gold.id],['mine'],[piece(2,2,5).id]].map(redeemed=>({...ledger,redeemed}))];
  for(const data of bad){
    const fresh=fromStacks(b),before=copy(fresh);
    assert.throws(()=>restoreWorkshop(fresh,data));assert.deepEqual(fresh,before);
  }
  const h=fromStacks(b);restoreWorkshop(h,ledger);
  ledger.salvaged[0]=0;ledger.redeemed.pop();
  assert.deepEqual(h,b);
});
test('mixed field and shrine rewards preserve earned by rank across repeated workshop round trips',()=>{
  const rng=alea('workshop-ledger'),b=collection();setWish(b,1);
  for(let i=0;i<300;i++){
    const drop=i%2?settle(b,i%3,rng)[0]:fieldKill(b,2,DROUGHT,rng);
    if(drop.duplicate)salvage(b,drop.id);
    const x=CATALOGUE[Math.floor(rng()*CATALOGUE.length)];
    exchange(b,x.id);
    const c=fromStacks(b);restoreWorkshop(c,workshopSnapshot(b));
    assert.deepEqual(c.earned,b.earned);assert.equal(c.crystals,b.crystals);
    assert.deepEqual(workshopSnapshot(c),workshopSnapshot(b));
    assert.equal(c.earned.reduce((s,v)=>s+v),b.total+b.fieldDrops+b.gifts);
  }
  assert.ok(b.redeemed.length>0);
});
test('schema 6 saves a wish before the first drop, then keeps the worn sword and cosmetic after salvage',()=>{
  const g=new Game({seed:'workshop-scroll',quiet:true}),k=new FieldKit(),b=k.book;
  k.attach(g);setWish(b,2);
  const save=()=>JSON.parse(JSON.stringify(snapshot(g)));
  assert.equal(save().schema,6);assert.equal(restore(save()).travel.book.wish,2);
  const blade=piece(2,0,5),look=piece(1,0,5),gold=piece(2,3,1);
  for(const item of [blade,look]){
    setWish(b,item.series);
    for(let i=0;i<21;i++){
      const rolls=[0,(5+.25)/6];
      assert.equal(fieldKill(b,2,DROUGHT,()=>rolls.shift()).id,item.id);
    }
  }
  k.equip(g,[-1,-1,-1,-1,-1,0],0,[0,0,0,0,0,2]);
  applyGlamour(b,[null,null,null,null,null,look.id]);k.restyle(g.p);
  const stats=copy(g.run.stats),earned=copy(b.earned);
  assert.equal(salvage(b).crystals,40);assert.ok(exchange(b,gold.id).ok);
  const data=save(),h=restore(data);
  assert.deepEqual(h.run.stats,stats);assert.equal(h.travel.blade.id,blade.id);
  assert.deepEqual(h.travel.book.glamour,b.glamour);assert.equal(h.p.glamourBlade,true);
  assert.deepEqual(h.travel.book.earned,earned);assert.equal(h.travel.book.crystals,0);
  for(const x of [blade,look,gold])assert.equal(owned(h.travel.book,x),1);
  assert.deepEqual(h.travel.snapshot(),data.kit);
  const downgraded=copy(data);downgraded.schema=5;assert.throws(()=>validate(downgraded));
  data.kit.workshop.salvaged[0]++;assert.throws(()=>validate(data));
});
