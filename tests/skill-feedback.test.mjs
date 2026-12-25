import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,NEUTRAL} from '../src/game.js';
import {STEP} from '../src/math.js';
import {FieldKit} from '../src/field-kit.js';
import {SWORDS} from '../src/weapons.js';
import {SealTrial} from '../src/seal/trial.js';
import {TideTrial} from '../src/tide-trial.js';
import {Practice} from '../src/practice/session.js';
import {snapshot,restore} from '../src/archive.js';
import {clearCombatInput,collectSkill,expireSkill,requestSkill,skillFor,skillPhase,skillState} from '../src/skills.js';

function field(sword=0){
  const f=new Game({quiet:true,wide:true,seed:'skill-receipts'});
  const kit=new FieldKit();kit.attach(f);kit.equip(f,kit.gear,sword);
  return f;
}
const scenes={
  field,
  maple:sword=>new SealTrial(0,{sword}),
  tide:sword=>new TideTrial(0,field(sword)),
  practice:(weapon,speed)=>new Practice({weapon,speed,kind:0})
};
function step(g,action={}){
  const input={...NEUTRAL,...action};
  if(g instanceof SealTrial)g.step(input);
  else g.tick(STEP,input);
}
for(const [scene,create] of Object.entries(scenes))for(const [index,weapon] of SWORDS.entries()){
  for(const key of ['q','e'])test(scene+' / '+weapon.name+' / '+key+' receives one press at both attack speeds',()=>{
    for(const speed of [100,250]){
      const g=create(index,speed),p=g.p,cut=skillFor(weapon,key);
      g.run.stats.speed=speed;
      const state=()=>skillState(p,key,g.time);
      assert.equal(state(),'ready');
      const strikes=g.stats.strikes;
      step(g,{skill:key,aim:0});
      const ac=p.action;
      assert.equal(ac.cut,cut);assert.equal(ac.rate,speed===100?1:1.32);
      assert.equal(state(),'casting');assert.equal(skillPhase(ac),'起势');
      assert.equal(p.recharge[key],cut.cool);
      const phases=new Set();
      for(let i=0;i<240&&p.action===ac;i++){
        phases.add(skillPhase(ac));step(g);
      }
      assert.ok(phases.has('收招'));
      if(cut.twin)for(const name of ['第一击','换手','第二击'])assert.ok(phases.has(name));
      if(cut.shock)assert.ok(phases.has('震波')&&ac.finishedShock);
      assert.equal(state(),'cooling');assert.equal(p.pendingSkill,null);
      step(g,{skill:key});assert.equal(state(),'blocked');
      for(let i=0;i<49;i++)step(g);
      assert.equal(state(),'cooling');assert.equal(g.stats.strikes,strikes+1);
      assert.equal(skillState(p,key==='q'?'e':'q',g.time),'ready');
    }
  });
}
test('a blocked key cannot displace the other key between two ticks',()=>{
  for(const order of [['q','e'],['e','q'],['q','e','q']]){
    const g=field(1),p=g.p;
    p.cooldown.e=p.recharge.e=7;
    step(g,{click:true,aim:0});
    step(g,{skill:order.reduce(collectSkill,null),aim:.33});
    assert.equal(skillState(p,'q',g.time),'queued');assert.equal(skillState(p,'e',g.time),'blocked');
    for(let i=0;i<170;i++)step(g);
    assert.equal(g.lastSkill.cut,skillFor(SWORDS[1],'q'));
    assert.equal(g.stats.strikes,2);
  }
});
test('expiry, replacement and defensive cancellation stay local and never enter the save',()=>{
  const g=field(),p=g.p;
  requestSkill(p,'q',.6,g.time);
  expireSkill(p,p.pendingSkill.until+.01);
  assert.equal(p.pendingSkill,null);assert.equal(skillState(p,'q',.5),'expired');
  requestSkill(p,'q',0,1);requestSkill(p,'e',0,1);
  assert.equal(skillState(p,'q',1),'cancelled');assert.equal(skillState(p,'e',1),'queued');
  clearCombatInput(p);
  assert.equal(skillState(p,'q',1),'ready');assert.equal(p.pendingSkill,null);
  step(g,{skill:'q',evade:'dash',mx:1});
  assert.equal(p.action.kind,'dash');assert.equal(skillState(p,'q',g.time),'cancelled');
  const copy=restore(snapshot(g));
  assert.equal(copy.p.pendingSkill,null);
  assert.deepEqual(copy.p.skillNotice,{q:null,e:null});
  assert.deepEqual(copy.p.cooldown,{q:0,e:0});
});
test('paused inspection stops at a new phase or contact and never injects an attack',()=>{
  for(const weapon of [1,2]){
    const g=new Practice({weapon,speed:250});
    g.step({...NEUTRAL,skill:'e',aim:0});
    const stroke=g.practice.stroke,start=g.time;
    g.reviewStep();
    assert.ok(Math.abs(g.time-start-STEP)<1e-8);
    g.reviewStep(true);
    assert.ok(!stroke.done&&skillPhase(g.p.action)!=='起势');
    for(let i=0;i<18&&!stroke.done;i++)g.reviewStep(true);
    assert.ok(stroke.done&&stroke.frame>1);
    assert.equal(stroke.hits[0]+stroke.hits[1],g.practice.hits);
    assert.equal(g.stats.strikes,1);assert.equal(g.p.pendingSkill,null);
  }
});
