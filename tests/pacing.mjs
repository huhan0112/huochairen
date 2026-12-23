// Simulated time excludes player deliberation, paused frames and drawing.
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {RANKS} from '../src/growth.js';
import {STEP,WIDE_ZOOM} from '../src/math.js';
import {reader} from './footing.mjs';
import assert from 'node:assert/strict';
// Being able to inspect the running checkpoints is useful for a full
// 22-hour journey. No fast-forward of the simulation timestep is used.
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {snapshot} from '../src/archive.js';
const scenario=process.argv[2]||'balanced';
const duration=+(process.argv[3]||7200);
const seed=process.argv[4]||'Tea';
// Optional ordinary v3 backups for trying these three milestones. Capture
// after taking the normal pick, without changing the simulation or its RNG.
const saves=process.argv[6];
if(saves)mkdirSync(saves,{recursive:true});
Math.random=alea('journey-'+scenario+seed);
const g=new Game({seed});
g.cam.halfW=577/WIDE_ZOOM;g.cam.halfH=438/WIDE_ZOOM;
const levels={},peak={enemies:0,lights:0,particles:0,blocks:0,numbers:0,edits:0,saveBytes:0};
const report=()=>({scenario,seed,simulatedSeconds:g.time,best,reached,levels,stats:g.stats,peak,edits:g.land.edits.size,
  critical:g.feedback.criticalHits,enhanced:g.feedback.enhanced,portraits:g.feedback.portraits});
let best=1,reached=false;
const reflex={};
for(let i=0;i<duration*120;i++){
  const t=i*STEP,dir=.27*t+Math.sin(t/9)*1.9;
  const skilled=scenario==='evade';
  const move=scenario!=='still';
  let dodge=move?(i%673===0?'dash':i%419===0?'roll':null):null;
  if(skilled){
    const danger=g.foes.find(e=>!e.dead&&e.state==='wind'&&e.timer<.12&&Math.hypot(e.x-g.p.x,e.y-g.p.y)<170);
    dodge=danger&&g.p.immune<=0&&g.p.dodgeBuffer<=0?(g.p.rollCD<=0?'roll':'dash'):null;
  }
  const keys=scenario==='reader'?reader(g,t,dir,STEP,reflex):{
    auto:true,mx:move?Math.cos(dir):0,my:move?Math.sin(dir):0,evade:dodge};
  g.tick(STEP,{...NEUTRAL,...keys});
  if(g.run.choices){
    const n=g.run.level;
    const rate=scenario==='speed'?[.5,1,20,.8,.6]:[.86,1.12,1.07,.97,.91];
    const values=g.run.choices.map(([k,r])=>RANKS[r].mult*rate[k]);
    g.take(values.indexOf(Math.max(...values)));
    if(n>best){
      best=n;
      levels[n]={time:+t.toFixed(2),killed:g.stats.killed,hurt:g.stats.hurt,hp:Math.round(g.p.hp),...g.run.stats};
      peak.saveBytes=Math.max(peak.saveBytes,JSON.stringify(snapshot(g)).length);
      if(saves&&[10,30,40,60,80,90,99,100].includes(n)){
        writeFileSync(join(saves,'Inkbound-'+n+'.json'),JSON.stringify(snapshot(g)),{flag:'wx'});
      }
      if(n%10===0)console.error(seed,n,Math.round(t),g.stats.killed,g.stats.downs);
      if(process.argv[5])writeFileSync(process.argv[5],JSON.stringify(report(),null,2));
    }
  }
  if(i%24===0){
    for(const [k,v] of Object.entries({enemies:g.foes.length,lights:g.lights.length,particles:g.fx.particles.length,blocks:g.land.chunks.size,numbers:g.feedback.numbers.length,edits:g.land.edits.size}))peak[k]=Math.max(peak[k],v);
    assert.ok(g.feedback.numbers.length<=24);
    assert.ok(g.foes.length<=g.difficulty.cap&&g.lights.length<=46&&g.fx.particles.length<=510&&g.land.chunks.size<=30);
    assert.ok(g.p.silk.flat().every(Number.isFinite)&&g.p.pose.blade.tip.every(Number.isFinite));
  }
  if(g.run.level===100&&t>levels[100].time+12){reached=true;break}
}
const data=JSON.stringify(report(),null,2);
if(process.argv[5])writeFileSync(process.argv[5],data);
else console.log(data);
