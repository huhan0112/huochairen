// Usage: node tests/duel-bench.mjs 24 [0-12,0-30,1-30,2-60,2-100] [012]
// Add --paired --delay=150,250,350 --trace to cross each initial seed with
// all three weapons, enable delayed input and retain the event timeline.
// The second parameter contains zero-based difficulty and level pairs.
// Policy 3 uses the historical 330 ms cue. Policy 4 follows current gold warnings.
// Prints NDJSON so failed runs, weapon and elapsed time stay inspectable.
import {createRequire} from 'node:module';
import fs from 'node:fs';
import {warnAt} from '../src/threats.js';
import {traceTrial} from './duel-trace.mjs';
const folder=new URL('../',import.meta.url);
const read=f=>import(new URL(f,folder));
const alea=createRequire(new URL('package.json',folder))('alea');
const {SealTrial,example}=await read('src/seal/trial.js'),{NEUTRAL}=await read('src/game.js'),{duelInput}=await read('tests/duel-input.mjs');
const counts=+(process.argv[2]||3);
const pairs=(process.argv[3]||'0-12,0-30,1-30,2-60,2-100').split(',').map(v=>v.split('-').map(Number));
const modes=process.argv[4]||'012';
const paired=process.argv.includes('--paired'),trace=process.argv.includes('--trace');
const delays=(process.argv.find(v=>v.startsWith('--delay='))?.slice(8)||'0').split(',').map(Number);
if(delays.some(v=>!Number.isFinite(v)||v<0||v>1000))throw Error('delay is in milliseconds (0..1000)');
if(!Number.isSafeInteger(counts)||counts<1||!/^[01234]+$/.test(modes)||pairs.some(([d,l,...extra])=>
  extra.length||![0,1,2].includes(d)||![12,30,60,100].includes(l)||l<[12,30,60][d]))throw Error('Use positive repeats, d-level (0..2 and 12/30/60/100) and policy digits 01234');
for(const [d,l] of pairs)for(const mode of modes.split('').map(Number))for(let i=0;i<counts;i++)for(const sword of paired?[0,1,2]:[i%3])for(const delay of delays){
 const run=l===100?JSON.parse(fs.readFileSync(new URL('examples/Inkbound-100.json',folder),'utf8')).run:example(l===12?0:l===30?1:2).snapshot();

 Math.random=alea('ring9',d,i);const g=new SealTrial(d,{travel:{run,sword}}),s={warnAt};
 let input={...NEUTRAL},peak=0;
 const queue=[],lag=Math.round(delay*.12),timeline=trace?traceTrial(g):null;
 for(let n=0;n<145*120&&g.status==='fighting';n++){
   timeline?.observe();
   // Delay the sampled decision as a unit (including direction), never the game clock.
   if(n%8===0){
     const next={...NEUTRAL,...duelInput(g,mode,s)};
     const response=next.evade?timeline?.decide(next.evade,s.cue):null;
     queue.push({due:n+lag,next,response});
   }
   if(queue[0]?.due===n){
     const {next,response}=queue.shift();
     input=next;
     if(response)timeline.submit(response);
   }
   g.step(input);timeline?.afterStep();input.evade=null;peak=Math.max(peak,g.foes.filter(e=>!e.dead).length);
 }
 const fmt=n=>n==null?null:+n.toFixed(2);
 console.log(JSON.stringify({d,l,mode,i,sword,delay,...(trace?{log:timeline.log}:{}),status:g.status,t:fmt(g.time),boss:fmt(g.waves.startAt),ttk:g.closing?fmt(g.closing-g.waves.startAt):null,peak,loss:g.lastInjury,hurt:g.stats.hurt,hp:fmt(g.p.hp),bossHP:fmt(g.waves.boss?.hp),attacks:g.attacks}));
}