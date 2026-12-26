import {test} from 'node:test';
import assert from 'node:assert/strict';
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {STEP,HERO_SCALE,TAU,PI,cos,sin,sub,hypot,wrap,frac} from '../src/math.js';
import {SWORDS,FORMS,BY_ID} from '../src/weapons.js';
import {chooseCut,passBounds} from '../src/technique.js';
import {spawn} from '../src/spirits.js';
import {need} from '../src/growth.js';
Math.random=alea('ink-sword');
const speeds=[100,166,250];
const near=(a,b,e=.001)=>assert.ok(Math.abs(a-b)<=e,a+' vs '+b);
const distance=(a,b)=>hypot(...sub(a,b));
function arena(w=SWORDS[0],s=100,sound){
  const g=new Game({quiet:true,seed:'Jade',sound});
  g.land.stream=()=>{};g.land.tree.clear();g.land.animals=[];g.land.props=[];
  g.p.weapon=w;g.run.stats.speed=s;g.run.stats.crit=0;
  return g;
}
function target(g,a,r,hp=100,kind=0){
  const e=spawn(g,g.p.x+r*cos(a),g.p.y+r*sin(a),kind,true);
  e.r=7;e.maxHp=e.hp=hp;
  return e;
}
const cmd=o=>({...NEUTRAL,...o});
const play=(g,n,input=NEUTRAL)=>{for(let i=0;i<n;i++)g.tick(STEP,input)};
function complete(g,input=NEUTRAL){
  const ac=g.p.action;
  let i=0;
  while(g.p.action===ac&&i++<160)g.tick(STEP,input);
  assert.ok(i<160);
}
test('12 distinct key sets, monotonic time, valid chain, pass and weapon bounds',()=>{
  assert.equal(new Set(FORMS.map(c=>c.id)).size,12);
  assert.equal(new Set(FORMS.map(c=>JSON.stringify(c.keys))).size,12);
  for(const c of FORMS){
    const [a,b]=c.active;
    assert.ok(a>0&&b>a&&c.chain>b&&c.chain<=1&&c.dur>0);
    assert.equal(c.keys[0][0],0);assert.equal(c.keys.at(-1)[0],1);
    assert.ok(c.keys.every((k,i)=>k.every(Number.isFinite)&&k.length===c.keys[0].length&&(!i||k[0]>c.keys[i-1][0])));
    if(c.twin)assert.ok(a<c.twin[0]&&c.twin[0]<c.twin[1]&&c.twin[1]<b);
  }
  for(const w of SWORDS)assert.ok(w.length>50&&w.grip>=16&&w.art&&w.power>0&&w.speed>0);
});
test('1728 strikes: all forms, 16 directions, three blades and three rates. Only the spin hits the rear mark',()=>{
  let n=0;
  for(const speed of speeds)for(const w of SWORDS)for(let i=0;i<16;i++)for(const c of FORMS){
    const a=i*TAU/16,g=arena(w,speed);
    const fore=target(g,a,104),rear=target(g,a,-120),far=target(g,a,420);
    g.beginCut(c,a);complete(g);
    near(100-fore.hp,.90*w.power*c.damage*(c.twin?2:1));
    near(100-rear.hp,c.turn?.90*w.power*c.damage:0);near(far.hp,100);
    assert.equal(g.stats.hits,c.twin||c.turn?2:1);n++;
  }
  assert.equal(n,1728);
});
test('1296 moving starts, including a full reversal and lateral run. No extra hit behind the shoulder',()=>{
  let n=0;
  for(const speed of speeds)for(const w of SWORDS)for(let i=0;i<48;i++)for(const run of [-1,1,0]){
    const a=i*TAU/48,d=a+(run===-1?PI:run===1?0:PI/2),g=arena(w,speed);
    const motion=cmd({mx:cos(d),my:sin(d)});
    play(g,50,motion);
    const fore=target(g,a,84),rear=target(g,a,-120);
    g.startAttack(a,motion);const c=g.p.action.cut;
    assert.equal(c.id,run===-1?'retreat':run===0?'skim':'cut');
    complete(g,motion);
    near(100-fore.hp,.90*w.power*c.damage);near(100-rear.hp,0);n++;
  }
  assert.equal(n,1296);
});
test('retreat and strafe hold their line. The pelvis, feet, head and wrist stay on one skeleton',()=>{
  for(const speed of speeds)for(const w of SWORDS)for(const move of [{mx:-1},{my:1},{my:-1}]){
    const g=arena(w,speed),p=g.p;play(g,90,cmd(move));
    const ctrl=cmd({...move,fire:true,aim:0});
    let feet=[null,null],locked=0;
    for(let i=0;i<660;i++){
      const x=p.x,y=p.y,prev=p.pose.c;
      g.tick(STEP,ctrl);const q=p.pose,c=q.c;
      if(move.mx){assert.ok(p.x<x);near(p.y,y)}else{assert.ok((p.y-y)*move.my>0);near(p.x,x)}
      assert.ok(Math.abs(wrap(c.feet-c.hip))<1.051&&Math.abs(wrap(c.chest-c.hip))<1.261);
      assert.ok(Math.abs(wrap(c.hip-prev.hip))<.48);
      assert.ok(q.blade.tip[2]>2.29&&q.blade.tipWind[2]>=.8);
      near(distance(q.blade.hand,q.right[2]),0);near(distance(q.blade.tip,q.blade.guard),w.length);
      for(const arr of [q.L,q.R,q.left,q.right])assert.ok(arr.flat().every(Number.isFinite));
      for(let j=0;j<2;j++){
        const pt=(j?q.R:q.L)[2];
        if(frac(p.phase+(j?0:.5))<.32&&p.run>.94){
          const now=[p.x+pt[0]*HERO_SCALE,p.y+pt[1]*HERO_SCALE],foot=feet[j];
          if(foot){near(Math.hypot(now[0]-foot[0],now[1]-foot[1]),0,.18);locked++}
          feet[j]=now;
        }else feet[j]=null;
      }
    }
    assert.ok(locked>90);
  }
});
test('双飞 uses two live hit sets. The separating turn is harmless and one kill pays once',()=>{
  for(const speed of speeds)for(const w of SWORDS){
    const cues=[],g=arena(w,speed,k=>cues.push(k)),p=g.p;
    g.run.stats.crit=100;
    const survivor=target(g,0,105),victim=target(g,.023,111,.2);
    const c=BY_ID.cross;
    g.beginCut(c,0);const ac=p.action,passes=[],trails=new Set();
    let counter=0,rest=0;
    while(p.action&&counter++<160){
      const prev=survivor.hp;
      g.tick(STEP);
      const t=ac.t/ac.dur;
      if(survivor.hp<prev)passes.push(ac.pass);
      if(ac.trail)trails.add(ac.trail);
      if(t>c.twin[0]&&t<c.twin[1]){rest++;assert.equal(survivor.hp,prev)}
    }
    assert.ok(rest>0);assert.deepEqual(passes,[0,1]);assert.equal(trails.size,2);
    assert.ok([...trails][1].first&&[...trails][1].notch);
    near(100-survivor.hp,2*w.power*.90*1.65*c.damage);
    assert.equal(cues.filter(k=>k==='swish').length,2);
    assert.ok(victim.dead);assert.equal(g.stats.killed,1);assert.equal(g.run.xp,victim.xp);
    assert.equal(g.stats.hits,3);assert.equal(g.feedback.criticalHits,3);
    assert.equal(g.stats.strikes,1);
  }
});
test('a roll cancelling 双飞 suppresses pass two, while a queued weapon swap waits for both passes',()=>{
  for(const cancel of [true,false]){
    const g=arena(),e=target(g,0,98),c=BY_ID.cross;
    g.beginCut(c,0);
    while(g.p.action.t/g.p.action.dur<.42)g.tick(STEP);
    assert.equal(g.stats.hits,1);
    g.tick(STEP,cmd(cancel?{evade:'roll',my:1}:{sword:1}));
    assert.equal(g.p.weapon,SWORDS[0]);
    if(cancel)assert.equal(g.p.action.kind,'roll');
    play(g,85);
    near(100-e.hp,.90*c.damage*(cancel?1:2));assert.equal(g.stats.hits,cancel?1:2);
    assert.equal(g.p.weapon,SWORDS[cancel?0:1]);
  }
});
test('an upgrade triggered on pass one freezes sword, trails and queues until the choice is made',()=>{
  const g=arena(),c=BY_ID.cross;
  g.run.xp=need(1)-target(g,0,110,.1).xp;const e=target(g,.03,99);
  g.beginCut(c,0);
  for(let i=0;!g.run.choices&&i<90;i++)g.tick(STEP);
  assert.ok(g.run.choices);const ac=g.p.action;
  const before=[g.time,g.p.clock,ac.pass,ac.t,ac.trail.age,e.hp,g.stats.hits];
  play(g,360,cmd({fire:true,evade:'dash',sword:2}));
  assert.deepEqual([g.time,g.p.clock,ac.pass,ac.t,ac.trail.age,e.hp,g.stats.hits],before);
  assert.equal(ac.pass,0);g.take(0);complete(g);
  assert.equal(ac.pass,1);assert.equal(g.stats.killed,1);assert.equal(g.stats.hits,3);
});

test('破岳 seats the second hand on the real grip, grazes the ground once, and creates no splash damage',()=>{
  for(const w of SWORDS)for(const s of speeds)for(const mx of [0,-1,1]){
    const g=arena(w,s),p=g.p,ctrl=cmd({mx,aim:0});
    play(g,80,ctrl);
    const cues=[],base=g.fx.landing.bind(g.fx);
    g.fx.landing=(...args)=>{cues.push(args);return base(...args)};
    g.beginCut(BY_ID.break,0);const ac=p.action;
    let low=999,ticks=0,gripped=0;
    while(p.action&&ticks++<150){
      g.tick(STEP,ctrl);
      const t=ac.t/ac.dur,q=p.pose,b=q.blade;
      if(t>=.245&&t<=.66){
        if(w.dual){
          assert.equal(q.offBlade.hand,q.left[2]);assert.equal(q.edge,b);
        }else{
          const error=distance(sub(b.hand,q.left[2]),b.dir.map(v=>v*(w.gripGap??Math.min(8.7,w.grip-8))));
          assert.ok(error<.002,w.id+' '+s+' '+t+' '+error);
        }
        gripped++;
      }
      low=Math.min(low,b.tip[2]);
    }
    assert.ok(gripped>7&&low>=2.29&&low<3.1);
    assert.equal(cues.length,1);assert.equal(g.stats.hits,0);assert.equal(g.run.xp,0);
  }
});
test('cancel a heavy swing on contact and follow an evade with the corresponding special',()=>{
  for(const kind of ['roll','dash']){
    const g=arena(),p=g.p;
    target(g,0,117);
    g.beginCut(BY_ID.break,0);
    for(let i=0;i<100&&!p.freeze;i++)g.tick(STEP);
    assert.ok(p.freeze>0);
    g.tick(STEP,cmd({evade:kind,mx:-1,aim:0}));
    assert.equal(p.action.kind,kind);assert.equal(p.freeze,0);
    if(kind==='roll')assert.equal(p.pose.c.grip,0);
    complete(g,cmd({fire:true,aim:0}));
    assert.equal(p.action.cut.id,kind);
    assert.equal(p.special,0);
    complete(g,cmd({fire:true,aim:0}));
    assert.ok(!['roll','dash'].includes(p.action.cut.id));
  }
});
test('78-second pivot routes at base and maximum haste keep every chain connected and all active strokes in reach',()=>{
  for(const speed of [100,250]){
    const g=arena(SWORDS[0],speed),p=g.p;
    let last,ready=0,finished=0,swaps=0;
    for(let i=0;i<9360;i++){
      const angle=i<1500?PI:i<3200?i*.07:i<5000?PI*Math.floor(i/23):sin(i*.05)*PI;
      const weapon=p.weapon,sword=Math.floor(i/600)%3;
      g.tick(STEP,cmd({mx:cos(i*.01),my:sin(i*.01),fire:true,sword,aim:angle}));
      const q=p.pose,c=q.c,ac=p.action;
      assert.ok(Math.abs(wrap(c.arm-c.chest))<2.1);
      assert.ok(Math.abs(wrap(c.sword-c.arm))<2.1);
      if(ac!==last){
        if(last){assert.ok(ready,last.cut.name+' '+i+' '+speed);finished++}
        last=ac;ready=0;
      }
      // Allow exactly the frame spent switching, never a gap between strikes.
      if(!ac){
        assert.notEqual(p.weapon,weapon);assert.equal(p.weapon,SWORDS[sword]);swaps++;
        continue;
      }
      const t=ac.t/ac.dur,[a,b]=passBounds(ac.cut,ac.pass);
      if(t<a||t>b)continue;
      const [x,y]=q.edge.tipWind,r=x*cos(ac.dir)+y*sin(ac.dir);
      if(r>107&&Math.abs(y*cos(ac.dir)-x*sin(ac.dir))<.5*r)ready++;
    }
    assert.equal(swaps,15);assert.ok(finished>170);
  }
});
test('an idle opening, a retreat, a sidestep and a surround give distinct openers without consuming random values',()=>{
  const g=arena(),p=g.p;
  const enemies=[target(g,0,118),target(g,.23,110),target(g,PI,94)];
  const saved=Math.random;
  try{
    Math.random=()=>{throw Error('technique must not consume world RNG')};
    for(const [foes,input,id] of [[[],{},'cut'],[[],{mx:-1},'retreat'],[[],{my:1},'skim'],[enemies,{},'wheel']]){
      assert.equal(chooseCut(p,foes,0,cmd(input)).id,id);
    }
  }finally{Math.random=saved}
});
test('three styles have different rhythms; recent move pairs do not form a fixed loop',()=>{
  const all=new Set(),rates=[];
  for(const w of SWORDS)for(const mx of [0,-1,1]){
    const g=arena(w),p=g.p,ctrl=cmd({fire:true,mx,aim:0}),seq=[];
    let repetitions=0;
    for(let i=0;i<6800&&seq.length<75;i++){
      const before=p.action;
      g.tick(STEP,ctrl);
      if(before===p.action)continue;
      const id=p.action.cut.id;
      assert.ok(id!==seq.at(-1)&&id!==seq.at(-2));
      if(seq.slice(-9).some((s,j,l)=>j>0&&s===id&&l[j-1]===seq.at(-1)))repetitions++;
      seq.push(id);all.add(id);
    }
    assert.equal(seq.length,75);assert.ok(repetitions<8);
    assert.ok(new Set(seq).size>=7);
    if(!mx){
      const rate=(...k)=>seq.filter(id=>k.includes(id)).length;
      rates.push({speed:rate('cross','skim','thrust'),weight:rate('break','fall'),flow:rate('cut','return','rise')});
    }
  }
  assert.equal(all.size,10);
  for(const [i,key] of ['flow','weight','speed'].entries()){
    assert.ok(rates.every((r,j)=>j===i||rates[i][key]>r[key]));
  }
});
