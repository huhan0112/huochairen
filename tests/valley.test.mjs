import {test} from 'node:test';
import assert from 'node:assert/strict';
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {spawn} from '../src/spirits.js';
import {killXP,need,pressure} from '../src/growth.js';
import {WIDE_ZOOM,HERO_SCALE,STEP} from '../src/math.js';
import {snapshot,restore,validate} from '../src/archive.js';
import {kit,attributes,player,bonus,bare} from '../src/equipment.js';
Math.random=alea('quieter-scroll');
const ticks=(g,n,i=NEUTRAL)=>{for(let j=0;j<n;j++)g.tick(STEP,i)};
function empty(){
  const g=new Game({seed:'Jade',quiet:true});
  g.quiet=false;g.started=true;g.land.stream=()=>{};g.land.tree.clear();
  g.land.props=[];g.land.animals=[];g.age=g.time=327;
  return g;
}
test('wide camera and hero keep independent authored scales, steel stays in the hand and wind still reaches',()=>{
  assert.equal(HERO_SCALE,.75);
  assert.ok(Math.abs(.73/WIDE_ZOOM-1.1)<1e-9);
  const g=empty();g.quiet=true;
  ticks(g,20,{...NEUTRAL,aim:0,fire:true});
  const pose=g.p.pose.blade,prev=g.p.action.prev;
  assert.ok(prev);
  const root=[g.p.x,g.p.y,0];
  for(let i=0;i<3;i++){
    for(const key of ['tip','guard'])assert.ok(Math.abs(prev[key][i]-root[i]-pose[key][i]*HERO_SCALE)<.001);
    if(i<2)assert.ok(Math.abs(prev.outer[i]-root[i]-pose.tipWind[i])<.001);
  }
});
test('rest disables territorial and pursuit spawns, preserves a committed strike and clears without rewards',()=>{
  const g=empty(),w=g.waves;
  Object.assign(w,{phase:4,left:18,campIn:0});
  g.spawnIn=0;
  const f=spawn(g,25,0,0,true);
  Object.assign(f,{state:'wind',a:Math.PI,timer:.11});
  spawn(g,360,80,1,true);spawn(g,146,61,2,true);
  ticks(g,53);assert.equal(g.stats.hurt,1);assert.equal(g.seq,3);
  ticks(g,580);assert.equal(g.foes.length,0);
  ticks(g,1300,{...NEUTRAL,mx:1});
  assert.equal(w.phase,4);assert.equal(w.visited.size,0);assert.equal(g.seq,3);
  assert.equal(g.stats.killed,0);assert.equal(g.run.xp,0);
  ticks(g,240,{...NEUTRAL,mx:1});
  assert.equal(w.phase,0);assert.equal(g.foes.length,0);assert.ok(g.spawnIn>0);
  ticks(g,121);assert.ok(g.foes.length>0);
});
test('a short reversal retains a pursuer, sustained separation makes it retreat without XP',()=>{
  const g=empty();g.waves.phase=1;g.waves.left=25;g.spawnIn=90;g.flow=1;
  g.cam.halfW=1580;g.p.run=1;g.p.vx=290;
  const f=spawn(g,-550,0,0,true);
  ticks(g,42,{...NEUTRAL,mx:1});assert.ok(!f.withdraw);
  ticks(g,120,{...NEUTRAL,mx:1});assert.ok(f.withdraw>0);
  ticks(g,170,{...NEUTRAL,mx:1});assert.equal(g.foes.length,0);
  assert.equal(g.stats.hurt+g.stats.killed+g.run.xp,0);
});
test('pack gaps and the quiet phase survive a v3 round trip and old saves remain valid',()=>{
  const g=new Game({seed:'Ink'});g.run.xp=need(1)-1;
  Object.assign(g.waves,{phase:1,left:14.4,lull:2.3,volley:1,resting:0});
  const data=snapshot(g),a=restore(data);
  assert.equal(a.run.xp,g.run.xp);assert.deepEqual(a.waves.snapshot(),g.waves.snapshot());
  ticks(a,120,{...NEUTRAL,mx:1});assert.equal(a.seq,0);
  for(const [k,value] of [['lull',-1],['volley',7],['resting',Infinity]]){
    assert.throws(()=>validate({...data,waves:{...data.waves,[k]:value}}));
  }
  delete data.waves.lull;delete data.waves.volley;delete data.waves.resting;
  const legacy=restore(data);assert.equal(legacy.waves.lull,0);assert.equal(legacy.run.xp,g.run.xp);
});
test('camera-scale and density changes grant only the new XP on real, non-capped kills',()=>{
  for(const [l,unit,cap] of [[1,91,9],[5,87,9],[6,94,9],[9,96,9],[10,79,12],[12,72,12],[20,75,12],[30,75,16],[40,83,16],[60,100,19],[80,118,19]]){
    assert.deepEqual([0,1,2,3,4].map(k=>killXP(l,k)),[1,1.3,3,1.4,2].map(w=>Math.round(w*unit)));
    assert.equal(pressure(1100,l).cap,cap);
  }
  const g=empty();g.run.history=Array.from({length:99},()=>[2,0]);
  g.grant({kind:2});assert.equal(g.run.xp,0);assert.equal(g.lights.length,0);
});
test('standalone preview recomputes all 64 outfit combinations and removes absent tiers on sword swap',()=>{
  for(let i=0;i<64;i++){
    const on=kit.map((_,j)=>!!(i&(1<<j))),wanted=structuredClone(bare);
    for(const [index,item] of kit.entries())if(on[index])wanted[item.stat]+=item.value;
    for(const [k,stat,value] of bonus)if(on.filter(Boolean).length>=k)wanted[stat]+=value;
    const actual=attributes(on);
    assert.deepEqual(actual,wanted);
    assert.equal(player(on,2).weapon.id,on[5]?'plain':'moon');
  }
  const all=kit.map(()=>true),noSword=all.with(5,false);
  assert.equal(attributes(all).power-attributes(noSword).power,5);
  assert.equal(attributes(all).life-bare.life,11);
  assert.deepEqual(attributes(kit.map(()=>false)),bare);
});
