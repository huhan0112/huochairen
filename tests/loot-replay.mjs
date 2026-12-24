// Usage: set TRACK_REWARDS=1 when running field-bench, then pass one or more
// of the resulting NDJSON files here. Replays each *real kill opportunity*
// with no additional game ticks. Older records with credit 1 keep their
// original 0.15% / 2% chances. This estimates expectation, not a test play.
import {readFileSync} from 'node:fs';
import {wildChance,COOLDOWN,DROUGHT} from '../src/seal/loot.js';
export function expected(row){
  const a=row.dropsAt;
  if(!Array.isArray(a))throw Error('Missing dropsAt. Run field-bench.mjs with TRACK_REWARDS=1.');
  const q=a.map(([, ,kind,credit,level])=>wildChance(kind,credit,level));
  const future=new Float64Array(a.length),rare=new Float64Array(a.length);
  // Given a reward at i, nothing can drop until another 45 s of actual
  // engagement. The next reward resets both counters. Running backwards
  // therefore gives a small renewal problem for each logged opportunity.
  for(let i=a.length-1;i>=-1;i--){
    const time=i<0?0:a[i][1];
    let dry=1,items=0,elites=0,first=0;
    for(let j=i+1;j<a.length&&dry>1e-9;j++){
      const [at,active,kind]=a[j],elite=kind===2;
      if(i>=0&&active-time<COOLDOWN-.0001)continue;
      const p=elite&&active-time>=DROUGHT-.0001?1:q[j];
      items+=dry*p*(1+future[j]);
      elites+=dry*p*(Number(elite)+rare[j]);
      if(i<0)first+=at*dry*p;
      dry*=1-p;
    }
    if(i===-1)return {items,elites,truncatedFirst:first+dry*row.t,noDrop:dry};
    future[i]=items;rare[i]=elites;
  }
}
for(const path of process.argv.slice(2)){
  const rows=readFileSync(path,'utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);
  for(const l of new Set(rows.map(r=>r.l))){
    const matches=rows.filter(r=>r.l===l);
    const average=f=>matches.reduce((s,r)=>s+f(r),0)/matches.length;
    for(const r of matches)r.out=expected(r);
    const hour=3600/average(r=>r.t),items=average(r=>r.out.items);
    const round=v=>+v.toFixed(3);
    console.log(JSON.stringify({path,l,n:matches.length,actual:round(hour*average(r=>r.drops)),
      expected:round(hour*items),fromElites:items?round(average(r=>r.out.elites)/items):null,
      truncatedFirst:round(average(r=>r.out.truncatedFirst)),noDrop:round(average(r=>r.out.noDrop))}));
  }
}
