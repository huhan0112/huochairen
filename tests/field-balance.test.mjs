import test from 'node:test';
import assert from 'node:assert/strict';
import alea from 'alea';
import {Game} from '../src/game.js';
import {Land} from '../src/world.js';
import {openGround,buriedTier} from '../src/field-density.js';
import {secret} from '../src/jianghu/field.js';
import {spawn} from '../src/spirits.js';
import {enemyProfile} from '../src/encounter.js';
import {attackSlots,resisting} from '../src/field-balance.js';
import {BY_ID,SWORDS} from '../src/weapons.js';
import {skillFor} from '../src/skills.js';
import {finishMove,openAttack,prepareMask} from '../src/duel.js';
import {tryThreat} from '../src/threats.js';
import {snapshot,restore} from '../src/archive.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
function field(level=1){
  const g=new Game({quiet:true,seed:'rock-shadows'});
  g.run.history=Array.from({length:level-1},()=>[0,0]);
  g.run.stats.crit=0;g.land.tree.clear();g.time=3;
  return g;
}
function strike(g,e,cut=BY_ID.cut){
  const hp=e.hp;
  g.beginCut(cut,0);g.hit(e,0,[e.x,e.y,18],g.p.action);
  return hp-e.hp;
}
test('thinning preserves the original buried roll, edited IDs, animals and neighbours',()=>{
  const land=new Land('pines',true),tile='7,2';
  const list=Array.from({length:1400},(_,i)=>({
    x:4500+i%20*12,y:1300+Math.floor(i/20)*4,kind:i%3?'rock':'pit',id:tile+'#'+i
  }));
  list[0].animal=true;list[0].kind='hare';
  const filter=()=>{
    const copy=list.slice();openGround(land,copy,0,tile,list.length);
    return new Set(copy.map(e=>e.id));
  };
  const first=filter();
  assert.ok(first.has(list[0].id)&&first.size<list.length*.90);
  let treasures=0;
  for(const e of list.slice(1)){
    const r=alea(land.seed,'buried-v1',e.id);
    const tier=r()<(e.kind==='pit'?.035:.012)?3+Math.floor(r()*2):0;
    assert.equal(buriedTier(land.seed,e),tier);
    assert.equal(secret(land,e),null);
    if(!tier)continue;
    treasures++;assert.ok(first.has(e.id));
    assert.equal(secret(land,{...e,dead:true}).tier,tier);
  }
  assert.ok(treasures>0);
  const edited=list.find(e=>!first.has(e.id));
  land.edits.set(edited.id,.5);
  first.add(edited.id);assert.deepEqual(filter(),first);
});
test('a damaged old rock keeps its position and health when a wide scroll reopens',()=>{
  const g=new Game({quiet:true,wide:true,seed:'rock-shadows'});
  const e=g.land.props.find(o=>o.kind==='rock'&&o.x===245);
  e.hp=.67;g.land.mark(e);
  const a=restore(snapshot(g)),copy=a.land.props.find(o=>o.id===e.id);
  assert.deepEqual([copy.x,copy.y,copy.hp],[e.x,e.y,.67]);
});
test('three separate forms provoke a finite stance, a sidestep and one frontal catch',()=>{
  const g=field(),e=spawn(g,90,0,0,true);
  e.hp=e.maxHp=100;
  strike(g,e,BY_ID.cross);g.hit(e,0,[90,0,18],g.p.action);
  assert.equal(e.pressureHits,1);
  g.time+=.32;strike(g,e);const partial=e.stun;
  g.time+=.32;strike(g,e);
  assert.ok(resisting(e,g.time)&&e.stun<partial&&e.stepUntil>g.time);
  assert.equal(tryThreat(g,e,90),false);
  g.time+=.21;assert.ok(tryThreat(g,e,90));
  assert.equal(e.move.counter,true);assert.ok(e.move.wind>=.4);
  const end=e.standUntil;
  near(strike(g,e),BY_ID.cut.damage*.9*.3);
  near(strike(g,e),BY_ID.cut.damage*.9);
  assert.equal(e.standUntil,end);assert.ok(e.move);
  g.time=end+.01;assert.equal(resisting(e,g.time),false);
});
test('breaking a stance with a skill leaves its base damage intact',()=>{
  const g=field(),e=spawn(g,90,0,0,true);
  e.hp=e.maxHp=100;
  for(let i=0;i<3;i++){strike(g,e);g.time+=.25}
  assert.ok(resisting(e,g.time));
  const q=skillFor(g.p.weapon,'q');
  near(strike(g,e,q),q.damage);assert.equal(resisting(e,g.time),false);
  assert.equal(e.stepUntil,0);
});
test('only a standing, aligned shield protects its rear ally',()=>{
  const g=field(),shield=spawn(g,57,0,4,true),ally=spawn(g,114,0,3,true);
  const base=BY_ID.cut.damage*.9;
  near(strike(g,ally),base*.3);assert.equal(shield.guardNote,'掩护');
  shield.y=63;near(strike(g,ally),base);
  shield.y=0;shield.open=.3;near(strike(g,ally),base);
  shield.open=0;g.p.weapon=SWORDS[1];
  ally.hp=100;near(strike(g,ally,BY_ID.break),SWORDS[1].power*BY_ID.break.damage*.9);
});
test('a fox can only repeat a missed leap once, with a new tell and a clear lane',()=>{
  const g=field(9),e=spawn(g,111,0,1,true);
  const m=openAttack(g,e,111);
  prepareMask(g,e,m);finishMove(g,e,m);
  assert.ok(e.returnUntil>g.time&&e.restUntil>g.time);
  g.time+=.6;e.state='chase';
  g.land.near=()=>[{x:55,y:0,solid:true,r:20}];
  assert.equal(tryThreat(g,e,111),false);
  g.land.near=()=>[];assert.ok(tryThreat(g,e,111));
  assert.ok(e.move.follow&&e.move.wind>.5);
  finishMove(g,e,e.move);assert.equal(e.returnUntil,0);
});
test('field-only strength and coordinated pressure do not leak into trial rules',()=>{
  for(const [level,normal,surge] of [[1,1,1],[4,1,1],[5,2,2],[29,2,2],[30,3,3],[59,3,3],[60,3,4]]){
    const g=field(level),wild=enemyProfile(g,0);
    assert.equal(attackSlots(g),normal);g.waves.phase=3;assert.equal(attackSlots(g),surge);
    g.rule={level};g.tier=1;
    assert.equal(attackSlots(g),1);
    const trial=enemyProfile(g,0);
    near(wild.hp,trial.hp*1.15);near(wild.strength,trial.strength*1.1);
    assert.equal(wild.credit,trial.credit);assert.equal(wild.xp,trial.xp);
  }
});
test('level one heals on four ordinary kills, and wound immunity is independent of rolls',()=>{
  const g=field();g.p.hp=50;
  for(let i=1;i<=4;i++){
    const e=spawn(g,80,0,0,true);e.hp=.1;strike(g,e);
    assert.equal(g.p.hp,i<4?50:62);
  }
  g.wound({x:33,y:0});near(g.p.immune,.85);
  const hp=g.p.hp;g.wound({x:33,y:0});assert.equal(g.p.hp,hp);
});
