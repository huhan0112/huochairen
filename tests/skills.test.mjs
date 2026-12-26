import test from 'node:test';
import assert from 'node:assert/strict';
import {HERO_ARM} from '../src/proportions.js';
import {Game,NEUTRAL} from '../src/game.js';
import {STEP,TAU,cos,sin,sub,hypot,offset} from '../src/math.js';
import {skillFor,skillKey,clearCombatInput} from '../src/skills.js';
import {spawn} from '../src/spirits.js';
import {snapshot,restore,validate} from '../src/archive.js';
import {FieldKit} from '../src/field-kit.js';
import {passAt} from '../src/technique.js';

function tick(g,cmd={},n=1){
  for(let i=0;i<n;i++)g.tick(STEP,{...NEUTRAL,...cmd});
}
function field(sword=0,speed=100){
  const g=new Game({quiet:true,seed:'six'});
  g.land.stream=()=>{};g.land.tree.clear();g.land.animals=[];g.land.props=[];
  tick(g,{aim:0,sword},2);g.run.stats.crit=0;g.run.stats.speed=speed;
  return g;
}
function target(g,x,y,kind=0){
  const e=spawn(g,x,y,kind,true);
  e.hp=e.maxHp=500;e.r=kind===4?28:17;e.touched=[];return e;
}
function cast(g,skill,aim=0){
  const hit=g.hit;
  g.hit=function(e,a,point,ac){
    const u=ac.t/ac.dur;
    e.touched.push({u,pass:ac.pass,left:this.p.pose.edge===this.p.pose.offBlade});
    return hit.call(this,e,a,point,ac);
  };
  tick(g,{aim,skill});
  const ac=g.p.action;
  assert.equal(ac.cut.slot,skill);
  for(let i=0;i<240&&g.p.action;i++)tick(g);
  assert.equal(g.p.action,null);
  g.hit=hit;
  return ac;
}
test('Q and E are separate manual edges with a distinct pair on each sword',()=>{
  assert.equal(skillKey('KeyQ'),'q');assert.equal(skillKey('KeyE'),'e');assert.equal(skillKey('KeyJ'),null);
  const names=new Set();
  for(const sword of [0,1,2])for(const slot of ['q','e']){
    const g=field(sword),s=skillFor(g.p.weapon,slot);
    names.add(s.name);const ac=cast(g,slot,Math.PI/2);
    assert.equal(ac.cut,s);
    assert.ok(Math.abs(g.p.y-s.advance)<.001&&Math.abs(g.p.x)<.001);
    assert.ok(g.p.cooldown[slot]>s.cool-1.5);assert.equal(g.p.recharge[slot],s.cool);
    tick(g,{},160);assert.equal(g.stats.strikes,1);
    assert.equal(g.p.cooldown[slot==='q'?'e':'q'],0);
    tick(g,{skill:slot});assert.equal(g.p.action,null);
  }
  assert.equal(names.size,6);
});
test('the thrust reaches a line, the twin dash has two separate passes, and neither strikes the back',()=>{
  for(const slot of [0,2])for(const speed of [100,250]){
    const g=field(slot,speed),near=target(g,159,0),mid=target(g,240,0),far=target(g,530,0);
    const back=target(g,-106,0),flank=target(g,0,143);
    cast(g,'q');
    for(const e of [near,mid]){
      assert.deepEqual(e.touched.map(c=>c.pass),slot?[0,1]:[0]);
      assert.deepEqual(e.touched.map(c=>c.left),slot?[true,false]:[false]);
    }
    assert.deepEqual([back.touched.length,far.touched.length],[0,0],slot+' @ '+speed);
    if(!slot)assert.ok(!flank.touched.length);
  }
});
test('the heavy step stops before a close target and opens a frontal shield on first contact',()=>{
  for(const x of [44,63,94,130,210,275]){
    const g=field(1),e=target(g,x,0,4),back=target(g,-72,0);
    const ac=cast(g,'q');
    assert.equal(e.guardNote,'破盾','shield at '+x);
    assert.equal(e.touched.length,1);assert.ok(e.hp<e.maxHp-g.p.weapon.power*3);
    assert.ok(e.open>1&&!ac.shield&&g.p.x<x);
    assert.equal(back.touched.length,0);
  }
});
test('a full ring is swept once by 回雪 and twice by 双月 at base and capped haste',()=>{
  for(const sword of [0,2])for(const rate of [100,250])for(const reduced of [false,true]){
    const g=field(sword,rate);g.fx.reduced=reduced;
    const ring=Array.from({length:24},(_,i)=>target(g,167*cos(i*TAU/24),167*sin(i*TAU/24)));
    const far=target(g,423,0);
    const ac=cast(g,'e');
    for(const e of ring){
      assert.deepEqual(e.touched.map(c=>c.pass),sword?[0,1]:[0]);
      for(const t of e.touched){
        assert.equal(passAt(ac.cut,t.u),t.pass);
        assert.equal(t.left,sword===2&&t.pass===0);
      }
    }
    assert.ok(!far.touched.length);
  }
});
test('撼地 rolls out from the planted edge, shares the blade hit ledger and stops at its visible radius',()=>{
  const g=field(1),front=target(g,111,0),near=target(g,56,76),far=target(g,56,220),beyond=target(g,56,258);
  const ac=cast(g,'e');
  assert.ok(ac.land&&ac.finishedShock);assert.equal(ac.shock.r,232);
  assert.deepEqual([front,near,far,beyond].map(e=>e.touched.length),[1,1,1,0]);
  assert.ok(front.touched[0].u<.575&&near.touched[0].u>.575&&near.touched[0].u<far.touched[0].u);
});
test('a ready Q takes priority over a simultaneous sword switch and casts only once',()=>{
  const g=field(0),blade=g.p.weapon;
  tick(g,{sword:1,skill:'q',aim:.31});
  assert.equal(g.p.action.cut,skillFor(blade,'q'));assert.equal(g.p.action.dir,.31);
  assert.equal(g.p.cooldown.q,4);assert.equal(g.p.recharge.q,4);
  for(let i=0;i<240&&g.p.action;i++){
    assert.equal(g.p.weapon,blade);
    tick(g);
  }
  assert.equal(g.p.action,null);assert.equal(g.p.weapon.art,'weight');
  assert.ok(g.p.cooldown.q>0&&g.p.cooldown.q<4);assert.equal(g.p.recharge.q,4);
  tick(g,{},Math.ceil(4/STEP));
  assert.equal(g.p.cooldown.q,0);assert.equal(g.stats.strikes,1);
});
test('slots survive a weapon switch, reload, and a rejected early recast without starting a free skill',()=>{
  const g=new Game({wide:true,quiet:true,seed:'slots'});
  new FieldKit().attach(g);
  const old=snapshot(g);assert.equal(old.skills,undefined);
  tick(g,{sword:1}); // A simultaneous skill would still use the current blade.
  tick(g,{skill:'q',aim:.31});assert.equal(g.p.action.cut,skillFor(g.p.weapon,'q'));tick(g,{},118);
  tick(g,{sword:2,skill:'q'});assert.equal(g.stats.strikes,1);assert.equal(g.p.weapon.art,'speed');
  tick(g,{skill:'e',aim:.01});tick(g,{},31);
  const data=snapshot(g),v=restore(data);
  assert.equal(data.schema,7);assert.equal(data.skills[1],5);assert.equal(data.skills[3],7);
  assert.deepEqual(v.p.cooldown,g.p.cooldown);assert.deepEqual(v.p.recharge,g.p.recharge);
  assert.equal(v.p.action,null);assert.equal(v.p.pendingSkill,null);
  tick(v,{skill:'e'});assert.equal(v.p.action,null);
  for(const skills of [[5,4,0,0],[0,0,1,9],[1,0],[-1,4,0,0],[0,0,NaN,7]]){
    assert.throws(()=>validate({...data,skills}));
  }
  assert.deepEqual(restore(old).p.cooldown,{q:0,e:0});
});
test('queued cast keeps its aim until the next recovery and yields to defensive input',()=>{
  const g=field();tick(g,{click:true,aim:0});
  const a=g.p.action;
  while(a.t/a.dur<a.cut.active[1]-.075)tick(g);
  tick(g,{skill:'q',aim:1.11});tick(g,{fire:true,aim:-1.67},14);
  assert.equal(g.p.action.cut.slot,'q');assert.equal(g.p.action.dir,1.11);
  for(const defensive of [{evade:'dash'},{guard:true}]){
    const v=field(1);tick(v,{skill:'e',aim:0});tick(v,defensive);
    assert.equal(v.p.action.kind,defensive.guard?'guard':'dash');assert.ok(v.p.cooldown.e>7);
    tick(v,{},170);assert.equal(v.stats.strikes,1);
  }
});
test('all six skills keep the two-bone arm and hand sockets connected through the wind-up and recovery',()=>{
  const d=(a,b)=>hypot(...sub(a,b));
  for(const sword of [0,1,2])for(const skill of ['q','e']){
    const g=field(sword);tick(g,{skill,aim:2.8});
    for(let i=0;i<174;i++){
      const pose=g.p.pose.display||g.p.pose;
      for(const [s,e,h] of [pose.left,pose.right]){
        assert.ok(Math.abs(d(s,e)-21*HERO_ARM)<.001&&Math.abs(d(e,h)-22*HERO_ARM)<.001);
      }
      assert.equal(pose.right[2],pose.blade.hand);
      if(sword===1)assert.ok(d(pose.left[2],offset(pose.blade.hand,pose.blade.dir,-14))<.001);
      if(sword===2)assert.equal(pose.left[2],pose.offBlade.hand);
      for(const q of [pose.blade,pose.offBlade].filter(Boolean))assert.ok(q.tip[2]>=0&&q.tip.every(Number.isFinite));
      tick(g);
    }
  }
});
test('one early Q during a heavy basic survives its recovery, but a later dodge or menu cancels it',()=>{
  for(const cancel of ['none','dodge','menu']){
    const g=field(1);
    tick(g,{click:true,aim:0});const ordinary=g.p.action;
    tick(g,{skill:'q',aim:1.55});
    assert.ok(!ordinary.cut.slot&&g.p.pendingSkill?.slot==='q');
    if(cancel==='dodge')tick(g,{evade:'dash',mx:1});
    if(cancel==='menu')clearCombatInput(g.p);
    tick(g,{},170);
    assert.equal(g.stats.strikes,cancel==='none'?2:1);
    assert.equal(!!g.p.cooldown.q,cancel==='none');
    if(cancel==='none')assert.ok(g.p.y>90);
  }
});
test('an edge just before the cooldown expires has priority over held basic attacks',()=>{
  const g=field(1);g.p.cooldown.e=.088;g.p.recharge.e=8;
  tick(g,{fire:true,skill:'e',aim:1});tick(g,{fire:true,aim:0},13);
  assert.equal(g.stats.strikes,1);assert.equal(g.p.action.cut.slot,'e');
  assert.equal(g.p.action.dir,1);assert.ok(g.p.cooldown.e>7.9);
});
