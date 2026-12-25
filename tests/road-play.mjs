// Live stats from a bare level-one scroll. Modes 0/1 use the straight sword
// stationary/on the road. Mode 2 uses the heavy sword and anticipates parries.
// Mode 3 adds periodic Shift dashes. No HP, immunity, position or XP overrides.
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {need} from '../src/growth.js';
import {snapshot,restore} from '../src/archive.js';
const duration=Number(process.argv[2]||1200),runs=Number(process.argv[3]||3);
for(let seed=0;seed<runs;seed++)for(let mode=0;mode<4;mode++){
 Math.random=alea('road',seed,mode);
 const g=new Game({wide:true,seed:'river'+seed});
 const k=new FieldKit();k.attach(g);let highest=1,at5=-1,at10=-1,cap=-1,mob=0;
 g.cam.halfW=1080;g.cam.halfH=789;
 for(let i=0;i<120*duration;i++){
   const level=g.run.level,t=i/120;
   if(g.run.choices){let ix=g.run.choices.findIndex(c=>c[0]===0||c[0]===1);g.take(ix<0?0:ix);if(g.run.choices)continue}
   if(level>highest){highest=level;if(highest===5)at5=+t.toFixed(1);if(highest===10)at10=+t.toFixed(1)}
   if(level===10&&g.run.xp>=need(10)){cap=+t.toFixed(1);break}
   const a=.36*t+Math.sin(t*.81);
   let x=mode===0?0:Math.cos(a),y=mode===0?0:Math.sin(a);
   const warn=g.foes.find(e=>!e.dead&&e.state==='wind'&&e.timer<.1&&Math.hypot(e.x-g.p.x,e.y-g.p.y)<145);
   g.tick(1/120,{...NEUTRAL,auto:true,mx:x,my:y,guard:mode>=2&&!!warn,evade:mode===3&&i%223===0?'dash':null,sword:i===0&&mode>=2?1:null});
   mob=Math.max(mob,g.foes.filter(q=>!q.dead).length);
   if(i%1800===0) restore(snapshot(g));
 }
 console.log(JSON.stringify({seed,mode,highest,k:g.stats.killed,downs:g.stats.downs,hp:Math.round(g.p.hp),mob,at5,at10,cap,drops:k.book.fieldDrops}));
}
