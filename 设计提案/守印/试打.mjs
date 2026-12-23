// Reproducible input policies, not human completion rates.
import {SealTrial} from './试炼.js';
import {NEUTRAL} from '../../src/game.js';
import {STEP} from '../../src/math.js';
import {contains} from '../../src/threats.js';
import alea from 'alea';
import {writeFileSync} from 'node:fs';
const profiles=['原地挥剑','看圈走位','闪避反击'];
const count=+(process.argv[2]||24),results=[];
const {hypot,cos,sin,atan2}=Math;
function controls(g,mode,state){
  const p=g.p,t=g.time;
  if(!mode)return {...NEUTRAL,auto:true};
  const m=g.mark;
  let a=0,moving=false,evade=null;
  if(m&&t>m.at+.24&&hypot(m.x-p.x,m.y-p.y)<m.r+27){
    if(state.at!==m.at){
      state.at=m.at;
      state.dir=hypot(p.x,p.y)>110?atan2(-p.y,-p.x):t*2.31;
    }
    moving=true;a=state.dir;
  }
  if(mode===2){
    const e=g.foes.find(e=>e.state==='wind'&&e.timer<.19&&e.timer>.07&&e.move&&contains(e.move,p.x,p.y));
    if(e&&!p.dodgeBuffer&&!p.rollCD){
      evade='roll';moving=true;a=e.move.line?e.move.a+1.571:atan2(p.y-e.y,p.x-e.x);
    }else if(moving&&t>m.at+.4&&!p.dashCD)evade='dash';
    else if(!moving&&g.waves.boss&&!g.waves.defeated){
      const b=g.waves.boss;
      if(hypot(b.x-p.x,b.y-p.y)>116){a=atan2(b.y-p.y,b.x-p.x);moving=true}
    }
  }
  return {...NEUTRAL,auto:true,evade,mx:moving?cos(a):0,my:moving?sin(a):0};
}
for(let d=0;d<3;d++)for(let mode=0;mode<profiles.length;mode++){
  const records=[];
  for(let i=0;i<count;i++){
    const rng=alea('seal-test',d,i);Math.random=rng;
    const g=new SealTrial(d);const s={};
    let input=NEUTRAL,peak=0;
    for(let n=0;n<75/STEP&&g.status==='fighting';n++){
      if(n%10===0)input=controls(g,mode,s);
      g.step(input);input.evade=null;
      peak=Math.max(peak,g.foes.filter(e=>!e.dead).length);
    }
    records.push({won:+(g.status==='won'),time:g.time,hurt:g.stats.hurt,hp:g.p.hp,miss:g.missed,kills:g.stats.killed,peak,downs:g.stats.downs});
  }
  const mean=k=>+(records.reduce((v,r)=>v+r[k],0)/count).toFixed(2);
  const row={d,policy:profiles[mode],count,wins:records.filter(r=>r.won).length,unresolved:records.filter(r=>!r.won&&!r.downs).length,
    time:mean('time'),hp:mean('hp'),hurt:mean('hurt'),miss:mean('miss'),kills:mean('kills'),peak:Math.max(...records.map(r=>r.peak))};
  console.log(JSON.stringify(row));results.push(row);
}
if(count>=12)writeFileSync(new URL('../守印试打.json',import.meta.url),JSON.stringify(results,null,2)+'\n');
