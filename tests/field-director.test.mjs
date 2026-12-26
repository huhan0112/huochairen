import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {STEP} from '../src/math.js';
import {pressure} from '../src/growth.js';
import {spawn,swarm} from '../src/spirits.js';
import {contactResponse,advanceResponse,resisting} from '../src/field-balance.js';
import {SWORDS,BY_ID} from '../src/weapons.js';
import {chooseThreat,planRetreat,formTeams} from '../src/threats.js';
import {breath} from '../src/waves.js';

function stage(level=30){
  const g=new Game({seed:'director',quiet:true});g.time=g.age=15;
  g.land.tree.clear();g.land.animals=[];g.land.stream=()=>{};
  g.run.history=Array.from({length:level-1},()=>[0,0]);g.difficulty=pressure(g.age,level);
  g.waves.phase=1;g.waves.left=25;g.spawnIn=30;
  return g;
}
function touch(g,e,cut=BY_ID.cut){
  g.p.formIndex++;return contactResponse(g,e,{cut},false);
}
test('stagger is deferred through recovery, is never refreshed, and expires if too late',()=>{
  for(const delay of [.32,.84]){
    const g=stage(),e=spawn(g,85,0,0,true);
    touch(g,e);g.time+=.2;assert.equal(touch(g,e),.48);g.time+=.2;
    e.state='recover';e.timer=.26;e.restUntil=g.time+delay;
    assert.equal(touch(g,e),1);const draft=e.pendingStand;
    g.time+=.1;touch(g,e);assert.equal(e.pendingStand,draft);assert.equal(e.timer,.26);
    e.timer=0;e.state='chase';g.time=e.restUntil+.01;advanceResponse(e,g.time);
    assert.equal(resisting(e,g.time),delay===.32);assert.equal(e.pendingStand,null);
  }
});
test('automatic heavy forms compress one existing stance only once, never the trigger itself',()=>{
  const g=stage(),e=spawn(g,85,0,0,true);g.p.weapon=SWORDS[1];
  touch(g,e);touch(g,e);touch(g,e,BY_ID.break);
  assert.equal(e.standUntil,g.time+1.12);
  const end=e.standUntil;touch(g,e,BY_ID.break);contactResponse(g,e,{cut:BY_ID.break},false);
  assert.equal(e.standUntil,end-.25);
  e.brokenUntil=g.time+.3;advanceResponse(e,g.time);assert.equal(e.standUntil,0);
  assert.ok(e.braceReady>g.time);
});
test('queued threat winner is stable under enemy array reversal, with waiting credit',()=>{
  for(const reverse of [true,false]){
    const g=stage(),a=spawn(g,74,0,0,true),b=spawn(g,-74,0,0,true);
    if(reverse)g.foes.reverse();
    assert.equal(chooseThreat(g),a);assert.equal(b.state,'chase');
    const h=stage(),x=spawn(h,73,0,0,true),y=spawn(h,-73,0,0,true);
    x.standUntil=x.answerUntil=h.time+1;y.waitingSince=h.time-3;
    assert.equal(chooseThreat(h),y);
  }
});
test('archer checks the retreat lane before drawing, shields are paired with one archer',()=>{
  const g=stage(),bow=spawn(g,152,0,3,true),s=spawn(g,85,0,4,true);
  formTeams(g);assert.equal(s.coverTarget,bow.id);
  planRetreat(g,bow,152,Math.PI);assert.equal(bow.retreatUntil,g.time+.43);
  chooseThreat(g);assert.notEqual(bow.state,'wind');
  const blocked=stage(),b=spawn(blocked,138,0,3,true);
  blocked.land.near=()=>[{x:138,y:0,r:28,solid:true}];
  planRetreat(blocked,b,138,Math.PI);assert.equal(b.retreatUntil,0);
});
test('earned respite ignores fading enemies and waits for released shafts',()=>{
  assert.deepEqual([5,15,25,35,43].map(breath),[2.5,4,5.5,7,7]);
  const g=stage(),w=g.waves;w.engaged=true;w.arrivals=15;
  g.arrows=[{move:{spent:false}}];w.update(g,STEP,()=>assert.fail());assert.equal(w.lull,0);
  g.arrows=[];const e=spawn(g,60,0,0,true);e.withdraw=1.219;
  swarm(g,STEP);assert.equal(g.foes.length,0);assert.equal(g.stats.killed,0);assert.equal(w.lull,4);
  assert.equal(g.run.xp,0);
});
test('an injured elite can be chased for two seconds without attacking or forcing immediate backup',()=>{
  // Within pursuit range, but outside the opening quake's reach.
  const g=stage(),e=spawn(g,265,0,2,true);e.hp=e.maxHp*.25;
  const w=g.waves;g.spawnIn=0;swarm(g,STEP);assert.equal(w.arrivals,1);
  assert.equal(e.state,'chase');assert.ok(!e.move);
  w.packAge=22;swarm(g,STEP);assert.equal(e.lastChance,g.time+2);
  g.time+=STEP;swarm(g,STEP);assert.equal(w.lull,2.5);
  assert.equal(chooseThreat(g),null);assert.ok(!e.withdraw);
  g.time+=2.01;swarm(g,STEP);assert.ok(e.withdraw>0);assert.equal(e.move??null,null);
  const left=w.lull;
  e.withdraw=1.22;swarm(g,STEP);assert.equal(g.foes.length,0);assert.ok(w.lull>0);
  assert.equal(w.lull,left-STEP);
});
test('a wounded elite finishes a committed quake before its pursuit window starts',()=>{
  const g=stage(),e=spawn(g,140,0,2,true);e.hp=e.maxHp*.25;
  swarm(g,STEP);const move=e.move;assert.equal(move?.kind,'quake');
  g.waves.packAge=22;
  for(let i=0;i<180&&e.move;i++){
    g.time+=STEP;swarm(g,STEP);
    assert.ok(!e.lastChance&&!e.withdraw);assert.equal(g.waves.lull,0);
  }
  assert.ok(move.spent&&!e.move);assert.equal(g.stats.hurt,1);
  g.time+=STEP;swarm(g,STEP);assert.equal(e.lastChance,g.time+2);
  g.time+=STEP;swarm(g,STEP);assert.equal(g.waves.lull,2.5);
  assert.equal(chooseThreat(g),null);
});
