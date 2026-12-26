import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,NEUTRAL} from '../src/game.js';
import {SWORDS} from '../src/weapons.js';
import {Journey} from '../src/growth.js';
import {characterData,profileLayout,inside} from '../src/character-stats.js';
import {portraitPose,portraitPoint,portraitRise} from '../src/portrait-rig.js';
import {eachAttachment,SLOTS,equipped} from '../src/outfit.js';
import {hypot,sub,STEP} from '../src/math.js';
import {snapshot,restore} from '../src/archive.js';
const dist=(x,y)=>hypot(...sub(x,y));
const close=(a,b,epsilon=.001)=>assert.ok(Math.abs(a-b)<epsilon,[a,b].join(' vs '));

test('profile reports current HP, actual weapon, post-cap attack and armor without changing the save',()=>{
  const g=new Game({quiet:true});
  g.run=new Journey({history:[...Array.from({length:13},()=>[3,3]),[3,0],[0,1],[1,2],[4,1],[2,3]]});
  g.p.weapon=SWORDS[1];g.p.maxHP=g.run.stats.life;g.p.hp=70.25;
  const save=snapshot(g),data=characterData(g);
  assert.equal(data.level,18+1);assert.equal(data.fraction,70.25/122.5);
  assert.deepEqual(data.stats.map(a=>a.value),['70.25 / 122.5','215.83','118%','100%','9']);
  assert.ok(data.stats[3].lines.includes('累计暴击率　125%'));
  assert.ok(data.stats[3].lines.includes('转化物攻　+95.83'));
  assert.equal(data.sword,'落日');assert.equal(data.gear[5].value,'落日');
  assert.equal(data.gear.filter(row=>row.value==='空位').length,5);
  assert.deepEqual(characterData(restore(save)),data);
  assert.deepEqual({...snapshot(g),updated:0},{...save,updated:0});
});
test('profile hit boxes stay within the page and distinct across aspect ratios and pixel densities',()=>{
  for(let k=32;k<=354;k+=3){
    const l=profileLayout(k*9,900);
    const r=[...l.slots,...l.cells];
    assert.equal(r.length,12);
    for(const b of r){
      assert.ok(b.x>=-.01&&b.y>=-.01&&b.x+b.w<l.w+.01&&b.y+b.h<l.h+.01,k);
      for(const a of r)if(a!==b){
        const dx=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x);
        const dy=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
        assert.ok(Math.min(dx,dy)<.01,k+' '+JSON.stringify({a,b}));
        assert.ok(!inside(a,b.x+b.w/2,b.y+b.h/2));
      }
    }
    assert.ok(l.nameY+29*l.nameScale<l.deck);
  }
});
test('idle portraits keep feet planted, linked heavy grips and two independent sabres inside the frame',()=>{
  for(const narrow of [false,true])for(const w of SWORDS){
    let last=null,high=999,low=0;
    for(let i=0;i<1740;i++){
      const q=portraitPose(i*STEP,w,false,narrow);
      const [x,y]=portraitPoint(q.blade.tip);
      const right=portraitPoint(q.R[2]),left=portraitPoint(q.L[2]);
      close(left[0],705);close(left[1],642);close(right[0],898);close(right[1],637);
      assert.equal(q.right[2],q.blade.hand);
      close(dist(q.blade.guard,q.blade.tip),w.length*q.scale);
      close(dist(q.blade.guard,q.blade.pommel),w.grip*q.scale);
      for(const arm of [q.left,q.right]){
        close(dist(arm[0],arm[1]),91);close(dist(arm[1],arm[2]),84);
      }
      assert.ok(x<1140&&x>950);
      assert.equal(q.twoHanded,!!w.twoHanded);
      if(w.twoHanded){
        const second=q.left[2];
        close(dist(q.blade.hand,second),w.gripGap*q.scale);
        close(dist(q.blade.pommel,second)+dist(second,q.blade.guard),w.grip*q.scale);
      }
      assert.equal(!!q.offBlade,!!w.dual);
      if(w.dual){
        assert.equal(q.offBlade.hand,q.left[2]);
        close(dist(q.offBlade.guard,q.offBlade.tip),w.length*q.scale);
        const [ox,oy]=portraitPoint(q.offBlade.tip);
        assert.ok(ox>530&&ox<700&&oy>500-portraitRise&&oy<645);
      }
      high=Math.min(high,y);low=Math.max(low,y);
      if(last){
        assert.ok(dist(last.right[1],q.right[1])<3.1);
        assert.ok(dist(last.blade.tip,q.blade.tip)<13);
      }
      last=q;
    }
    assert.ok(high>530-portraitRise&&low-high>1&&low-high<35&&low<645,JSON.stringify({high,low}));
    assert.deepEqual(portraitPose(5,w,true,narrow),portraitPose(13,w,true,narrow));
  }
});
test('equipment attachment pairs resolve on both rigs during running, evasion and idle',()=>{
  const g=new Game({quiet:true}),p=g.p;
  p.outfit=Object.fromEntries(SLOTS.slice(0,5).map(slot=>[slot.key,{draw(){}}]));
  function inspect(q){
    const parts=[];
    eachAttachment(p,q,(item,a,b,i,slot)=>{
      parts.push(slot.key);assert.ok([...a,...b].every(Number.isFinite)&&dist(a,b)>0);
      if(slot.key==='arms')assert.equal(b,i?q.right[2]:q.left[2]);
      if(slot.key==='feet')assert.equal(b,i?q.R[2]:q.L[2]);
    });
    assert.deepEqual(parts,['head','body','arms','arms','feet','feet','charm']);
    assert.equal(equipped(p,SLOTS[5]),p.weapon);
    assert.equal(SLOTS[5].bones(q)[0][0],q.right[2]);
  }
  for(let i=0;i<360;i++){
    g.tick(STEP,{...NEUTRAL,mx:-1,aim:0,fire:true,evade:i===90?'roll':i===220?'dash':null});
    inspect(p.pose);
  }
  inspect(portraitPose(5.7,SWORDS[0]));
  assert.ok(g.stats.rolls&&g.stats.dashes);
});
