// Seeded skill checks in a storage-free room. Stop at the first cleared pair,
// before the room can respawn it. Compare the three sample rules against
// identical gear, aim and enemies. The tests deliberately vary appearances.
import alea from 'alea';
import {Practice} from '../src/practice/session.js';
import {duelInput} from './duel-input.mjs';
import {NEUTRAL} from '../src/game.js';
const n=+(process.argv[2]||8);
if(!Number.isSafeInteger(n)||n<=0)throw Error('Specify a positive run count');
for(const speed of [100,250])for(const weapon of [0,1,2])for(const auto of [true,false])
  for(const group of [0,1,2])for(let i=0;i<n;i++){
    Math.random=alea('maple-pair',i);
    const g=new Practice({kind:5,style:i%3,weapon,group,speed}),s={};
    let input=NEUTRAL,blocked=0;
    for(let k=0;k<120*54&&g.stats.killed<2&&g.status==='fighting';k++){
      if(k%8===0){
        const cursor=g.foes.filter(e=>!e.dead).sort((a,b)=>b.kind===3?1:a.kind===3?-1:0)[0];
        const near=cursor&&Math.hypot(cursor.y-g.p.y,cursor.x-g.p.x)-cursor.r<201;
        const aim=cursor?Math.atan2(cursor.y-g.p.y,cursor.x-g.p.x):g.p.a;
        input={...NEUTRAL,...duelInput(g,2,s),auto,fire:!auto&&near,aim:auto?null:aim};
      }
      g.step(input);input.evade=null;
      if(g.p.action?.hold)blocked++;
    }
    const m=g.practice;
    console.log(JSON.stringify({speed,weapon,auto,group,i,style:i%3,clear:g.stats.killed===2,t:+g.time.toFixed(2),
      hits:m.hits,blocks:m.blocks,hurt:g.stats.hurt,stops:blocked,damage:Math.round(m.damage)}));
  }
