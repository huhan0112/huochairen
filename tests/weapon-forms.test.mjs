import {test} from 'node:test';
import assert from 'node:assert/strict';
import {UPPER_SCALE} from '../src/proportions.js';
import {Game,NEUTRAL} from '../src/game.js';
import {STEP,HERO_SCALE,sub,hypot,offset,cos,sin} from '../src/math.js';
import {SWORDS,FORMS,BY_ID} from '../src/weapons.js';
import {spawn} from '../src/spirits.js';

const [stream,sun,moon]=SWORDS;
const distance=(a,b)=>hypot(...sub(a,b));
function arena(weapon,speed){
  const g=new Game({quiet:true,seed:'handles'});
  g.land.stream=()=>{};g.land.tree.clear();g.land.animals=[];g.land.props=[];
  g.p.weapon=weapon;g.run.stats.speed=speed;g.run.stats.crit=0;
  return g;
}
function checkHands(g){
  const p=g.p,q=p.pose,b=q.blade;
  for(const [s,j,w] of [q.left,q.right]){
    assert.ok(Math.abs(distance(s,j)-21*UPPER_SCALE)<.001);
    assert.ok(Math.abs(distance(j,w)-22*UPPER_SCALE)<.001);
  }
  assert.equal(b.hand,q.right[2]);
  if(p.weapon===sun){
    assert.equal(q.c.grip,1);
    assert.equal(q.edge,b);
    assert.ok(!q.offBlade);
    assert.ok(distance(q.left[2],offset(b.hand,b.dir,-sun.gripGap))<.001);
    assert.ok(distance(q.left[2],b.pommel)>6);
  }else if(p.weapon===moon){
    assert.equal(q.c.grip,0);
    assert.equal(q.left[2],q.offBlade.hand);
    assert.notEqual(q.offBlade,b);
    assert.notEqual(q.offBlade.knot,b.knot);
  }
  for(const blade of q.offBlade?[b,q.offBlade]:[b]){
    assert.ok(Math.abs(distance(blade.tip,blade.guard)-p.weapon.length)<.001);
    assert.ok(blade.tip[2]>=-.001);
    assert.ok(blade.knot.flat().every(Number.isFinite));
  }
}
test('落日 is a broad, slower two-hand weapon, while 寒月 is a pair of curved sabres',()=>{
  assert.ok(sun.length>104&&sun.width>10&&sun.grip>23&&sun.gripGap>10);
  assert.ok(sun.speed<.84&&sun.twoHanded);
  assert.ok(moon.dual&&moon.curve>4&&moon.length<stream.length);
  const times=SWORDS.map(w=>{
    const g=arena(w,100);
    g.beginCut(BY_ID.cut,0);
    let ticks=0;
    while(g.p.action&&ticks<150){g.tick(STEP);ticks++}
    return ticks;
  });
  assert.ok(times[1]>times[0]&&times[0]>times[2]);
});
test('both wrists stay mounted through gait, turns, rolls, dash, all forms and haste',()=>{
  for(const w of [sun,moon])for(const rate of [100,250]){
    const g=arena(w,rate);
    for(let i=0;i<390;i++){
      const a=i*.047;
      g.tick(STEP,{...NEUTRAL,mx:i<40?0:cos(a),my:i<40?0:sin(a),aim:a,
        evade:i===74?'roll':i===193?'dash':null});
      checkHands(g);
    }
    for(const cut of FORMS){
      g.beginCut(cut,-2.1);let n=0;
      while(g.p.action&&n++<160){g.tick(STEP);checkHands(g)}
      assert.ok(n<160);
    }
  }
});
test('the sabre contact, hit, and trail use the same wrist, one hit per active pass',()=>{
  for(const rate of [100,250])for(const [id,sides] of [['cross',[true,false]],['return',[true]],['cut',[false]]]){
    const g=arena(moon,rate),p=g.p,cut=BY_ID[id],seen=[];
    const e=spawn(g,103,0,0,true);e.maxHp=e.hp=100;
    g.beginCut(cut,0);
    const hit=g.hit.bind(g);
    g.hit=(enemy,a,pt,ac)=>{
      const q=p.pose,b=q.edge;
      assert.equal(ac.trail.left,b===q.offBlade);
      const [x,y,z]=b.tip;
      assert.ok(distance(ac.trail.path.at(-1).tip,[p.x+x*HERO_SCALE,p.y+y*HERO_SCALE,z*HERO_SCALE])<.001);
      seen.push(ac.trail.left);hit(enemy,a,pt,ac);
    };
    for(let i=0;p.action&&i<160;i++)g.tick(STEP);
    assert.deepEqual(seen,sides);
    assert.ok(Math.abs(100-e.hp-moon.power*cut.damage*sides.length)<.001);
  }
});
test('cancelling with a dash retires both hit sets, and swapping removes the secondary blade',()=>{
  const g=arena(moon,100),p=g.p;
  g.beginCut(BY_ID.cross,0);
  while(p.action.t/p.action.dur<.42)g.tick(STEP);
  const before=p.pose.offBlade.tip;
  g.tick(STEP,{...NEUTRAL,evade:'dash',mx:1});
  assert.equal(p.action.kind,'dash');
  assert.ok(distance(before,p.pose.offBlade.tip)<55);
  for(let i=0;i<65;i++)g.tick(STEP,{...NEUTRAL,sword:1});
  assert.equal(p.weapon,sun);checkHands(g);
  g.tick(STEP,{...NEUTRAL,sword:0});
  assert.equal(p.weapon,stream);assert.ok(!p.pose.offBlade&&!p.offKnot);
});
