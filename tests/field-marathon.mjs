// Stress the simulation and save path independently of painting.
// node --expose-gc tests/field-marathon.mjs 60
// Wide map, real spawning, continuous forward travel and a level-100 fixture.
// Only immunity is extended. Checkpoint copies never replace the running world.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {STEP,dist,toward} from '../src/math.js';
import {FieldKit} from '../src/field-kit.js';
import {Journey} from '../src/growth.js';
import {restore,snapshot} from '../src/archive.js';

const minutes=Number(process.argv[2]||60);
assert.ok(Number.isSafeInteger(minutes)&&minutes>0);
const fixture=JSON.parse(readFileSync(new URL('../examples/Inkbound-100.json',import.meta.url)));
const stat=x=>Math.round(x*1000)/1000;
Math.random=alea('long-walk');
const g=new Game({quiet:true,seed:'WinterSun',wide:true}),p=g.p;
g.run=new Journey(fixture.run);
assert.equal(g.run.level,100);
g.passage.stage=4;g.quiet=false;p.hp=p.maxHP=g.run.stats.life;p.immune=86400;
g.cam.halfW=1080;g.cam.halfH=789;
new FieldKit().attach(g);
let cmd={...NEUTRAL},peak=0,q=0,e=0,last=null,windows=[];
function roundTrip(){
  const start=performance.now();
  const snap=snapshot(g),data=JSON.stringify(snap);
  const saveMs=performance.now()-start;
  const copy=restore(JSON.parse(data));
  assert.equal(copy.stats.killed,g.stats.killed);
  assert.equal(copy.passage.pages.size,g.passage.pages.size);
  assert.equal(copy.travel.book.fieldDrops,g.travel.book.fieldDrops);
  assert.deepEqual(copy.p.cooldown,p.cooldown);
  assert.equal(copy.run.level,100);
  return {saveMs:stat(saveMs),bytes:Buffer.byteLength(data)};
}
for(let second=0;second<minutes*60;second++){
  const start=performance.now();
  for(let i=0;i<120;i++){
    if(i%12===0){
      const t=second+i/120,a=.49+Math.sin(t*.11)*.73;
      let aim=a,d=420;
      for(const f of g.foes)if(!f.dead&&!f.withdraw&&f.state!=='born'){
        const r=dist(p,f);
        if(r<d){aim=toward(p,f);d=r}
      }
      const skill=!p.cooldown.e&&d<208?'e':!p.cooldown.q&&d<295?'q':null;
      const walk=second%9<7;
      cmd={...NEUTRAL,mx:walk?Math.cos(a):0,my:walk?Math.sin(a):0,fire:d<238,aim,skill,
        sword:!i&&second%18===0?(second/18)%3:null};
    }
    g.tick(STEP,cmd);cmd.skill=cmd.sword=null;
    if(g.lastSkill&&last!==g.lastSkill){last=g.lastSkill;last.cut.slot==='q'?q++:e++}
    peak=Math.max(peak,g.foes.length);
  }
  windows.push(performance.now()-start);
  if((second+1)%300===0||second+1===minutes*60){
    const check=roundTrip();
    windows.sort((a,b)=>a-b);
    if(global.gc)global.gc();
    console.log(JSON.stringify({minute:(second+1)/60,kills:g.stats.killed,q,e,peak,changes:g.changed.size,
      terrainEdits:g.land.edits.size,exploredPages:g.passage.pages.size,sites:g.passage.known.size,
      particles:g.fx.particles.length,stains:g.fx.stains.length,foes:g.foes.length,
      heapMiB:stat(process.memoryUsage().heapUsed/1048576),...check,
      perSecondP50:stat(windows[Math.floor(.5*(windows.length-1))]),
      perSecondP95:stat(windows[Math.floor(.95*(windows.length-1))])}));
    peak=0;windows=[];
  }
}
assert.ok(q&&e&&g.stats.killed);
assert.equal(g.stats.downs,0);
