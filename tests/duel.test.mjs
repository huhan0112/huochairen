import test from 'node:test';
import assert from 'node:assert/strict';
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {Journey,pressure,killXP} from '../src/growth.js';
import {STEP,PI,hypot} from '../src/math.js';
import {SWORDS,BY_ID} from '../src/weapons.js';
import {spawn} from '../src/spirits.js';
import {canBlock,covered,enemyProfile,WEIGHTS,rewardUnit} from '../src/encounter.js';
import {openAttack,prepareMask,reserve,flight} from '../src/duel.js';
import {contains,advanceThreat} from '../src/threats.js';
import {chooseCut} from '../src/technique.js';
import {FieldKit} from '../src/field-kit.js';
import {settle,collection,fieldKill,wildChance,switchLabel} from '../src/seal/loot.js';
import {SealTrial} from '../src/seal/trial.js';
import {tickHazards,order} from '../src/seal/duel.js';
import {snapshot,validate,restore} from '../src/archive.js';
import {slotRect,canWear,bladeLook} from '../src/attire.js';
import {Practice} from '../src/practice/session.js';


const near=(a,b,eps=.0001)=>assert.ok(Math.abs(a-b)<=eps,a+' vs '+b);
const control=o=>({...NEUTRAL,...o});
const ticks=(g,n,input=NEUTRAL)=>{for(let i=0;i<n;i++)g.tick(STEP,input)};
function room(l=30){
  const g=new Game({quiet:true,seed:'sparse'});
  g.run=new Journey({history:Array.from({length:l-1},(_,i)=>[i%5,0])});
  g.land.stream=()=>{};g.land.tree.clear();g.land.animals=[];g.land.props=[];
  g.p.hp=g.p.maxHP=g.run.stats.life;
  g.run.stats.crit=0;g.difficulty=pressure(0,l);
  g.age=g.time=18;g.waves.phase=1;g.waves.left=22;g.started=true;
  return g;
}
function strike(g,e,cut=BY_ID.cut,a=0){
  g.beginCut(cut,a);
  const before=e.hp;
  g.hit(e,a,[e.x,e.y,20],g.p.action);
  return before-e.hp;
}
test('field caps include distant, arriving, retreating and camp enemies but exclude corpses',()=>{
  for(const [level,cap] of [[1,9],[9,9],[10,12],[29,12],[30,16],[59,16],[60,19],[100,19]]){
    const g=room(level),w=g.waves;
    const group=type=>w.group(g,spawn,alea('cap',level,type),{fox:.3},type,18,800,150);
    assert.equal(g.difficulty.cap,cap);
    const first=spawn(g,1100,200,1);first.withdraw=.3;
    group('squad');group('camp');group('guard');
    assert.equal(g.foes.length,cap);assert.equal(group('rush'),0);
    assert.ok(g.foes.filter(e=>e.kind===4).length<=1);
    assert.ok(g.foes.filter(e=>e.kind===3).length<=(level>=60?2:1));
    first.dead=true;
    assert.equal(group('wing'),1);
    assert.equal(g.foes.filter(e=>!e.dead).length,cap);
  }
});
test('flanking groups trickle in on a cooldown, share the cap and pause after a clear',()=>{
  const g=room(60),w=g.waves;g.spawnIn=0;w.phase=3;w.left=13;
  w.update(g,STEP,spawn);const n=g.foes.length;
  assert.ok(n>=g.difficulty.floor&&n<=g.difficulty.floor+3);
  // The guard suppresses reinforcements and cannot bank an overdue spawn.
  const guard=g.foes.findIndex(e=>e.elite);assert.ok(guard>=0);
  w.update(g,2.3,spawn);assert.equal(g.foes.length,n);assert.equal(g.supportHint,undefined);
  g.foes.splice(guard,1);w.update(g,1.3,spawn);
  assert.equal(g.foes.length,n-1);assert.equal(g.supportHint,undefined);
  w.update(g,1,spawn);assert.equal(g.supportHint,g.time);
  assert.ok(g.foes.length>n&&g.foes.length<=g.difficulty.cap);
  const total=g.foes.length;w.update(g,STEP,spawn);assert.equal(g.foes.length,total);
  g.foes=[];w.update(g,STEP,spawn);near(w.lull,2.5+.15*(total+1-5));
  assert.equal(g.supportHint,null);
  const start=w.lull;w.update(g,STEP,spawn);
  near(w.lull,start-STEP);assert.equal(g.foes.length,0);
  const a=restore(snapshot(g));near(a.waves.lull,w.lull);assert.equal(a.foes.length,0);
  a.waves.campIn=0;a.flow=1;
  while(a.waves.lull>STEP)a.waves.update(a,STEP,spawn);
  assert.equal(a.seq,0);assert.equal(a.waves.visited.size,0);
  a.waves.update(a,STEP,spawn);assert.ok(a.seq>0);
});
test('only successful arrivals lengthen the gap, including across the scheduled pause',()=>{
  for(const [count,seconds] of [[3,2.5],[10,3.25],[20,4.75],[35,7]]){
    const g=room(60),w=g.waves;
    w.campIn=30;
    w.group=(_g,_spawn,_r,_z,_type,requested)=>{
      const n=Math.min(requested,count-w.arrivals);
      for(let i=0;i<n;i++)g.foes.push({kind:0});
      return n;
    };
    for(let i=0;i<6&&w.arrivals<count;i++){
      g.foes.splice(3);g.spawnIn=0;w.update(g,STEP,spawn);
    }
    g.foes.splice(3);g.spawnIn=0;
    w.update(g,STEP,spawn);assert.equal(w.arrivals,count);
    g.foes=[];w.phase=3;w.left=.2;w.update(g,STEP,spawn);
    near(w.lull,seconds);w.update(g,STEP,spawn);assert.equal(w.phase,4);
    w.left=0;w.update(g,STEP,spawn);assert.equal(w.phase,0);
    near(w.lull,seconds-2*STEP);
  }
});
test('a pack cannot refill its last pair or keep calling reinforcements indefinitely',()=>{
  const g=room(1),w=g.waves;
  w.campIn=0;g.spawnIn=0;
  w.update(g,STEP,spawn);
  const count=w.arrivals;
  g.foes.length=2;g.spawnIn=0;w.update(g,STEP,spawn);
  assert.equal(w.arrivals,count);assert.equal(g.foes.length,2);
  g.foes=[];w.update(g,STEP,spawn);assert.ok(w.lull>=2.5);
  w.reset();w.phase=1;w.left=27;g.spawnIn=0;
  for(let i=0;i<8;i++){
    g.foes.splice(3);g.spawnIn=0;w.update(g,STEP,spawn);
  }
  assert.equal(w.arrivals,Math.ceil(g.difficulty.cap*2.25));
  const seq=g.seq;w.left=0;w.update(g,STEP,spawn);
  assert.equal(g.seq,seq);assert.equal(w.phase,2);
  w.reset();w.phase=1;w.left=27;g.spawnIn=0;
  w.engaged=true;w.arrivals=3;w.packAge=16;
  w.update(g,STEP,spawn);assert.equal(g.seq,seq);assert.equal(w.breakOff,0);
  w.packAge=22;w.update(g,STEP,spawn);assert.ok(w.breakOff>0);
});
test('level and role determine HP, XP and damage, independent of gear and temporary player buffs',()=>{
  const g=room(40);
  for(let k=0;k<5;k++){
    const before=enemyProfile(g,k);g.run.stats.power+=500;g.run.stats.armor+=1000;
    assert.deepEqual(enemyProfile(g,k),before);
    assert.equal(before.xp,Math.round(rewardUnit(40)*WEIGHTS[k]));
    assert.equal(killXP(40,k),before.xp);
  }
  const a=new SealTrial(2),b=new SealTrial(2,{gear:Array(6).fill(3)});
  assert.deepEqual(enemyProfile(a,4),enemyProfile(b,4));
});
test('an archer cannot open through cover, retarget after committing or fire outside the camera',()=>{
  const g=room(),e=spawn(g,302,0,3,true);
  const stone={x:115,y:0,r:23,solid:true};
  g.land.near=()=>[stone];
  assert.equal(openAttack(g,e,302),null);
  stone.dead=true;g.cam.halfW=240;assert.equal(openAttack(g,e,302),null);
  g.cam.halfW=610;
  const m=openAttack(g,e,302);assert.ok(m&&m.wind>.8);
  prepareMask(g,e,m);const a=m.a;
  g.p.y=160;e.timer=.2;advanceThreat(g,e,STEP);
  near(e.a,a);near(m.a,a);
  g.cam.halfW=175;advanceThreat(g,e,STEP);
  assert.equal(e.move,null);assert.equal(e.state,'recover');assert.equal(g.stats.hurt,0);
});
test('a travelling shaft sweeps the whole previous segment and stops at newly restored scenery',()=>{
  for(const cover of [true,false]){
    const g=room(),e=spawn(g,300,0,3,true),m=openAttack(g,e,300);
    prepareMask(g,e,m);e.state='rush';e.timer=0;m.tip=26;
    if(cover)g.land.near=()=>[{solid:true,r:24,x:100,y:0}];
    flight(g,e,m);assert.equal(g.stats.hurt,cover?0:1);
    if(cover)near(m.tip,172);
    assert.equal(e.move,null);assert.equal(e.state,'recover');
  }
});
test('attack slots reject double bows, overlapping heavy attacks and lanes with no safe foothold',()=>{
  const g=room(),e=spawn(g,180,0,3,true),other=spawn(g,-200,0,3,true);
  const m=openAttack(g,e,180);prepareMask(g,e,m);
  assert.equal(reserve(g,other,{...m},contains),false);
  const shield=spawn(g,100,0,4,true);
  const disc={kind:'quake',line:false,x:0,y:0,radius:231,wind:.72};
  assert.equal(reserve(g,shield,disc,contains),false);
  const lane={...m,kind:'shield',radius:35};
  assert.equal(reserve(g,shield,lane,contains),false);
  e.timer-=.32;
  assert.ok(reserve(g,shield,lane,contains));
  g.land.near=()=>[{solid:true,r:70,x:0,y:0}];
  assert.equal(reserve(g,shield,lane,contains),false);
  e.elite=other.elite=true;g.land.near=()=>[];
  assert.equal(reserve(g,other,lane,contains),false);
  g.rule={level:30};g.tier=1;assert.equal(reserve(g,shield,lane,contains),false);
});
test('a shield protects the front 110 degrees, exposes its flank and opens on a heavy edge hit',()=>{
  const g=room(),e=spawn(g,90,0,4,true);
  assert.ok(canBlock(e));assert.ok(covered(e,54*PI/180));assert.ok(!covered(e,56*PI/180));
  const base=g.run.stats.power*BY_ID.cut.damage*.9/100;
  near(strike(g,e),base*.30);near(strike(g,e,BY_ID.cut,PI/2),base);
  g.p.weapon=SWORDS[1];strike(g,e,BY_ID.break,.64);
  assert.ok(!canBlock(e)&&e.open>1&&e.state==='recover');
  assert.equal(e.move,null);
  const h=room(),f=spawn(h,100,0,4,true);
  f.a=0;near(strike(h,f),base);
});
test('a committed bow can be interrupted by a heavy blow only; same enemy cannot be stun locked',()=>{
  for(const cut of [BY_ID.cut,BY_ID.break]){
    const g=room(),e=spawn(g,98,0,3,true);
    const m=openAttack(g,e,98);prepareMask(g,e,m);strike(g,e,cut);
    if(cut===BY_ID.cut){assert.equal(e.move,m);assert.equal(e.stun,0)}
    else{
      assert.equal(e.move,null);assert.ok(e.poiseUntil>g.time+2);
      prepareMask(g,e,m);strike(g,e,cut);assert.equal(e.move,m);
    }
  }
});
test('auto favours an exposed nearby target, explicit aim and planted sword identities remain reliable',()=>{
  const g=room();spawn(g,88,0,4,true);spawn(g,0,97,0,true);spawn(g,-336,0,3,true);
  near(g.aim(control({auto:true})),PI/2);near(g.aim(control({aim:-2})), -2);
  for(const [i,id] of ['cut','fall','cross'].entries()){
    g.p.weapon=SWORDS[i];
    assert.equal(chooseCut(g.p,[],0,control({auto:true})).id,id);
    assert.equal(chooseCut(g.p,[],0,control({auto:false})).id,id);
  }
});
test('combat equivalence never doubles a grant, produces two drops, or heals twice on a large kill',()=>{
  const g=room(60),k=new FieldKit();k.attach(g);
  g.p.hp=1;g.run.stats.power=90000;
  const e=spawn(g,86,0,2,true);e.credit=900;
  strike(g,e);assert.equal(g.p.hp,13);assert.equal(g.run.xp,e.xp);
  assert.equal(k.kill(g,e,()=>0),undefined);
  const out=collection();
  assert.equal(fieldKill(out,4,1,()=>.022,1),null);
  assert.ok(fieldKill(out,4,0,()=>.022,30));
  assert.equal(out.fieldDrops,1);assert.equal(fieldKill(out,2,44,()=>0,500),null);
  assert.ok(fieldKill(out,2,136,()=>.99,500).pity);
  const x=spawn(g,89,0,0,true);x.withdraw=.1;const xp=g.run.xp;
  g.waves.lull=3.5;
  strike(g,x);assert.equal(g.run.xp,xp+x.xp);assert.equal(g.p.hp,13);
  assert.equal(g.waves.lull,3.5);assert.equal(x.looted,true);
});
test('sword swap reports only the equipment contribution on its actual commit tick',()=>{
  const gear=[0,0,0,0,0,1],g=new SealTrial(1,{gear});
  assert.match(switchLabel(g.steel,SWORDS[1],gear),/6 → 5.*−7$/);
  g.step(control({click:true}));g.step(control({sword:1}));
  assert.equal(g.swapNotice,undefined);assert.equal(g.p.weapon.id,'plain');
  for(let i=0;i<110&&g.p.weapon.id==='plain';i++)g.step();
  assert.match(g.swapNotice.text,/落日.*−7$/);assert.deepEqual(g.gear,gear);
  g.step(control({sword:3}));assert.match(g.swapNotice.text,/5 → 6.*\+7$/);
});
test('the twelve style cells are unique; appearances cannot unlock gear or alter the three blade profiles',()=>{
  const cells=new Set();
  for(const style of [1,2]){
    for(let i=0;i<6;i++){
      const {x,y}=slotRect(i,style);cells.add(y*4+x);
    }
    for(const sword of SWORDS)assert.equal(bladeLook(sword,style),sword);
  }
  assert.equal(cells.size,12);
  const g=room(),k=new FieldKit();k.attach(g);const stats={...g.run.stats};
  assert.equal(canWear(k.book,1),false);assert.equal(k.decorate,undefined);
  settle(k.book,0,()=>0);
  assert.equal(k.fitted,false);assert.deepEqual(g.run.stats,stats);
  k.equip(g,k.book.best);k.lastTier=1;
  const copy=snapshot(g);copy.kit.style=2; // retained only by 0.9.0 and older
  const restored=restore(copy);
  assert.deepEqual(restored.p.parts,k.gear.map(q=>q<0?0:1));assert.equal(restored.travel.lastTier,1);
  assert.deepEqual(restored.run.stats,g.run.stats);assert.deepEqual(restored.travel.gear,k.gear);
  assert.equal(snapshot(restored).kit.style,undefined);
  delete copy.kit.style;delete copy.kit.lastTier;
  assert.deepEqual(restore(copy).p.parts,restored.p.parts);
  copy.kit.style=8;assert.throws(()=>validate(copy));
  delete copy.kit.style;copy.kit.lastTier=-1;assert.throws(()=>validate(copy));
});
test('each equipped piece supplies its own art, independent of older wardrobe choices',()=>{
  const g=room(1),k=new FieldKit();k.attach(g);
  fieldKill(k.book,0,0,()=>0);k.equip(g,k.book.best);
  assert.deepEqual(g.p.parts,[1,0,0,0,0,0]);
  const io=snapshot(g);io.kit.style=2;assert.throws(()=>validate(io));
  const draws=[0,.99,.21];fieldKill(k.book,0,46,()=>draws.shift()??0);
  k.equip(g,k.book.best);assert.deepEqual(g.p.parts,[1,2,0,0,0,0]);
  assert.deepEqual(restore(snapshot(g)).p.parts,g.p.parts);
});

function arena(d){
  const g=new SealTrial(d),w=g.waves;
  w.spawned=true;w.guards=0;
  w.spawn(g,spawn,2,Math.PI,114);
  const b=w.boss;g.time=4;b.timer=0;b.state='chase';b.a=0;
  return {g,w,b};
}
test('all seal guards appear once; the next stage cannot heal or reset a roll',()=>{
  for(let d=0;d<=2;d++){
    const g=new SealTrial(d),w=g.waves;
    g.time=.5;w.update(g,STEP,spawn);
    assert.deepEqual(g.foes.map(e=>e.kind),order[d]);
    g.p.hp-=19;g.p.rollCD=.43;
    for(const e of g.foes){e.dead=true;w.killed(g,e)}
    const hp=g.p.hp;
    g.time=w.readyAt-.001;w.update(g,STEP,spawn);assert.equal(w.boss,null);
    g.time+=.002;w.update(g,STEP,spawn);
    assert.ok(w.boss?.boss);assert.equal(w.guards,0);
    assert.equal(g.p.hp,hp);near(g.p.rollCD,.43);
    assert.equal(g.foes.filter(e=>!e.dead).length,1);
  }
});
test('first seal at level 12 uses both specials; branch swipes and leaves are tier-specific',()=>{
  for(const d of [0,1,2]){
    const {g,w,b}=arena(d),combo=[];
    for(let i=0;i<4;i++){
      assert.ok(w.direct(g,b,114));combo.push(b.move.kind);
      b.move=null;b.restUntil=0;g.time+=3;
    }
    assert.deepEqual(new Set(combo),new Set(['quake','charge']));
    b.hp=.6*b.maxHp;w.update(g,STEP,spawn);
    assert.equal(w.phaseTwo,d!==0);g.time+=2;
    assert.ok(w.direct(g,b,114));
    assert.equal(b.move.kind,d?'sweep':'quake');
    b.move=null;
    tickHazards(g);assert.equal(!!g.mark,d===2);
  }
});
test('the mountain only changes phase between attacks; late charges near the rim have a visible fallback',()=>{
  const {g,w,b}=arena(2);w.direct(g,b,114);const m=b.move;
  b.hp=.23*b.maxHp;w.update(g,STEP,spawn);assert.equal(w.phaseTwo,false);
  assert.equal(m,b.move);b.move=null;w.update(g,STEP,spawn);assert.ok(w.phaseTwo);
  g.time+=1;assert.ok(w.direct(g,b,114));assert.ok(b.move.split);
  b.move=null;g.time+=2;b.x=g.ring-48;b.y=0;g.p.x=g.ring-28;
  g.followArena(true); // Both actors were teleported to the rim.
  assert.ok(w.direct(g,b,20));assert.equal(b.move.kind,'sweep');
});
test('a split quake waits 550 ms, resolves three bounded collisions and cannot hurt the same target twice',()=>{
  for(const struck of [false,true]){
    const {g,w,b}=arena(2);
    const m={a:0,x:b.x,y:0,split:true,struck};
    w.impact(g,b,m);
    assert.equal(g.crack.arms.length,3);
    for(const arm of g.crack.arms)assert.ok(hypot(arm.x+arm.cos*arm.length,arm.y+arm.sin*arm.length)<=g.ring);
    g.time+=.549;tickHazards(g);assert.equal(g.stats.hurt,0);
    g.time+=.002;tickHazards(g);assert.equal(g.crack,null);
    assert.equal(g.stats.hurt,struck?0:1);
  }
});
test('the two falling marks lock separate points and never outlive the boss',()=>{
  const {g,w,b}=arena(2);
  g.time=w.nextLeaf;tickHazards(g);const center=g.mark;
  g.p.y+=129;g.time=center.hit;tickHazards(g);assert.equal(g.stats.hurt,0);
  assert.equal(g.mark,null);g.time+=.27;tickHazards(g);
  near(g.mark.y,129);assert.equal(g.attacks.maple,2);
  g.crack={arms:[],hit:g.time+1};b.dead=true;w.killed(g,b);
  assert.equal(g.mark,null);assert.equal(g.crack,null);assert.ok(w.defeated);
  const book=collection();assert.equal(g.collect(book),null);
  for(let i=0;i<120;i++)g.step();
  assert.equal(g.status,'won');assert.equal(g.stats.hurt,0);
  assert.equal(g.collect(book,()=>0).length,2);
  g.collect(book,()=>.9999);assert.equal(book.total,1);
});
test('sweeping branch hits when the painted leading edge arrives, no earlier and no later',()=>{
  const {g,w,b}=arena(1);w.phaseTwo=true;
  w.direct(g,b,114);const m=b.move;assert.ok(m.branch);
  b.timer=0;advanceThreat(g,b,STEP);assert.equal(g.stats.hurt,0);
  b.timer=m.active*.75;advanceThreat(g,b,STEP);assert.equal(g.stats.hurt,0);
  b.timer=m.active*.47;advanceThreat(g,b,STEP);assert.equal(g.stats.hurt,1);
  g.p.immune=0;b.timer=0;advanceThreat(g,b,STEP);assert.equal(g.stats.hurt,1);
});
test('defeat never settles a prize and does not consume a field loadout',()=>{
  const book=collection();
  for(let d=0;d<3;d++){
    const g=new SealTrial(d),before=JSON.stringify(book);
    for(let i=0;i<120*80&&g.status==='fighting';i++)g.step();
    assert.equal(g.status,'lost');assert.ok(g.lastInjury);assert.equal(g.collect(book),null);
    assert.equal(JSON.stringify(book),before);
  }
});
test('practice-only heavy recovery completes on input release, can be rolled out of and never affects live outfits',()=>{
  for(const group of [1,2]){
    for(const cancel of [false,true]){
      const g=new Practice({kind:group===1?1:0,group,style:2,weapon:1});
      g.beginCut(BY_ID.break,Math.PI);
      const act=g.p.action;act.shield=group===1;act.t=act.dur*.92;
      g.step(control({fire:true,aim:Math.PI}));
      assert.ok(act.hold>0);
      if(cancel){g.step(control({evade:'roll'}));assert.equal(g.p.action.kind,'roll')}
      else{for(let i=0;i<16;i++)g.step();assert.equal(g.p.action,null)}
    }
  }
  const live=new SealTrial(1,{style:2});live.p.weapon=SWORDS[1];
  live.beginCut(BY_ID.break,0);assert.equal(live.p.action.sample,0);
});
test('practice samples are independent of costume; only the maple sample changes a shield-edge opening',()=>{
  for(const group of [0,1,2])for(const style of [0,1,2]){
    const g=new Practice({kind:1,group,style,weapon:1});
    const e=g.foes[0];strike(g,e,BY_ID.break,.68);
    near(e.open,group===2?1.34:1.14);
    assert.equal(g.collect(collection()),null);
  }
});

test('wild roll uses the spawning level and the original basis-point tables, never a player power multiplier',()=>{
  const g=room(30),k=new FieldKit();k.attach(g);
  const f=spawn(g,60,0,0,true);
  near(wildChance(0),.0015);near(wildChance(2),.02);
  const value=wildChance(0,f.credit,30),later=wildChance(0,f.credit,100);
  assert.ok(value<later);
  g.run=new Journey({history:Array.from({length:99},()=>[1,0])});
  f.dead=true;
  assert.equal(k.kill(g,f,()=>(value+later)/2),null);
  assert.equal(k.book.fieldDrops,0);
});

test('a lethal strike clears a wind-up or a moving attack and its pose in the same tick',()=>{
  for(const state of ['wind','rush'])for(const kind of ['charge','sweep','quake']){
    const {g,w,b}=arena(2);
    w.phaseTwo=kind==='sweep';w.step=kind==='quake'?1:0;
    assert.ok(w.direct(g,b,114));assert.equal(b.move.kind,kind);
    b.state=state;b.hp=.001;
    strike(g,b,BY_ID.break,Math.PI);
    assert.ok(b.dead);assert.equal(b.move,null);assert.equal(b.state,'fallen');
    assert.ok(w.defeated);assert.equal(g.crack,null);assert.equal(g.mark,null);
    for(let n=0;n<90;n++)g.step();
    assert.equal(g.status,'won');assert.equal(g.stats.hurt,0);
  }
});
