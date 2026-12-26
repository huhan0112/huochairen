import {test} from 'node:test';
import assert from 'node:assert/strict';
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {Land} from '../src/world.js';
import {FieldKit} from '../src/field-kit.js';
import {Journey,need,killXP} from '../src/growth.js';
import {Passage,OPEN,CYCLE,GRID,REVEAL,ferry,distance,landmarkKey,bearing as compass,direction,nearestFerry} from '../src/passage.js';
import {nearbyShrines} from '../src/maple-shrine.js';
import {snapshot,restore,validate} from '../src/archive.js';
import {example} from '../src/seal/trial.js';
import {challenge,TideTrial,completeRoom} from '../src/tide-trial.js';
import {tideInput} from './tide-input.mjs';
import {STEP} from '../src/math.js';
import {SWORDS} from '../src/weapons.js';
Math.random=alea('paper-and-tide');
const sector=40960;
const bearing=s=>(Math.round(Math.atan2(s.y,s.x)*4/Math.PI)+8)%8;
function level(g,n,xp=0){
  g.run=new Journey({history:example(1).history.slice(0,n-1),xp});
  g.p.hp=g.p.maxHP=g.run.stats.life;g.passage?.observe(g);
}
function move(g,s,y=0){
  g.p.x=s.x;g.p.y=s.y+y;g.passage.observe(g);
}
function traveller(n=1,xp=0){
  const g=new Game({seed:'tide-preview',wide:true,quiet:true});
  new FieldKit().attach(g);level(g,n,xp);return g;
}
function dock(n=10,xp=need(10)){
  const g=traveller(n,xp);
  move(g,g.passage.gate,72);return g;
}
test('100 seeds spread both sites over all bearings with 5 opening biomes and no compass lock',()=>{
  const bells=new Set(),trees=new Set(),homes=new Set();
  for(let i=0;i<100;i++){
    const seed='survey'+i,land=new Land(seed,true),s=ferry(land);
    const tree=nearbyShrines(land,0,0)[0],other=new Land(seed,true);
    const around=nearbyShrines(land,s.x,s.y)[0];
    assert.equal(land.atlas.span,5760);
    assert.equal(new Set(land.atlas.opening.values()).size,6);
    assert.ok(distance(s,around)>=4940);
    assert.ok(Math.hypot(tree.x,tree.y)>3900);
    assert.ok(Math.hypot(s.x,s.y)>=6620&&Math.hypot(s.x,s.y)<12000);
    assert.ok(Math.abs(land.river(s.x,s.y-115))<100);
    bells.add(bearing(s));trees.add(bearing(tree));homes.add(land.atlas.sample(0,0).zone.type);
    const far=ferry(other,-11,44);assert.ok(distance(far,{x:-11*sector,y:44*sector})<12000);
    assert.deepEqual(ferry(other),s);assert.deepEqual(ferry(land,-11,44),far);
    assert.equal(land.chunks.size,0);
  }
  assert.deepEqual([bells.size,trees.size,homes.size],[8,8,5]);
});
test('no initial armours, no phantom gear, and shrine begins at five',()=>{
  const g=traveller(),k=g.travel;
  assert.equal(g.p.look,0);assert.ok(k.gear.every(q=>q===-1));assert.equal(g.run.stats.armor,0);
  assert.deepEqual(k.attributes(g.run),g.run.stats);
  assert.equal(k.open(4,'1,1',0),false);assert.equal(k.open(5,'1,1',0),true);
  assert.deepEqual(SWORDS.map(w=>[w.width,w.length,w.speed]),[[8.24,91,1],[18.75,140.8,.578],[5.46,66.88,1.18]]);
});
test('fog covers unseen land; hints and backtracking never leak pins, trails or monster positions',()=>{
  const g=traveller(5),p=g.passage,t=nearbyShrines(g.land,0,0)[0],s=p.gate;
  assert.ok(p.seen(0,0));assert.ok(!p.seen(0,REVEAL+GRID));assert.ok(!p.seen(s.x,s.y));
  const first=p.snapshot();assert.equal(p.toggle(g),false);assert.match(p.rumour(g),/枫/);
  assert.deepEqual(p.snapshot(),first);
  move(g,t,610);assert.equal(p.known.size,0);
  move(g,t,140);assert.equal(p.known.size,1);assert.ok(p.toggle(g));
  level(g,10);assert.match(p.rumour(g),/钟声/);assert.equal(p.tide,-1);
  move(g,s);assert.equal(p.known.size,2);assert.ok(p.open);
  const negative={x:-46010,y:-66000};move(g,negative);
  const state=p.snapshot();move(g,t,140);move(g,s);move(g,negative);
  assert.deepEqual(p.snapshot(),state);
  assert.deepEqual(Object.keys(state).sort(),['focus','known','layout','pages','stage','tide','volumes']);
  assert.ok(state.pages.every(([,bits])=>bits.length===64));
  const g2=restore(snapshot(g));assert.deepEqual(g2.passage.snapshot(),state);
  assert.ok(g2.passage.seen(negative.x,negative.y));assert.ok(!g2.passage.seen(negative.x+2800,negative.y));
  assert.deepEqual(g2.passage.focusSite(),{...t,kind:'maple'});
  assert.equal(g2.passage.known.get(landmarkKey(s)).id,s.id);
  assert.equal(traveller().passage.known.size,0);
});
test('discovery before level 10, exact opening boundaries, distance and active time survive reload',()=>{
  const g=dock(9,0),p=g.passage;
  assert.equal(p.tide,-1);assert.equal(challenge(g),null);p.advance(181);assert.equal(p.tide,-1);
  level(g,10);assert.equal(p.tide,0);assert.ok(p.canEnter(g));
  move(g,p.gate,152);assert.equal(challenge(g),null);move(g,p.gate,148);
  p.advance(OPEN-STEP);assert.ok(p.open);p.advance(STEP);assert.equal(p.open,false);
  assert.equal(p.remaining,600);assert.equal(challenge(g),null);
  const a=restore(snapshot(g));assert.equal(a.passage.tide,OPEN);
  a.passage.advance(600-STEP);assert.ok(!a.passage.open);a.passage.advance(STEP);
  assert.equal(a.passage.tide,0);assert.ok(a.passage.canEnter(a));
  a.passage.advance(CYCLE*3+13);assert.equal(a.passage.tide,13);
});
test('live defenders, tide eyes and keeper grant 3/2/1 once even if the entry was sealed mid-fight',()=>{
  Math.random=alea(0);
  let g=dock(10,need(10)+39);
  const base=g.run.snapshot(),other=dock();
  assert.equal(g.advanceLevel(),false);assert.equal(g.passage.ascend(g),false);
  g.passage.advance(OPEN-.02);
  for(let i=0;i<3;i++){
    const trial=i===0?challenge(g):new TideTrial(i,g);
    assert.ok(trial);assert.equal(completeRoom(g,trial),false);
    for(let k=0;k<120*65&&trial.status==='fighting';k++){
      trial.step(tideInput(trial));g.passage.advance(STEP);
    }
    assert.equal(g.passage.open,false);assert.equal(trial.status,'won');
    assert.ok(trial.p.hp>0);assert.equal(trial.run.choices,null);
    if(i===2)assert.ok(trial.stats.parries&&trial.stats.dashes);
    assert.equal(completeRoom(other,trial),false);assert.ok(completeRoom(g,trial));
    assert.equal(completeRoom(g,trial),false);assert.equal(challenge(g),null);
    assert.deepEqual(g.passage.materials(),[[3,0,0],[3,2,0],[3,2,1]][i]);
    assert.deepEqual(g.run.snapshot(),base);
    if(i<2){
      const reloaded=restore(snapshot(g));
      assert.equal(challenge(reloaded),null);reloaded.passage.advance(reloaded.passage.remaining);
      assert.equal(challenge(reloaded).index,i+1);
    }
  }
  g=restore(snapshot(g));assert.ok(g.passage.ready(g.run));assert.ok(g.passage.ascend(g));
  assert.equal(g.run.level,11);assert.ok(g.run.choices);assert.equal(g.run.xp,39);
  assert.deepEqual(g.passage.materials(),[0,0,0]);assert.equal(g.passage.ascend(g),false);
  const a=restore(snapshot(g));assert.ok(a.passage.done);assert.ok(a.take(0));assert.equal(a.run.level,11);
  assert.equal(a.run.xp,39);assert.equal(challenge(a),null);
});
test('failure spends no material, permits an in-room retry and never downgrades the owner',()=>{
  const g=dock(),p=g.passage;assert.ok(p.settle(0));assert.ok(p.settle(1));
  const a=challenge(g);p.advance(OPEN+13);
  for(let i=0;i<9000&&a.status==='fighting';i++)a.step(NEUTRAL);
  assert.equal(a.status,'lost');assert.equal(completeRoom(g,a),false);
  assert.equal(g.run.level,10);assert.equal(g.p.hp,g.p.maxHP);
  assert.deepEqual(p.materials(),[3,2,0]);
  const retry=new TideTrial(p.stage,g);assert.equal(retry.index,2);
  assert.equal(challenge(g),null);assert.equal(retry.status,'fighting');
});
test('XP and materials are both mandatory, paid once; a full old save retains its terrain and rank',()=>{
  const g=dock(10,need(10)-1);
  for(let i=0;i<3;i++)assert.ok(g.passage.settle(i));
  assert.ok(!g.passage.ascend(g));g.run.earn(1);g.tick(STEP);
  assert.equal(g.run.level,10);assert.ok(g.passage.ascend(g));
  const classic=new Game({seed:'Jade',quiet:true});level(classic,21);
  const state=snapshot(classic);assert.equal(state.schema,3);
  const upgraded=restore(state);upgraded.passage=new Passage(upgraded);
  assert.equal(upgraded.passage.layout,1);assert.equal(upgraded.passage.done,true);
  const after=restore(snapshot(upgraded));assert.equal(after.run.level,21);
  assert.equal(after.land.atlas.span,2680);assert.equal(after.passage.done,true);
});
test('invalid maps, unearned stages and invisible or duplicate markers are rejected',()=>{
  const state=snapshot(traveller());
  for(const bad of [{layout:3},{stage:1},{tide:0},{pages:[]},{focus:false},{focus:'bell:0,0'},
    {pages:[['2,2','z'.repeat(64)]]},{pages:Array(2).fill(state.passage.pages[0])},{known:['bad:0,0']}]){
    assert.throws(()=>validate({...state,passage:{...state.passage,...bad}}));
  }
  for(const known of [['bell:0,0'],['bell:0,0','bell:0,0'],['maple:0,0']]){
    assert.throws(()=>restore({...state,passage:{...state.passage,known}}));
  }
});
test('stopping between observation steps and reopening a scroll never peels more fog',()=>{
  const g=traveller();
  for(const x of [64,90,204,224,572,612,-367,-358]){
    move(g,{x,y:-93});
    const state=snapshot(g),copy=restore(state);
    assert.deepEqual(copy.passage.snapshot(),state.passage);
  }
});
test('material bearings use world north relative to the hero and never unmask a map cell',()=>{
  const g=traveller(5),p=g.passage,origin={x:1852,y:-709};
  const winds=['东','东南','南','西南','西','西北','北','东北'];
  for(let i=0;i<8;i++){
    const s={x:origin.x+Math.cos(i*Math.PI/4)*1000,y:origin.y+Math.sin(i*Math.PI/4)*1000};
    assert.equal(compass(origin,s),winds[i]);assert.equal(direction(origin,s),winds[i]+'方');
    assert.equal(compass(s,origin),winds[(i+4)%8]);
  }
  assert.equal(compass(origin,origin),'此处');
  assert.equal(direction(origin,{...origin,x:origin.x+145,kind:'bell'}),'已抵达');
  assert.equal(direction(origin,{...origin,x:origin.x+145,kind:'maple'}),'东方');
  const before=p.snapshot(),first=p.guide(g);
  assert.ok(first&&!p.seen(first.x,first.y));assert.equal(p.guideKind(g),'maple');
  assert.equal(p.toggleGuide(g),false);assert.equal(p.guide(g),null);
  level(g,10);
  assert.equal(p.guide(g),p.gate);assert.equal(p.guideKind(g),'bell');
  assert.equal(p.toggleGuide(g),false);assert.equal(p.guide(g),null);
  assert.equal(p.toggleGuide(g),true);assert.equal(p.guide(g),p.gate);
  assert.deepEqual(before,p.snapshot());
  assert.ok(!p.hasFerry&&!p.known.size&&!p.seen(p.gate.x,p.gate.y));
  move(g,first);p.toggle(g);assert.equal(p.focusSite().kind,'maple');
  assert.equal(p.guide(g).kind,'bell');assert.equal(p.known.size,1);
  p.stage=3;assert.equal(p.guide(g),null);
});
test('ferry bearings stay with the closest bank across positive and negative sector seams',()=>{
  const land=new Land('seam-guide',true);
  for(const [i,j] of [[0,0],[2,-5],[-3,1],[-40,-41]])for(const a of [-1,1]){
    const x=(i+a*.499)*sector,y=(j-.467)*sector;
    const sites=[];
    for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)sites.push(ferry(land,u,v));
    assert.equal(distance(nearestFerry(land,x,y),{x,y}),Math.min(...sites.map(s=>distance(s,{x,y}))));
  }
});
test('unseen land and the first approach to a gate award XP exactly once across save and return',()=>{
  const g=traveller(10),p=g.passage,s=p.gate;
  const initial=g.run.xp;
  p.observe(g,true);assert.equal(g.run.xp,initial);
  const discover=(g,x,y)=>{g.p.x=x;g.p.y=y;g.passage.observe(g,true)};
  discover(g,s.x,s.y+90);const after=g.run.xp;
  assert.ok(g.survey.site&&after-initial>=6*killXP(10,0));
  const saved=snapshot(g),back=restore(saved);
  assert.equal(back.run.xp,after);
  discover(back,0,0);discover(back,s.x,s.y+90);
  assert.equal(back.run.xp,after);assert.deepEqual(back.passage.snapshot(),p.snapshot());
  discover(back,s.x+2090,s.y);assert.ok(back.run.xp>after);
  assert.ok(!back.survey.site);
});
test('walking XP is banked only from actual movement, capped, and spent by a kill exactly once',()=>{
  const g=traveller(1),unit=killXP(1,0);
  g.land.stream=()=>{};g.land.tree.clear();g.land.animals=[];g.land.props=[];
  for(let i=0;i<670;i++)g.tick(STEP,{...NEUTRAL,aim:0,skill:i===0?'q':null});
  assert.equal(g.roadCredit||0,0);
  for(let i=0;i<690;i++)g.tick(STEP,{...NEUTRAL,mx:1});
  assert.equal(g.roadCredit,unit*4);
  const before=g.run.xp,foe={x:50,y:0,xp:unit,kind:0,phase:1};
  g.grant(foe);assert.equal(g.run.xp,before+unit*5);
  g.grant(foe);assert.equal(g.run.xp,before+unit*6);
  const wall=g.p.x;
  g.land.separate=p=>{p.x=wall};
  for(let i=0;i<100;i++)g.tick(STEP,{...NEUTRAL,mx:1});
  assert.equal(g.roadCredit,0);
});
test('compass wording does not flicker across a sector boundary or inherit an unrelated target',()=>{
  const origin={x:0,y:0};
  const at=deg=>({x:2000*Math.cos(deg*Math.PI/180),y:2000*Math.sin(deg*Math.PI/180)});
  assert.equal(compass(origin,at(22),'东南'),'东南');
  assert.equal(compass(origin,at(24),'东'),'东');
  assert.equal(compass(origin,at(28),'东'),'东南');
  assert.equal(compass(origin,at(-158),'西北'),'西北');
  assert.equal(compass(origin,at(-172),'西北'),'西');
  assert.equal(compass(origin,at(-22),'东北'),'东北');
  const g=traveller(10);g.passage.headings.bell={word:'东北',id:'0,0'};
  assert.equal(g.passage.bearing(origin,{...at(-22),kind:'bell',id:'1,0'}),'东');
});
