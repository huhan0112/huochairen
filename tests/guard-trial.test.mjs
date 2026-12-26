import test from 'node:test';
import assert from 'node:assert/strict';
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {Journey} from '../src/growth.js';
import {STEP,HERO_SCALE} from '../src/math.js';
import {contains} from '../src/threats.js';
import {guardVisual,GuardTrial} from '../src/jianghu/guard-trial.js';
import {GUARDS} from '../src/jianghu/routes.js';
import {tideInput} from './tide-input.mjs';

const zones=['field','hills','forest','bowl','bamboo'];
const actors=['wolf','ape','chief','scorpion','bamboo'];
const controls=changes=>({...NEUTRAL,...changes});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function field(level=1){
  const f=new Game({quiet:true,seed:'guard-test'});
  f.travel=new FieldKit();
  f.run=new Journey({history:Array.from({length:level-1},(_,i)=>[i%5,0])});
  return f;
}
function trial(zone,variant='a',rank=1,f=field()){
  return new GuardTrial(f,{id:zone+'-'+variant,zone,variant,rank,kind:'guard'});
}
function seeded(key,work){
  const original=Math.random;
  try{Math.random=alea(key);work()}finally{Math.random=original}
}
function duel(zone){
  const g=trial(zone),b=g.waves.boss;
  // Isolate one telegraph in the centre. The watchman remains at his post.
  Object.assign(g.p,{x:0,y:0,immune:0});Object.assign(b,{x:-130,y:0,dummy:false});
  g.waves.alert=true;g.cam.x=g.cam.y=0;
  return g;
}

test('all ten rooms have connected 4×/5× lanes after body collision, with an unscaled camera',()=>{
  for(const zone of zones)for(const variant of ['a','b']){
    const g=trial(zone,variant),a=g.arena,wide=variant==='b',radius=16*HERO_SCALE;
    assert.equal(a.factor,wide?5:4);assert.equal(a.width,320*a.factor);
    assert.equal(a.height,wide?1100:920);
    assert.equal(g.rule.name,GUARDS[zone][wide?1:0]);
    assert.equal(g.waves.remaining,wide?3:2);assert.equal(g.waves.alert,false);
    assert.equal(g.waves.boss.actor,actors[zones.indexOf(zone)]);
    assert.deepEqual([g.p.x,g.p.y],[a.entry.x,a.entry.y]);
    for(const pt of [g.p,a.chest,...g.foes]){
      assert.ok(Math.abs(pt.x)<a.halfW&&Math.abs(pt.y)<a.halfH);
      for(const o of a.obstacles)assert.ok(distance(pt,o)>o.r+(pt.r||40));
    }
    for(const o of a.obstacles){
      const probe={x:o.x,y:o.y};g.land.separate(probe,radius);
      assert.ok(distance(o,probe)>=o.r+radius);
    }
    // Measure the actual playable span by walking from wall to wall. Ignore
    // incoming damage solely for this lane measurement. No speed override.
    const view=[g.cam.halfW,g.cam.halfH];
    g.p.x=-1e5;g.p.y=0;g.p.immune=60;g.land.separate(g.p,radius);
    const start=g.p.x;
    for(let i=0;i<7/STEP&&g.p.x<a.halfW;i++)g.step(controls({mx:1}));
    assert.equal(g.p.x-start,wide?1600:1280);assert.equal(g.p.y,0);
    assert.ok(g.cam.x>0);assert.deepEqual([g.cam.halfW,g.cam.halfH],view);
    assert.ok(g.waves.alert);assert.ok(g.foes.every(e=>!e.withdraw&&!e.dummy));
    const prior=g.foes.map(e=>e.id);
    for(let i=0;i<7/STEP&&g.p.x>-a.halfW;i++)g.step(controls({mx:-1}));
    assert.equal(g.p.x,start);assert.ok(g.cam.x<0);
    assert.equal(g.framing,undefined,'a guard site must not run circular framing');
    assert.equal(g.cam.arenaZoom??1,1);
    assert.ok(Math.abs(g.cam.x)<=Math.max(0,a.halfW+125-g.cam.halfW));
    assert.deepEqual(g.foes.map(e=>e.id),prior);assert.ok(g.waves.alert);
  }
});

test('all ten rooms allow forward engagement, sustained retreat, sidestep and counterattack',()=>{
  seeded('guard-footwork',()=>{
    for(const zone of zones)for(const variant of ['a','b']){
      const g=trial(zone,variant,1,field(10)),b=g.waves.boss,roster=g.foes.map(e=>e.id);
      for(let i=0;i<200&&distance(g.p,b)>175;i++)g.step(controls({my:-1}));
      const engaged=distance(g.p,b);
      assert.ok(g.waves.alert&&engaged<=175);
      for(let i=0;i<140;i++)g.step(controls({my:1}));
      assert.ok(distance(g.p,b)>engaged+45);
      const x=g.p.x;
      for(let i=0;i<96;i++)g.step(controls({mx:1}));
      assert.ok(g.p.x>x+148);
      assert.ok(g.foes.every(e=>!e.dummy&&!e.withdraw));
      for(let i=0;i<4/STEP&&!g.stats.hits;i++)g.step(tideInput(g));
      assert.ok(g.stats.hits>0);assert.ok(g.waves.alert);
      assert.deepEqual(g.foes.map(e=>e.id),roster);assert.equal(g.status,'fighting');
    }
  });
});

test('the five locked tells release once, share hit geometry and leave fixed landing effects',()=>{
  for(const zone of zones){
    const g=duel(zone),e=g.waves.boss;
    g.step();
    const m=e.move,key=e.actor==='chief'?'bandit':e.actor;
    assert.ok(m);assert.equal(e.state,'wind');assert.equal(contains(m,g.p.x,g.p.y),true);
    const effects=new Set(),poses=new Set();
    for(let i=0;i<4/STEP;i++){
      const v=guardVisual(e);
      poses.add(v.pose);if(v.fx)effects.add(v.fx);
      assert.ok(v.fxPhase>=0&&v.fxPhase<=1);assert.equal(v.frame,e.actor+'_'+v.pose);
      if(e.state==='wind')assert.equal(g.stats.hurt,0);
      if(v.fx===key+'-fade'){
        assert.equal(v.fxFixed,true);assert.deepEqual([v.fxX,v.fxY],[e.landing.x,e.landing.y]);
        assert.equal(v.fxA,m.a);
      }
      if(e.state==='chase')break;
      g.step();
    }
    assert.equal(m.spent,true);assert.equal(g.stats.hurt,1);
    assert.ok(e.contact.at>=m.wind);
    assert.ok(contains(m,e.contact.x,e.contact.y));
    assert.deepEqual([...effects],[key+'-wind',key+'-hit',key+'-fade']);
    for(const pose of ['windup','advance','strike','recover','reset'])assert.ok(poses.has(pose));
    assert.ok(distance(e,e.landing)>1,'the fighter steps back while the impact stays on the ground');
    assert.equal(g.mark,null);assert.equal(g.crack,null);
  }
});

test('sidestepping the locked shape avoids damage, with no homing on release',()=>{
  for(const zone of zones){
    const g=duel(zone),e=g.waves.boss;
    g.step();const m=e.move,locked=[m.x,m.y,m.a,m.length];
    for(let i=0;i<3/STEP&&e.move;i++)g.step(controls({my:1}));
    assert.equal(e.move,null);assert.equal(g.stats.hurt,0);assert.equal(e.contact,null);
    assert.deepEqual([m.x,m.y,m.a,m.length],locked);
    assert.equal(contains(m,g.p.x,g.p.y),false);
    if(zone==='bowl')assert.deepEqual([e.landing.x,e.landing.y],[0,0]);
  }
});

test('cover blocks initiation, offscreen attacks wait, and a pinned hero can still be reached',()=>{
  for(const zone of ['field','forest','bamboo']){
    const g=duel(zone),b=g.waves.boss,a=g.arena,o=a.obstacles[0];
    b.x=o.x-94;b.y=o.y;g.p.x=o.x+94;g.p.y=o.y;
    g.cam.x=o.x;g.cam.y=o.y;
    assert.equal(g.waves.direct(g,b,188),false);
    b.x=a.halfW-103;b.y=0;g.p.x=a.halfW;g.p.y=0;
    g.cam.x=-a.halfW;g.cam.y=0;
    assert.equal(g.waves.direct(g,b,103),false);
    g.cam.x=a.halfW-200;
    assert.equal(g.waves.direct(g,b,103),true);
    const m=b.move;
    assert.ok(m.x+m.length<=a.halfW-b.r+16*HERO_SCALE);
    assert.ok(contains(m,g.p.x,g.p.y));
    for(let i=0;i<3/STEP&&b.move;i++)g.step();
    assert.equal(g.stats.hurt,1);assert.ok(b.x<=a.halfW-b.r+16*HERO_SCALE);
  }
});

test('only departure sends the watch home, steering around posts without healing or attacking',()=>{
  for(const zone of zones){
    const g=duel(zone),b=g.waves.boss,o=g.arena.obstacles[0];
    const a=Math.atan2(o.y-b.home.y,o.x-b.home.x);
    b.x=o.x+Math.cos(a)*161;b.y=o.y+Math.sin(a)*161;
    b.hp-=5;const hp=b.hp;
    g.recall();
    for(let i=0;i<8/STEP&&distance(b,b.home)>.1;i++){
      g.step();
      assert.ok(distance(b,o)>=b.r+o.r-1e-6);assert.equal(b.move,null);
    }
    assert.ok(distance(b,b.home)<.1);assert.equal(b.hp,hp);
    assert.equal(g.waves.alert,false);assert.equal(g.stats.hurt,0);
  }
});

test('ranks scale fixed encounter stats, independent of field level and equipment',()=>{
  for(const zone of zones){
    let lastHp=0,lastPower=0;
    for(let rank=1;rank<=4;rank++){
      const g=trial(zone,'a',rank),b=g.waves.boss,higher=trial(zone,'b',rank,field(35));
      assert.equal(b.rank,rank);assert.equal(b.hp,higher.waves.boss.hp);
      assert.ok(b.hp>lastHp&&b.strength>lastPower);lastHp=b.hp;lastPower=b.strength;
    }
  }
  for(const rank of [0,5,1.5,NaN])assert.throws(()=>trial('field','a',rank),/据点/);
  assert.throws(()=>trial('bad'));assert.throws(()=>trial('forest','c'));
});

test('normal control inputs can clear all ten rooms, without settling the field or cloning rewards',()=>{
  seeded('guard-campaign',()=>{
    for(const zone of zones)for(const variant of ['a','b']){
      const f=field(10),before=[f.run.snapshot(),f.travel.snapshot()],g=trial(zone,variant,1,f);
      const count=g.waves.remaining;
      for(let i=0;i<60/STEP&&g.status==='fighting';i++){
        g.step(tideInput(g));
        assert.equal(g.waves.remaining,count-g.stats.killed);
        if(g.waves.remaining)assert.equal(g.waves.defeated,false);
      }
      assert.equal(g.status,'won',zone+variant);assert.equal(g.waves.remaining,0);
      assert.equal(g.waves.boss.dead,true);assert.equal(g.collect(),null);
      assert.deepEqual([f.run.snapshot(),f.travel.snapshot()],before);
      const at=g.time;g.step(tideInput(g));assert.equal(g.time,at);
    }
  });
});

test('three road bandits use NPC attacks without boss art, high ranks or guard rewards',()=>{
  seeded('road-raid',()=>{
    const f=field(),g=new GuardTrial(f,{id:'road-raid',zone:'bowl',kind:'raid',rank:4});
    assert.equal(g.rule.name,'劫道风波');assert.equal(g.waves.remaining,3);
    assert.equal(g.waves.boss.leader,true);
    assert.ok(g.foes.every(e=>e.actor==='outlaw'&&!e.boss&&e.rank===1));
    const poses=new Set();
    for(let i=0;i<45/STEP&&g.status==='fighting';i++){
      g.step(tideInput(g));
      for(const e of g.foes){
        const v=guardVisual(e);poses.add(v.pose);assert.equal(v.fx,null);
        assert.ok(['ready','windup','strike','hurt','down'].includes(v.pose));
      }
    }
    assert.equal(g.status,'won');assert.equal(g.stats.killed,3);assert.equal(g.collect(),null);
    assert.ok(poses.has('hurt')&&poses.has('down'));
  });
});

test('defeat ends the private encounter and preserves the original scroll for a clean retry',()=>{
  const f=field(5);
  f.run.choices=[[0,0],[1,1],[2,1]];
  const before=[f.run.snapshot(),f.travel.snapshot()],g=trial('field','b',1,f);
  assert.equal(g.run.choices,null);
  for(let i=0;i<45/STEP&&g.status==='fighting';i++)g.step(g.waves.alert?NEUTRAL:controls({my:-1}));
  assert.equal(g.status,'lost');assert.equal(g.collect(),null);
  assert.deepEqual([f.run.snapshot(),f.travel.snapshot()],before);
  const retry=trial('field','b',1,f);
  assert.equal(retry.stats.killed,0);assert.equal(retry.waves.remaining,3);
  assert.ok(retry.foes.every(e=>e.hp===e.maxHp&&e.dummy));
});
