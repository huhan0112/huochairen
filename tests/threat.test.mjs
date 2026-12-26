import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HERO_ARM} from '../src/proportions.js';
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {spawn} from '../src/spirits.js';
import {pressure} from '../src/growth.js';
import {SWORDS,FORMS} from '../src/weapons.js';
import {passBounds} from '../src/technique.js';
import {STEP,cos,sin,hypot,sub} from '../src/math.js';
import {contains,plan,tryThreat,healInterval,committed,advanceThreat} from '../src/threats.js';
import {snapshot,restore} from '../src/archive.js';
Math.random=alea('spire');
function field(level=100,scenery=false){
  const g=new Game({seed:'Jade',quiet:true});
  g.run.history=Array.from({length:level-1},()=>[0,0]);
  g.age=g.time=22000;g.started=true;g.quiet=false;g.spawnIn=999;
  g.difficulty=pressure(g.age,level);g.waves.phase=1;g.waves.left=42;
  if(!scenery){
    g.land.stream=()=>{};g.land.tree.clear();g.land.props=[];g.land.animals=[];
  }
  return g;
}
const tick=(g,n,input=NEUTRAL)=>{for(let i=0;i<n;i++)g.tick(STEP,{...input,evade:i?null:input.evade})};
const start=(kind,level=80)=>{
  const g=field(level);
  g.waves.moveIndex=['quake','charge','sweep','pounce'].indexOf(kind);
  const e=spawn(g,kind==='charge'?313:168,0,kind==='pounce'?1:2,true);
  tick(g,1);assert.equal(e.move?.kind,kind);
  return [g,e];
};
test('12 cuts unfold toward the strike with shoulder, wrist and elbow still connected',()=>{
  const distance=(a,b)=>hypot(...sub(a,b));
  for(const cut of FORMS)for(const weapon of SWORDS)for(const speed of [100,250]){
    const g=field(),p=g.p;
    g.quiet=true;p.weapon=weapon;g.run.stats.speed=speed;const a=2.547;
    tick(g,60,{...NEUTRAL,aim:a});g.beginCut(cut,a);const ac=p.action;
    let best=10,reach=0,coil=99,finish=99;
    for(let i=0;i<140&&p.action;i++){
      g.tick(STEP,NEUTRAL);
      const q=p.pose,[s,j,w]=q.edge===q.offBlade?q.left:q.right,[u,v]=q.edge.tipWind;
      const l=distance(s,w)/HERO_ARM,t=ac.t/ac.dur;
      assert.ok(Math.abs(distance(s,j)-21*HERO_ARM)<.002&&Math.abs(distance(w,j)-22*HERO_ARM)<.002);
      assert.ok(l<43&&distance(w,q.edge.hand)<.001);
      if(t<.2)coil=Math.min(coil,l);
      if(t>.94)finish=Math.min(finish,l);
      const [b,end]=passBounds(cut,ac.pass);
      if(t<b||t>end)continue;
      const yaw=Math.abs(Math.atan2(v*cos(a)-u*sin(a),u*cos(a)+v*sin(a)));
      if(yaw<best){best=yaw;reach=l}
    }
    assert.ok(best<.65&&reach>42.5&&coil<36&&finish<39,JSON.stringify({cut:cut.id,speed,reach,coil,finish,best}));
  }
});
test('onset respects the early curve, camera margin, slot limit and shared start gap',()=>{
  for(const l of [1,10,15]){
    const g=field(l),e=spawn(g,168,0,2,true);
    tick(g,1);assert.ok(!e.move);
  }
  const g=field(),e=spawn(g,179,0,2,true);
  g.cam.halfW=158;
  assert.equal(tryThreat(g,e,179),false);
  g.cam.halfW=572;
  assert.ok(tryThreat(g,e,179));
  const f=spawn(g,-178,0,1,true);
  assert.ok(!tryThreat(g,f,178));
  g.time+=.65;e.timer-=.65;assert.ok(!tryThreat(g,f,178));
  const c=spawn(g,0,177,2,true);g.time+=1.2;
  assert.ok(!tryThreat(g,c,177));assert.equal(g.foes.filter(committed).length,1);
  e.move=null;e.state='recover';assert.ok(tryThreat(g,f,178));
});
test('the four footprints agree at the tip, rim, side and back',()=>{
  for(const k of ['quake','sweep','charge','pounce']){
    const [g,e]=start(k),m=e.move,r=m.radius;
    assert.ok(contains(m,0,0));
    assert.ok(!contains(m,m.x,m.y+r+1));
    assert.equal(contains(m,m.x+r-.2,m.y),k!=='sweep');
    if(m.line){
      assert.ok(contains(m,m.x-m.length-r+.1,m.y));
      assert.ok(!contains(m,m.x-m.length-r-.1,m.y));
    }
    if(k==='sweep'){
      for(const side of [-1,1])for(const delta of [-.01,.01]){
        const a=m.a+side*(m.half+delta);
        assert.equal(contains(m,m.x+100*cos(a),m.y+100*sin(a)),delta<0);
      }
    }
    const pos=[e.x,e.y,e.a];g.p.y=300;g.p.vy=-120;
    tick(g,44);assert.deepEqual([e.x,e.y,e.a],pos);
  }
});
test('steady stance is punished once, rolling or dashing across a lane avoids the strike',()=>{
  for(const kind of ['quake','sweep','charge','pounce']){
    const [g,e]=start(kind);
    tick(g,Math.floor(e.timer/STEP)-1);assert.equal(g.p.hp,100);
    tick(g,70);assert.equal(g.stats.hurt,1);assert.ok(g.p.hp>=52);
    assert.equal(e.state,'recover');assert.equal(e.move,null);
    for(const evade of ['roll','dash']){
      const [v,w]=start(kind);
      tick(v,Math.floor(w.timer/STEP)-14);
      tick(v,92,{...NEUTRAL,my:1,evade});assert.equal(v.stats.hurt,0,kind+evade);
    }
  }
});
test('armored wind-up takes full damage, cannot drift, and is cancelled on death',()=>{
  const [g,e]=start('quake'),p=g.p;
  g.run.stats.crit=0;
  const a={cut:FORMS[0],rate:1,dir:0},old=e.hp;
  // Field actors finish their chase step before locking the wind-up.
  const locked=[e.move.x,e.move.y,e.move.a];
  g.hit(e,0,[e.x,e.y,11],a);
  assert.ok(Math.abs(old-e.hp-p.weapon.power*a.cut.damage*.9)<.00001);
  assert.equal(e.kx+e.ky+e.stun,0);
  const time=e.timer;tick(g,11);assert.ok(e.timer<time);assert.deepEqual([e.x,e.y,e.a],locked);
  e.hp=.01;g.hit(e,0,[e.x,e.y,11],a);assert.equal(e.move,null);
  tick(g,166);assert.equal(p.hp,p.maxHP);
  const [v,f]=start('pounce');
  v.hit(f,0,[168,0,12],{cut:FORMS[0],rate:1});assert.ok(!f.move&&f.stun>0);
});
test('charge breaks an ordinary tree and a rock, persists edits, never rewards their XP',()=>{
  const g=field(80,true);g.p.x=g.cam.x=75;g.p.y=g.cam.y=-80;
  const tree=g.land.props.find(o=>o.kind==='maple'&&o.x===397);
  const rock=g.land.props.find(o=>o.kind==='rocks'&&o.x===446);
  assert.ok(tree&&rock);
  const e=spawn(g,540,-87,2,true);e.x=543;e.y=-87;
  g.p.x=g.cam.x=212;g.waves.moveIndex=1;
  assert.ok(tryThreat(g,e,331));assert.equal(e.move.kind,'charge');
  const prior=g.run.xp;
  for(let i=0;i<190&&e.move;i++){e.timer-=STEP;advanceThreat(g,e,STEP)}
  assert.ok(tree.dead&&rock.dead);
  assert.equal(g.editRev,2);assert.equal(g.run.xp,prior);assert.equal(g.stats.broken+g.stats.killed,0);
  const copy=restore(snapshot(g));
  for(const o of [tree,rock])assert.equal(copy.land.edits.get(o.id),0);
});
test('pits and hills stop a line before it is announced; foxes cannot break trees',()=>{
  const g=field();
  const e=spawn(g,270,0,2,true);
  for(const kind of ['pit','ridge','peak','lamp','maple','rocks']){
    g.land.near=()=>[{kind,mat:kind==='maple'?'tree':'rock',solid:true,x:132,y:0,r:29}];
    assert.equal(!!plan(g,e,'charge'),kind==='maple'||kind==='rocks');
    assert.equal(plan(g,e,'pounce'),null);
  }
});
test('nonlethal defensive investment, regeneration and late kill-heal cadence remain meaningful',()=>{
  const g=field();g.run.stats.armor=100;
  g.wound({x:10,y:0,strength:2},1.7);assert.equal(g.p.hp,66);
  assert.equal(healInterval(10,480),56);assert.ok(healInterval(90,54000)>90);
  tick(g,1199);assert.equal(g.p.hp,66);
  tick(g,2);assert.equal(g.p.hp,78);
});

test('millisecond clocks survive repeated IV and V round trips without delaying restoration',()=>{
  const g=new Game({quiet:true,seed:'Jade'});
  const times=[128002,2077414,4150613,8327440,86399999];
  for(const [i,ms] of times.entries()){
    const id=g.land.props[i].id;
    g.land.edits.set(id,0);g.land.due.set(id,ms/1000);
  }
  const fresh=g.land.props[5].id;g.land.edits.set(fresh,0);g.land.due.set(fresh,129.0042);
  let file=snapshot(g);
  const collect=s=>s.until.flatMap(([, ...pairs])=>pairs.filter((_,i)=>i%2===1)).sort((a,b)=>a-b);
  const expect=times.concat(129005).sort((a,b)=>a-b);
  for(let k=0;k<8;k++){
    assert.deepEqual(collect(file),expect);
    file=snapshot(restore(JSON.parse(JSON.stringify(file))));
  }
});
