// Static planning model, not a play-time measurement. It prices one full
// band from zero surplus, with no discovery, rare drops, side errands,
// elite bonuses, or XP from movement. Partial rounds are carried within it.
import {campaigns,opening,roadChapters} from '../src/chronicle/script.js';
import {patrolSize,lootFor,storyRate} from '../src/chronicle/state.js';
import {need,killXP} from '../src/growth.js';
import {realmLabel,WORLDS} from '../src/chronicle/realms.js';

export function priceBand(world,end,chapters){
  const start=end-9,cap=Math.min(100,end+1);
  const rows=chapters||campaigns[world].filter(n=>n.limit===end||
    (!world&&!n.limit&&[10,20,30,40][[9,11,13,14].findIndex(c=>opening.indexOf(n)<c)]===end))
    .flatMap(n=>[n,...(roadChapters[({vein2:'maple',bellsmith:'bell',flag:'wind',stoker:'forge'})[n.id]]||[])]);
  let level=start,xp=0,quest=0,ordinary=0,rounds=0,crystals=0,herbs=0,equipment=0;
  function earn(v){
    xp+=v;
    while(level<cap&&xp>=need(level)){xp-=need(level);level++}
  }
  for(const n of rows){
    const gift=lootFor(n,null,{opening:2});
    equipment+=Number(!!gift.itemId);crystals+=gift.crystals;herbs+=gift.herbs;
    const add=value=>{if(level<cap){quest+=value;earn(value)}};
    for(let i=0;i<(n.fight||0);i++)add(killXP(level,0)+Math.round(need(level)*(n.limit?.35:.18)/n.fight));
    const rate=storyRate(n);
    add(Math.round(need(level)*rate));
  }
  let size=patrolSize(level),count=0;
  while(level<cap){
    ordinary++;
    const boost=++count===size;
    earn(killXP(level,0)+(boost?Math.round(need(level)*(level<10?.19:level<30?.25:.32)):0));
    if(boost){rounds++;count=0;size=patrolSize(level)}
    if(ordinary>10000)throw Error('修为曲线未收束');
  }
  const cost=Array.from({length:10},(_,k)=>need(start+k)).reduce((s,v)=>s+v,0);
  return {world:WORLDS[world],start,end,realm:realmLabel(start,world),cost,nodes:rows.length,
    storyXP:quest,regularKills:ordinary,rounds,gear:equipment,crystals,herbs};
}
export const curve=()=>campaigns.flatMap((_,w)=>Array.from({length:10},(_,i)=>priceBand(w,(i+1)*10)));
if(process.argv[1]?.endsWith('chronicle-curve.mjs')){
  const data=curve();
  if(process.argv.includes('--json'))console.log(JSON.stringify(data,null,2));
  else console.table(process.argv.includes('--all')?data:data.slice(0,10));
}
