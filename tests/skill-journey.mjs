// A desktop-style control replay, from a bare scroll. The pilot samples
// positions every 100 ms, aims explicitly and presses Q/E. No auto, god
// mode, altered spawn rate, fixed drops, teleport, XP or damage overrides.
import alea from 'alea';
import {mkdirSync,writeFileSync} from 'node:fs';
import {Game,NEUTRAL} from '../src/game.js';
import {STEP} from '../src/math.js';
import {FieldKit} from '../src/field-kit.js';
import {need,offer} from '../src/growth.js';
import {restore,snapshot} from '../src/archive.js';
import {SWORDS} from '../src/weapons.js';
import {chooseCard,command} from './skill-pilot.mjs';
import {addPiece} from '../src/seal/loot.js';
import {piece} from '../src/catalogue.js';

const runs=Number(process.argv[2]||3),duration=Number(process.argv[3]||1440);
// Optional "3 90 --bands" samples independent mid- and late-game builds.
// Only the starting card history is preselected. Use the same card offers,
// navigation and combat as in the first ten levels. Stop at death or level-up.
const bands=process.argv.includes('--bands');
// A separate mixed survival scenario, not a one-variable gear comparison.
// Start with five blue pieces, balanced choices and dodge visible warnings.
const prepared=bands&&process.argv.includes('--prepared');
const choose=g=>chooseCard(g,prepared);
const routes=[];
for(const level of bands?[11,20,30,40,60,80,90,99]:[1])
for(let seed=0;seed<runs;seed++)for(let sword=0;sword<3;sword++){
  Math.random=alea('six',seed,sword);
  const g=new Game({wide:true,seed:'river'+seed,quiet:bands}),kit=new FieldKit();
  if(bands){
    const rolls=alea('gifts',seed);
    g.passage.stage=4;
    while(g.run.level<level){
      g.run.choices=offer(g.run.stats,rolls);
      choose(g);
    }
    g.quiet=false;
  }
  kit.attach(g);g.cam.halfW=1080;g.cam.halfH=789;
  if(prepared){
    for(let i=0;i<5;i++)addPiece(kit.book,piece(0,1,i));
    kit.book.fieldDrops=5;
    kit.equip(g,[1,1,1,1,1,-1]);
    g.p.hp=g.p.maxHP;
  }
  const startDrops=kit.book.fieldDrops;
  let cmd={...NEUTRAL},peak=0,highest=1,at5=null,at10=null,cap=null,first=null;
  let last=null,q=0,e=0;
  for(let i=0;i<duration*120;i++){
    const t=Math.round(i*10/120)/10;
    if(bands&&(g.run.choices||g.stats.downs))break;
    while(g.run.choices)choose(g);
    if(g.run.level>highest){
      highest=g.run.level;
      if(highest===2)first=t;
      if(highest===5)at5=t;
      if(highest===10)at10=t;
    }
    if(highest===10&&g.run.xp>=need(10)){cap=t;break}
    if(i%12===0)cmd=command(g,i,seed,sword,prepared);
    g.tick(STEP,cmd);
    cmd.sword=cmd.skill=cmd.evade=null;cmd.guard=false;
    if(last!==g.lastSkill){last=g.lastSkill;if(last?.cut.slot==='q')q++;if(last?.cut.slot==='e')e++}
    peak=Math.max(peak,g.foes.length);
    if(i%7200===0)restore(snapshot(g));
  }
  const common={seed,art:SWORDS[sword].art,kills:g.stats.killed,downs:g.stats.downs,peak,q,e,drops:kit.book.fieldDrops-startDrops};
  if(bands){
    const earned=g.stats.downs?null:g.run.xp+(g.run.choices?need(level):0);
    console.log(JSON.stringify({...common,level,prepared,dashes:g.stats.dashes,seconds:+g.time.toFixed(2),need:need(level),earned,
      perMinute:earned===null?null:Math.round(60*earned/g.time)}));
  }else{
    const route={...common,first,at5,at10,cap,highest};
    routes.push(route);console.log(JSON.stringify(route));
  }
}
// Compare medians only when all nine independent new scrolls reached
// each checkpoint. Report incomplete runs explicitly, not as fast runs.
if(!bands&&runs===3){
  const folder=new URL('../dist/checks/journey/',import.meta.url);
  mkdirSync(folder,{recursive:true});
  const compare=(key,baseline)=>{
    const values=routes.map(r=>r[key]).filter(Number.isFinite).sort((a,b)=>a-b);
    const median=values.length===9?values[4]:null;
    const delta=median==null?null:100*(median/baseline-1);
    return {key,baseline,completed:values.length,median,changePct:delta==null?null:+delta.toFixed(2),
      status:delta==null?'incomplete':Math.abs(delta)>15?'review':'within-band'};
  };
  const comparison=[compare('at5',168),compare('at10',598)];
  writeFileSync(new URL('routes.json',folder),JSON.stringify({routes,comparison},null,2));
  console.error(JSON.stringify({comparison}));
  if(comparison.some(r=>r.status!=='within-band'))process.exitCode=1;
}
