// End-to-end replay. A bare traveller navigates by eight *labels* only.
// Distance and unseen coordinates are not used for pathfinding. If blocked,
// strafe briefly, then pick up the next bearing. No unit stat overrides.
import assert from 'node:assert/strict';
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {snapshot,restore} from '../src/archive.js';
import {need,RANKS} from '../src/growth.js';
import {STEP,dist,toward} from '../src/math.js';
import {challenge,TideTrial,completeRoom} from '../src/tide-trial.js';
import {tideInput} from './tide-input.mjs';

const winds=['东','东南','南','西南','西','西北','北','东北'];
for(const seed of process.argv.length>2?process.argv.slice(2):['Jade','Moon','Willow']){
  Math.random=alea('route',seed);
  let g=new Game({seed,wide:true});
  new FieldKit().attach(g);
  const result={seed,route:[],rooms:[]};
  let lastLook={...g.p},sidestep=0,cmd={...NEUTRAL},stage=0;
  function progress(){
    while(g.run.choices){
      const values=g.run.choices.map(([k,r])=>RANKS[r].mult*[.98,1.12,1.04,.9,.79][k]);
      g.take(values.indexOf(Math.max(...values)));
    }
  }
  for(let i=0;i<120*1800;i++){
    const t=+(i/120).toFixed(1),p=g.p,l=g.run.level,pass=g.passage;
    if(l===5&&!result.five)result.five=t;
    if(l===10&&!result.ten)result.ten=t;
    if(l>=5&&!stage&&pass.guideKind(g)==='maple'&&[...pass.known.values()].some(s=>s.kind==='maple')){
      stage=1;result.firstShrine=t;
    }
    const navigating=l>=5&&l<10&&!stage||l===10&&pass.stage===0;
    if(l===10&&pass.stage===0&&pass.canEnter(g)){
      result.arrival=t;
      for(let j=0;j<3;j++){
        const attempts=[];
        for(let k=0;k<6&&pass.stage===j;k++){
          const trial=j===0&&!k?challenge(g):new TideTrial(j,g);
          assert.ok(trial);
          let input=NEUTRAL;
          for(let h=0;h<120*105&&trial.status==='fighting';h++){
            if(h%8===0){
              const controls=tideInput(trial),p=trial.p;
              const close=trial.foes.filter(e=>!e.dead&&!e.withdraw&&dist(p,e)<235);
              input={...NEUTRAL,...controls,auto:false,fire:!!close.length,
                skill:controls.guard||controls.evade?null:!p.cooldown.q&&close.some(e=>e.kind===4)?'q':
                  !p.cooldown.e&&close.length?'e':!p.cooldown.q&&close.length?'q':null};
            }
            trial.step(input);pass.advance(STEP);
            input={...input,guard:false,skill:null,evade:null};
          }
          attempts.push([trial.status,+trial.time.toFixed(2),Math.ceil(trial.p.hp)]);
          if(trial.status==='won')assert.ok(completeRoom(g,trial));
        }
        result.rooms.push(attempts);
        assert.equal(pass.stage,j+1,JSON.stringify(result));
        const copy=restore(snapshot(g));
        assert.deepEqual(copy.passage.materials(),pass.materials());
      }
      g=restore(snapshot(g));assert.deepEqual(g.passage.materials(),[3,2,1]);
      result.afterTrials=g.run.xp;continue;
    }
    if(pass.ready(g.run)){
      result.full=t;result.before=g.run.xp;
      assert.ok(pass.ascend(g));progress();
      const a=restore(snapshot(g));
      assert.equal(a.run.level,11);assert.equal(a.run.xp,result.before-need(10));
      assert.deepEqual(a.passage.materials(),[0,0,0]);assert.ok(a.passage.done);
      result.end=a.run.level;result.downs=g.stats.downs;result.drops=g.travel.book.fieldDrops;break;
    }
    if(i%12===0){
      let a=1.13+.7*Math.sin(t*.16);
      const list=g.foes.filter(e=>!e.dead&&!e.withdraw&&e.state!=='born').sort((a,b)=>dist(a,p)-dist(b,p));
      const e=list[0],d=e?dist(p,e):Infinity;
      if(navigating){
        const hint=pass.guide(g);
        assert.ok(hint);
        const label=pass.bearing(p,hint);
        if(result.route.at(-1)?.[1]!==label)result.route.push([t,label]);
        a=winds.indexOf(label)*Math.PI/4;
        if(i%60===0){
          if(dist(p,lastLook)<42)sidestep=6;
          lastLook={x:p.x,y:p.y};
        }
        if(sidestep>0){a+=Math.PI*.5;sidestep--}
      }
      const aim=d<245?toward(p,e):a;
      const moving=navigating||d>131;
      const guard=d<133&&e.state==='wind'&&e.timer<.135;
      const skill=guard?null:!p.cooldown.e&&list[1]&&dist(list[1],p)<188?'e':
        !navigating&&!p.cooldown.q&&d>=136&&d<=293?'q':null;
      cmd={...NEUTRAL,aim,fire:d<219,guard,skill,mx:moving?Math.cos(a):0,my:moving?Math.sin(a):0,
        sword:p.weapon.art==='weight'?null:1};
    }
    g.tick(STEP,cmd);cmd.guard=false;cmd.skill=cmd.sword=null;progress();
    assert.equal(g.stats.downs,0,JSON.stringify(result));
  }
  assert.ok(result.firstShrine,JSON.stringify(result));
  assert.equal(result.end,11,JSON.stringify(result));
  result.turns=result.route.length;
  result.route=result.route.filter((r,i)=>!i||r[0]===result.ten||i===result.turns-1);
  console.log(JSON.stringify(result));
}
