import {Game,NEUTRAL} from '../src/game.js';
import {STEP,TAU,sub,hypot,cos,sin} from '../src/math.js';
import {SWORDS} from '../src/weapons.js';
import assert from 'node:assert/strict';
import alea from 'alea';
Math.random=alea('blade');
const g=new Game({seed:'Blade',quiet:true});
g.land.stream=()=>{};g.land.tree.clear();g.land.animals=[];g.land.props=[];
const data=[];
for(const speed of [100,125,150,175,200,225,250]){
  for(let j=0;j<3;j++){
    const times=[],contacts=[],peaks=[],chain=[],bounds=[];
    const p=g.p;g.run.stats.speed=speed;
    const act=extra=>g.tick(STEP,{...NEUTRAL,...extra});
    for(let i=0;i<100;i++)act({sword:j,aim:0});
    const before=g.stats.strikes;
    let blade=0,head=0,hand=0;
    for(let i=0;i<1200;i++){
      const old=p.action,q=p.pose;
      act({aim:0,fire:true});
      const ac=p.action;
      if(ac!==old){
        chain.push(ac.cut.name);
        contacts.push(false);times.push(i);peaks.push(0);bounds.push(0)
      }
      const a=ac.t/ac.dur,d=hypot(...sub(q.blade.tip,p.pose.blade.tip));
      const u=chain.length-1;
      if(a>=ac.window[0]&&a<=ac.window[1]){
        const [x,y]=p.pose.blade.tipWind;
        bounds[u]++;
        if(x>105&&Math.abs(y/x)<.65)contacts[u]=true;
        peaks[u]=Math.max(x,peaks[u]);
      }
      blade=Math.max(blade,d);
      head=Math.max(head,hypot(...sub(p.pose.head,q.head)));
      hand=Math.max(hand,hypot(...sub(p.pose.right[2],q.right[2])));
      assert.ok(Math.abs(hypot(...sub(p.pose.blade.guard,p.pose.blade.tip))-p.weapon.length)<.001);
      assert.ok(hypot(...sub(p.pose.right[2],p.pose.blade.hand))<.001);
    }
    const misses=chain.filter((v,i)=>i!==chain.length-1&&!contacts[i]);
    const poses=bounds.slice(0,-1);
    data.push({speed,weapon:SWORDS[j].id,swings:g.stats.strikes-before,minActive:Math.min(...poses),maxHand:+hand.toFixed(1),maxHead:+head.toFixed(1),maxTip:+blade.toFixed(1),misses:misses.length,types:[...new Set(misses)].join(' ')});
  }
}
if(process.argv.includes('--json'))console.log(JSON.stringify(data,null,2));
else console.table(data);
assert.ok(data.every(d=>!d.misses&&d.minActive>=6));
