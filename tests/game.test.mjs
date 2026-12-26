import {test} from 'node:test';
import assert from 'node:assert/strict';
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {Land,TYPES} from '../src/world.js';
import {STEP,PI,TAU,HERO_SCALE,hypot,abs,cos,sin,dist,toward,sub,frac} from '../src/math.js';
import {CUTS,SWORDS} from '../src/weapons.js';
import {spawn} from '../src/spirits.js';
Math.random=alea('Inkbound-regression');
const close=(a,b,eps=.002)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b);
function bare(){
  const g=new Game({seed:'Jade',quiet:true});
  g.land.stream=()=>{};
  g.land.tree.clear();g.land.animals=[];g.land.props=[];
  return g;
}
function advance(g,n,ctrl={}){
  for(let i=0;i<n;i++)g.tick(STEP,{...NEUTRAL,...ctrl,click:!i&&ctrl.click,evade:i===0?ctrl.evade:null});
}
function object(g,kind,x,y,hp=TYPES[kind].hp){
  const spec=TYPES[kind],r=spec.r;
  const e={...spec,id:'test'+kind+x+y,kind,x,y,hp,maxHp:hp,minX:x-r,minY:y-r,maxX:x+r,maxY:y+r,
   dead:false,stun:0,flash:0,tilt:0,fall:0,homeX:x,homeY:y,anim:0,speed:0,a:0,phase:0,kx:0,ky:0,timer:5};
  if(spec.animal)g.land.animals.push(e);
  else {g.land.props.push(e);g.land.tree.insert(e)}
  return e;
}
test('all scenery and animals take a real first slash and can be destroyed',()=>{
  for(const name of Object.keys(TYPES)){
    const g=bare(),e=object(g,name,Math.max(114,TYPES[name].r+31),0);
    let flashed=false;
    for(let i=0;i<44;i++){
      g.tick(STEP,{...NEUTRAL,aim:0,click:i===0});flashed||=e.flash>0;
    }
    assert.ok(flashed&&e.hp<e.maxHp,name);
    assert.equal(g.stats.hits,1,name);
    if(!e.animal)advance(g,550,{fire:true,aim:0});
    else{
      for(let i=0;!e.dead&&i<340;i++)g.tick(STEP,{...NEUTRAL,mx:1,fire:true,aim:toward(g.p,e)});
    }
    assert.ok(e.dead,'not broken '+name);
    assert.equal(g.land.edits.get(e.id),0);
  }
});
test('footprints block the character, including pits, then clear on destruction',()=>{
  for(const [k,s] of Object.entries(TYPES))if(s.solid){
    const g=bare(),e=object(g,k,122,0);
    advance(g,84,{mx:1});
    assert.ok(g.p.x<=122-e.r-16*HERO_SCALE+.01&&g.p.x>0,k+' overlap');
    advance(g,500,{mx:1,fire:true,aim:0});assert.ok(e.dead&&g.p.x>e.x+e.r,k);
  }
});
test('swept blade hits a small target on all 16 headings with every sword',()=>{
  for(let j=0;j<16;j++)for(let w=0;w<3;w++){
    const a=TAU*j/16,g=bare(),far=object(g,'grass',410*cos(a),410*sin(a));
    const e=object(g,'lily',105*cos(a),105*sin(a));
    const behind=object(g,'grass',-120*cos(a),-120*sin(a));
    advance(g,70,{click:true,aim:a,sword:w});
    assert.ok(e.dead&&!far.dead&&!behind.dead,'dir '+a+' / '+w);
  }
});
test('hold varies the chain without immediate repeats, tap does one and buffered double tap does two',()=>{
  const g=bare(),chain=[];
  for(let i=0;i<320;i++){
    const prev=g.p.action;
    advance(g,1,{fire:true,aim:0});
    if(g.p.action&&g.p.action!==prev)chain.push(g.p.action.cut.name);
  }
  assert.equal(chain[0],CUTS[0].name);
  assert.ok(chain.length>=7&&new Set(chain).size>=5);
  assert.ok(chain.every((name,i)=>name!==chain[i-1]&&name!==chain[i-2]));
  const h=bare();advance(h,120,{click:true,aim:0});assert.equal(h.stats.strikes,1);
  const q=bare();advance(q,6,{click:true,aim:0});advance(q,120,{click:true,aim:0});
  assert.equal(q.stats.strikes,2);
});
test('windup, impact, recovery and local hit-stop remain distinct',()=>{
  const g=bare(),e=object(g,'rock',118,0),g2=object(g,'rock',111,29);
  advance(g,6,{click:true,aim:0});assert.equal(g.stats.hits,0);
  for(let i=0;i<35&&!g.p.freeze;i++)advance(g,1);
  assert.ok(g.p.freeze>0&&g.fx.flashes.length&&g.fx.particles.length>0);
  assert.ok(g.fx.trails.length===1&&g.fx.shake>0);
  const t=g.p.action.t,scene=g.time;
  advance(g,2,{click:true,aim:0});
  assert.equal(g.p.action.t,t);
  assert.ok(g.time>scene);
  advance(g,36,{aim:0});
  assert.ok(e.hp<e.maxHp&&g2.hp<g2.maxHp&&g.stats.strikes===2);
  advance(g,170);assert.equal(g.fx.trails.length,0);assert.equal(g.fx.flashes.length,0);
});
test('dash/roll timing, invulnerability, recovery and gap closers',()=>{
  for(const kind of ['dash','roll']){
    const g=bare();advance(g,4,{evade:kind,mx:1});assert.equal(g.p.action.kind,kind);
    const before=g.p.hp;
    g.wound({x:3,y:2});assert.equal(g.p.hp,before);
    advance(g,60,{fire:true,aim:0});
    assert.ok(g.p.x>(kind==='dash'?185:145));
    assert.ok(g.stats.strikes>0);
    assert.equal(g.stats.blocked,1);
    const v=bare();advance(v,1,{evade:kind,mx:1});
    for(let j=0;j<58&&v.p.action?.kind===kind;j++)advance(v,1,{fire:true,aim:0});
    assert.equal(v.p.action.cut.name,kind==='roll'?'燕返':'惊鸿');
    const isolated=bare();advance(isolated,67,{evade:kind,mx:0,aim:0});
    close(isolated.p.x,kind==='dash'?192:161);
    isolated.wound({x:1,y:0});assert.equal(isolated.p.hp,80);
  }
});
test('cancel requests survive hit-stop and do not leak damage from the old attack',()=>{
  for(let i=0;i<3;i++){
    const g=bare(),rock=object(g,'rocks',110,10,100);advance(g,1,{click:true,aim:0,sword:i});
    for(let k=0;k<56&&!g.p.freeze;k++)advance(g,1,{aim:0});
    assert.ok(g.p.freeze>0);
    const hp=rock.hp;
    advance(g,18,{evade:'roll',my:1,aim:0});assert.equal(g.p.action?.kind,'roll');
    close(rock.hp,hp);
  }
});
test('swapping does not change live blade length mid-cut',()=>{
  const g=bare();
  advance(g,11,{aim:0,fire:true});
  advance(g,9,{aim:0,sword:1});
  assert.strictEqual(g.p.weapon,SWORDS[0]);assert.strictEqual(g.fx.trails[0].w,SWORDS[0]);
  advance(g,40);
  assert.strictEqual(g.p.weapon,SWORDS[1]);
  close(hypot(...sub(g.p.pose.blade.tip,g.p.pose.blade.guard)),SWORDS[1].length);
});
test('five enemy roles can telegraph, wound and be killed; defeat returns to play',()=>{
  // Spawn at each role's field unlock level. A close archer must retreat
  // before drawing, so give this one a clear firing lane from the start.
  for(const [k,level,x,move] of [[0,1,40,'knife'],[1,1,40,'pounce'],[2,16,162,'quake'],
    [3,10,228,'arrow'],[4,10,40,'shield']]){
    const g=bare();g.quiet=false;g.started=true;g.spawnIn=800;
    g.run.history=Array.from({length:level-1},()=>[0,0]);
    const foe=spawn(g,x,0,k,true);
    advance(g,4);assert.equal(foe.state,'wind','role '+k);assert.equal(foe.move?.kind,move);
    advance(g,176);assert.ok(g.stats.hurt>0,'role '+k);
    g.run.stats.power=2000;
    for(let i=0;i<530&&!foe.dead;i++){
      const d=Math.hypot(foe.x-g.p.x,foe.y-g.p.y),a=toward(g.p,foe);
      advance(g,1,{fire:true,aim:a,mx:d>96?cos(a):0,my:d>96?sin(a):0});
    }
    assert.ok(foe.dead,'role '+k);
  }
  const quiet=bare();
  for(let i=0;i<5;i++){
    quiet.p.immune=0;quiet.wound({x:-47,y:0});
  }
  assert.ok(quiet.p.down>0);advance(quiet,165);
  assert.equal(quiet.p.down,0);assert.equal(quiet.p.hp,100);assert.ok(quiet.p.immune>0);
  advance(quiet,17,{fire:true,aim:0});assert.equal(quiet.stats.strikes,1);
});
test('seeded streaming at signed positions, edits replay on re-entry, bounded chunks',()=>{
  const a=new Land('Cloud'),b=new Land('Cloud'),other=new Land('Sun');
  const digest=t=>t.props.map(e=>[e.id,e.x,e.y,e.kind,e.scale]);
  for(const [x,y] of [[0,0],[-7842,7250],[101272,-156067],[8e6,-8e6]]){
    a.stream(x,y);b.stream(x,y);other.stream(x,y);
    assert.deepEqual(digest(a).sort(),digest(b).sort());
    assert.notDeepEqual(digest(a),digest(other));
    assert.ok(a.chunks.size<=30);
    assert.equal(new Set(a.props.map(o=>o.id)).size,a.props.length);
  }
  const g=new Game({quiet:true,seed:'South'}),land=g.land;
  const first=land.props.find(e=>e.kind==='pine'&&e.x===-355);
  const otherTree=land.props.find(e=>e.kind==='maple'&&e.x===397);
  g.p.x=first.x-88;g.p.y=first.y;advance(g,290,{fire:true,aim:0});
  assert.ok(first.dead);
  land.stream(44356,-26510);land.stream(0,0);
  assert.ok(!land.props.find(e=>e.id===first.id));
  assert.ok(land.props.find(e=>e.id===otherTree.id&&e.x===otherTree.x&&e.y===otherTree.y));
});
test('joint lengths, exposed blade and foot plant do not drift at 120 Hz',()=>{
  const g=bare(),p=g.p;let last=null,contact=0;
  for(let i=0;i<2400;i++){
    const a=i*.011;
    advance(g,1,i<600?{mx:1}:{mx:cos(a),my:sin(a),aim:Math.floor(i/31)*PI,fire:true,
      evade:i%223===8?'roll':i%223===97?'dash':null});
    const q=p.pose;
    for(const [chain,l1,l2] of [[q.R,25*1.25,26*1.25],[q.L,25*1.25,26*1.25],[q.left,21*1.03,22*1.03],[q.right,21*1.03,22*1.03]]){
      close(hypot(...sub(chain[0],chain[1])),l1);close(hypot(...sub(chain[1],chain[2])),l2);
    }
    if(i<600)close(hypot(...sub(q.neck,q.hip)),33*1.13);
    close(hypot(...sub(q.blade.guard,q.blade.tip)),p.weapon.length);
    close(hypot(...sub(q.right[2],q.blade.hand)),0);
    if(i<590&&frac(p.phase)<.32&&p.run>.95){
      const now=[p.x+q.R[2][0]*HERO_SCALE,p.y+q.R[2][1]*HERO_SCALE];
      if(last){close(hypot(now[0]-last[0],now[1]-last[1]),0,.01);contact++}
      last=now;
    }else last=null;
  }
  assert.ok(contact>100);
});
test('opposite-turn combos cannot flip 180 degrees in one simulation tick',()=>{
  for(const w of [0,1,2]){
    // Compare the same weapon on both sides of every tick. A swap changes
    // the length and grip before the first attack can start.
    const g=bare();advance(g,1,{sword:w});assert.equal(g.p.weapon,SWORDS[w]);
    let peak=0,reversed=false;
    for(let i=0;i<1700;i++){
      const b=g.p.pose.blade;
      advance(g,1,{fire:true,aim:i%60<30?0:PI});
      const next=g.p.pose.blade;
      peak=Math.max(peak,hypot(...sub(next.tip,b.tip)));
      assert.ok(hypot(...sub(next.dir,b.dir))<1,'blade rotated by at least 60° in one tick');
      if(g.p.action?.dir===PI)reversed=true;
    }
    assert.ok(reversed,'combo never turned around');
    assert.ok(peak<70,'blade jump '+peak);
  }
});
test('reduced effects disable shake/ghosting and leave combat functional',()=>{
  const g=bare();g.fx.reduced=true;
  const e=object(g,'rock',122,0);
  advance(g,320,{fire:true,aim:0});advance(g,8,{evade:'dash',my:1});
  assert.equal(g.fx.shake,0);assert.equal(g.fx.ghosts.length,0);assert.ok(e.dead);
});
test('swarm and effects respect their budgets in sustained movement',()=>{
  const g=new Game({seed:'Soak'});
  for(let i=0;i<120*65;i++){
    if(g.run.choices)g.take(0);
    const dir=i/517;
    g.tick(STEP,{...NEUTRAL,mx:cos(dir),my:sin(dir),auto:true,evade:i%162===0?'dash':i%231===0?'roll':null});
    if(i%20===0){
      assert.ok(g.foes.filter(e=>!e.dead).length<=g.difficulty.cap&&g.fx.particles.length<=510&&g.fx.stains.length<=165&&g.fx.flashes.length<=27);
      assert.ok(g.land.chunks.size<=30&&g.fx.trails.length<=3);
      for(const e of [g.p,...g.foes,...g.fx.particles])assert.ok(Number.isFinite(e.x+e.y));
    }
  }
  assert.ok(g.stats.killed<45&&g.stats.rolls>3&&g.stats.dashes>7&&g.stats.broken>4);
});
