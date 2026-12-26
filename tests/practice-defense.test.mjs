import test from 'node:test';
import assert from 'node:assert/strict';
import {Practice,experiments,lesson} from '../src/practice/session.js';
import {SCHOOL} from '../src/catalogue.js';
import {NEUTRAL} from '../src/game.js';
import {BY_ID} from '../src/weapons.js';
import {posture} from '../src/riposte.js';
import {partFor} from '../src/attire.js';

function until(g,stop,input={},limit=440){
  for(let i=0;i<limit;i++){
    if(stop())return;
    g.step({...NEUTRAL,...input,guard:!i&&input.guard,evade:!i?input.evade:null,click:!i&&input.click});
  }
  assert.fail('drill timed out: '+g.time+' / '+lesson(g));
}
test('legacy drill samples stay neutral through refresh and weapon switches',()=>{
  assert.deepEqual(experiments.slice(0,3),['中性','青竹','丹枫']);
  for(const group of [0,1,2])for(const style of [0,1,2]){
    const g=new Practice({group,style,speed:250});
    assert.equal(g.p.school,-1);g.refreshGear();assert.equal(g.p.school,-1);
    assert.equal(g.run.stats.speed,250);
    g.step({...NEUTRAL,sword:1,click:true});
    assert.equal(g.p.weapon.art,'weight');assert.equal(g.p.action,null);
    g.step(NEUTRAL); // The buffered click follows the swap on the next tick.
    assert.equal(g.p.action.school,-1);assert.equal(g.p.action.sample,group);
  }
});
test('formal samples equip the matching set without changing baseline attack, speed, armor or health',()=>{
  const base=new Practice();
  for(const i of [0,1,2]){
    const group=i+3,g=new Practice({group});
    assert.ok(experiments[group].includes(SCHOOL[i].name));
    assert.equal(g.p.school,i);
    assert.deepEqual(g.p.parts,[...Array(5).fill(partFor(0,i)),0]);
    assert.deepEqual(g.run.stats,base.run.stats);
    assert.equal(g.p.hp,base.p.hp);
    g.beginCut(BY_ID.cut,0);
    assert.equal(g.p.action.school,i);
    const e=g.foes[0];g.hit(e,0,[106,0,19],g.p.action);
    assert.equal(posture(e,g.time),18*(i===2?1.3:1));
    assert.equal(g.collect(),null);
  }
});
test('the training prompt matches a real knife strike, followed by a manually landed reply',()=>{
  const g=new Practice({kind:7}),e=g.foes[0];
  until(g,()=>lesson(g).startsWith('现在'));
  assert.match(lesson(g,true),/点「弹」/);
  const hp=e.hp;
  until(g,()=>g.stats.parries>0,{guard:true});
  assert.equal(g.stats.hurt,0);assert.equal(g.practice.guards,1);
  assert.equal(e.hp,hp);assert.match(lesson(g),/出剑反击/);
  until(g,()=>g.stats.counters>0,{click:true,aim:0});
  assert.equal(g.stats.counters,1);assert.equal(g.practice.hits,1);
  assert.ok(e.hp<hp);
});
test('a missed input actually hurts, while the mask extends a contact-earned dodge response',()=>{
  const idle=new Practice({kind:7});
  until(idle,()=>idle.stats.hurt>0);assert.equal(idle.stats.parries,0);
  for(const group of [0,1,2,3,4,5]){
    const g=new Practice({kind:7,group}),e=g.foes[0];
    until(g,()=>e.state==='wind'&&e.timer<.05);
    until(g,()=>g.stats.perfect>0,{evade:'roll',mx:1});
    assert.equal(g.stats.hurt,0);
    assert.ok(Math.abs(g.p.counterUntil-g.time-(group===4?1.25:.85))<1e-6);
  }
});
test('static drills let the player break posture, then execute only on a new stroke',()=>{
  const g=new Practice({group:5,weapon:1,speed:250});
  until(g,()=>g.stats.breaks>0,{fire:true,aim:0});
  assert.equal(g.stats.executions,0);
  until(g,()=>g.stats.executions>0,{fire:true,aim:0});
  assert.equal(g.stats.executions,1);assert.ok(g.practice.hits>1);
});
