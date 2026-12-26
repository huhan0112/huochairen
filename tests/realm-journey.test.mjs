import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {Journey,need} from '../src/growth.js';
import {Passage,landmarkKey,realmGates} from '../src/passage.js';
import {FieldKit} from '../src/field-kit.js';
import {addPiece} from '../src/seal/loot.js';
import {piece} from '../src/catalogue.js';
import {SWORDS} from '../src/weapons.js';
import {snapshot,validate,restore} from '../src/archive.js';
import {books,count} from '../src/realms/scrolls.js';
import {Duo} from '../src/realms/duo.js';
import {admit} from '../src/realms/challenge.js';
import {breakthrough,canBreak,opened,secondsLeft,giftsOf} from '../src/realms/journey.js';
import {spawn} from '../src/spirits.js';

function hero(level){
  const g=new Game({seed:'scroll-bridge',wide:true,quiet:true});
  g.run=new Journey({history:Array.from({length:level-1},()=>[0,0])});
  g.p.hp=g.p.maxHP=g.run.stats.life;
  new FieldKit().attach(g);
  g.passage=new Passage(g);
  return g;
}
function approach(g,b){
  const gate=g.passage.gates[b.id];
  Object.assign(g.p,{x:gate.x,y:gate.y+72});
  g.passage.observe(g);
}
// Supply the post-combat state only. The encounter suites own combat rules.
function won(game){
  for(const e of game.foes)e.dead=true;
  game.closing=game.time;game.status='won';
  return game;
}
const save=()=>true;
for(const b of books){
  test(`${b.name} · 八方只给方向，提前发现后达级开门，闭门可重试`,()=>{
    const g=hero(b.level-1),p=g.passage,s=p.gates[b.id],x=p.volumes[b.id];
    assert.deepEqual(s,realmGates(hero(b.level).land,0,0)[b.id]);
    assert.match(p.direction(g.p,s),/^(东|南|西|北|东南|东北|西南|西北)方$/);
    assert.ok(!p.seen(s.x,s.y)&&!p.pin(landmarkKey(s)));
    approach(g,b);assert.ok(p.pin(landmarkKey(s)));
    assert.equal(x.elapsed,-1);assert.equal(admit(g,b),null);
    g.run.earn(need(b.level-1));assert.ok(g.advanceLevel());
    p.observe(g);assert.equal(x.elapsed,-1);
    assert.ok(g.take(0));p.observe(g);assert.equal(g.run.level,b.level);
    assert.ok(opened(x));assert.equal(secondsLeft(x),300);
    p.advance(299.5);const visit=admit(g,b),first=visit.start();
    p.advance(.5);assert.equal(admit(g,b),null);assert.equal(secondsLeft(x),600);
    assert.equal(visit.start(),null);
    first.status='lost';const retry=visit.start();
    assert.equal(retry.room,0);assert.equal(retry.p.hp,retry.p.maxHP);
    assert.ok(visit.finish(won(retry),save));
    assert.equal(visit.start().room,1);visit.leave();assert.equal(visit.start(),null);
    const copy=restore(snapshot(g));assert.equal(admit(copy,b),null);
    copy.passage.advance(600);assert.equal(admit(copy,b).start().room,1);
  });
  test(`${b.name} · 正式首胜逐关入卷，拒绝试打、跳关和重复领奖，突破保留经验与选卡`,()=>{
    let g=hero(b.level);approach(g,b);
    g.run.earn(need(b.level)+123);
    assert.ok(!g.advanceLevel()&&!breakthrough(g,b,save));
    for(let i=0;i<3;i++){
      const v=admit(g,b),room=v.start(),x=g.passage.volumes[b.id];
      assert.equal(room.room,i);assert.equal(room.run.xp,g.run.xp);
      assert.equal(v.finish(won(new Duo(books.indexOf(b),i)),save),false);
      assert.equal(v.finish(room,save),false);
      const before=snapshot(g).passage;
      won(room);room.room=(i+1)%3;assert.ok(!v.finish(room,save));room.room=i;
      assert.ok(!v.finish(room,()=>false));assert.deepEqual(snapshot(g).passage,before);
      assert.ok(v.finish(room,save));assert.ok(!v.finish(room,save));
      assert.equal(count(x,b,i),b.rooms[i][2]);assert.equal(x.seals,[1,3,7][i]);
      v.leave();g=restore(validate(snapshot(g)));
    }
    assert.equal(admit(g,b),null);
    g.run.xp=need(b.level)-1;assert.ok(!canBreak(g,b));
    g.run.earn(124);const before=g.run.snapshot();
    assert.ok(!breakthrough(g,b,()=>{throw Error('storage full')}));
    assert.deepEqual(g.run.snapshot(),before);assert.ok(canBreak(g,b));
    assert.ok(breakthrough(g,b,save));assert.ok(!breakthrough(g,b,save));
    g=restore(snapshot(g));
    assert.equal(g.run.level,b.level+1);assert.equal(g.run.xp,123);
    assert.equal(g.run.choices.length,3);
    assert.ok(g.take(0));assert.equal(g.run.level,b.level+1);
    assert.ok(g.passage.volumes[b.id].advanced);
    assert.deepEqual(b.rooms.map((_,i)=>count(g.passage.volumes[b.id],b,i)),[0,0,0]);
  });
}

test('实战复制当前角色与装备，保留换剑捷径，冷却跨关传递，退出不替换山野装备和血量',()=>{
  const g=hero(30),b=books[1],kit=g.travel;
  addPiece(kit.book,piece(2,1,1));addPiece(kit.book,piece(1,2,5));kit.book.fieldDrops=2;
  kit.equip(g,[-1,1,-1,-1,-1,-1],2,[0,2,0,0,0,0]);
  g.p.hp=57;g.time=100;g.windCD=102;
  g.p.cooldown.q=2;g.p.recharge.q=4;approach(g,b);
  const v=admit(g,b),game=v.start();
  assert.equal(game.p.weapon,SWORDS[2]);assert.equal(game.steel.name,piece(1,2,5).name);
  assert.deepEqual(game.run.stats,g.run.stats);assert.notEqual(game.run,g.run);
  assert.deepEqual(game.gifts,[true,false]);assert.equal(game.p.cooldown.q,2);
  assert.equal(game.windCD,2);assert.equal(game.p.hp,g.p.maxHP);
  game.time=1;game.p.cooldown.q=1;v.sync();
  assert.ok(v.finish(won(game),save));
  const next=v.start();assert.equal(next.p.cooldown.q,1);assert.equal(next.windCD,1);
  v.leave();assert.equal(g.p.hp,57);assert.equal(kit.gear[5],-1);
  const restored=restore(snapshot(g));assert.equal(restored.windCD-restored.time,1);
  assert.deepEqual(restored.travel.snapshot(),kit.snapshot());
});

test('旧卷只继承已跨过的门槛，不补发关卡和材料，畸形或倒序记录无效',()=>{
  for(const level of [19,20,21,29,30,31,100]){
    const old=snapshot(hero(level));delete old.passage.volumes;
    const g=restore(old);assert.equal(g.run.level,level);
    assert.deepEqual(giftsOf(g.passage),[level>20,level>30]);
    for(const b of books){
      const x=g.passage.volumes[b.id];assert.equal(x.inherited,level>b.level);
      assert.equal(x.seals,0);assert.equal(x.elapsed,-1);
    }
    assert.deepEqual(restore(snapshot(g)).passage.snapshot(),g.passage.snapshot());
  }
  for(const bad of [{seals:2},{elapsed:900},{elapsed:0},{advanced:true},{inherited:true,advanced:true}]){
    const data=snapshot(hero(20));Object.assign(data.passage.volumes.wind,bad);
    assert.throws(()=>validate(data));
  }
  const data=snapshot(hero(31));
  Object.assign(data.passage.volumes.wind,{advanced:false,inherited:false});
  assert.throws(()=>validate(data));
});

test('山野极闪触发踏风，反击触发单层护劲，震地不消耗，读档保留剩余时间',()=>{
  const g=hero(31),p=g.p,e=spawn(g,40,0,0,true);
  p.immune=.12;p.action={kind:'dash',t:.05};g.wound(e);
  assert.equal(g.tailwind,1.2);assert.equal(g.windCD,4);
  g.startAttack(0);g.hit(e,0,[e.x,e.y,20],p.action);
  assert.equal(g.ward,5);assert.equal(g.wardCD,12);
  const restored=restore(snapshot(g));assert.equal(restored.ward,5);
  restored.p.immune=0;restored.wound({x:0,y:10,move:{kind:'quake'}});
  assert.equal(restored.ward,5);
  const hp=restored.p.hp;restored.p.immune=0;restored.wound({x:0,y:10,kind:0});
  assert.equal(hp-restored.p.hp,14);assert.equal(restored.ward,0);assert.equal(restored.wardCD,12);
});
