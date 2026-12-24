import {test} from 'node:test';
import assert from 'node:assert/strict';
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {Land} from '../src/world.js';
import {FieldKit} from '../src/field-kit.js';
import {Journey,need} from '../src/growth.js';
import {Passage,OPEN,CYCLE,GRID,REVEAL,ferry,distance,landmarkKey} from '../src/passage.js';
import {nearbyShrines} from '../src/maple-shrine.js';
import {snapshot,restore,validate} from '../src/archive.js';
import {example} from '../src/seal/trial.js';
import {challenge,TideTrial,completeRoom} from '../src/tide-trial.js';
import {tideInput} from './tide-input.mjs';
import {STEP} from '../src/math.js';
import {SWORDS} from '../src/weapons.js';
Math.random=alea('paper-and-tide');
const sector=40960;
const bearing=s=>(Math.round(Math.atan2(s.y,s.x)*4/Math.PI)+8)%8;
function level(g,n,xp=0){
  g.run=new Journey({history:example(1).history.slice(0,n-1),xp});
  g.p.hp=g.p.maxHP=g.run.stats.life;g.passage?.observe(g);
}
function move(g,s,y=0){
  g.p.x=s.x;g.p.y=s.y+y;g.passage.observe(g);
}
function traveller(n=1,xp=0){
  const g=new Game({seed:'tide-preview',wide:true,quiet:true});
  new FieldKit().attach(g);level(g,n,xp);return g;
}
function dock(n=10,xp=need(10)){
  const g=traveller(n,xp);
  move(g,g.passage.gate,72);return g;
}
test('100 seeds spread both sites over all bearings with 5 opening biomes and no compass lock',()=>{
  const bells=new Set(),trees=new Set(),homes=new Set();
  for(let i=0;i<100;i++){
    const seed='survey'+i,land=new Land(seed,true),s=ferry(land);
    const tree=nearbyShrines(land,0,0)[0],other=new Land(seed,true);
    const around=nearbyShrines(land,s.x,s.y)[0];
    assert.equal(land.atlas.span,5760);
    assert.equal(new Set(land.atlas.opening.values()).size,6);
    assert.ok(distance(s,around)>=4940);
    assert.ok(Math.hypot(tree.x,tree.y)>3900);
    assert.ok(Math.hypot(s.x,s.y)>=6620&&Math.hypot(s.x,s.y)<12000);
    assert.ok(Math.abs(land.river(s.x,s.y-115))<100);
    bells.add(bearing(s));trees.add(bearing(tree));homes.add(land.atlas.sample(0,0).zone.type);
    const far=ferry(other,-11,44);assert.ok(distance(far,{x:-11*sector,y:44*sector})<12000);
    assert.deepEqual(ferry(other),s);assert.deepEqual(ferry(land,-11,44),far);
    assert.equal(land.chunks.size,0);
  }
  assert.deepEqual([bells.size,trees.size,homes.size],[8,8,5]);
});
test('no initial armours, no phantom gear, and shrine begins at five',()=>{
  const g=traveller(),k=g.travel;
  assert.equal(g.p.look,0);assert.ok(k.gear.every(q=>q===-1));assert.equal(g.run.stats.armor,0);
  assert.deepEqual(k.attributes(g.run),g.run.stats);
  assert.equal(k.open(4,'1,1',0),false);assert.equal(k.open(5,'1,1',0),true);
  assert.deepEqual(SWORDS.map(w=>[w.width,w.length,w.speed]),[[8.24,91,1],[18.75,140.8,.578],[5.46,66.88,1.18]]);
});
test('fog covers unseen land; hints and backtracking never leak pins, trails or monster positions',()=>{
  const g=traveller(5),p=g.passage,t=nearbyShrines(g.land,0,0)[0],s=p.gate;
  assert.ok(p.seen(0,0));assert.ok(!p.seen(0,REVEAL+GRID));assert.ok(!p.seen(s.x,s.y));
  const first=p.snapshot();assert.equal(p.toggle(g),false);assert.match(p.rumour(g),/枫/);
  assert.deepEqual(p.snapshot(),first);
  move(g,t,610);assert.equal(p.known.size,0);
  move(g,t,140);assert.equal(p.known.size,1);assert.ok(p.toggle(g));
  level(g,10);assert.match(p.rumour(g),/钟声/);assert.equal(p.tide,-1);
  move(g,s);assert.equal(p.known.size,2);assert.ok(p.open);
  const negative={x:-46010,y:-66000};move(g,negative);
  const state=p.snapshot();move(g,t,140);move(g,s);move(g,negative);
  assert.deepEqual(p.snapshot(),state);
  assert.deepEqual(Object.keys(state).sort(),['focus','known','layout','pages','stage','tide']);
  assert.ok(state.pages.every(([,bits])=>bits.length===64));
  const g2=restore(snapshot(g));assert.deepEqual(g2.passage.snapshot(),state);
  assert.ok(g2.passage.seen(negative.x,negative.y));assert.ok(!g2.passage.seen(negative.x+2800,negative.y));
  assert.deepEqual(g2.passage.focusSite(),{...t,kind:'maple'});
  assert.equal(g2.passage.known.get(landmarkKey(s)).id,s.id);
  assert.equal(traveller().passage.known.size,0);
});
test('discovery before level 10, exact opening boundaries, distance and active time survive reload',()=>{
  const g=dock(9,0),p=g.passage;
  assert.equal(p.tide,-1);assert.equal(challenge(g),null);p.advance(181);assert.equal(p.tide,-1);
  level(g,10);assert.equal(p.tide,0);assert.ok(p.canEnter(g));
  move(g,p.gate,152);assert.equal(challenge(g),null);move(g,p.gate,148);
  p.advance(OPEN-STEP);assert.ok(p.open);p.advance(STEP);assert.equal(p.open,false);
  assert.equal(p.remaining,600);assert.equal(challenge(g),null);
  const a=restore(snapshot(g));assert.equal(a.passage.tide,OPEN);
  a.passage.advance(600-STEP);assert.ok(!a.passage.open);a.passage.advance(STEP);
  assert.equal(a.passage.tide,0);assert.ok(a.passage.canEnter(a));
  a.passage.advance(CYCLE*3+13);assert.equal(a.passage.tide,13);
});
test('live defenders, tide eyes and keeper grant 3/2/1 once even if the entry was sealed mid-fight',()=>{
  Math.random=alea(0);
  let g=dock(10,need(10)+39);
  const base=g.run.snapshot(),other=dock();
  assert.equal(g.advanceLevel(),false);assert.equal(g.passage.ascend(g),false);
  g.passage.advance(OPEN-.02);
  for(let i=0;i<3;i++){
    const trial=i===0?challenge(g):new TideTrial(i,g);
    assert.ok(trial);assert.equal(completeRoom(g,trial),false);
    for(let k=0;k<120*65&&trial.status==='fighting';k++){
      trial.step(tideInput(trial));g.passage.advance(STEP);
    }
    assert.equal(g.passage.open,false);assert.equal(trial.status,'won');
    assert.ok(trial.p.hp>0);assert.equal(trial.run.choices,null);
    if(i===2)assert.ok(trial.stats.parries&&trial.stats.dashes);
    assert.equal(completeRoom(other,trial),false);assert.ok(completeRoom(g,trial));
    assert.equal(completeRoom(g,trial),false);assert.equal(challenge(g),null);
    assert.deepEqual(g.passage.materials(),[[3,0,0],[3,2,0],[3,2,1]][i]);
    assert.deepEqual(g.run.snapshot(),base);
    if(i<2){
      const reloaded=restore(snapshot(g));
      assert.equal(challenge(reloaded),null);reloaded.passage.advance(reloaded.passage.remaining);
      assert.equal(challenge(reloaded).index,i+1);
    }
  }
  g=restore(snapshot(g));assert.ok(g.passage.ready(g.run));assert.ok(g.passage.ascend(g));
  assert.equal(g.run.level,11);assert.ok(g.run.choices);assert.equal(g.run.xp,39);
  assert.deepEqual(g.passage.materials(),[0,0,0]);assert.equal(g.passage.ascend(g),false);
  const a=restore(snapshot(g));assert.ok(a.passage.done);assert.ok(a.take(0));assert.equal(a.run.level,11);
  assert.equal(a.run.xp,39);assert.equal(challenge(a),null);
});
test('failure spends no material, permits an in-room retry and never downgrades the owner',()=>{
  const g=dock(),p=g.passage;assert.ok(p.settle(0));assert.ok(p.settle(1));
  const a=challenge(g);p.advance(OPEN+13);
  for(let i=0;i<9000&&a.status==='fighting';i++)a.step(NEUTRAL);
  assert.equal(a.status,'lost');assert.equal(completeRoom(g,a),false);
  assert.equal(g.run.level,10);assert.equal(g.p.hp,g.p.maxHP);
  assert.deepEqual(p.materials(),[3,2,0]);
  const retry=new TideTrial(p.stage,g);assert.equal(retry.index,2);
  assert.equal(challenge(g),null);assert.equal(retry.status,'fighting');
});
test('XP and materials are both mandatory, paid once; a full old save retains its terrain and rank',()=>{
  const g=dock(10,need(10)-1);
  for(let i=0;i<3;i++)assert.ok(g.passage.settle(i));
  assert.ok(!g.passage.ascend(g));g.run.earn(1);g.tick(STEP);
  assert.equal(g.run.level,10);assert.ok(g.passage.ascend(g));
  const classic=new Game({seed:'Jade',quiet:true});level(classic,21);
  const state=snapshot(classic);assert.equal(state.schema,3);
  const upgraded=restore(state);upgraded.passage=new Passage(upgraded);
  assert.equal(upgraded.passage.layout,1);assert.equal(upgraded.passage.done,true);
  const after=restore(snapshot(upgraded));assert.equal(after.run.level,21);
  assert.equal(after.land.atlas.span,2680);assert.equal(after.passage.done,true);
});
test('invalid maps, unearned stages and invisible or duplicate markers are rejected',()=>{
  const state=snapshot(traveller());
  for(const bad of [{layout:3},{stage:1},{tide:0},{pages:[]},{focus:false},{focus:'bell:0,0'},
    {pages:[['2,2','z'.repeat(64)]]},{pages:Array(2).fill(state.passage.pages[0])},{known:['bad:0,0']}]){
    assert.throws(()=>validate({...state,passage:{...state.passage,...bad}}));
  }
  for(const known of [['bell:0,0'],['bell:0,0','bell:0,0'],['maple:0,0']]){
    assert.throws(()=>restore({...state,passage:{...state.passage,known}}));
  }
});
test('stopping between observation steps and reopening a scroll never peels more fog',()=>{
  const g=traveller();
  for(const x of [64,90,204,224,572,612,-367,-358]){
    move(g,{x,y:-93});
    const state=snapshot(g),copy=restore(state);
    assert.deepEqual(copy.passage.snapshot(),state.passage);
  }
});
