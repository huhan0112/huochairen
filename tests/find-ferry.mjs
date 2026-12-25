// A bare scroll follows the same compass words the player reads. Only the
// hero's own position is used for obstacle detection. No goal coordinates,
// teleport, stat edits, forced rewards, or fog changes are used.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {snapshot,restore} from '../src/archive.js';
import {need,RANKS} from '../src/growth.js';
import {STEP,dist,toward} from '../src/math.js';
import {challenge,TideTrial,completeRoom} from '../src/tide-trial.js';
import {tideInput} from './tide-input.mjs';

const winds=['东','东南','南','西南','西','西北','北','东北'];
const maps=['Jade','Moon','Willow','Crane','Pine','Stone','Lake','Mist','Reed','Cloud','Snow','Dawn'];
const modes=['normal','last-call','retry','reload','xp-first'];
const chosen=process.argv.slice(2);
const output=new URL('../dist/checks/ferry/',import.meta.url);
const round=n=>Math.round(n*100)/100;
function enterWhenOpen(g,r){
  const pass=g.passage;
  if(!pass.open){
    assert.equal(challenge(g),null);
    r.wait+=pass.remaining;pass.advance(pass.remaining);
  }
  assert.ok(pass.canEnter(g),'The next opening must admit a hero at the gate');
}
function fight(trial,pass,idle=false){
  let input=NEUTRAL;
  for(let i=0;i<120*105&&trial.status==='fighting';i++){
    if(!idle&&i%8===0){
      const controls=tideInput(trial),p=trial.p;
      const close=trial.foes.filter(e=>!e.dead&&!e.withdraw&&dist(p,e)<235);
      input={...NEUTRAL,...controls,auto:false,fire:!!close.length,
        skill:controls.guard||controls.evade?null:!p.cooldown.q&&close.some(e=>e.kind===4)?'q':
          !p.cooldown.e&&close.length?'e':!p.cooldown.q&&close.length?'q':null};
    }
    trial.step(input);pass.advance(STEP);
    if(!idle)input={...input,guard:false,skill:null,evade:null};
  }
  return {state:trial.status,seconds:round(trial.time),hp:Math.ceil(trial.p.hp),idle,
    cause:trial.status==='lost'?trial.lastInjury:null};
}
function rooms(g,r){
  enterWhenOpen(g,r);
  if(r.mode==='last-call'||r.mode==='retry'){
    const wait=Math.max(0,g.passage.remaining-STEP);
    r.wait+=wait;g.passage.advance(wait);
  }
  if(r.mode==='xp-first')assert.ok(g.run.xp>=need(10));
  for(let j=0;j<3;j++){
    const attempts=[];r.rooms.push(attempts);
    for(let k=0;k<7&&g.passage.stage===j;k++){
      const pass=g.passage,entry=!k&&(j===0||r.mode==='reload');
      if(entry)enterWhenOpen(g,r);
      const trial=entry?challenge(g):new TideTrial(j,g);
      assert.ok(trial);
      const idle=r.mode==='retry'&&j===0&&k===0;
      const before=pass.materials(),attempt=fight(trial,pass,idle);
      attempts.push(attempt);
      if(!j&&!k&&(r.mode==='last-call'||r.mode==='retry')){
        assert.ok(!pass.open);assert.equal(challenge(g),null);
      }
      if(idle)assert.equal(trial.status,'lost','Stationary defeat required for the closed-door retry');
      if(trial.status==='won'){
        assert.ok(completeRoom(g,trial));
        assert.equal(completeRoom(g,trial),false);
      }else{
        assert.equal(trial.status,'lost','Room timed out');
        assert.equal(completeRoom(g,trial),false);
        assert.deepEqual(pass.materials(),before);r.retries++;
      }
    }
    assert.equal(g.passage.stage,j+1,'Room attempt limit');
    const copy=restore(JSON.parse(JSON.stringify(snapshot(g))));
    assert.deepEqual(copy.passage.materials(),g.passage.materials());
    assert.equal(copy.passage.stage,j+1);
    if(r.mode==='reload'){g=copy;r.reloads++}
  }
  g=restore(snapshot(g));assert.deepEqual(g.passage.materials(),[3,2,1]);
  r.afterTrials=g.run.xp;return g;
}
function travel(r){
  const seed=r.seed;
  let g=new Game({seed,wide:true});
  new FieldKit().attach(g);
  let lastLook={x:g.p.x,y:g.p.y},sidestep=0,cmd={...NEUTRAL};
  function progress(){
    while(g.run.choices){
      const values=g.run.choices.map(([k,q])=>RANKS[q].mult*[.98,1.12,1.04,.9,.79][k]);
      g.take(values.indexOf(Math.max(...values)));
    }
  }
  for(let i=0;i<120*1800;i++){
    const t=round(i/120),p=g.p,l=g.run.level,pass=g.passage;
    if(l>=5&&r.five==null)r.five=t;
    if(l===10&&r.ten==null)r.ten=t;
    if(l>=5&&r.firstShrine==null&&[...pass.known.values()].some(s=>s.kind==='maple'))r.firstShrine=t;
    if(l===10&&pass.hasFerry&&r.found==null)r.found=t;
    const seek=l===10&&pass.stage===0&&(r.mode!=='xp-first'||g.run.xp>=need(10));
    const navigating=l>=5&&l<10&&r.firstShrine==null||seek;
    if(seek&&r.seek==null)r.seek=t;
    if(seek&&pass.hasFerry&&pass.atGate(g)){
      r.arrival=t;r.travelSeconds=round(t-r.seek);
      g=rooms(g,r);cmd={...NEUTRAL};continue;
    }
    if(pass.ready(g.run)){
      r.full=t;r.before=g.run.xp;
      assert.ok(pass.ascend(g));assert.equal(pass.ascend(g),false);
      const a=restore(snapshot(g));
      assert.equal(a.run.level,11);assert.equal(a.run.xp,r.before-need(10));
      assert.deepEqual(a.passage.materials(),[0,0,0]);assert.ok(a.passage.done);
      r.end=a.run.level;r.carry=a.run.xp;r.downs=g.stats.downs;r.drops=g.travel.book.fieldDrops;
      assert.ok(r.firstShrine!=null&&r.firstShrine<=r.ten);
      if(r.mode==='reload')assert.equal(r.reloads,3);
      return;
    }
    if(i%12===0){
      let a=1.13+.7*Math.sin(t*.16);
      const list=g.foes.filter(e=>!e.dead&&!e.withdraw&&e.state!=='born').sort((a,b)=>dist(a,p)-dist(b,p));
      const e=list[0],d=e?dist(p,e):Infinity;
      if(navigating){
        const label=pass.guideBearing(g),index=winds.indexOf(label);
        assert.ok(index>=0,'Missing compass word');
        const kind=pass.guideKind(g);
        if(r.route.at(-1)?.[1]!==label||r.route.at(-1)?.[2]!==kind)r.route.push([t,label,kind]);
        a=index*Math.PI/4;
        if(i%60===0){
          if(dist(p,lastLook)<42){sidestep=6;r.detours++}
          lastLook={x:p.x,y:p.y};
          // These observations never feed the controls.
          r.negative||=p.x<0||p.y<0;
          const zone=g.land.atlas.sample(p.x,p.y).zone.key;
          if(!r.regions.includes(zone))r.regions.push(zone);
        }
        if(sidestep>0){a+=Math.PI*.5;sidestep--}
      }
      const aim=d<245?toward(p,e):a,moving=navigating||d>131;
      const guard=d<133&&e.state==='wind'&&e.timer<.135;
      const skill=guard?null:!p.cooldown.e&&list[1]&&dist(list[1],p)<188?'e':
        !navigating&&!p.cooldown.q&&d>=136&&d<=293?'q':null;
      cmd={...NEUTRAL,aim,fire:d<219,guard,skill,mx:moving?Math.cos(a):0,my:moving?Math.sin(a):0,
        sword:p.weapon.art==='weight'?null:1};
    }
    g.tick(STEP,cmd);cmd.guard=false;cmd.skill=cmd.sword=null;progress();
    if(g.stats.downs){r.downs=g.stats.downs;r.cause=g.lastInjury;throw Error('Field defeat at '+t+' s')}
  }
  throw Error('Field route timed out');
}
const rows=[],native=Math.random;
mkdirSync(output,{recursive:true});
for(const [i,seed] of (chosen.length?chosen:maps).entries()){
  const index=maps.indexOf(seed),mode=modes[(index<0?i:index)%modes.length];
  const r={seed,mode,route:[],rooms:[],regions:[],negative:false,detours:0,retries:0,reloads:0,wait:0};
  Math.random=alea('route',seed);
  try{travel(r);r.ok=true}catch(err){r.ok=false;r.error=String(err);process.exitCode=1}
  finally{Math.random=native}
  r.wait=round(r.wait);r.turns=r.route.length;
  rows.push(r);console.log(JSON.stringify(r));
  writeFileSync(new URL('routes.json',output),JSON.stringify(rows,null,2));
}
if(!chosen.length){
  assert.ok(rows.some(r=>r.negative)&&rows.some(r=>r.regions.length>1));
  const covered=new Set(rows.flatMap(r=>r.route.map(([,word])=>word)));
  assert.equal(covered.size,8,'Add maps if any compass direction is missing');
}
