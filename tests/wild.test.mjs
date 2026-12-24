import {test} from 'node:test';
import assert from 'node:assert/strict';
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {Land,TYPES} from '../src/world.js';
import {STEP,TAU} from '../src/math.js';
import {Journey,need,seconds,oldCost,pressure} from '../src/growth.js';
import {RESPAWN,duration,area} from '../src/ecology.js';
import {phases} from '../src/waves.js';
import {Feedback,compression} from '../src/feedback.js';
import {spawn} from '../src/spirits.js';
import {CUTS} from '../src/weapons.js';
import {validate,snapshot,restore} from '../src/archive.js';

Math.random=alea('Wild QA');
const fresh=()=>new Game({quiet:true,seed:'Jade'});
function close(a,b,tolerance=.0001){assert.ok(Math.abs(a-b)<tolerance,a+' != '+b)}
function advance(g,n,cmd={}){
  for(let i=0;i<n;i++)g.tick(STEP,{...NEUTRAL,...cmd});
}
function cut(g,e){
  const ac={cut:CUTS[2],dir:0,rate:1};
  g.hit(e,0,[e.x,e.y,18],ac);
  while(!e.dead)g.hit(e,0,[e.x,e.y,18],{...ac});
}
function strike(g,kind=2,index=2,hp=300,ac=null){
  const e=spawn(g,111,0,kind,true);e.hp=e.maxHp=hp;
  ac??={cut:CUTS[index],rate:1,dir:0};
  g.hit(e,0,[e.x,e.y,e.r],ac);
  return e;
}
test('seconds set the planning targets and never grant experience on their own',()=>{
  const targets={2:20,5:140,10:600,15:1080,20:1740,25:2580,30:3600,35:5100,40:7200,50:12600,
    60:19800,70:28800,80:41400,90:57600,100:79200};
  let total=0;
  for(let l=1;l<100;l++){
    total+=seconds(l);
    if(targets[l+1])close(total,targets[l+1]);
  }
  const g=fresh();g.time=g.age=1e6;advance(g,30,{mx:1});
  assert.equal(g.run.level,1);assert.equal(g.run.xp,0);
  assert.ok(g.difficulty.resolve<.1);
  assert.ok(pressure(0,30).cap>pressure(7200,1).cap);
});
test('seeded atlas: reproducible composition, curved boundaries, mountains and basin ring',()=>{
  for(const seed of ['Jade','Snow','Tea']){
    const a=new Land(seed),b=new Land(seed);
    for(const [i,j,name] of [[0,0,'field'],[-1,0,'hills'],[1,0,'forest'],[0,1,'bowl'],[0,-1,'maple'],[1,-1,'bamboo']]){
      const z=a.atlas.cell(i,j);
      assert.equal(z.type,name);assert.deepEqual(z,b.atlas.cell(i,j));
      assert.equal(a.atlas.sample(z.x,z.y).zone.type,name);
      const x=Math.round(z.x/640),y=Math.round(z.y/640);
      const get=land=>land.chunk(x,y).items.map(e=>[e.id,e.kind,e.x,e.y]);
      assert.deepEqual(get(a),get(b));
      if(name==='bowl'){
        assert.equal(a.atlas.sample(z.x,z.y).rim,0);
        let high=0;
        for(let k=0;k<36;k++){
          const t=TAU*k/36;
          const s=a.atlas.sample(z.x+Math.cos(t)*900,z.y+Math.sin(t)*900);
          if(s.rim>.3)high++;
        }
        assert.ok(high>=22);
      }
    }
    const counts={};
    for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
      for(const e of a.chunk(i,j).items){
        const p=a.atlas.sample(e.x,e.y),kind=p.zone.type;
        if(Math.abs(e.x)<975&&Math.abs(e.y)<975)continue;
        (counts[kind]??={})[e.kind]=(counts[kind][e.kind]||0)+1;
      }
    }
    assert.ok(counts.hills.peak+counts.hills.ridge>16);
    assert.ok(counts.maple.maple>counts.maple.gold);
    assert.ok(counts.forest.pine>counts.forest.gold);
    assert.ok(counts.bamboo.bamboo>counts.bamboo.pine);
  }
});
test('every material has its own finite deterministic regeneration bounds',()=>{
  assert.deepEqual(Object.keys(RESPAWN).sort(),Object.keys(TYPES).sort());
  for(const [kind,[a,b]] of Object.entries(RESPAWN)){
    const e={kind,id:'-3,7#12'};
    const time=duration('Lake',e,143.23);
    assert.equal(time,duration('Lake',e,143.23));
    assert.ok(time>=a&&time<=b);
  }
  assert.ok(RESPAWN.ridge[0]>=3*3600&&RESPAWN.grass[1]<=90);
});
test('cut, leave, reload, return: the same tree regrows once and keeps a safe footprint',()=>{
  const g=fresh(),tree=g.land.props.find(e=>e.kind==='pine'&&e.x<0);
  cut(g,tree);const id=tree.id,due=g.land.due.get(id);
  assert.ok(tree.dead);assert.ok(due>=1200&&due<=1800);
  advance(g,100);
  g.p.x=42000;advance(g,2);
  assert.ok(!g.land.sleepers.has(id)&&!g.land.props.includes(tree));
  const u=restore(JSON.parse(JSON.stringify(snapshot(g))));u.quiet=true;
  close(due,u.land.due.get(id),.0011);
  u.p.x=tree.x;u.p.y=tree.y;u.time=due+.1;advance(u,80);
  const e=u.land.sleepers.get(id);
  assert.ok(e?.dead);assert.equal(u.land.props.filter(t=>t.id===id).length,0);
  u.p.x=0;u.p.y=0;advance(u,32);
  assert.ok(u.land.growing.has(e)&&!e.dead&&u.land.edits.get(id)===0);
  u.p.x=e.x;u.p.y=e.y;advance(u,324);
  assert.ok(u.land.growing.has(e));close(u.p.x,e.x);
  u.p.x=0;u.p.y=0;advance(u,31);
  assert.equal(e.hp,e.maxHp);assert.ok(!u.land.growing.has(e)&&!u.land.due.has(id)&&!u.land.edits.has(id));
  assert.equal(u.land.props.filter(t=>t.id===id).length,1);
  assert.equal(u.land.near(e.x,e.y,1).filter(t=>t.id===id).length,1);
  const hero={x:e.x,y:e.y};u.land.separate(hero,16);assert.ok(hero.x-e.x>e.r);
});
test('wildlife waits outside the camera, live wounds recover, dormant edits are pruned',()=>{
  const g=fresh(),a=g.land.animals.find(e=>e.kind==='hare'&&e.homeX===-139);
  cut(g,a);const s=g.land.props.find(e=>e.kind==='lamp'&&e.x===-267);
  g.hit(s,0,[s.x,s.y,13],{cut:CUTS[0],rate:1});assert.ok(s.hp>0&&s.hp<s.maxHp);
  g.time=g.land.due.get(a.id)+1;advance(g,35);
  assert.ok(a.dead&&g.land.sleepers.has(a.id));
  g.cam.halfW=160;g.cam.halfH=170;g.p.x=265;g.p.y=130;advance(g,74);
  assert.ok(!g.land.due.has(a.id)&&!g.land.edits.has(a.id));
  g.time=g.land.due.get(s.id)+1;advance(g,10);
  assert.equal(s.hp,s.maxHp);assert.ok(!g.land.due.has(s.id));
  const leaf=g.land.props.find(e=>e.mat==='leaf');cut(g,leaf);
  g.p.x=25000;advance(g,5);
  g.time+=100;advance(g,2);
  assert.ok(!g.land.edits.has(leaf.id)&&!g.land.due.has(leaf.id));
});
test('near enemies defer solids, choice screens freeze clocks, lights, cooldowns and numbers',()=>{
  const g=fresh(),e=g.land.props.find(e=>e.kind==='rock'&&e.x===245);
  // This test isolates combat. A resident hare is in the footprint buffer.
  g.land.animals=[];
  cut(g,e);g.time=g.land.due.get(e.id)+5;
  const foe=spawn(g,e.x,e.y,1,true);
  advance(g,4);assert.ok(e.dead);
  foe.dead=true;g.lastCombat=g.time;advance(g,108);
  assert.ok(e.dead);
  g.feedback.hero(g,'heal',26);g.run.earn(need(1));advance(g,1);
  assert.ok(g.run.choices);
  const key=()=>JSON.stringify([g.time,g.land.time,[...g.land.due],g.waves.snapshot(),g.feedback]);
  const before=key();advance(g,2100);assert.equal(key(),before);
  g.take(0);advance(g,330);assert.ok(!e.dead);
});
test('old saves retain exact positions, unopened choices and fractional progress; reject corrupt timers',()=>{
  const g=fresh();g.p.x=6780;g.p.y=-3310;
  g.run=new Journey({history:[[2,0],[1,1],[0,2]],xp:17});g.p.maxHP=g.run.stats.life;
  const old=snapshot(g);old.schema=2;
  delete old.until;delete old.waves;delete old.legacy;
  const migrated=restore(old);
  assert.equal(migrated.run.level,4);
  assert.equal(migrated.run.xp,Math.floor(17*need(4)/oldCost(4)));
  assert.deepEqual(migrated.run.stats,g.run.stats);assert.equal(migrated.p.x,g.p.x);
  assert.ok(migrated.land.legacy.has('11,-5'));
  old.run.choices=[[0,1],[1,2],[3,1]];
  const paused=restore(old);assert.deepEqual(paused.run.choices,old.run.choices);
  assert.deepEqual(restore(snapshot(paused)).run,paused.run);
  const file=snapshot(g);assert.equal(file.schema,3);
  assert.throws(()=>restore({...file,until:[['0,0',15,123]]}));
  assert.throws(()=>validate({...file,waves:{...file.waves,phase:5}}));
  assert.throws(()=>validate({...file,legacy:['other']}));
});
test('six pursuit formations and territorial packs arrive out of sight, with persistent local cooldowns',()=>{
  const g=fresh(),w=g.waves;
  g.age=68;g.difficulty=pressure(g.age,25);g.cam.halfW=578;g.cam.halfH=438;
  for(const type of ['scatter','squad','rush','guard','tide','surround','camp']){
    g.foes=[];
    const n=w.group(g,spawn,alea('group',type),area(g.land,0,0),type,7,718,75);
    assert.ok(n>=3&&n<=g.difficulty.cap,type);
    assert.ok(g.foes.every(e=>Math.abs(e.x-g.cam.x)>=g.cam.halfW+55||Math.abs(e.y-g.cam.y)>=g.cam.halfH+119));
    assert.ok(g.foes.every(e=>e.formation===type&&e.state==='born'));
    if(type==='guard')assert.ok(g.foes[0].elite);
  }
  w.killed(g,g.foes[0]);assert.ok(w.rest.size===1);
  w.visited.set('-1,0',111);
  // End the pack before asking the director to enter rest. A live fight
  // now deliberately extends phase three instead of despawning its leader.
  g.foes=[];w.engaged=false;g.spawnIn=120;
  for(let i=0;i<phases.length;i++){
    w.left=0;w.update(g,STEP,spawn);
    assert.equal(w.phase,i);assert.ok(w.left>=phases[i][1]&&w.left<=phases[i][2]);
  }
  const u=restore(snapshot(g));assert.deepEqual(u.waves.snapshot(),g.waves.snapshot());
  u.age+=200;u.waves.left=0;u.waves.update(u,STEP,spawn);
  assert.equal(u.waves.rest.size,0);assert.equal(u.waves.visited.size,0);
});
test('a living elite can trigger a portrait, a lone ordinary critical kill does not',()=>{
  const g=fresh();g.run.stats.crit=100;
  const target=strike(g);assert.ok(target.hp>0&&g.feedback.focus?.big);
  assert.equal(g.feedback.portraits,1);
  const doomed=strike(g,0,0,.01);assert.ok(doomed.dead);
  assert.equal(g.feedback.portraits,1);
  const h=fresh();h.run.stats.crit=100;
  assert.ok(strike(h,0,0,.01).dead);assert.equal(h.feedback.focus,null);
  assert.equal(h.feedback.criticalHits,1);assert.equal(h.feedback.numbers[0].kind,'crit');
  const normal=fresh();normal.run.stats.crit=0;
  strike(normal,2,2,.01);assert.equal(normal.feedback.focus,null);
});
test('group promotion is one-shot, cooldowns do not stack, reduced mode suppresses both zoom levels',()=>{
  const g=fresh();g.run.stats.crit=100;
  const ac={cut:CUTS[0],dir:0,rate:1};
  for(let i=0;i<12;i++)strike(g,0,0,100,ac);
  assert.equal(g.feedback.portraits,1);assert.equal(ac.peak,2);
  assert.ok(g.p.freeze<.076);
  g.time=.067;close(g.feedback.focusView(g).zoom,1.06);
  g.time=1;g.feedback.tick(g,STEP);
  assert.equal(g.feedback.focus,null);strike(g);assert.equal(g.feedback.focus,null);
  g.time=2;strike(g);assert.ok(!g.feedback.focus.big);assert.equal(g.feedback.enhanced,1);
  g.time=10.5;strike(g);assert.equal(g.feedback.portraits,2);
  g.fx.reduced=true;g.feedback.tick(g,STEP);g.time+=12;strike(g);
  assert.equal(g.feedback.focus,null);assert.equal(g.feedback.focusView(g).zoom,1);
});
test('numbers are capped, heal uses actual gain, merged hits preserve gold, props have no floating damage',()=>{
  const g=fresh(),fb=g.feedback;
  cut(g,g.land.props.find(e=>e.mat==='tree'));assert.equal(fb.numbers.length,0);
  g.p.hp=96;g.heal(20);g.p.immune=0;g.wound({x:10,y:0});assert.equal(fb.numbers[0].value,4);
  assert.equal(fb.numbers[1].kind,'pain');assert.equal(fb.numbers[1].value,20);
  fb.add(g,'hit',-1,110,12,10);g.time+=.08;fb.add(g,'crit',-1,130,12,10);
  assert.equal(fb.numbers.length,3);assert.equal(fb.numbers[2].kind,'crit');assert.equal(fb.numbers[2].value,240);
  for(let i=0;i<99;i++)fb.add(g,'hit',i,110,12,10);
  assert.equal(fb.numbers.length,24);
  for(const kind of ['pain','heal','crit'])assert.ok(fb.numbers.some(n=>n.kind===kind));
  g.time+=1;fb.tick(g,STEP);assert.equal(fb.numbers.length,0);
  fb.visible=false;strike(g);assert.equal(fb.numbers.length,0);
});
test('directional compression rebounds independent of radius, four death poses and hard material recoil',()=>{
  const g=fresh();g.run.stats.crit=0;
  const e=strike(g,1,0),r=e.r;
  assert.ok(compression(e,0)>0&&compression(e,.03)>compression(e,0)&&compression(e,.1)<0);
  assert.equal(compression(e,.3),0);assert.equal(e.r,r);
  assert.deepEqual([0,1,2,3].map(i=>strike(g,0,i,.01).finish),['split','lift','pierce','turn']);
  function check(mat){
    const h=fresh(),obj=h.land.props.find(e=>e.mat===mat);
    const ac={rate:1,cut:CUTS[0]};
    h.hit(obj,0,[obj.x,obj.y,5],ac);
    return [h.p.freeze,ac.contact?.amount||0];
  }
  const leaf=check('leaf'),wood=check('tree'),stone=check('rock');
  assert.deepEqual(leaf,[0,0]);assert.ok(wood[0]<stone[0]&&wood[1]<stone[1]);
});

test('a struck growing solid cannot activate on the hero, even across a save',()=>{
  const g=fresh(),e=g.land.props.find(t=>t.kind==='pine'&&t.x===-355);
  cut(g,e);g.time=g.land.due.get(e.id)+.2;advance(g,36);
  assert.ok(g.land.growing.has(e));
  g.p.x=e.x;g.p.y=e.y;
  g.hit(e,0,[e.x,e.y,15],{rate:1,cut:CUTS[0]});
  assert.ok(!e.dead&&g.land.growing.has(e));
  const file=JSON.parse(JSON.stringify(snapshot(g))),u=restore(file);u.quiet=true;
  assert.equal(file.forming.length,1);
  const same=u.land.props.find(a=>a.id===e.id);
  advance(u,333);assert.ok(u.land.growing.has(same));close(u.p.x,e.x);close(u.p.y,e.y);
  u.p.x=0;u.p.y=0;advance(u,50);assert.ok(!u.land.growing.has(same));
  assert.equal(same.hp,e.hp);assert.equal(u.land.edits.get(e.id),e.hp);
});
