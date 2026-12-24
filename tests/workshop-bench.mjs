// node tests/workshop-bench.mjs [summary.csv] [players.csv]
// 5000 empty books per arm. Reset one continuous Alea stream per arm, as
// in the original 0.9.4 check. Arms are not paired after unequal stop times.
import alea from 'alea';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {buildSync} from 'esbuild';
import * as live from '../src/seal/loot.js';
import {CATALOGUE} from '../src/catalogue.js';
import {setWish,salvage,exchange,COST} from '../src/workshop.js';

const seed='inkbound-094-check',players=5000,series=2;
const target=CATALOGUE.filter(x=>x.series===series&&x.q===3);
const root=fileURLToPath(new URL('../',import.meta.url));
const commit='4e3d7e9dfdbe4371a81683e5841a2816bdc12e94';
const source=execFileSync('git',['show',commit+':src/seal/loot.js'],{cwd:root,encoding:'utf8'});
const [bundle]=buildSync({stdin:{contents:source,resolveDir:fileURLToPath(new URL('../src/seal/',import.meta.url))},
  bundle:true,format:'esm',platform:'node',write:false}).outputFiles;
const before=await import('data:text/javascript;base64,'+Buffer.from(bundle.contents).toString('base64'));
const raw=['arm,player,wins,first_gold,first_exchange,purchases,duplicates,remaining_crystals'];
const summary=['arm,players,mean,p10,p25,p50,p75,p90,p95,p99,max,first_gold_p50,first_exchange_p50,mean_purchases,exchanges_by_win_10'];
const quantile=(data,p)=>data[Math.floor(data.length*p)];
function run(name,loot,wish,trade){
  const rng=alea(seed),wins=[],firstGold=[],firstExchange=[];
  let purchases=0,early=0;
  for(let i=0;i<players;i++){
    const b=loot.collection();
    if(wish)setWish(b,series);
    let first=0,buy=0,duplicates=0,missing=target.slice();
    while(missing.length){
      const [drop]=loot.settle(b,2,rng);
      if(drop.q===3){
        first||=b.total;
        if(drop.series===series)missing=missing.filter(x=>x.id!==drop.id);
      }
      if(drop.duplicate){
        duplicates++;
        if(trade)salvage(b,drop.id);
      }
      if(trade&&missing.length&&b.crystals>=COST[3]){
        const result=exchange(b,missing[0].id);
        if(!result.ok)throw Error(result.message);
        missing.shift();buy||=b.total;purchases++;
      }
      if(b.total>100000)throw Error('No completion in 100000 wins');
    }
    if(!target.every(x=>loot.owned(b,x)))throw Error('Incomplete target set');
    wins.push(b.total);firstGold.push(first);
    if(buy){firstExchange.push(buy);if(buy<=10)early++}
    raw.push([name,i+1,b.total,first||'',buy||'',b.redeemed?.length||0,duplicates,b.crystals||0].join(','));
  }
  for(const a of [wins,firstGold,firstExchange])a.sort((a,b)=>a-b);
  const row=[name,players,(wins.reduce((a,b)=>a+b)/players).toFixed(2),
    ...[.1,.25,.5,.75,.9,.95,.99].map(p=>quantile(wins,p)),wins.at(-1),
    quantile(firstGold,.5),quantile(firstExchange,.5),(purchases/players).toFixed(2),early].join(',');
  summary.push(row);console.log(row);
}
console.log(summary[0]);
run('0.9.4',before,false,false);
run('new_base',live,false,false);
run('wish',live,true,false);
run('wish_trade',live,true,true);
if(process.argv[2])writeFileSync(process.argv[2],summary.join('\n')+'\n');
if(process.argv[3])writeFileSync(process.argv[3],raw.join('\n')+'\n');
