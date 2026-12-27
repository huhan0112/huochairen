import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,NEUTRAL} from '../src/game.js';
import {STEP,cos,sin,hypot,offset,sub} from '../src/math.js';
import {BY_ID,SWORDS,FINISHERS,REPLIES} from '../src/weapons.js';
import {spawn} from '../src/spirits.js';
import {openAttack,prepareMask,escapeRoute,reserve,finishMove} from '../src/duel.js';
import {advanceThreat,contains,tryThreat} from '../src/threats.js';
import {posture} from '../src/riposte.js';
import {SealTrial} from '../src/seal/trial.js';

const near=(x,y,eps=1e-5)=>assert.ok(Math.abs(x-y)<eps,x+' vs '+y);
function field(weapon=0,speed=100){
  const g=new Game({quiet:true,seed:'bind'});
  g.land.stream=()=>{};g.land.near=()=>[];g.land.animals=[];
  g.run.history=Array.from({length:29},()=>[0,0]);
  g.run.stats.crit=0;g.run.stats.speed=speed;g.time=8;
  g.p.weapon=SWORDS[weapon];g.p.a=0;
  return g;
}
function tick(g,n=1,o={}){
  for(let i=0;i<n;i++)g.tick(STEP,{...NEUTRAL,...o,guard:!i&&o.guard,evade:i?null:o.evade});
}
function body(g,kind=0,x=95,y=0){
  const e=spawn(g,x,y,kind,true);e.hp=e.maxHp=100;return e;
}
function connect(g,e,cut=BY_ID.cut){
  g.beginCut(cut,0);
  g.hit(e,0,[e.x,e.y,21],g.p.action);
}
test('the actual approaching edge decides parry, early guard or injury with the same input',()=>{
  // Contact time is the elapsed guard time, in 120 Hz simulation steps.
  for(const [frames,mult] of [[14,0],[19,0],[21,0],[22,0],[23,0],[24,0],[25,.4],[34,.4],[35,1]]){
    const g=field(),e=body(g),cues=[];
    g.sound=(name,pitch)=>{if(name==='parry'||name==='clink')cues.push([name,pitch])};
    prepareMask(g,e,openAttack(g,e,95));
    tick(g,frames,{guard:true});e.timer=0;
    near(g.p.action.t,frames*STEP);
    const before=g.p.hp;
    advanceThreat(g,e,STEP);
    near(before-g.p.hp,Math.min(48,20*e.strength*mult));
    assert.equal(g.stats.parries,+!mult);
    if(mult)assert.ok(!(g.p.counterUntil>g.time));
    assert.deepEqual(cues,mult===1?[]:[mult?['clink',.89]:['parry',1.23]]);
    if(!mult){
      assert.equal(e.move,null);assert.equal(e.state,'recover');
      assert.ok(g.p.counterUntil>g.time);assert.equal(e.hp,100);
      tick(g,55,{fire:true,aim:0});assert.equal(g.stats.counters,1);
      assert.ok(e.hp<98);assert.equal(g.p.counterUntil,0);
    }
  }
});
test('a second hit cannot repeat a parry, and a seal retry starts without a stored guard or reply',()=>{
  for(const sword of [0,1,2]){
    const sounds=[],start=()=>new SealTrial(0,{sword,reduced:true,sound:name=>sounds.push(name)});
    const g=start();
    for(let n=0;n<21;n++)g.step({...NEUTRAL,guard:n===0});
    g.wound({x:65,y:0,cause:'sweep'});
    assert.equal(g.stats.parries,1);assert.equal(g.p.intent,+!sword);
    assert.ok(g.fx.flashes.some(f=>f.color==='#b8fff4'));
    assert.ok(g.fx.rings.some(f=>f.col==='#abfff2'));
    g.wound({x:-120,y:0,cause:'arrow'});
    assert.equal(g.stats.hurt,1);assert.equal(g.stats.parries,1);
    assert.equal(sounds.filter(s=>s==='parry').length,1);
    for(let n=0;n<1200&&g.status==='fighting';n++)g.step();
    assert.equal(g.status,'lost');
    const retry=start();
    assert.equal(retry.stats.parries,0);assert.equal(retry.p.guardCD,0);
    assert.equal(retry.p.counterUntil,0);assert.equal(retry.p.intent,0);
    retry.step();retry.wound({x:65,y:0,cause:'knife'});
    assert.equal(retry.stats.hurt,1);assert.equal(sounds.filter(s=>s==='parry').length,1);
  }
});
test('guard does not block area attacks, repeat automatically or bypass attack commitment',()=>{
  for(const cause of ['quake','charge','fissure','maple']){
    const g=field();tick(g,4,{guard:true});
    g.wound({cause,x:40,y:0});assert.equal(g.stats.hurt,1);
    assert.equal(g.stats.parries,0);
    tick(g,43);tick(g,1,{guard:true});assert.equal(g.p.action,null);
  }
  const g=field(1);g.beginCut(BY_ID.break,0);const a=g.p.action;
  a.t=a.dur*.19;tick(g,16,{guard:true});
  assert.equal(g.p.action,a);assert.equal(g.p.guardBuffer,0);
});
test('a real evade contact alone earns one counter, inherited immunity cannot farm it',()=>{
  for(const school of [-1,1])for(const kind of ['roll','dash'])for(const lag of [4,17]){
    const g=field();g.p.school=school;
    tick(g,lag,{evade:kind,mx:1});assert.equal(g.stats.perfect,0);
    g.wound({x:0,y:0,cause:'quake'});g.wound({x:0,y:0,cause:'maple'});
    assert.equal(g.stats.hurt,0);assert.equal(g.stats.perfect,+(lag===4));
    if(lag===4)near(g.p.counterUntil-g.time,school===1?1.25:.85);
    tick(g,160);g.beginCut(BY_ID.cut,0);assert.ok(!g.p.action.counter);
  }
  const g=field();g.p.immune=1;
  tick(g,3,{evade:'roll'});g.wound({x:0,y:0,cause:'quake'});
  assert.equal(g.stats.perfect,0);
});
test('a bind catches only one attack, and does not stagger the distant bow',()=>{
  const g=field(),bow=body(g,3,311);
  const m=openAttack(g,bow,311);prepareMask(g,bow,m);
  tick(g,8,{guard:true});bow.state='rush';bow.timer=0;
  advanceThreat(g,bow,STEP);
  assert.equal(g.stats.parries,1);assert.equal(bow.state,'recover');
  near(bow.timer,m.rest);assert.equal(g.p.hp,100);
  g.wound(body(g));assert.ok(g.stats.hurt);
});
test('breaking an enemy never executes on the same cut, second sabre pass or a missed stroke',()=>{
  for(const boss of [false,true]){
    const g=field(2),e=body(g,boss?2:0);e.boss=boss;
    e.posture=99;e.postureAt=g.time;
    g.beginCut(BY_ID.cross,0);tick(g,65);
    assert.equal(g.stats.hits,2);assert.equal(g.stats.breaks,1);
    assert.equal(g.stats.executions,0);
    const hp=e.hp;
    g.beginCut(BY_ID.thrust,Math.PI);tick(g,35);
    assert.equal(e.hp,hp);assert.equal(g.stats.executions,0);
    connect(g,e);assert.equal(g.stats.executions,1);
    assert.ok(hp-e.hp>3&&e.hp>0);
    connect(g,e);assert.equal(g.stats.executions,1);
  }
});
test('an elite wind-up cannot be stun locked. Posture fades when disengaged',()=>{
  const g=field(),e=body(g,2);e.posture=99;e.postureAt=g.time;
  e.move={kind:'quake'};e.state='wind';connect(g,e);
  assert.equal(e.move.kind,'quake');assert.equal(g.stats.breaks,0);
  near(posture(e,g.time+3),76);near(posture(e,g.time+7),0);
  finishMove(g,e,{kind:'quake',rest:.85});connect(g,e);
  assert.equal(g.stats.breaks,1);assert.equal(e.state,'recover');
  tick(g,144);connect(g,e);assert.equal(g.stats.executions,0);
});
test('school benefits are isolated per stroke and leave original weapon damage unchanged',()=>{
  const headings=[],meters=[];
  for(const school of [-1,0,1,2]){
    const g=field();g.p.school=school;
    g.beginCut(BY_ID.cut,0);g.p.school=-1;
    tick(g,8,{fire:true,aim:0});tick(g,5,{fire:true,aim:1});
    headings.push(g.p.a);
    const e=body(g);g.hit(e,0,[95,0,25],g.p.action);
    meters.push(posture(e,g.time));near(e.hp,100-.90*BY_ID.cut.damage);
  }
  assert.ok(headings[1]>.3);assert.equal(headings[0]+headings[2]+headings[3],0);
  near(meters[3],meters[0]*1.3);near(meters[1],meters[0]);near(meters[2],meters[0]);
});
test('heavy recovery differs in air, against a body and against a shield at both rates',()=>{
  for(const speed of [100,250]){
    const finish=[];
    for(const kind of [null,0,4]){
      const g=field(1,speed),p=g.p;
      if(kind!=null)body(g,kind);
      g.beginCut(BY_ID.fall,0);
      while(p.action.t/p.action.dur<.8){
        tick(g);
        const b=p.pose.blade;
        near(hypot(...sub(p.pose.left[2],offset(b.hand,b.dir,-14))),0,.001);
      }
      finish.push(p.pose.blade);
      assert.equal(!!p.action.shield,kind===4);assert.equal(g.stats.hits,+(kind!=null));
      tick(g,1,{evade:'dash',sword:2,mx:1});assert.equal(p.action.kind,'dash');
      tick(g,40);assert.equal(p.weapon,SWORDS[2]);assert.ok(p.pose.offBlade);
    }
    // The floor clamps the pitch of both low finishes. Compare actual
    // wrists and points, not a world pitch that depends on hand height.
    const [air,hit,shield]=finish;
    assert.ok(shield.tip[2]>hit.tip[2]+40);
    assert.ok(air.hand[2]+7<hit.hand[2]&&hit.hand[2]+7<shield.hand[2]);
    assert.ok(air.tip[2]>=0&&hit.tip[2]>=0);
  }
});
test('crossing bow and shield lanes need time separation and a walkable bridge exit',()=>{
  const g=field(),bow=body(g,3,-306),shield=body(g,4,0,-160);
  const a=openAttack(g,bow,306),b=openAttack(g,shield,160);
  prepareMask(g,bow,a);
  bow.timer=b.wind+(160-b.radius)/686-(306-a.radius)/796;
  assert.ok(!reserve(g,shield,b,contains));
  bow.timer-=.31;assert.ok(!reserve(g,shield,b,contains));
  bow.timer-=.06;
  const post=(x,y)=>({x,y,r:32,solid:true});
  g.land.near=()=>[post(-63,0),post(0,-63),post(0,63)];
  const route=escapeRoute(g,b,[bow],contains);
  assert.ok(route&&reserve(g,shield,b,contains));
  assert.ok(!contains(a,route.x,route.y)&&!contains(b,route.x,route.y));
  tick(g,Math.floor((route.length/329+.036)/STEP),{mx:cos(route.a),my:sin(route.a)});
  assert.ok(!contains(a,g.p.x,g.p.y)&&!contains(b,g.p.x,g.p.y));
});
test('all six response forms actually connect, keep their grips and pay only once per target',()=>{
  for(const speed of [100,250])for(const i of [0,1,2])for(const finish of [true,false]){
    const g=field(i,speed),p=g.p,e=body(g);
    if(finish){e.brokenUntil=g.time+1.15;e.breakForm=0}
    else {p.counterUntil=g.time+.85;p.counterName='弹剑'}
    g.startAttack(0);const a=p.action;
    assert.equal(a.cut,(finish?FINISHERS:REPLIES)[p.weapon.art]);
    const contacts=[];
    const strike=g.hit.bind(g);
    g.hit=(e,angle,pt,ac)=>{
      contacts.push(p.pose.edge===p.pose.offBlade?'left':'right');
      strike(e,angle,pt,ac);
    };
    for(let n=0;p.action&&n<140;n++){
      tick(g);
      const q=p.pose,b=q.blade;
      assert.ok(b.tip[2]>=0&&b.tip.every(Number.isFinite));
      if(i===1)near(hypot(...sub(q.left[2],offset(b.hand,b.dir,-14))),0,.001);
      if(i===2)assert.equal(q.offBlade.hand,q.left[2]);
    }
    assert.equal(p.action,null);
    assert.deepEqual(contacts,i===2?finish?['left','right']:['left']:['right'],a.cut.name+' '+speed);
    assert.equal(g.stats.counters,+!finish);
    assert.equal(g.stats.executions,+finish);
  }
});
test('field elite and deep seal share a locked, travelling return sweep only after a missed charge',()=>{
  for(const wild of [true,false])for(const struck of [true,false]){
    const g=wild?field():new SealTrial(1),w=g.waves;
    let e;
    if(wild){e=body(g,2);w.moveIndex=2}
    else {w.spawned=true;w.spawn(g,spawn,2,0,95);e=w.boss;w.phaseTwo=true}
    finishMove(g,e,{kind:'charge',struck,rest:.53});
    g.time+=3;e.state='chase';
    assert.ok(tryThreat(g,e,95));const m=e.move;
    assert.equal(m.kind,'sweep');assert.equal(!!m.reverse,!struck);
    if(!struck){
      const dir=m.a;g.p.y=43;e.timer=.23;
      advanceThreat(g,e,STEP);assert.equal(m.a,dir);
      assert.ok(m.branch&&m.active>.3&&m.half<1.4);
    }
  }
});

// Isolate the opening of a specific boss phrase. From here only fixed
// 120 Hz player inputs advance the real tell, contacts and recovery.
function phrase(d,step){
  const g=new SealTrial(d,{sword:1,reduced:true}),w=g.waves;
  g.time=4;w.spawned=true;w.guards=0;
  w.spawn(g,spawn,2,Math.PI,114);
  const b=w.boss;b.state='chase';b.timer=0;b.a=0;
  w.nextTell=0;w.phaseTwo=d>0;w.step=step;
  assert.ok(w.direct(g,b,114));
  return g;
}
function playUntil(g,condition,input={},limit=420){
  for(let i=0;i<limit;i++){
    if(condition())return;
    g.step({...NEUTRAL,...input,evade:i?null:input.evade,click:!i&&input.click,guard:!i&&input.guard});
  }
  assert.fail('timed out at '+g.time.toFixed(3)+' / '+g.waves.boss?.move?.kind);
}
test('first seal: heavy sword rolls a quake, lands a counter and leaves before the charge',()=>{
  for(const dodge of [false,true]){
    const g=phrase(0,0),b=g.waves.boss;
    playUntil(g,()=>b.timer<.085);
    if(dodge){
      playUntil(g,()=>b.state==='recover',{evade:'roll',mx:-1});
      assert.equal(g.stats.perfect,1);
      playUntil(g,()=>g.stats.counters===1,{click:true,aim:0});
      playUntil(g,()=>b.move?.kind==='charge',{my:1});
      playUntil(g,()=>b.state==='recover',{mx:-1,my:0,evade:'dash'});
      assert.equal(g.stats.hurt,0);
    }else{
      playUntil(g,()=>g.stats.hurt===1);
      assert.equal(g.lastInjury,'quake');
      playUntil(g,()=>g.stats.hurt===2);assert.equal(g.lastInjury,'charge');
    }
  }
});
test('deep seal: sidestep the charge, then meet the return sweep at its painted leading edge',()=>{
  for(const respond of [false,true]){
    const g=phrase(1,1),b=g.waves.boss;
    playUntil(g,()=>b.timer<.27);
    playUntil(g,()=>g.p.y>90,{my:1});
    playUntil(g,()=>b.move?.kind==='sweep',{mx:1});
    assert.ok(b.move.reverse);assert.equal(g.stats.hurt,0);
    playUntil(g,()=>b.state==='rush'&&b.timer<.262);
    playUntil(g,()=>b.state==='recover',{guard:respond});
    assert.equal(g.stats.parries,+respond);assert.equal(g.stats.hurt,+!respond);
    if(!respond)assert.equal(g.lastInjury,'sweep');
  }
});
test('ember seal: move off the split, then leave both maple circles. Standing on the crack takes a hit',()=>{
  for(const leave of [false,true]){
    const g=phrase(2,3),b=g.waves.boss;
    assert.ok(b.move.split);g.waves.nextLeaf=g.time+.7;
    playUntil(g,()=>b.timer<.08);
    playUntil(g,()=>g.crack,{evade:'roll',mx:1});
    assert.ok(!g.crack.spent&&!g.mark);
    playUntil(g,()=>!g.crack,leave?{my:1}:{});
    if(!leave){assert.equal(g.lastInjury,'fissure');continue}
    assert.equal(g.stats.hurt,0);
    playUntil(g,()=>g.mark);
    playUntil(g,()=>g.pulseIndex===1,{mx:-1});
    playUntil(g,()=>g.mark);
    playUntil(g,()=>g.pulseIndex===2,{my:-1});
    assert.equal(g.stats.hurt,0);
  }
});
