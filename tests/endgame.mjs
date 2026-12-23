// Use the exact Lv100 trial archive with each sword, changing only controls.
// Compare standing, blind periodic evasion, and a player reading danger.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import alea from 'alea';
import {restore} from '../src/archive.js';
import {STEP,WIDE_ZOOM} from '../src/math.js';
import {NEUTRAL} from '../src/game.js';
import {reader} from './footing.mjs';
import {SWORDS} from '../src/weapons.js';

const file=JSON.parse(readFileSync(new URL('../examples/Inkbound-100.json',import.meta.url),'utf8'));
const rows=[];
for(const sword of [0,1,2])for(const mode of ['stand','periodic','react']){
  Math.random=alea('Trial 100');
  const g=restore(file),before=g.stats.killed;
  const follow={},p=g.p,initial=p.maxHP;
  g.cam.halfW=577/WIDE_ZOOM;g.cam.halfH=438/WIDE_ZOOM;
  let frames=0,low=1,first=null;
  const n=120*120;
  const base=()=>({auto:true,mx:0,my:0});
  assert.equal(g.run.level,100);
  // Equip before the movement clock starts. A dash on frame zero can defer
  // a simultaneous sword input until the next actual attack window.
  g.tick(STEP,{...NEUTRAL,sword});
  for(let i=0;i<n;i++){
    const t=i*STEP,dir=t*.27+1.9*Math.sin(t/9);
    let controls=base();
    if(mode==='periodic'){
      controls={mx:Math.cos(dir),my:Math.sin(dir),auto:true,evade:i%673===0?'dash':i%419===0?'roll':null};
    }else if(mode==='react'){
      controls=reader(g,t,dir,STEP,follow);
    }
    g.tick(STEP,{...NEUTRAL,...controls});
    assert.equal(p.weapon.id,SWORDS[sword].id);
    if(g.stats.hurt&&first===null)first=+(i*STEP).toFixed(2);
    frames++;
    low=Math.min(low,p.hp/initial);
    if(g.stats.downs)break;
  }
  const seconds=frames/120;
  rows.push({mode,blade:p.weapon.id,seconds:+seconds.toFixed(2),death:g.stats.downs,first,
    minPercent:Math.round(low*100),injuries:g.stats.hurt,deflected:g.stats.blocked,
    rolls:g.stats.rolls,dashes:g.stats.dashes,kills:g.stats.killed-before,kps:+((g.stats.killed-before)/seconds).toFixed(2)});
  if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(rows,null,2));
}
console.log(JSON.stringify(rows,null,2));
