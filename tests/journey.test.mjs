import {test} from 'node:test';
import assert from 'node:assert/strict';
import alea from 'alea';
import {Journey,offer,tier,baseStats,apply,preview,need,pressure} from '../src/growth.js';
import {Archive,restore,pack,unpack,snapshot,validate} from '../src/archive.js';
import {Game,NEUTRAL} from '../src/game.js';
import {SWORDS} from '../src/weapons.js';
import {spawn} from '../src/spirits.js';
import {STEP,TAU,cos,sin,sub,hypot} from '../src/math.js';
Math.random=alea('Archive QA');

function run(g,n,cmd){
  for(let i=0;i<n;i++)g.tick(STEP,{...NEUTRAL,...cmd});
}
function arena(){
  const g=new Game({seed:'Lake',quiet:true});
  g.land.stream=()=>{};
  g.land.props=[];g.land.animals=[];g.land.tree.clear();return g;
}
test('100 levels, increasing cost, 99 distinct pick events and no XP after cap',()=>{
  const j=new Journey();let total=0;
  for(let i=1;i<100;i++){
    assert.ok(!i||i===1||need(i)>need(i-1));
    total+=need(i);
  }
  assert.ok(need(30)>need(29)*1.16&&need(99)>need(30)*10);
  j.earn(total+5000);
  for(let n=2;n<=100;n++){
    assert.equal(j.advance(),true);
    assert.equal(j.level,n);assert.equal(j.advance(),false);
    assert.ok(!j.take(3));assert.ok(j.take(n%3));assert.equal(j.level,n);
  }
  j.earn(9999);assert.equal(j.advance(),false);assert.equal(j.xp,0);
  assert.equal(j.history.length,99);assert.equal(need(100),0);
});
test('five stats only, distinct triples, rarity exact intervals and speed exclusion',()=>{
  const counts=[0,0,0,0],sample=[0,0,0,0],seen=new Set(),rng=alea('offers');
  for(let i=0;i<10000;i++)counts[tier((i+.5)/10000)]++;
  assert.deepEqual(counts,[5500,2500,1500,500]);
  for(let i=0;i<100000;i++){
    const opts=offer(baseStats(),rng);
    assert.equal(new Set(opts.map(c=>c[0])).size,3);
    for(const [k,r] of opts){sample[r]++;seen.add(k)}
    if(i<500)assert.ok(!offer({...baseStats(),speed:250},rng).some(c=>c[0]===2));
  }
  assert.deepEqual([...seen].sort(),[0,1,2,3,4]);
  console.log('300000 independently rolled qualities',sample);
  counts.forEach((n,i)=>assert.ok(Math.abs(sample[i]/30-n)<28));
});
test('overflow only turns excess into +15% compared to the equal rank power reward',()=>{
  const stats={...baseStats(),crit:99};
  const cross=apply(stats,[3,0]);
  assert.equal(cross.crit,100);assert.equal(cross.overflow,2);
  assert.ok(Math.abs(cross.power-100-11.5*2/3)<1e-6);
  assert.match(preview(stats,[3,0])[1],/7.67/);
  for(let r=0;r<4;r++){
    const attack=apply(cross,[1,r]),crit=apply(cross,[3,r]);
    assert.equal(crit.crit,100);
    assert.ok(Math.abs(crit.power-cross.power-1.15*(attack.power-cross.power))<1e-6);
  }
});
test('life increases current and maximum together, armor halves damage at 100',()=>{
  const g=arena();g.p.hp=64;
  g.run.choices=[[0,1],[4,2],[1,0]];
  assert.ok(g.take(0));assert.equal(g.p.hp,86.5);assert.equal(g.p.maxHP,122.5);
  g.run.stats.armor=100;g.wound({x:21,y:0,strength:1});assert.equal(g.p.hp,76.5);
  let a={...baseStats(),speed:197};
  a=apply(a,[2,1]);assert.equal(a.speed,203);
  for(let i=0;i<10;i++)a=apply(a,[2,3]);
  assert.equal(a.speed,250);
});
test('physical power and actual guaranteed crit multiply live hits, scenery gives no XP',()=>{
  const g=arena();g.run.stats.power=200;g.run.stats.crit=100;
  const e=spawn(g,107,0,2,true);e.hp=e.maxHp=100;
  run(g,65,{fire:false,aim:0,click:false});
  g.tick(STEP,{...NEUTRAL,click:true,aim:0});run(g,75,{aim:0});
  assert.ok(Math.abs(e.hp-(100-1.13*.90*2*1.65))<1e-6);
  assert.equal(g.run.xp,0);
  for(let k=0;k<5;k++){
    const h=arena();h.run.stats.power=9000;
    const f=spawn(h,103,0,k,true);
    run(h,54,{fire:true,aim:0});
    assert.ok(f.dead);assert.equal(h.run.xp+(h.run.choices?need(1):0),f.xp);
  }
  const u=new Game({quiet:true});
  run(u,920,{mx:1,fire:true,aim:0});assert.equal(u.run.xp,0);assert.ok(u.stats.cut>0);
});
test('a complete pause freezes attacks, camera, movement, particles, enemy AI, XP',()=>{
  const g=new Game();g.run.earn(need(1)+need(2)+3);run(g,1,{auto:true,mx:1});
  const digest=()=>JSON.stringify([g.time,g.age,g.p,g.foes,g.fx,g.cam,g.run,g.stats,g.land.animals]);
  assert.ok(g.run.choices);const before=digest();
  run(g,2048,{auto:true,mx:1,sword:2,evade:'roll'});assert.equal(digest(),before);
  g.take(0);assert.equal(g.run.xp,3);assert.equal(g.run.level,3);assert.ok(g.run.choices);
  g.take(1);assert.equal(g.run.choices,null);assert.equal(g.run.history.length,2);
  run(g,20,{mx:1});assert.ok(g.time>0.1);
});
test('speed is locked per action and no high-speed direction misses a small target',()=>{
  const g=arena();run(g,7,{fire:true,aim:0});
  g.run.choices=[[2,3],[0,0],[1,0]];g.take(0);
  assert.equal(g.p.action.rate,1);run(g,30,{fire:true,aim:0});
  assert.equal(g.p.action.rate,1.18);
  for(const j of [0,1,2])for(const speed of [150,200,250])for(let k=0;k<16;k++){
    const h=arena(),a=k*TAU/16;
    h.run.stats.speed=speed;
    const foe=spawn(h,103*cos(a),103*sin(a),0,true);foe.r=8;foe.hp=.2;
    const far=spawn(h,405*cos(a),405*sin(a),0,true);
    run(h,90,{aim:a,sword:j,fire:true});
    assert.ok(foe.dead&&far.hp===far.maxHp,'speed '+speed+' sword '+j+' yaw '+k);
  }
});
test('retains both joint lengths, at least 7 active ticks and capped per-sample jumps at max speed',()=>{
  for(const sword of [0,1,2]){
    const g=arena();g.run.stats.speed=250;let hitTicks=0,count=0,maxGap=0;
    run(g,35,{aim:0,sword});
    const sweep=g.sweep.bind(g);
    g.sweep=(ac,t,d)=>{
      // Compare the same world-space edge between consecutive sweep
      // samples. The transfer between two wrists is not a damaging arc.
      const before=ac.prev,pass=ac.pass;
      sweep(ac,t,d);
      if(before&&ac.prev&&pass===ac.pass)maxGap=Math.max(maxGap,hypot(...sub(before.tip,ac.prev.tip)));
    };
    // Take at least ten seconds of authored motion even for a slower blade.
    const samples=Math.ceil(1200/Math.min(1,SWORDS[sword].speed));
    for(let i=0;i<samples;i++){
      const prev=g.p.action;
      run(g,1,{fire:true,aim:(Math.floor(i/57)%2)*Math.PI});
      const a=g.p.action,q=g.p.pose;
      if(a!==prev){
        if(prev){assert.ok(hitTicks>=7);count++}
        hitTicks=0;
      }
      if(a.t/a.dur>=a.cut.active[0]&&a.t/a.dur<=a.cut.active[1])hitTicks++;
      assert.ok(hypot(...sub(q.right[2],q.blade.hand))<.001);
      assert.ok(Math.abs(hypot(...sub(q.blade.guard,q.blade.tip))-SWORDS[sword].length)<.001);
    }
    assert.ok(count>=55&&maxGap<85,'sword '+sword+', '+count+' strokes, peak gap '+maxGap);
  }
});
test('enemy scaling preserves the opening and saturates with time and level',()=>{
  const a=pressure(0,1),b=pressure(7200,100),c=pressure(1e8,100);
  assert.deepEqual(a.hp,[1,1,1]);assert.equal(a.damage,1);assert.deepEqual(b,c);
  assert.ok(b.density>a.density&&b.damage>a.damage&&b.tempo>a.tempo&&b.big<a.big);
  assert.ok(b.hp[2]>b.hp[1]&&b.hp[1]>b.hp[0]);
});
test('restore retains weapon, exact damaged scenery, XP and pending choices, no reroll',()=>{
  const g=new Game({seed:'Test'});
  g.run=new Journey({history:[[2,1],[0,1],[4,2]],xp:need(4)+1});g.p.maxHP=g.run.stats.life;
  g.p.weapon=SWORDS[2];g.p.hp=35.72;g.run.advance();
  g.land.edits.set(g.land.props[0].id,0);
  g.land.edits.set(g.land.props[1].id,.12);
  const data=snapshot(g);const u=restore(JSON.parse(JSON.stringify(data)));
  assert.deepEqual(u.run,g.run);assert.deepEqual(u.p.weapon,SWORDS[2]);assert.equal(u.p.hp,35.72);
  assert.ok(!u.land.props.some(e=>e.id===g.land.props[0].id));
  assert.equal(u.land.props.find(e=>e.id===g.land.props[1].id).hp,.12);
  u.take(2);assert.equal(u.run.history.length,4);
  const v=restore(snapshot(u));assert.deepEqual(u.run,v.run);
  assert.deepEqual(g.land.edits,v.land.edits);
});
test('death immediately clears the build and experience, keeps sword, location and map history',()=>{
  const g=arena();g.run=new Journey({history:[[1,2],[0,0],[4,0]],xp:7});
  g.p.hp=1;g.p.weapon=SWORDS[1];g.age=2499;g.p.x=-5784;g.p.y=315;
  g.land.edits.set('0,0#15',0);
  spawn(g,1,1,1,true);
  g.wound({x:3,y:0});assert.ok(g.p.down>0);assert.equal(g.foes.length,0);
  const u=restore(snapshot(g));
  for(const m of [g,u]){
    assert.equal(m.run.level,1);assert.equal(m.age,0);assert.equal(m.run.xp,0);
    assert.deepEqual(m.run.stats,baseStats());assert.equal(m.p.weapon,SWORDS[1]);
    assert.equal(m.land.edits.get('0,0#15'),0);assert.equal(m.p.x,-5784);
  }
  run(g,170,{});assert.equal(g.p.hp,100);assert.equal(g.p.down,0);
});
test('compressed map roundtrips signed coordinates, sparse indices and partial damage',()=>{
  const m=new Map();
  for(let i=-4000;i<4000;i++)for(const j of [0,29,30,31,75,123])m.set(i+',-15#'+j,j===30?.928:0);
  const packed=pack(m);assert.deepEqual(unpack(JSON.parse(JSON.stringify(packed))),m);
  assert.ok(JSON.stringify(packed).length<JSON.stringify([...m]).length*.5);
});
test('two tabs saving identical bytes share one revision and can continue from it',t=>{
  t.mock.method(Date,'now',()=>1700000000000);
  let writes=0;
  const mem=new Map(),io={getItem:k=>mem.get(k)??null,setItem:(k,v)=>{writes++;mem.set(k,v)}};
  const a=new Archive(io),b=new Archive(io);
  a.open(0,null);a.save(new Game({seed:'Identical'}));
  const file=a.read(0),left=restore(file.data),right=restore(file.data);
  b.open(0,file.raw);left.age=right.age=43;
  a.save(left);
  const saved=a.read(0),before=writes;
  assert.equal(saved.data.scroll.revision,file.data.scroll.revision+1);
  b.save(right);
  assert.equal(writes,before);assert.equal(b.read(0).raw,saved.raw);
  assert.equal(right.scroll.revision,saved.data.scroll.revision);
  right.age=44;b.save(right);
  const next=a.read(0).data;
  assert.equal(next.age,44);assert.equal(next.scroll.revision,saved.data.scroll.revision+1);
});
test('slot isolation, portable imports, no overwrite, stale-tab protection, malformed saves',()=>{
  const mem=new Map(),io={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
  const a=new Archive(io),b=new Archive(io);
  const g=new Game({seed:'River'});a.open(0,null);a.save(g);
  const file=a.read(0);
  b.open(0,file.raw);a.import(1,file.raw);
  assert.throws(()=>a.import(1,file.raw));assert.throws(()=>a.import(2,'{}'));
  assert.throws(()=>validate({...file.data,schema:4}));
  assert.throws(()=>validate({...file.data,run:{history:[[5,1]],choices:null,xp:0}}));
  assert.equal(a.read(1).data.seed,'River');
  // Each tab has its own game state, even if both save in the same millisecond.
  const other=restore(file.data);other.age=43;b.save(other);
  assert.throws(()=>a.save(g),/其他窗口/);assert.throws(()=>a.remove(0,file.raw));
  assert.equal(a.read(0).data.age,43);
  a.remove(0,a.read(0).raw);assert.equal(a.read(0).data,null);
  assert.throws(()=>b.save(other));assert.ok(a.read(1).data);assert.equal(a.read(2).raw,null);
});
