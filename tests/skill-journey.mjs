// A desktop-style control replay, from a bare scroll. The pilot samples
// positions every 100 ms, aims explicitly and presses Q/E. No auto, god
// mode, altered spawn rate, fixed drops, teleport, XP or damage overrides.
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {STEP,dist,toward} from '../src/math.js';
import {FieldKit} from '../src/field-kit.js';
import {need,RANKS,offer} from '../src/growth.js';
import {restore,snapshot} from '../src/archive.js';
import {SWORDS} from '../src/weapons.js';
import {contains} from '../src/threats.js';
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
const weights=prepared?[1.12,1.09,1,1,1.12]:[.9,1.23,1,.96,.8];
function choose(g){
  const scores=g.run.choices.map(([k,r])=>RANKS[r].mult*weights[k]);
  g.take(scores.indexOf(Math.max(...scores)));
}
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
  const p=g.p;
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
    if(i%12===0){
      const targets=g.foes.filter(f=>!f.dead&&!f.withdraw&&f.state!=='born').sort((a,b)=>dist(p,a)-dist(p,b));
      const near=targets[0],d=near?dist(p,near):Infinity,route=seed*2.61+.74*Math.sin(t*.13);
      const aim=d<415?toward(p,near):route,press=d<122;
      const slot=!p.cooldown.e&&targets[1]&&dist(p,targets[1])<182?'e':
        !p.cooldown.q&&d>120&&d<305?'q':null;
      const move=d<175?aim+1.14:route;
      cmd={...NEUTRAL,aim,sword:i===0?sword:null,mx:press?0:Math.cos(move),my:press?0:Math.sin(move),
        fire:d<214,skill:slot,guard:d<112&&near.state==='wind'&&near.timer<.15};
      if(prepared&&p.immune<=.07&&!p.dodgeBuffer){
        const hazard=targets.find(e=>e.move&&e.state==='wind'&&e.timer<.17&&
          contains(e.move,p.x+p.vx*e.timer,p.y+p.vy*e.timer));
        if(hazard){
          const m=hazard.move,dx=p.x-hazard.x,dy=p.y-hazard.y;
          const dir=m.line?m.a+(dx*m.sin-dy*m.cos<0?1:-1)*Math.PI/2:Math.atan2(dy,dx);
          cmd={...cmd,skill:null,guard:false,mx:Math.cos(dir),my:Math.sin(dir),evade:'dash'};
        }
      }
    }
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
  }else console.log(JSON.stringify({...common,first,at5,at10,cap,highest}));
}
