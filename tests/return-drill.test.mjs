import test from 'node:test';
import assert from 'node:assert/strict';
import {returnDrill,READY,TURN,FINISH} from '../src/return-drill.js';
import {SWORDS} from '../src/weapons.js';

for(const reduced of [false,true])test(`回锋 · ${reduced?'弱动效':'常速'}同剑同属性，只有三件行旅追上侧移目标`,()=>{
  const drill=returnDrill(reduced),[left,right]=drill.sides;
  const a=left.game,b=right.game;
  assert.equal(drill.frame,READY);
  assert.deepEqual(a.gear,b.gear);
  assert.deepEqual(a.run.stats,b.run.stats);
  assert.deepEqual([a.p.school,b.p.school],[-1,0]);
  assert.equal(a.p.weapon,SWORDS[0]);assert.equal(b.p.weapon,SWORDS[0]);
  while(drill.frame<FINISH){
    drill.step();
    assert.equal(left.target.y,right.target.y);
    if(drill.frame<TURN)assert.equal(a.p.a,b.p.a);
    if(drill.frame===TURN){
      assert.equal(a.p.action.cut.id,'cut');assert.equal(b.p.action.cut.id,'cut');
      assert.ok(b.p.a<a.p.a);
    }
    if(drill.frame<20)assert.equal(right.target.hp,right.target.maxHp);
  }
  assert.deepEqual([a.stats.strikes,b.stats.strikes],[1,1]);
  assert.deepEqual([left.hit,right.hit],[null,20]);
  assert.equal(left.target.hp,left.target.maxHp);assert.ok(right.target.hp<right.target.maxHp);
  drill.step();assert.equal(drill.frame,FINISH);
});

test('回锋 · 重播和异常退出都不消耗山野随机数',t=>{
  const outside=t.mock.method(Math,'random',()=>assert.fail('演示使用了正式战斗随机数'));
  for(const reduced of [false,true]){
    const drill=returnDrill(reduced);
    assert.equal(Math.random,outside);
    while(drill.frame<FINISH){drill.step();assert.equal(Math.random,outside)}
  }
  const drill=returnDrill();
  drill.sides[0].game.step=()=>{throw Error('interrupted')};
  assert.throws(()=>drill.step(),/interrupted/);assert.equal(Math.random,outside);
});
