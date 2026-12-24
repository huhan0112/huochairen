import test from 'node:test';
import assert from 'node:assert/strict';
import {NEUTRAL} from '../src/game.js';
import {BY_ID,REPLIES} from '../src/weapons.js';
import {SealTrial} from '../src/seal/trial.js';
import {warnAt} from '../src/threats.js';
import {duelInput} from './duel-input.mjs';
import {glanceable} from '../src/riposte.js';

test('the four light straight-sword cuts and their return variant can defend at 31%, all others retain 41%',()=>{
  for(const sword of [0,1,2,3]){
    const g=new SealTrial(0,sword===3?{gear:[-1,-1,-1,-1,-1,0]}:{sword});
    for(const id of ['cut','rise','return','skim','retreat','thrust','wheel','fall','cross','break','reply']){
      const cut=id==='reply'?REPLIES.flow:BY_ID[id];
      const short=['cut','return','skim','retreat','reply'].includes(id);
      for(const t of [.16,.18,.309,.311,.40,.411])for(const kind of ['guard','roll','dash']){
        Object.assign(g.p,{action:null,freeze:0,evade:null,guardBuffer:0,dodgeBuffer:0,guardCD:0,rollCD:0,dashCD:0,immune:0});
        g.beginCut(cut,0);g.p.action.t=t*g.p.action.dur;g.p.freeze=.02;
        const can=t<.17||t>=.41||(sword===0||sword===3)&&short&&t>=.31;
        g.player(1/120,{...NEUTRAL,guard:kind==='guard',evade:kind==='guard'?null:kind});
        assert.equal(g.p.action.kind,can?kind:'attack',JSON.stringify({sword,id,t,kind}));
      }
    }
  }
});
test('the earlier gold cue is unique to quake and does not turn it into a parryable move',()=>{
  assert.equal(glanceable('quake'),false);
  const m={kind:'quake',radius:202,a:0};
  const t={move:m,state:'wind',timer:.35,x:103,y:0,r:35,boss:true};
  const g={tier:0,time:1,p:{x:0,y:0,immune:0,dodgeBuffer:0},foes:[t]};
  assert.equal(warnAt(m),.375);
  assert.equal(duelInput(g,3,{}).evade,null);
  assert.equal(duelInput(g,4,{warnAt}).evade,'roll');
  for(const name of ['sweep','charge','arrow','knife','shield','pounce']){
    m.kind=name;assert.equal(warnAt(m),.33);assert.equal(duelInput(g,4,{warnAt}).evade,null);
  }
});
