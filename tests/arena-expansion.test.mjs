import test from 'node:test';
import assert from 'node:assert/strict';
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {Journey} from '../src/growth.js';
import {DEPTH,STEP,HERO_SCALE,dist} from '../src/math.js';
import {SealTrial,example} from '../src/seal/trial.js';
import {TideTrial,TIDE_EYES} from '../src/tide-trial.js';
import {Practice} from '../src/practice/session.js';
import {spawn} from '../src/spirits.js';
import {foeVisible} from '../src/encounter.js';
import {openAttack} from '../src/duel.js';

const RADIUS=672;
function room(i){
  if(i<3)return new SealTrial(i);
  const field=new Game({quiet:true,wide:true,seed:'arena-walk'});
  new FieldKit().attach(field);
  field.run=new Journey({history:example(1).history.slice(0,9)});
  return new TideTrial(i-3,field);
}
const near=(actual,target)=>assert.ok(Math.abs(actual-target)<1e-5,actual+' vs '+target);
function cross(g,axis){
  // Suppress waves only for the straight-line measurement. Starting at rest
  // on the negative rim includes acceleration in both the old and new runs.
  g.quiet=true;g.p.x=g.p.y=0;g.p[axis]=-2*g.ring;g.step();
  const start=g.p[axis],input={...NEUTRAL,['m'+axis]:1};
  let frames=0;
  while(frames<600&&g.p[axis]<-start-1e-5){g.step(input);frames++}
  near(g.p[axis],-start);
  near(-start,g.ring-16*HERO_SCALE*.68);
  return {width:-2*start,frames};
}
test('practice and the six trials expand on both axes without accelerating the player',t=>{
  // Keep the original collision and acceleration reference independent of Practice.
  const old=cross(new SealTrial(0,{radius:336}),'x');
  near(old.width,655.68);assert.equal(old.frames,244);
  for(let i=0;i<=6;i++){
    const create=()=>i===6?new Practice():room(i);
    const x=create(),y=create();
    assert.equal(x.ring,RADIUS);assert.equal(y.ring,RADIUS);
    const outcome=cross(x,'x');
    assert.deepEqual(cross(y,'y'),outcome);
    near(outcome.width,1327.68);
    // The camera may widen to keep a dummy in frame. Check projected offsets.
    assert.ok(x.cam.x>150&&y.cam.y>150);
    assert.ok(Math.abs(x.p.x-x.cam.x)*x.cam.arenaZoom<=310+1e-5);
    assert.ok(Math.abs((y.p.y-y.cam.y)*DEPTH-53)*y.cam.arenaZoom<=230+1e-5);
    // Both runs accelerate from rest. Their difference must be traversed
    // at the original 329 units per second, allowing one simulation tick.
    const extra=(outcome.frames-old.frames)*STEP*329;
    assert.ok(Math.abs((outcome.width-old.width)-extra)<STEP*329);
    t.diagnostic(x.rule.name+' · '+outcome.width.toFixed(2)+' × '+outcome.width.toFixed(2)+' · '+outcome.frames+' ticks · '+(outcome.frames*STEP).toFixed(3)+' s');
  }
});
test('the player and pursuing bodies meet the same rim in every direction, including an outward dash',()=>{
  for(let i=0;i<6;i++){
    const g=room(i);g.quiet=true;
    for(let n=0;n<16;n++){
      const a=n*Math.PI/8,x=Math.cos(a),y=Math.sin(a);
      for(const r of [16*HERO_SCALE,22,49]){
        const e={x:2*g.ring*x,y:2*g.ring*y};
        g.land.separate(e,r);
        near(e.x,(g.ring-.68*r)*x);near(e.y,(g.ring-.68*r)*y);
      }
    }
    g.p.x=g.ring-42;g.p.y=0;
    g.step({...NEUTRAL,mx:1,evade:'dash'});
    for(let j=0;j<40;j++){
      g.step({...NEUTRAL,mx:1});
      assert.ok(g.p.x<=g.ring-16*HERO_SCALE*.68+1e-5);
    }
    near(g.p.x,g.ring-16*HERO_SCALE*.68);
    for(let j=0;j<55;j++)g.step({...NEUTRAL,mx:-1});
    assert.ok(g.p.x<g.ring-100);
  }
});
test('a distant mountain ape approaches before winding up and stops its original rush at the new perimeter',()=>{
  const g=new SealTrial(1),w=g.waves;
  w.spawned=true;w.guards=0;w.spawn(g,spawn,2,Math.PI,430);
  const b=w.boss;g.time=1;b.state='chase';g.p.x=480;g.followArena();
  g.cam.halfW=800;
  assert.ok(foeVisible(g,b));assert.equal(w.direct(g,b,dist(g.p,b)),false);
  // Isolate the sight gate before automatic framing catches up.
  g.cam.halfW=432;g.cam.x=g.p.x;b.x=8;
  assert.ok(dist(g.p,b)<695);assert.equal(foeVisible(g,b),false);
  assert.equal(w.direct(g,b,dist(g.p,b)),false);
  g.followArena(true);
  for(let j=0;j<240&&!b.move;j++)g.step();
  assert.equal(b.move?.kind,'charge');assert.ok(foeVisible(g,b));
  assert.equal(b.move.radius,55);assert.ok(b.move.length<=695);
  for(let j=0;j<300&&b.move;j++){
    g.step();
    assert.ok(Math.hypot(b.x,b.y)<=g.ring-b.r*.68+1e-5);
  }
  assert.equal(b.state,'recover');assert.ok(b.x>g.ring-60);
});
test('a bow cannot begin an unseen shot or release a shot after scrolling out of view',()=>{
  const g=new SealTrial(1);g.waves.spawned=true;g.cam.halfW=432;
  const e=spawn(g,420,0,3,true);
  assert.equal(openAttack(g,e,420),null);
  e.x=318;g.step();assert.equal(e.move?.kind,'arrow');
  g.cam.x=-199;g.step();
  assert.equal(e.move,null);assert.equal(e.state,'recover');assert.equal(g.stats.hurt,0);
});
test('the two tide eyes leave room beyond a full swell and stay on their painted roots',()=>{
  const g=room(4);
  for(let i=0;i<60;i++)g.step();
  const eyes=g.waves.eyes;assert.equal(eyes.length,2);
  for(const e of eyes){
    assert.ok(g.ring-Math.hypot(e.x,e.y)>136+110);
    e.x+=27;e.y-=53;e.kx=e.ky=170;
  }
  g.step();
  assert.deepEqual(eyes.map(e=>[e.x,e.y]),TIDE_EYES);
  assert.ok(eyes.every(e=>!e.kx&&!e.ky));
});
test('six live encounters sustain pursuit on a retreat, a flank and a return strike',t=>{
  t.mock.method(Math,'random',alea('arena-footwork'));
  for(let i=0;i<6;i++){
    const g=room(i);
    g.cam.halfW=432;g.cam.halfH=395/DEPTH;
    for(let j=0;j<145;j++)g.step();
    const group=g.foes.slice(),mobile=group.filter(e=>!e.eye);
    assert.ok(mobile.length>0);
    const start=mobile.map(e=>[e.x,e.y]);
    for(let j=0;j<204;j++)g.step({...NEUTRAL,mx:1});
    assert.ok(g.p.x>400,g.rule.name+' has no east lane');
    for(let j=0;j<106;j++)g.step({...NEUTRAL,mx:-.56,my:.83});
    assert.ok(g.p.y>195,g.rule.name+' has no flank');
    assert.ok(group.every(e=>g.foes.includes(e)&&!e.withdraw&&!e.dead));
    assert.ok(mobile.some((e,k)=>Math.hypot(e.x-start[k][0],e.y-start[k][1])>115));
    for(let j=0;j<360&&!g.stats.hits;j++){
      const target=mobile.reduce((a,b)=>dist(a,g.p)<dist(b,g.p)?a:b);
      const a=Math.atan2(target.y-g.p.y,target.x-g.p.x);
      g.step({...NEUTRAL,mx:Math.cos(a),my:Math.sin(a),auto:true});
    }
    assert.ok(g.stats.hits>0,g.rule.name+' never re-engaged');
    assert.equal(g.stats.downs,0);assert.equal(g.status,'fighting');
  }
});
