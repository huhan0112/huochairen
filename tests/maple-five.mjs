// Five runs per weapon. The desktop version only has Shift dash.
import assert from 'node:assert/strict';
import alea from 'alea';
import {SealTrial} from '../src/seal/trial.js';
import {NEUTRAL} from '../src/game.js';
import {duelInput} from './duel-input.mjs';
for (let blade=0;blade<3;blade++){
 const rows=[];
 for(let i=0;i<5;i++){
  Math.random=alea('early-shrine',i,blade);const g=new SealTrial(0,{sword:blade}),state={};
  const level=g.run.level;assert.equal(level,5);
  for(let k=0;k<120*100&&g.status==='fighting';k+=6){
    const plan=duelInput(g,2,state);
    if(plan.evade)plan.evade='dash';
    for(let j=0;j<6;j++)g.step({...NEUTRAL,...plan,evade:j===0?plan.evade:null});
  }
  assert.equal(g.stats.rolls,0);assert.equal(g.status,'won');
  rows.push([level,g.status,Math.round(g.time),Math.ceil(g.p.hp),g.stats.dashes,g.stats.rolls]);
 }console.log(blade,JSON.stringify(rows))
}
