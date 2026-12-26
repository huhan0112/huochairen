import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,NEUTRAL} from '../src/game.js';
import {SWORDS} from '../src/weapons.js';
import {FieldKit,STEEL,maskOf} from '../src/field-kit.js';
import {snapshot,restore,validate} from '../src/archive.js';
import {STEP} from '../src/math.js';
import {spawn} from '../src/spirits.js';
import {settle,empty,fieldKill,COOLDOWN,DROUGHT} from '../src/seal/loot.js';
import {SealTrial} from '../src/seal/trial.js';

const zeros=()=>0;
function fresh(){
  const g=new Game({seed:'maple-kit',quiet:true});
  new FieldKit().attach(g);return g;
}
function copy(g){return JSON.parse(JSON.stringify(snapshot(g)))}
function grant(g,i=0){
  g.travel.combat(COOLDOWN);
  const draws=[0,0,(i+.42)/6];
  return fieldKill(g.travel.book,0,0,()=>draws.shift());
}
test('legacy v4 reward, cloth and weapon restore before any tick without a null joint',()=>{
  const g=fresh(),k=g.travel;
  settle(k.book,0,zeros);k.equip(g,k.book.best);k.finish('0,-1');
  const data=copy(g);
  data.schema=4;Object.assign(data.kit,{piles:k.book.piles,gear:k.gear});
  for(const key of ['stacks','worn','materials','fieldTime','fieldDrops'])delete data.kit[key];
  const h=restore(data);
  assert.ok(h.p.pose&&h.p.drape&&h.p.silk);
  assert.equal(h.p.look,3);assert.deepEqual(h.run.stats,g.run.stats);
  assert.equal(h.travel.remaining('0,-1'),90);h.tick(STEP);
  assert.equal(h.travel.book.fieldDrops,0);
});
test('a field-only drop can be saved, worn, changed and removed without healing',()=>{
  const g=fresh();g.p.hp=71;
  assert.equal(copy(g).schema,3);
  grant(g,1);g.travel.equip(g,g.travel.book.best);
  const h=restore(copy(g));assert.equal(h.travel.book.total,0);
  assert.equal(h.p.hp,71);assert.equal(h.p.maxHP,106);
  h.travel.equip(h,empty());assert.equal(h.p.hp,71);
  assert.equal(restore(copy(h)).p.maxHP,100);
  assert.throws(()=>h.travel.equip(h,[3,3,3,3,3,3]));
  const bad=copy(h);bad.kit.fieldDrops++;assert.throws(()=>validate(bad));
  for(const invalid of [-1,NaN,Infinity,'42',DROUGHT+1,null]){
    const data=copy(h);data.kit.fieldTime=invalid;assert.throws(()=>restore(data));
  }
});
test('wild and shrine inventories mix, quick swap and death keep owned gear but lose level',()=>{
  const g=fresh();const k=g.travel;
  for(let i=0;i<6;i++)grant(g,i);
  const gift=settle(k.book,0,zeros);
  assert.equal(gift.length,2);assert.notEqual(gift[0].i,gift[1].i);
  k.equip(g,k.book.best);const h=restore(copy(g));
  assert.equal(h.p.look,maskOf(k.gear));assert.equal(h.p.weapon,STEEL);
  assert.deepEqual(h.run.stats,g.run.stats);
  h.tick(STEP,{...NEUTRAL,sword:1});assert.equal(h.p.weapon,SWORDS[1]);
  assert.equal(h.travel.gear[5],-1);assert.equal(h.run.stats.power,100);
  h.tick(STEP,{...NEUTRAL,sword:3});assert.equal(h.p.weapon,STEEL);
  assert.deepEqual(h.run.stats,g.run.stats);
  h.run.choices=[[1,0],[2,0],[3,0]];h.take(0);assert.ok(h.run.level>1);
  h.p.hp=1;h.p.immune=0;h.wound({x:0,y:30});
  const j=restore(copy(h));assert.equal(j.run.level,1);assert.equal(j.p.weapon,STEEL);
  assert.deepEqual(j.run.stats,g.run.stats);assert.equal(j.travel.book.fieldDrops,6);
});
test('dry timer only advances during engagement, persists, and only a field elite pays pity once',()=>{
  const g=fresh();g.started=true;
  for(let i=0;i<30;i++)g.tick(STEP);
  assert.equal(g.travel.book.fieldTime,0);
  g.lastCombat=g.time;
  for(let i=0;i<120;i++)g.tick(STEP);
  assert.ok(Math.abs(g.travel.book.fieldTime-1)<1e-6);
  g.travel.combat(DROUGHT);
  const h=restore(copy(g)),k=h.travel;
  assert.equal(k.book.fieldTime,DROUGHT);
  const e=spawn(h,50,45,2,true);e.dead=true;
  h.run.history=Array.from({length:99},()=>[3,0]);
  h.grant(e);assert.equal(k.find.pity,true);assert.equal(k.book.fieldDrops,1);
  assert.equal(h.run.xp,0);assert.equal(k.book.fieldTime,0);
  k.combat(COOLDOWN);h.grant(e);assert.equal(k.book.fieldDrops,1);
  assert.equal(k.kill(h,{mat:'leaf',dead:true,kind:0},zeros),undefined);
  const fleeing={mat:'shade',dead:true,kind:0,withdraw:.1};
  assert.ok(k.kill(h,fleeing,zeros));assert.equal(k.kill(h,fleeing,zeros),undefined);
  k.combat(DROUGHT);
  assert.ok(k.kill(h,{mat:'shade',dead:true,kind:2,withdraw:.4},()=>.99).pity);
  assert.equal(k.kill(h,{mat:'shade',dead:false,kind:0,withdraw:1.22},zeros),undefined);
  const trial=new SealTrial();trial.grant(e);assert.equal(trial.travel,undefined);
});
test('all six body slots, all qualities, cooldown and combat clock survive repeated reloads',()=>{
  const g=fresh();
  for(let i=0;i<24;i++){
    const b=g.travel.book,j=i%6;
    // Gold goes to a missing gold slot. Test the actual awarded slot.
    const draws=[0,[0,.79,.981,.9999][Math.floor(i/6)],(j+.1)/6];
    fieldKill(b,2,COOLDOWN,()=>draws.shift());
  }
  g.travel.equip(g,g.travel.book.best);
  assert.deepEqual(g.travel.gear,[3,3,3,3,3,3]);
  g.travel.combat(40);const h=restore(copy(restore(copy(g))));
  assert.deepEqual(h.travel.snapshot(),g.travel.snapshot());
  assert.equal(fieldKill(h.travel.book,2,4,zeros),null);
  assert.ok(fieldKill(h.travel.book,2,1,zeros));
});

test('death during a queued gear change leaves the same equipped blade before and after reloading',()=>{
  const g=fresh();grant(g,5);
  g.startAttack(0);g.travel.equip(g,g.travel.book.best);assert.equal(g.p.swap,STEEL);
  g.p.hp=1;g.wound({x:30,y:0,strength:1});
  assert.ok(g.p.down>0);assert.equal(g.p.weapon,STEEL);
  const h=restore(copy(g));assert.equal(h.p.weapon,g.p.weapon);assert.equal(h.run.level,1);
  assert.deepEqual(h.run.stats,g.run.stats);
});

test('switching a permanent blade in the bag remounts both wrists without a combat tick or a free item',()=>{
  const g=fresh(),k=g.travel,p=g.p,time=g.time;
  const atStart=JSON.stringify(k.book),hp=p.hp;
  k.equip(g,empty(),2);
  assert.equal(p.weapon,SWORDS[2]);assert.equal(p.pose.offBlade.hand,p.pose.left[2]);
  assert.ok(p.pose.offBlade.knot.length);assert.equal(k.fitted,false);
  k.equip(g,empty(),1);
  assert.equal(p.weapon,SWORDS[1]);assert.equal(p.pose.offBlade,undefined);
  assert.equal(p.pose.c.grip,1);assert.equal(k.sword,1);
  assert.equal(g.time,time);assert.equal(p.hp,hp);
  assert.equal(JSON.stringify(k.book),atStart);assert.equal(k.snapshot(),null);
  assert.equal(restore(copy(g)).p.weapon,SWORDS[1]);
  assert.throws(()=>k.equip(g,empty(),99));assert.equal(p.weapon,SWORDS[1]);
});
test('an in-progress swing keeps ownership of its current blade across bag confirmations',()=>{
  const g=fresh(),k=g.travel;
  g.startAttack(0);const action=g.p.action;
  k.equip(g,empty(),2);
  assert.equal(g.p.action,action);assert.equal(g.p.weapon,SWORDS[0]);assert.equal(g.p.swap,SWORDS[2]);
  k.equip(g,empty(),1);
  assert.equal(g.p.action,action);assert.equal(g.p.swap,SWORDS[1]);
  for(let j=0;j<160;j++)g.tick(STEP,NEUTRAL);
  assert.equal(g.p.weapon,SWORDS[1]);assert.equal(g.p.pose.c.grip,1);
  assert.equal(g.p.swap,null);assert.equal(k.sword,1);assert.equal(k.fitted,false);
});
