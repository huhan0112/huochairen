import test from 'node:test';
import assert from 'node:assert/strict';
import {newField,visit,converse,chooseCards,meetQuest,playTo,resume,grow} from './chronicle-fixture.mjs';
import {snapshot,validate} from '../src/archive.js';
import {table,opening,campaigns,revisits,nextVisit} from '../src/chronicle/script.js';
import {awardStory,available,storyNow,lootFor,patrolDefeat,patrolSize} from '../src/chronicle/state.js';
import {streetReply} from '../src/chronicle/visits.js';
import {journalGuide,chartGuide,townBusiness} from '../src/chronicle/guide.js';
import {bankStops} from '../src/chronicle/shore.js';
import {piece} from '../src/catalogue.js';
import {owned} from '../src/seal/loot.js';
import {markTutorial,restoreTutorial,updateTutorial,lessonNow,followChapter} from '../src/tutorial.js';
import {realmLabel,globalLevel} from '../src/chronicle/realms.js';
import {hudGoal} from '../src/mainline.js';
import {errandAt,settlementLedger} from '../src/jianghu/settlements.js';
import {need} from '../src/growth.js';
const save=g=>()=>!!validate(snapshot(g));
const chapter=(g,id)=>meetQuest(g,table.get(id),0,save(g));
const named=(g,town)=>g.jianghu.towns.towns.find(t=>t.id===town);
const claim=(g,id)=>owned(g.travel.book,piece(...id));

test('new escort pays the wing coat in the chest, once, with atomic offer and recoverable write',()=>{
  const g=newField();
  const m=converse(g,'post.runner',save(g));
  assert.equal(m.node.id,'post');m.choose('answer0');m.close();
  assert.equal(claim(g,[0,0,2]),0);
  assert.equal(claim(g,[2,0,1]),0);
  const s=table.get('spool');
  const b=converse(g,s.place,save(g));b.choose('take');
  assert.equal(awardStory(g,s,0,save(g)),false);
  for(let i=0;i<2;i++){
    const t=g.jianghu.towns;t.nextSpawn=0;t.update(g,1/120);
    const e=g.foes.find(f=>!f.dead&&f.mission===s.id);
    assert.ok(e);e.looted=e.dead=true;g.stats.killed++;g.grant(e);
  }
  g.run.xp=need(g.run.level)-1;
  const before=structuredClone(g.travel.book),xp=g.run.xp;
  let offer=null,attempts=0;
  const c=converse(g,s.place,()=>{
    assert.ok(validate(snapshot(g)));
    if(!attempts++){offer=structuredClone(g.run.choices);return false}
    assert.deepEqual(g.run.choices,offer);return true;
  });
  assert.match(hudGoal(g).step,/驿匣/);
  c.choose('answer0');assert.ok(c.retry);
  assert.deepEqual(g.travel.book,before);assert.equal(g.run.xp,xp);assert.equal(g.run.choices,null);
  assert.equal(g.saga.battle.count,2);assert.ok(!g.saga.log.has('spool'));
  const result=c.choose('retry');
  assert.equal(attempts,2);assert.ok(result.comparison.delta>0);
  assert.deepEqual(result.items.map(x=>x.kind),['gear','crystal','herb']);
  assert.equal(claim(g,[2,0,1]),1);
  assert.equal(c.choose('inspect').reward.name,'纸鸢翼衣');
  const restored=resume(g);chooseCards(restored);
  assert.equal(awardStory(restored,s,0,save(restored)),false);
  assert.equal(claim(restored,[2,0,1]),1);
  assert.equal(storyNow(restored),'letter');
});

test('edition-one post, partially completed escort and legacy receipts survive without a swap or second grant',()=>{
  const g=newField();delete g.saga.opening;
  chapter(g,'post');
  assert.equal(claim(g,[0,0,2]),1);
  const half=resume(g);chapter(half,'spool');
  const old=resume(half);
  assert.equal(claim(old,[0,0,2]),1);assert.equal(claim(old,[2,0,1]),0);
  assert.equal(lootFor(opening[1],null,old.saga).itemId,null);
  assert.equal(storyNow(old),'letter');
  const data=snapshot(old);
  data.saga.opening=2;assert.throws(()=>validate(data));
  data.saga.opening=3;assert.throws(()=>validate(data));
  assert.equal(restoreTutorial({tutorial:{index:7,skipped:true},saga:{}},false).done,true);
});

test('guide uses the real witness, real chest and a voluntary trail without revealing a distant point',()=>{
  const g=newField();g.p.vx=100;updateTutorial(g);
  assert.equal(lessonNow(g).id,'move');
  visit(g,'post.runner');updateTutorial(g);assert.equal(lessonNow(g).id,'meet');
  chapter(g,'post');updateTutorial(g);assert.equal(lessonNow(g).id,'attack');
  chapter(g,'spool');updateTutorial(g);assert.equal(lessonNow(g).id,'bag');
  markTutorial(g.tutorial,'bag');updateTutorial(g);assert.equal(lessonNow(g).id,'map');
  markTutorial(g.tutorial,'map');updateTutorial(g);assert.equal(lessonNow(g).id,'route');
  const before=JSON.stringify(snapshot(g).passage);
  assert.equal(chartGuide(g).target,null);
  assert.ok(followChapter(g));assert.ok(g.tutorial.done);
  assert.equal(JSON.stringify(snapshot(g).passage),before);
  const next=journalGuide(g).rows[0];
  assert.match(next.name,/芦花原/);assert.doesNotMatch(next.caption,/\d+\s*步/);
  assert.equal(restoreTutorial(snapshot(g)).flags.route,true);
});

for(const [town,id,last] of [['pine','side3','pineWalk'],['bell','side6','bellHome'],['forge','side9','forgeSign']]){
  test(town+' · return visits have prerequisites, direct routing, distinct replies, ordered receipts and no main quest gate',()=>{
    let g=newField();
    assert.ok(townBusiness(g,named(g,town)).length>=2);
    const first=nextVisit.get(id);assert.ok(!available(g,first));
    assert.ok(!errandAt(g,g.jianghu.towns.site(first.place))?.requires);
    const member=converse(g,table.get(id).place,save(g));
    member.choose('answer1');member.choose('followUp');
    assert.equal(g.jianghu.towns.pinned.errand,first.id);
    assert.ok(journalGuide(g).rows.some(r=>r.id==='visit:'+first.id));
    for(let n=first;n;n=nextVisit.get(n.id)){
      g=resume(g);chooseCards(g);
      assert.ok(available(g,n));assert.equal(errandAt(g,g.jianghu.towns.site(n.place)),n);
      chapter(g,n.id);assert.equal(awardStory(g,n,0,save(g)),false);
    }
    assert.equal(g.saga.log.size,4);assert.ok(g.saga.log.has(last));
    assert.equal(storyNow(g).id,'post');
    assert.ok(settlementLedger(g).find(x=>x.id==='town:'+town));
    const data=snapshot(g);data.saga.log.reverse();assert.throws(()=>validate(data));
    assert.ok(streetReply(g,{pine:'pine.child',bell:'bell.boat',forge:'forge.guard'}[town]));
  });
}
test('shore scenery consumes only committed tide receipts and exposes a walkable keeper after the third',()=>{
  const g=newField();playTo(g,'bell',{audit:true});grow(g,10,true);visit(g,g.passage.signs.bell);
  const lines=['桥纹','逆流','船缆'];
  assert.equal(bankStops(g).length,3);
  for(const [i,p] of bankStops(g).entries())assert.ok(p.idle.includes(lines[i]));
  for(let i=0;i<3;i++){
    assert.ok(g.passage.settle(i));assert.ok(!g.passage.settle(i));
    const loaded=resume(g);assert.equal(bankStops(loaded).length,i===2?4:3);
    assert.notEqual(bankStops(loaded)[i].idle,lines[i]);
  }
  g.jianghu.change();g.jianghu.refresh(g);
  const keeper=g.jianghu.towns.site('bank.keeper');assert.ok(keeper);
  visit(g,keeper);assert.equal(g.jianghu.focus?.id,'bank.keeper');
  assert.match(streetReply(g,'bell.smith'),/鸣钟开脉/);
});
test('campaigns, patrols and all ten-step display names have stable boundaries',()=>{
  assert.equal(new Set(campaigns.flat().map(n=>n.id)).size,campaigns.flat().length);
  assert.equal(revisits.length,9);
  assert.deepEqual([1,5,10,11,12,20,21,31,100].map(n=>realmLabel(n)),['行卷凡身','行卷凡身','行卷凡身','入墨一重','入墨二重','入墨十重','引气一重','听风一重','破界十重']);
  assert.equal(realmLabel(1,1),'中千界 · 入墨一重');
  const g=newField(),foe=()=>({dead:true,mat:'shade',xp:1});
  for(let i=1;i<patrolSize(1);i++)assert.equal(patrolDefeat(g,foe()),0);
  const e=foe();assert.ok(patrolDefeat(g,e)>0);assert.equal(patrolDefeat(g,e),0);
  assert.equal(patrolDefeat(g,{...foe(),mission:'spool'}),0);
});
for(const other of [false,true])test('four-world '+(other?'medicine and alternate':'letter and first')+' route audits each committed step, every rise and ascension',()=>{
  const g=newField();let rises=0,crossings=0;
  playTo(g,'ending',{audit:true,herb:other,alternate:other,checkpoint(g,key){
    if(key==='break')rises++;
    if(key==='ascend'){crossings++;assert.equal(globalLevel(g),100*crossings+1)}
  }});
  assert.equal(rises,33);assert.equal(crossings,3);
  assert.equal(g.saga.log.has('copy'),other);assert.equal(g.saga.log.has('oral'),other);
  assert.equal(storyNow(resume(g)),'ending');
  assert.equal(globalLevel(g),400);
});
