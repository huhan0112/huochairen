// Usage: node tests/duel-bench.mjs 24 [0-12,0-30,1-30,2-60,2-100] [012]
// The second parameter contains zero-based difficulty and level pairs.
// Prints NDJSON so failed runs, weapon and elapsed time stay inspectable.
import {createRequire} from 'node:module';
import fs from 'node:fs';
const folder=new URL('../',import.meta.url);
const read=f=>import(new URL(f,folder));
const alea=createRequire(new URL('package.json',folder))('alea');
const {SealTrial,example}=await read('src/seal/trial.js'),{NEUTRAL}=await read('src/game.js'),{duelInput}=await read('tests/duel-input.mjs');
const counts=+(process.argv[2]||3);
const pairs=(process.argv[3]||'0-12,0-30,1-30,2-60,2-100').split(',').map(v=>v.split('-').map(Number));
const modes=process.argv[4]||'012';
if(!Number.isSafeInteger(counts)||counts<1||!/^[012]+$/.test(modes)||pairs.some(([d,l,...extra])=>
  extra.length||![0,1,2].includes(d)||![12,30,60,100].includes(l)||l<[12,30,60][d]))throw Error('Use positive repeats, d-level (0..2 and 12/30/60/100) and policy digits 012');
for(const [d,l] of pairs)for(const mode of modes.split('').map(Number))for(let i=0;i<counts;i++){
 const run=l===100?JSON.parse(fs.readFileSync(new URL('examples/Inkbound-100.json',folder),'utf8')).run:example(l===12?0:l===30?1:2).snapshot();
 let sword=i%3;
 Math.random=alea('ring9',d,i);const g=new SealTrial(d,{travel:{run,sword}}),s={};
 let input=NEUTRAL,peak=0;
 for(let n=0;n<145*120&&g.status==='fighting';n++){
   if(n%8===0)input={...NEUTRAL,...duelInput(g,mode,s)};
   g.step(input);input.evade=null;peak=Math.max(peak,g.foes.filter(e=>!e.dead).length);
 }
 const fmt=n=>n==null?null:+n.toFixed(2);
 console.log(JSON.stringify({d,l,mode,i,sword,status:g.status,t:fmt(g.time),boss:fmt(g.waves.startAt),ttk:g.closing?fmt(g.closing-g.waves.startAt):null,peak,loss:g.lastInjury,hurt:g.stats.hurt,hp:fmt(g.p.hp),bossHP:fmt(g.waves.boss?.hp),attacks:g.attacks}));
}