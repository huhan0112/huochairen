import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,NEUTRAL} from '../src/game.js';
import {SWORDS,FORMS,BY_ID} from '../src/weapons.js';
import {FieldKit,STEEL} from '../src/field-kit.js';
import {swingFrame} from '../src/inertia.js';
import {spawn} from '../src/spirits.js';
import {STEP,keyframe,sub,hypot} from '../src/math.js';
import {DROUGHT} from '../src/seal/loot.js';
import {snapshot,restore} from '../src/archive.js';

const near=(a,b,d=.00001)=>assert.ok(Math.abs(a-b)<d,a+' vs '+b);
function blank(i=0,speed=100){
  const g=new Game({quiet:true,seed:'kinetic'});
  g.land.stream=()=>{};g.land.tree.clear();g.land.animals=[];g.land.props=[];
  g.p.weapon=SWORDS[i];g.run.stats.crit=0;g.run.stats.speed=speed;
  return g;
}
function foe(g,id=0){
  const e=spawn(g,106,0,0,true);e.id='test'+id;e.maxHp=e.hp=100;
  return e;
}
function strike(i,speed=100,reduced=false){
  const g=blank(i,speed);g.fx.reduced=reduced;g.beginCut(BY_ID.cut,0);
  const hit=g.p.action,e=foe(g);hit.prev={tip:[0,-50,0]};
  g.hit(e,0,[94,0,28],hit);
  return {g,e,hit,freeze:g.p.freeze,shake:g.fx.shake};
}

test('a planted opening distinguishes each sword without replacing the running or rolling opener',()=>{
  for(const [i,expected] of ['cut','fall','cross'].entries()){
    const g=blank(i);g.startAttack(0);assert.equal(g.p.action.cut.id,expected);
    const h=blank(i);h.startAttack(0,{...NEUTRAL,mx:1});assert.equal(h.p.action.cut.id,'cut');
    const r=blank(i);r.p.special=.2;r.p.specialKind='roll';r.startAttack(0);assert.equal(r.p.action.cut.id,'roll');
  }
});
test('even an air swing has preload, hip lead, delayed tip, follow-through and a single settling counter-swing',()=>{
  const cut=BY_ID.cut;
  const delta=(i,t,j)=>swingFrame({weapon:SWORDS[i],run:0},{cut,rate:1},t)[j]-keyframe(cut.keys,t)[j];
  for(const i of [0,1,2]){
    assert.ok(delta(i,.125,3)>1&&delta(i,.125,2)<-1);
    assert.ok(delta(i,.3,0)<0&&delta(i,.3,7)>6);
    assert.ok(delta(i,.74,7)<-4&&delta(i,.93,7)>0);
    for(const t of [0,1])for(let j=0;j<11;j++)near(delta(i,t,j),0);
  }
  for(const t of [.3,.74]){
    const swing=i=>Math.abs(delta(i,t,7));
    assert.ok(swing(1)>swing(0)&&swing(0)>swing(2));
  }
});
test('all 12 forms retain a bounded, two-link tassel on three blades at 100% and 250%',()=>{
  for(const rate of [100,250])for(let i=0;i<3;i++)for(const cut of FORMS){
    const g=blank(i,rate);g.beginCut(cut,-1.1);
    let ticks=0;
    while(g.p.action&&ticks++<160){
      g.tick(STEP,NEUTRAL);
      const {pommel,knot,tip}=g.p.pose.blade;
      assert.ok([...tip,...knot.flat()].every(Number.isFinite));
      near(hypot(...sub(knot[0],pommel)),7.2);near(hypot(...sub(knot[1],knot[0])),10.7);
      assert.equal(g.p.freeze,0);
    }
    assert.ok(ticks<160&&ticks>5);
  }
});
test('weight affects contact, push and shake, while haste and reduced motion damp the kick',()=>{
  const [a,b,c]=[0,1,2].map(i=>strike(i)),fast=strike(1,250),quiet=strike(1,100,true);
  for(const key of ['freeze','shake'])assert.ok(b[key]>a[key]&&a[key]>c[key]);
  assert.ok(b.freeze>fast.freeze&&b.freeze>quiet.freeze&&b.freeze<=.101);
  assert.equal(quiet.shake,0);
  const push=x=>Math.hypot(x.e.kx,x.e.ky);
  assert.ok(push(b)>push(a)&&push(a)>push(c));
  assert.ok(Math.abs(b.e.ky)>1);
  near(fast.e.hp,b.e.hp);near(quiet.e.hp,b.e.hp);
  assert.ok(quiet.hit.contact.amount<b.hit.contact.amount);
});
test('cleaving a group produces a crowd accent but never stacks hit stop or wrist resistance',()=>{
  const {g,hit,freeze}=strike(1);const contact=hit.contact;
  const rings=g.fx.rings.length;
  for(let id=1;id<6;id++)g.hit(foe(g,id),0,[94,0,28],hit);
  assert.equal(hit.bodies,6);assert.equal(hit.contact,contact);near(g.p.freeze,freeze);
  assert.ok(g.fx.rings.length>rings&&g.fx.shake<=7.5);
});
test('changing gear between wind-up and impact does not transfer power onto a previous weapon',()=>{
  const g=blank(),k=new FieldKit();k.attach(g);
  g.beginCut(BY_ID.cut,0);const hit=g.p.action;
  k.book.piles[5][3]=1;k.book.best[5]=3;k.book.fieldDrops=1;
  k.equip(g,k.book.best);assert.ok(g.run.stats.power>hit.power);
  assert.equal(g.p.weapon,SWORDS[0]);assert.equal(g.p.swap,STEEL);
  const e=foe(g);g.hit(e,0,[94,0,28],hit);near(100-e.hp,.90*SWORDS[0].power*BY_ID.cut.damage);
  g.foes.length=0;for(let i=0;i<96;i++)g.tick(STEP);
  assert.equal(g.p.weapon,STEEL);
});
test('a real elite kill at the wild guarantee pays once through the combat path and survives reload',()=>{
  const g=blank();new FieldKit().attach(g);g.travel.combat(DROUGHT);
  const e=spawn(g,88,0,2,true);e.hp=.001;
  g.beginCut(BY_ID.cut,0);
  for(let i=0;i<70;i++)g.tick(STEP);
  assert.ok(e.dead&&g.travel.find.pity);
  assert.equal(g.travel.book.fieldDrops,1);assert.equal(g.travel.book.total,0);
  const h=restore(JSON.parse(JSON.stringify(snapshot(g))));
  assert.equal(h.travel.book.fieldDrops,1);
  assert.deepEqual(h.travel.book.piles,g.travel.book.piles);
});

test('overheads meet the target on the way down, never at the first overhead footprint',()=>{
  for(const cut of [BY_ID.fall,BY_ID.break])for(const speed of [100,250])for(let i=0;i<3;i++){
    const g=blank(i,speed),e=foe(g);e.r=16;
    g.beginCut(cut,0);const ac=g.p.action;
    let n=0;
    while(g.p.action===ac&&!g.p.freeze&&n++<150)g.tick(STEP);
    assert.ok(g.p.freeze>0,cut.id+' missed a body at '+speed+'%');
    assert.ok(ac.t/ac.dur>.436,cut.id+' hit on the lift');
    assert.ok(g.p.pose.c.pitch<.47,cut.id+' landed above the head');
  }
});
