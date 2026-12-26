import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,NEUTRAL} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {newScroll} from '../src/scroll-record.js';
import {SWORDS} from '../src/weapons.js';
import {STEP} from '../src/math.js';
import {guard,deflect} from '../src/riposte.js';
import {artPressure,updateArt,extendChain,chargedCut} from '../src/weapon-art.js';
import {clearCombatInput} from '../src/skills.js';
import {bindMedicine,resolveDrink,herbCount,doseProblem,bagDrink} from '../src/medicine.js';
import {SealTrial} from '../src/seal/trial.js';
import {formPhase} from '../src/inertia.js';
import {need} from '../src/growth.js';
import {snapshot,validate} from '../src/archive.js';

const hero=()=>new Game({seed:'Paper',quiet:true,wide:true});
const target={mat:'shade',a:0,x:80,y:0};
const action=(slot=null)=>({cut:{slot}});
const tick=(g,input={})=>g.tick(STEP,{...NEUTRAL,...input});
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,`${x} / ${y}`);
test('青溪只认真实防反，回雪、盾挡与空挥保留剑意，首个有效目标只结算一次',()=>{
  const g=hero(),p=g.p;
  guard(g,0);assert.equal(p.intent,0);
  const arrow={cause:'arrow'};
  assert.equal(deflect(g,arrow),0);assert.equal(deflect(g,arrow),1);
  assert.equal(p.intent,1);
  assert.equal(artPressure(g,target,action('e'),false),null);
  assert.equal(artPressure(g,target,action(),true),null);
  const cut=action('q');
  assert.equal(artPressure(g,target,cut,false).extra,12);
  assert.equal(artPressure(g,target,cut,false),null);
  p.intent=3;p.intentFade=6;updateArt(p,5.99);assert.equal(p.intent,3);
  updateArt(p,8);assert.equal(p.intent,1);
  p.weapon=SWORDS[1];updateArt(p,8);assert.equal(p.intent,0);
});
test('落日松手与满蓄都只发一剑，蓄力可被防御或菜单取消，已释放不能取消',()=>{
  for(const full of [false,true]){
    const c=chargedCut(full);near(c.dur*c.active[0],full?.26:.22);
    near(c.dur*(c.active[1]-c.active[0]),full?.16:.14);
    near(c.keys[0][0],0);near(c.keys.at(-1)[0],1);assert.equal(c.breach,full);
    near(formPhase(c,0),.24);near(formPhase(c,c.active[0]),.51);
    near(formPhase(c,c.active[1]),.67);near(formPhase(c,1),1);
  }
  const g=hero();g.p.weapon=SWORDS[1];tick(g,{charge:true});
  clearCombatInput(g.p);assert.equal(g.p.action,null);assert.equal(g.stats.strikes,0);
  for(let i=0;i<60;i++)tick(g);
  for(let i=0;i<98;i++)tick(g,{charge:true});
  tick(g);assert.equal(g.p.action.cut.charged,2);
  tick(g,{guard:true,drink:true,sword:2});assert.equal(g.p.action.cut.charged,2);
  assert.equal(g.p.weapon,SWORDS[1]);
  const auto=hero();auto.p.weapon=SWORDS[1];
  for(let i=0;i<360;i++)tick(auto,{charge:true});
  assert.equal(auto.stats.strikes,1);assert.equal(auto.p.action,null);
});
test('同拍升级和服药先确定选项，成长与消耗可一并写入',()=>{
  const g=hero();new FieldKit().attach(g);g.scroll=newScroll('normal',2);
  g.p.hp=35;
  // Use a real shrine roll for the herb and its corresponding equipment.
  const trial=new SealTrial();trial.status='won';
  trial.collect(g.travel.book);
  tick(g,{drink:true});g.p.action.t=.7-STEP;
  g.run.xp=need(1);let saved;
  g.saveScroll=()=>{saved=validate(snapshot(g));return true};
  tick(g);
  assert.equal(saved.run.choices.length,3);assert.equal(saved.kit.spentHerbs,1);
  assert.equal(saved.hp,50);assert.equal(saved.medicine,18);
});
test('寒月背击、双段、一次续时和满锋兑现按招计算',()=>{
  const g=hero();g.p.weapon=SWORDS[2];updateArt(g.p,0);
  for(let i=0;i<3;i++){
    const ac=action('e');
    const result=artPressure(g,target,ac,false);
    assert.equal(result.scale,i===2?1.15:1);
    assert.equal(artPressure(g,target,ac,false),null);
  }
  assert.equal(g.p.links,6);extendChain(g);extendChain(g);near(g.p.linkUntil,2.2);
  const front={...target,a:Math.PI};
  artPressure(g,front,action(),false);assert.equal(g.p.links,6);
  assert.equal(artPressure(g,front,action('q'),false).extra,24);assert.equal(g.p.links,0);
  artPressure(g,target,action(),false);updateArt(g.p,1.61);assert.equal(g.p.links,0);
});
test('同拍受伤先于入口，正式首领只消耗山野库存，失败重试不重扣',()=>{
  const field=hero();new FieldKit().attach(field);field.scroll=newScroll();
  field.travel.book.herbs=2;field.p.hp=41;
  const room=new SealTrial();bindMedicine(room,field,true);
  let retry;
  field.saveScroll=Object.assign(()=>false,{hold:(_,again)=>{retry=again}});
  const arm=()=>{room.p.action={kind:'herb',dir:0,t:.7,dur:.95,swallowed:false}};
  room.p.hp=35;arm();room.wound({kind:0,x:12,y:10});resolveDrink(room);
  assert.equal(herbCount(room),2);assert.equal(room.p.action,null);
  room.p.wound=room.p.doseRest=0;room.p.hp=35;arm();resolveDrink(room);
  assert.equal(room.p.hp,35);assert.equal(herbCount(room),2);assert.ok(room.dosePending);
  field.saveScroll=()=>true;retry();resolveDrink(room);
  assert.equal(room.p.hp,50);assert.equal(field.p.hp,41);assert.equal(herbCount(room),1);
  assert.equal(field.medicine,18);assert.equal(doseProblem(room),'本场已经服药');
  const next=new SealTrial();bindMedicine(next,field,true);
  next.p.hp=32;assert.equal(doseProblem(next),'药冷却 18 秒');
  const demo=new SealTrial();assert.equal(herbCount(demo),2);
});
test('行囊不能绕开在途箭矢、交战时限与服药动作',()=>{
  const g=hero();g.p.hp=65;g.time=10;g.lastCombat=5.1;
  assert.match(doseProblem(g,true),/交战/);g.lastCombat=0;g.arrows=[{}];
  assert.match(doseProblem(g,true),/交战/);g.arrows=[];
  tick(g,{drink:true});assert.equal(g.p.action.kind,'herb');
  clearCombatInput(g.p);assert.equal(g.p.action.kind,'herb');
  for(let i=0;i<85;i++)tick(g);
  assert.equal(g.p.hp,80);assert.equal(herbCount(g),1);
});
test('试游行囊与 R 使用同一临时库存，独立挑战不碰试游行囊',()=>{
  const g=hero();new FieldKit().attach(g);g.travel.book.herbs=2;
  g.saveScroll=()=>assert.fail('临时角色不能写档');
  g.p.hp=50;assert.equal(bagDrink(g),15);assert.equal(herbCount(g),1);
  assert.equal(g.travel.book.herbs,1);assert.equal(g.medicine,18);
  const room=new SealTrial();bindMedicine(room,g,true);
  assert.equal(herbCount(room),2);assert.equal(room.medicine,0);
  g.medicine=0;tick(g,{drink:true});
  for(let i=0;i<85;i++)tick(g);
  assert.equal(g.p.hp,80);assert.equal(g.travel.book.herbs,0);
  assert.equal(herbCount(g),0);assert.equal(herbCount(room),2);
});
