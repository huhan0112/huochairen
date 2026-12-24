import test from 'node:test';
import assert from 'node:assert/strict';
import alea from 'alea';
import {duelInput} from './duel-input.mjs';
import {order} from '../src/seal/duel.js';
import {SealTrial,RADIUS,example} from '../src/seal/trial.js';
import {collection,settle,empty,dressed,trials} from '../src/seal/loot.js';
import {NEUTRAL} from '../src/game.js';
import {STEP} from '../src/math.js';
import {SWORDS} from '../src/weapons.js';

function fixed(seed,fn){
  const old=Math.random;Math.random=alea(seed);
  try{return fn()}finally{Math.random=old}
}
test('dungeon tests dodging at three levels and allows breathing room before the boss',()=>{
  assert.deepEqual(trials.map((v,d)=>example(d).level),[12,30,60]);
  assert.deepEqual(order,[[0,1],[4,3],[4,0,3]]);
  for(const a of ['roll','dash']){
    const g=new SealTrial(1);g.step({...NEUTRAL,mx:1,evade:a});
    while(g.p.action)g.step();
    assert.ok(Math.abs(g.p.x-(a==='roll'?161:192))<.02);
    for(let i=0;i<240;i++)g.step({...NEUTRAL,mx:1});
    assert.ok(g.p.x<RADIUS&&g.p.x>RADIUS-20);
  }
});
test('an easy clear gives two distinct pieces once, replay gives one, no XP or duplicate claim',()=>fixed(222,()=>{
  const b=collection(),rng=alea('gift');
  for(let k=0;k<2;k++){
    const g=new SealTrial(0);
    assert.equal(g.collect(b),null);
    const start=g.run.snapshot();
    const policy={};let input;
    for(let i=0;i<11000&&g.status==='fighting';i++){
      if(i%8===0)input={...NEUTRAL,...duelInput(g,2,policy)};
      g.step(input);input.evade=null;
      if(g.waves.boss)assert.equal(g.foes.filter(e=>!e.boss&&!e.dead).length,0);
    }
    assert.equal(g.status,'won');assert.equal(g.waves.defeated,true);
    assert.ok(g.waves.startAt>=g.waves.readyAt-STEP&&g.time-g.closing<1.01);
    assert.ok(g.attacks.quake&&g.attacks.charge);
    assert.deepEqual(g.run.snapshot(),start);assert.equal(g.stats.killed,3);
    const items=g.collect(b,rng);
    assert.equal(items.length,k?1:2);assert.equal(g.collect(b,rng),items);
    if(!k)assert.notEqual(items[0].i,items[1].i);
    const t=g.time;g.step();assert.equal(g.time,t);
    assert.equal(b.total,k+1);assert.equal(b.gifts,1);
  }
}));
test('thirty seconds alone never wins, death and abandonment consume no reward or pity',()=>fixed(27,()=>{
  const b=collection();settle(b,2,()=>0);const before=JSON.stringify(b);
  const trial=new SealTrial(2);trial.step();assert.equal(trial.collect(b),null);
  for(let i=0;i<6000&&trial.status==='fighting';i++)trial.step();
  assert.equal(trial.status,'lost');assert.equal(trial.collect(b),null);
  const g=new SealTrial(0);
  for(let i=0;i<3700;i++){g.p.immune=2;g.step()}
  assert.equal(g.status,'fighting');assert.ok(!g.waves.boss&&!g.waves.defeated);assert.equal(g.waves.guards,2);
  assert.equal(g.collect(b),null);assert.equal(JSON.stringify(b),before);
}));
test('equipped steel applies only while held and never accumulates a set bonus',()=>{
  const gear=Array(6).fill(0),g=new SealTrial(1,{gear});
  const s=dressed(g.base,gear),plain=gear.slice();plain[5]=-1;
  assert.equal(g.p.weapon.id,'plain');assert.deepEqual(g.run.stats,s);
  for(let i=0;i<10;i++){
    g.step({...NEUTRAL,sword:i%3});assert.equal(g.p.weapon,SWORDS[i%3]);
    assert.deepEqual(g.run.stats,dressed(g.base,plain));assert.equal(g.run.stats.power,s.power-5);
    g.step({...NEUTRAL,sword:3});assert.equal(g.p.weapon.id,'plain');assert.deepEqual(g.run.stats,s);
  }
  const none=new SealTrial(0,{gear:empty()});
  none.step({...NEUTRAL,sword:3});assert.equal(none.p.weapon.id,'stream');
});
test('the advanced ring cannot be cleared by attacking continuously in place',()=>fixed('ring',()=>{
  for(const d of [1,2]){
    const g=new SealTrial(d);
    for(let i=0;i<5500&&g.status==='fighting';i++)g.step({...NEUTRAL,auto:true});
    assert.equal(g.status,'lost');assert.ok(g.stats.hurt>=3);assert.ok(g.lastInjury);
  }
}));

test('the five costume joints and the blade match each confirmed loadout on entry',()=>{
  for(let bits=0;bits<64;bits++){
    const gear=empty().map((_,i)=>bits&(1<<i)?(bits+i)%4:-1);
    const g=new SealTrial(0,{gear});
    assert.equal(g.p.look,bits&31);
    assert.equal(g.p.weapon.id,bits&32?'plain':'stream');
    assert.deepEqual(g.run.stats,dressed(g.base,gear));
    gear.fill(-1);assert.equal(g.gear.filter(x=>x>=0).length,bits.toString(2).split('1').length-1);
  }
});
test('dodge accents respect reduced motion, hit stop and the actor clock',()=>fixed(472,()=>{
  const g=new SealTrial(1,{gear:Array(6).fill(0)});
  g.step({...NEUTRAL,my:1,evade:'dash'});
  for(let i=0;i<42;i++)g.step();
  const flow=g.p.stepFlow;
  assert.ok(flow.marks.some(x=>x.landed));
  assert.equal(flow.clock,g.p.clock);
  const t=g.p.clock;g.p.freeze=.05;g.step();
  assert.equal(g.p.clock,t);assert.equal(flow.clock,t);
  g.fx.reduced=true;g.step();assert.equal(g.p.stepFlow,null);
}));
