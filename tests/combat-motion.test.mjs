import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HERO_ARM} from '../src/proportions.js';
import {Game,NEUTRAL} from '../src/game.js';
import {STEP,sub,offset,hypot,cos,sin} from '../src/math.js';
import {Practice} from '../src/practice/session.js';
import {FORMS} from '../src/weapons.js';

function field(){
  const g=new Game({quiet:true,seed:'motion'});
  g.land.stream=()=>{};g.land.tree.clear();g.land.animals=[];g.land.props=[];
  return g;
}
function tick(g,count=1,input={}){
  for(let i=0;i<count;i++)g.tick(STEP,{...NEUTRAL,...input});
  return g.p.pose.display||g.p.pose;
}
const distance=(a,b)=>hypot(...sub(a,b));
function checkJoints(p){
  const q=p.pose.display||p.pose;
  for(const [s,e,h] of [q.left,q.right]){
    assert.ok(Math.abs(distance(s,e)-21*HERO_ARM)<.001);
    assert.ok(Math.abs(distance(e,h)-22*HERO_ARM)<.001);
  }
  assert.equal(q.right[2],q.blade.hand);
  if(p.weapon.twoHanded)assert.ok(distance(q.left[2],offset(q.blade.hand,q.blade.dir,-14))<.001);
  if(p.weapon.dual)assert.equal(q.left[2],q.offBlade.hand);
  for(const b of [q.blade,q.offBlade].filter(Boolean)){
    assert.ok(b.tip[2]>=0&&b.knot.flat().every(Number.isFinite));
    assert.ok(Math.abs(distance(b.knot[0],b.pommel)-7.2)<1e-5);
  }
  assert.ok(Math.abs(q.neck[2]+1-p.silk[0][2])<1e-6);
}
test('start, braking and pivot shift the upper body without changing the movement clock or planted feet',()=>{
  const g=field(),p=g.p;
  // Check the solved silhouette. The gait now supplies the leg compression
  // and the gesture adds a smaller dip on top of that moving base.
  const launch=tick(g,9,{mx:1});
  assert.ok(p.x>0&&launch.hip[2]<p.pose.hip[2]-4);
  assert.ok(launch.neck[0]>p.pose.neck[0]+8);
  for(const k of ['L','R'])assert.ok(distance(launch[k][2],p.pose[k][2])<.01);
  tick(g,46,{mx:1});
  tick(g,8,{mx:-1});
  assert.ok(Math.abs(p.motion.turn)>.4);
  tick(g,56,{mx:-1});
  const q=tick(g,9);
  assert.ok(q.hip[0]<p.pose.hip[0]-4&&q.hip[2]<p.pose.hip[2]-5);
  assert.ok(q.neck[0]>p.pose.neck[0]+5);
  for(const k of ['L','R'])assert.ok(distance(q[k][2],p.pose[k][2])<.01);
  assert.ok(Math.abs(p.clock-(9+46+8+56+9)*STEP)<1e-8);
  tick(g,60);assert.equal(p.pose.display,undefined);
});
test('a wound catches the near knee in all four directions and settles without extending immunity',()=>{
  for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2]){
    const g=field(),p=g.p;
    tick(g,25,{aim:0});g.wound({x:-120*cos(a),y:-120*sin(a),kind:0});
    const q=tick(g,9),delta=sub(q.hip,p.pose.hip);
    assert.ok(delta[0]*cos(a)+delta[1]*sin(a)>5);
    if(Math.abs(sin(a))>.9)assert.ok((q.c.chest-p.pose.c.chest)*sin(a)>.48);
    const recovery=tick(g,24),d=sub(recovery.hip,p.pose.hip);
    assert.ok(d[0]*cos(a)+d[1]*sin(a)<0);
    tick(g,33);assert.equal(p.pose.display,undefined);assert.ok(p.immune>0);
    tick(g,66);assert.equal(p.immune,0);
  }
});
test('the injured idle folds forward, releases on movement, and recovers after healing',()=>{
  const g=field(),p=g.p;p.hp=19;
  const q=tick(g,112);
  assert.ok(q.c.clutch>.95&&q.head[2]<p.pose.head[2]-5);
  const hurt=q.c.nod;tick(g,50);assert.ok(Math.abs(p.pose.display.c.nod-hurt)>.05);
  tick(g,16,{mx:1});assert.ok(p.run>.8&&(p.pose.display?.c.clutch||0)<.01);
  g.heal(100);tick(g,150);assert.equal(p.pose.display,undefined);
});
test('each draw uses the real grip, heavy carry releases into a run and the sabres open on separate beats',()=>{
  const g=field(),p=g.p;
  tick(g,4);tick(g,1,{sword:1});
  for(let i=0;i<44;i++){tick(g);checkJoints(p)}
  const shoulder=p.pose.display;
  assert.ok(shoulder.blade.dir[0]<-.7&&shoulder.blade.tip[2]>111);
  const x=p.x,step=tick(g,1,{mx:1});
  assert.ok(p.x>x&&distance(shoulder.blade.tip,step.blade.tip)<18);
  tick(g,20,{mx:1});assert.ok(p.motion.swap>.82);
  tick(g,70);tick(g,1,{sword:2});tick(g,14);
  assert.ok(p.pose.display.c.fan===0&&p.pose.display.c.sword>p.pose.c.sword+.8);
  tick(g,27);checkJoints(p);assert.ok(p.pose.display.c.fan>.98);
  tick(g,80);assert.equal(p.pose.display,undefined);
});
test('a single practice cut flicks, catches the collar and settles once, while a nearby threat suppresses it',()=>{
  const g=new Practice({speed:100}),p=g.p;
  g.step({...NEUTRAL,click:true,aim:0});
  let flick=false,collar=false;
  for(let i=0;i<315;i++){
    g.step();checkJoints(p);
    const q=p.pose.display;
    if(!q||p.action)continue;
    if(q.c.sword-p.pose.c.sword>1.2)flick=true;
    if(q.c.collar>.96){
      assert.ok(flick);collar=true;
      assert.ok(distance(q.left[2],q.neck)<14);
    }
  }
  assert.ok(collar&&g.practice.hits===1);assert.equal(p.pose.display,undefined);
  const h=field();
  h.foes.push({x:143,y:0,r:18,hp:100,mat:'shade',kind:0});
  h.beginCut(FORMS[0],Math.PI);
  tick(h,142);
  assert.ok(h.p.motion.finish>=1.44&&!h.p.motion.pending);
});
test('draw interruptions retire before every live edge, including both passes at maximum haste',()=>{
  for(const sword of [0,1,2])for(const rate of [100,250]){
    const g=field(),p=g.p;
    g.run.stats.speed=rate;
    for(const cut of FORMS){
      tick(g,1,{sword:(sword+1)%3});tick(g,1,{sword});tick(g,36);
      g.beginCut(cut,.24);
      let live=false,lead=false;
      for(let i=0;i<190&&p.action;i++){
        tick(g);checkJoints(p);
        if(!p.action)continue;
        const t=p.action.t/p.action.dur;
        if(t<cut.active[0]-.032)lead||=!!p.pose.display;
        else {
          live=true;
          assert.equal(p.pose.display,undefined);
          assert.equal(p.pose.edge,p.weapon.dual&&(cut.id==='return'||cut.twin&&!p.action.pass)?p.pose.offBlade:p.pose.blade);
        }
      }
      assert.ok(live);if(rate===100)assert.ok(lead,cut.id);
    }
  }
});
test('reduced movement damps gestures, keeps identical combo choices and never advances through hit-stop',()=>{
  const g=field(),h=field();h.fx.reduced=true;
  for(const game of [g,h]){tick(game,12);tick(game,1,{sword:1});tick(game,46)}
  const delta=p=>distance(p.pose.display.blade.tip,p.pose.blade.tip);
  assert.ok(delta(g.p)>delta(h.p));
  const held=g.p.pose,at=g.p.motion.swap;
  g.p.freeze=STEP;tick(g);assert.equal(g.p.pose,held);assert.equal(g.p.motion.swap,at);
  for(let i=0;i<340;i++){
    const input={fire:i%89<65,aim:i*.023,mx:i>175?1:0};
    tick(g,1,input);tick(h,1,input);
    assert.equal(g.p.action?.cut?.id,h.p.action?.cut?.id);
    assert.deepEqual(g.p.pose.edge.tip,h.p.pose.edge.tip);
    assert.equal(g.p.x,h.p.x);assert.equal(g.p.y,h.p.y);
  }
});
