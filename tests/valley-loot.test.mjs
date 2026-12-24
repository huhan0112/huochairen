import test from 'node:test';
import assert from 'node:assert/strict';
import {field,slots,trials,quality,settle,collection,fieldKill,filled,empty,dressed,LIMIT,MAX_CLEARS} from '../src/seal/loot.js';
import {baseStats} from '../src/growth.js';
const zeros=()=>0,high=()=>.999999;
test('each distribution partitions all 10,000 outcomes, including boundary draws',()=>{
  for(const {odds} of [...field,...trials]){
    const counter=[0,0,0,0];
    for(let i=0;i<10000;i++)counter[quality(odds,()=>(i+.5)/10000)]++;
    assert.deepEqual(counter,odds);
  }
});
test('one first gift across difficulties and a tight 13-clear upper bound for six unique slots',()=>{
  const b=collection();const [main,gift]=settle(b,0,zeros);
  assert.equal(gift.q,0);assert.notEqual(main.i,gift.i);
  assert.equal(MAX_CLEARS,13);
  for(let j=1;j<12;j++)assert.equal(settle(b,j%3,zeros).length,1);
  assert.equal(filled(b.best),5);
  assert.equal(settle(b,0,zeros).length,1);
  assert.equal(b.total,13);assert.equal(b.gifts,1);assert.equal(b.forced,4);
  assert.equal(filled(b.best),6);assert.equal(b.earned[0],14);
  const old=collection();old.best.fill(0);
  const pair=settle(old,1,zeros);
  assert.notEqual(pair[0].i,pair[1].i);
});
test('pity is confined to ember runs, resets on natural gold and favours missing gold slots',()=>{
  const b=collection();
  for(let i=1;i<LIMIT;i++)settle(b,2,zeros);
  assert.equal(b.dry,LIMIT-1);settle(b,0,zeros);
  fieldKill(b,2,200,high);assert.equal(b.dry,LIMIT-1);
  const item=settle(b,2,zeros)[0];
  assert.equal(item.q,3);assert.ok(item.pity);assert.equal(b.dry,0);
  settle(b,2,zeros);assert.equal(b.dry,1);settle(b,2,high);assert.equal(b.dry,0);
  for(let i=0;i<4;i++)settle(b,2,high);assert.deepEqual(b.best,Array(6).fill(3));
  assert.equal(b.rarePity,1);
});
test('wild eligibility, cooldown and the next-elite guarantee are independent of dungeon clears',()=>{
  const b=collection();assert.equal(fieldKill(b,5,900,zeros),null);
  for(const k of [3,4]){
    assert.equal(fieldKill(collection(),k,181,()=>.002),null);
    assert.equal(fieldKill(collection(),k,0,zeros).q,0);
  }
  assert.equal(b.fieldTime,0);assert.ok(fieldKill(b,0,0,zeros));
  assert.equal(fieldKill(b,2,44.9,zeros),null);settle(b,1,zeros);
  assert.ok(fieldKill(b,1,.1,zeros));
  assert.equal(fieldKill(b,2,179,high),null);
  assert.equal(fieldKill(b,1,1,high),null);
  assert.equal(fieldKill(b,2,0,high).pity,true);
  assert.equal(b.fieldTime,0);assert.equal(b.fieldDrops,3);
  assert.equal(fieldKill(b,2,45,()=>.02),null);
});
test('all 24 item ranks are reversible, mixed ranks share small set bonuses, existing caps still apply',()=>{
  const base=Object.freeze(baseStats());
  for(const [i,s] of slots.entries())for(let q=0;q<4;q++){
    const gear=empty();gear[i]=q;
    const result=dressed(base,gear);
    assert.equal(result[s.stat]-base[s.stat],s.values[q]);
    gear[i]=-1;assert.deepEqual(dressed(base,gear),base);
  }
  assert.deepEqual(dressed(base,Array(6).fill(0)),{life:111,power:105,armor:4,speed:102,crit:6,overflow:0});
  const result=dressed({...base,crit:99,speed:249},[0,1,2,1,3,0]);
  assert.equal(result.life,115);assert.equal(result.armor,5);assert.equal(result.speed,250);
  assert.equal(result.crit,100);assert.equal(result.overflow,3);assert.equal(result.power,116.5);
});
