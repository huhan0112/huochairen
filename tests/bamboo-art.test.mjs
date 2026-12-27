import test from 'node:test';
import assert from 'node:assert/strict';
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {STEP} from '../src/math.js';
import {FieldKit} from '../src/field-kit.js';
import {Journey} from '../src/growth.js';
import {GuardTrial} from '../src/jianghu/guard-trial.js';
import {bambooPhase,bambooPlan,bambooCommit,bambooRecover,bambooTravel} from '../src/jianghu/bamboo-art.js';
import {tideInput} from './tide-input.mjs';

function duel(rank=3,variant='a'){
  const f=new Game({quiet:true,seed:'bamboo-art'});
  f.travel=new FieldKit();f.run=new Journey();
  const g=new GuardTrial(f,{id:'bamboo-'+variant,kind:'guard',zone:'bamboo',variant,rank});
  const e=g.waves.boss;
  Object.assign(g.p,{x:0,y:0,immune:0});
  Object.assign(e,{x:-130,y:0,dummy:false});
  g.waves.alert=true;g.cam.x=g.cam.y=0;
  return {g,e};
}

function proposal(g,e){
  const s=g.waves.art,x=e.x,y=e.y,a=Math.atan2(g.p.y-y,g.p.x-x);
  const length=Math.hypot(g.p.x-x,g.p.y-y)+s.extra;
  return {kind:s.kind,x,y,a,cos:Math.cos(a),sin:Math.sin(a),line:true,half:0,
    radius:s.radius,length,active:Math.max(.12,length/s.pace),power:s.power,spent:false,
    wind:s.wind-.025*(e.rank-1),rest:s.rest-.035*(e.rank-1)};
}
const plan=(g,e)=>bambooPlan(g,e,proposal(g,e));

test('the first rank, raiders, escorts and other sites keep their original attack',()=>{
  for(const mutate of [
    (g,e)=>{e.rank=1},g=>{g.site.kind='raid'},g=>{g.site.zone='field'},
    (g,e)=>{e.actor='chief'},(g,e)=>{e.boss=false}
  ]){
    const {g,e}=duel();
    mutate(g,e);
    const m=proposal(g,e),plain={...m};
    assert.equal(bambooPlan(g,e,m),m);bambooCommit(e,m);bambooRecover(g,e,m,false);
    assert.deepEqual(m,plain);assert.equal(e.replyUntil,undefined);
  }
});

test('rank two keeps its single thrust, rank four changes only between exchanges',()=>{
  for(const variant of ['a','b']){
    const {g,e}=duel(2,variant);
    e.hp=1;
    assert.equal(plan(g,e).bamboo,'straight');
    e.rank=4;e.maxHp=100;e.hp=71;
    const m=plan(g,e);
    assert.equal(m.bamboo,'straight');assert.equal(bambooPhase(e),1);
    e.hp=70;
    assert.equal(m.bamboo,'straight');assert.equal(bambooPhase(e),2);
    const first=plan(g,e);
    assert.equal(first.bamboo,'first');bambooCommit(e,first);
    e.hp=35;
    assert.equal(bambooPhase(e),3);assert.equal(first.bamboo,'first');
    bambooRecover(g,e,first,false);g.time=e.restUntil;
    const reply=plan(g,e);assert.equal(reply.bamboo,'reply');bambooCommit(e,reply);
    const base=proposal(g,e),feint=plan(g,e);
    assert.equal(feint.bamboo,'feint');assert.equal(feint.feint,.30);
    assert.deepEqual(feint,{...base,wind:base.wind+.30,feint:.30,bamboo:'feint',bodyTravel:bambooTravel});
    assert.equal(plan(g,e).bamboo,'feint','failed reservation must not advance the mix');
    bambooCommit(e,feint);
    assert.equal(plan(g,e).bamboo,'first');
  }
});

test('a reply is brief, reacquires the player and preserves the original recovery',()=>{
  const {g,e}=duel();
  const m=plan(g,e);assert.equal(m.bamboo,'first');bambooCommit(e,m);
  bambooRecover(g,e,m,false);
  assert.equal(e.timer,.34+.10);assert.equal(e.recoverSpan,.34+.10);
  assert.equal(e.restUntil,g.waves.nextTell);
  g.time=e.restUntil;
  g.p.y=79;
  const reply=plan(g,e);
  assert.equal(reply.bamboo,'reply');assert.notEqual(reply.a,m.a);
  assert.equal(reply.rest,proposal(g,e).rest);assert.equal(reply.wind,proposal(g,e).wind);
  assert.equal(plan(g,e).bamboo,'reply','a busy slot does not spend a reply');
  g.time=e.replyUntil+.001;assert.equal(plan(g,e).bamboo,'first');
  bambooCommit(e,reply);bambooRecover(g,e,reply,false);
  assert.equal(e.replyUntil,0);
});

test('parry, broken posture, defeat, recall and player death cannot force another attack',()=>{
  for(const change of [
    (g,e)=>{e.dead=true},(g,e)=>{e.hp=0},(g,e)=>{e.brokenUntil=g.time+1},
    (g,e)=>{e.open=.85},(g,e)=>{e.withdraw=.1},(g,e)=>{e.dummy=true},
    g=>{g.waves.returning=true},g=>{g.p.down=true}
  ]){
    const {g,e}=duel(),m=plan(g,e);bambooCommit(e,m);change(g,e);
    bambooRecover(g,e,m,false);
    assert.equal(e.replyUntil,0);assert.equal(plan(g,e),null);
  }
  const {g,e}=duel(),m=plan(g,e);bambooCommit(e,m);e.timer=.77;
  bambooRecover(g,e,m,true);
  assert.equal(e.replyUntil,0);assert.equal(e.timer,.77);
});

test('both rooms allow a wall-side exit but refuse to lock when posts or guards seal it',()=>{
  for(const variant of ['a','b']){
    const {g,e}=duel(3,variant);
    g.p.y=e.y=g.arena.halfH;g.time=2;e.replyUntil=2.20;
    assert.equal(plan(g,e).bamboo,'reply');
    const post={x:0,y:g.p.y-49,r:31,solid:true};
    g.arena.obstacles.push(post);
    assert.equal(plan(g,e),null);
    post.dead=true;
    const guard=g.foes.find(f=>f!==e);
    Object.assign(guard,{x:0,y:g.p.y-45,r:23});
    assert.equal(plan(g,e),null);guard.dead=true;
    assert.equal(plan(g,e).bamboo,'reply');
    g.p.x=g.arena.halfW;e.x=g.p.x-90;e.y=g.p.y-90;
    assert.equal(plan(g,e).bamboo,'reply','an inward diagonal still leaves the blade at a corner');
    e.x=g.p.x-26;e.y=g.p.y-26;
    assert.equal(plan(g,e),null,'a close body now blocks both inward diagonals');
  }
});

test('the blade leads a monotone body stride by no more than 75 units, even by a wall',()=>{
  for(const length of [0,8,34,52,70,126,180,224,276]){
    let last=0;
    for(let frame=0;frame<=120;frame++){
      const tip=length*frame/120,body=bambooTravel(tip,length);
      assert.ok(body>=last&&body<=tip&&tip-body<=75+1e-8);
      if(length<=52)assert.equal(body,tip);
      last=body;
    }
    assert.equal(last,length-Math.min(75,Math.max(0,length-52)));
  }
});

test('lifting the wrist cannot wound, parry or award a perfect dodge before the real thrust',()=>{
  for(const input of [{guard:true},{evade:'dash',my:1},{}]){
    const {g,e}=duel(4);e.hp=1;
    g.step();const m=e.move;
    assert.equal(m.bamboo,'feint');
    const start=g.time;
    for(let i=0;i<Math.floor(m.wind/STEP);i++){
      g.step(i?NEUTRAL:{...NEUTRAL,...input});
      assert.equal(e.state,'wind');assert.equal(m.spent,false);
      assert.deepEqual([e.x,e.y],[m.x,m.y]);
      assert.deepEqual([g.stats.hurt,g.stats.parries,g.stats.perfect],[0,0,0]);
    }
    for(let i=0;i<45&&e.move;i++)g.step();
    assert.equal(e.move,null);
    assert.equal(g.stats.hurt,input.evade?0:1);
    if(!input.evade)assert.ok(e.contact.at-start>=m.wind);
  }
});

function advance(g,done,input=NEUTRAL){
  for(let i=0;i<360&&!done();i++)g.step(input);
  assert.ok(done(),'the encounter did not reach its next expected state');
}

test('a live sidestep reopens the second tell at the new bearing; a second side exit beats it',()=>{
  for(const variant of ['a','b']){
    const {g,e}=duel(3,variant);
    g.step();const first=e.move;
    assert.equal(first.bamboo,'first');assert.equal(first.a,0);
    for(let i=0;i<42;i++)g.step({...NEUTRAL,my:1});
    advance(g,()=>!e.move);
    assert.equal(first.spent,false);assert.equal(g.stats.hurt,0);
    assert.equal(e.landing.bamboo,'first');assert.equal(e.landing.span,.34+.10);
    const after=g.time;
    for(let i=0;i<80&&!e.move;i++){
      assert.equal(e.state,'recover');g.step();
    }
    const reply=e.move;
    assert.ok(g.time-after>=.44-1e-8&&g.time-after<.44+STEP);assert.equal(reply.bamboo,'reply');
    assert.equal(e.state,'wind');assert.equal(e.timer,reply.wind);
    assert.ok(reply.a>1);assert.equal(reply.a,Math.atan2(g.p.y-reply.y,g.p.x-reply.x));
    const locked=reply.a;
    advance(g,()=>!e.move,{...NEUTRAL,mx:1});
    assert.equal(reply.a,locked);assert.equal(reply.spent,false);assert.equal(g.stats.hurt,0);
    assert.equal(e.landing.bamboo,'reply');assert.equal(e.landing.span,reply.rest);
    assert.equal(e.landing.parried,false);assert.equal(e.replyUntil,0);
    assert.equal(g.attacks.pounce,2);
  }
});

test('a live perfect parry stops the pair; a soft block spends one contact without cancelling the reply',()=>{
  for(const perfect of [true,false]){
    const {g,e}=duel(3);
    g.step();const first=e.move;
    advance(g,()=>e.timer<=(perfect?.04:.13));
    g.step({...NEUTRAL,guard:true});advance(g,()=>!e.move);
    assert.equal(e.landing.parried,perfect);assert.equal(e.landing.a,first.a);
    assert.equal(e.landing.span,perfect?.77:.34+.10);
    assert.equal(g.stats.parries,+perfect);assert.equal(g.stats.hurt,+!perfect);
    assert.equal(e.replyUntil>0,!perfect);
    if(perfect)assert.ok(g.p.counterUntil>g.time);
    else assert.ok(g.p.hp<g.p.maxHP&&g.p.hp>g.p.maxHP-12);
    advance(g,()=>!!e.move);
    assert.equal(e.move.bamboo,perfect?'first':'reply');
  }
});

test('a nearby escort cannot take the last frame of the first thrust, or attack alongside the reply',()=>{
  const {g,e}=duel(3);
  const f=g.foes.find(f=>f!==e);
  Object.assign(f,{x:66,y:-44,dummy:false});
  g.step();assert.equal(e.move.bamboo,'first');
  for(let i=0;i<300&&e.landing?.bamboo!=='reply';i++){
    assert.ok(!f.move);g.step();
  }
  assert.equal(e.landing.bamboo,'reply');assert.equal(g.attacks.pounce,2);
  advance(g,()=>!!f.move);assert.equal(f.move.kind,'knife');
});

test('a broken stance, departure or cover during the elbow reset cancels the planned reply',()=>{
  for(const interruption of ['broken','recall','cover']){
    const {g,e}=duel(3);g.step();
    for(let i=0;i<46;i++)g.step({...NEUTRAL,my:1});
    advance(g,()=>!e.move);assert.ok(e.replyUntil>g.time);
    if(interruption==='broken'){
      e.brokenUntil=g.time+1.15;
      g.step();assert.equal(e.replyUntil,0);
    }else if(interruption==='recall'){
      g.recall();assert.equal(e.replyUntil,0);
    }else{
      const post={x:-11,y:61,r:36,solid:true};
      g.arena.obstacles.push(post);
      for(let i=0;i<100&&e.replyUntil;i++){
        assert.equal(e.state,'recover');g.step();
      }
      assert.equal(e.replyUntil,0);
      post.dead=true;
    }
    assert.equal(g.attacks.pounce,1);assert.equal(e.move,null);
    if(interruption!=='recall'){
      advance(g,()=>!!e.move);assert.equal(e.move.bamboo,'first');
    }
  }
});

test('the native sweep tracks the tip only and never hits a late crossing behind it',()=>{
  const {g,e}=duel(2);g.step();
  const m=e.move;
  assert.equal(m.bamboo,'straight');assert.equal(m.length,182);assert.equal(m.radius,23);
  assert.equal(m.active,182/1130);assert.equal(m.power,1.09);
  g.p.y=80;
  advance(g,()=>m.progress>115);
  assert.ok(m.progress>e.x-m.x+74);
  // Step behind the spent section of the lane, between the sword hand and
  // the last tip position. Reusing e.x as the sweep start would hit here.
  g.p.x=m.x+m.progress-42;g.p.y=0;
  advance(g,()=>!e.move);
  assert.equal(m.progress,m.length);assert.equal(m.spent,false);
  assert.equal(g.stats.hurt,0);assert.equal(e.landing.bamboo,'straight');
  assert.equal(e.landing.span,m.rest);
});

test('ordinary controls clear both rooms at their recommended ranks without granting field rewards',()=>{
  const original=Math.random;
  try{
    for(const variant of ['a','b'])for(const rank of [2,3,4]){
      const level=[0,1,6,13,22][rank],seed='bamboo-full-'+variant+'-'+rank+'-'+level;
      Math.random=alea(seed);
      const f=new Game({quiet:true,seed:'bamboo-art'});
      f.travel=new FieldKit();
      f.run=new Journey({history:Array.from({length:level-1},(_,i)=>[i%5,0])});
      const before=[f.run.snapshot(),f.travel.snapshot()];
      const g=new GuardTrial(f,{id:'bamboo-'+variant,kind:'guard',zone:'bamboo',variant,rank});
      const e=g.waves.boss,moves=new Set();
      for(let i=0;i<60/STEP&&g.status==='fighting';i++){
        g.step(tideInput(g));
        if(e.move)moves.add(e.move.bamboo);
        assert.ok(g.foes.filter(f=>!!f.move).length<=1);
        if(e.dead)assert.ok(!e.move&&!e.replyUntil);
      }
      assert.equal(g.status,'won',seed);assert.equal(g.waves.remaining,0);
      assert.equal(g.rule.level,level);assert.equal(g.collect(),null);
      assert.deepEqual([f.run.snapshot(),f.travel.snapshot()],before);
      if(rank===2)assert.deepEqual([...moves],['straight']);
      if(rank===3)assert.deepEqual([...moves],['first','reply']);
      if(rank===4)for(const name of ['straight','first','feint'])assert.ok(moves.has(name),seed+' '+name);
    }
  }finally{Math.random=original}
});
