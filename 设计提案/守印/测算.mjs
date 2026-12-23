// Run from the repository root with node 设计提案/守印/测算.mjs
import alea from 'alea';
import {writeFileSync} from 'node:fs';
import {collection,settle,fieldKill,trials,qualities,filled,goldMean,quality,LIMIT,MAX_CLEARS} from './掉落.js';
const N=50000;
function stats(a){
  a.sort((a,b)=>a-b);
  return {mean:+(a.reduce((s,v)=>s+v,0)/a.length).toFixed(2),median:a[Math.ceil(a.length*.5)-1],p90:a[Math.ceil(a.length*.90)-1],p99:a[Math.ceil(a.length*.99)-1],max:a.at(-1)};
}
const result={seed:'red-maple-v2',players:N,qualities:qualities.map(q=>q.name),runs:[],wild:[],gold:{cap:LIMIT,expectedFirst:+goldMean().toFixed(4)}};
for(const [d,t] of trials.entries()){
  const rng=alea(result.seed,d),firstThree=[],firstSix=[],firstGold=[],allGold=[],firstPurple=[],rolls=[0,0,0,0];
  for(let i=0;i<1000000;i++)rolls[quality(t.odds,rng)]++;
  for(let i=0;i<N;i++){
    const b=collection();let three=false,six=false,gold=false,purple=false;
    while(b.total<(d===2?6*LIMIT:MAX_CLEARS)){
      settle(b,d,rng);
      if(!three&&filled(b.best)>=3){firstThree.push(b.total);three=true}
      if(!six&&filled(b.best)===6){firstSix.push(b.total);six=true;if(d!==2)break}
      if(!purple&&b.earned[2]+b.earned[3]>0){firstPurple.push(b.total);purple=true}
      if(!gold&&b.earned[3]){firstGold.push(b.total);gold=true}
      if(b.earned[3]===6){allGold.push(b.total);break}
    }
    if(!six||firstSix.at(-1)>MAX_CLEARS||d===2&&b.earned[3]!==6)throw Error('Protection bound failed');
  }
  result.runs.push({tier:t.name,rawMillion:rolls,firstThree:stats(firstThree),firstSix:stats(firstSix)});
  if(d===2)Object.assign(result.gold,{firstPurpleOrBetter:stats(firstPurple),first:stats(firstGold),all:stats(allGold)});
}
// Controlled kill-rate scenarios for comparison only, not measured encounter rates.
for(const [normal,elite] of [[36,2],[90,4],[180,8]]){
  const rng=alea(result.seed,'field',normal),dt=60/(normal+elite),b=collection();
  let last=0,guarantees=0,wait=[];
  for(let i=1;i<=60*12*(normal+elite);i++){
    const k=Math.floor(i*elite/(normal+elite))!==Math.floor((i-1)*elite/(normal+elite))?2:0;
    const item=fieldKill(b,k,dt,rng);
    if(item){if(item.pity)guarantees++;wait.push(+(i*dt-last).toFixed(3));last=i*dt}
  }
  result.wild.push({minutes:720,normal,elite,drops:b.fieldDrops,guarantees,waitSeconds:stats(wait)});
}
writeFileSync(new URL('../守印掉落测算.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result));
