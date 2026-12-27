import {Game} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {Wanderings} from '../src/jianghu/field.js';
import {Passage} from '../src/passage.js';
import {newScroll} from '../src/scroll-record.js';
import {newSaga} from '../src/chronicle/state.js';
import {Journey} from '../src/growth.js';
import {snapshot,validate,restore} from '../src/archive.js';
import {ChronicleMeeting} from '../src/chronicle/meeting.js';
import {createTutorial} from '../src/tutorial.js';
import assert from 'node:assert/strict';
import {need} from '../src/growth.js';
import {Meeting} from '../src/jianghu/meetings.js';
import {storyNow,closingScene,confirmRise,sagaSnapshot} from '../src/chronicle/state.js';
import {enterMemory,finishMemory} from '../src/chronicle/battle.js';
import {transfer} from '../src/chronicle/travel.js';
import {settle as mapleReward} from '../src/seal/loot.js';
import {commitTideBreak} from '../src/settlement.js';
import {settle,books} from '../src/realms/scrolls.js';
import {breakthrough} from '../src/realms/journey.js';
import {hudGoal} from '../src/mainline.js';

// Build self-contained scrolls for semantic tests and the public import UI.
// No browser profile or saved character is ever read here.
export function newField(seed='7366',level=1){
  const g=new Game({seed,wide:true,quiet:true,layout:2});
  g.run=new Journey({history:Array.from({length:level-1},(_,i)=>[[1,0,2,1,4][i%5],1])});
  new FieldKit().attach(g);g.passage=new Passage(g);g.scroll=newScroll('normal',2);
  g.jianghu=new Wanderings(g);g.saga=newSaga(g,level>1);g.jianghu.bindTowns(g);
  g.tutorial=createTutorial(level===1);return g;
}
export function visit(g,spot){
  const j=g.jianghu,t=j.towns,src=typeof spot==='string'?t.spots.get(spot):spot;
  if(!src)throw Error('地点不存在 '+spot);
  function at(p){
    Object.assign(g.p,{x:p.x,y:p.y,vx:0,vy:0});g.cam.x=p.x;g.cam.y=p.y;
    g.land.stream(p.x,p.y,g.cam.halfW,g.cam.halfH);g.passage.observe(g);j.change();j.refresh(g);
  }
  at(src);const actual=t.site(src.id);if(actual)at(actual);
  return j.focus;
}
export function converse(g,spot,save=()=>!!validate(snapshot(g))){
  const point=visit(g,spot);
  if(point?.id!==spot)throw Error('无法交互 '+spot+' / '+point?.id);
  return new ChronicleMeeting(g,point,save);
}
export const resume=g=>restore(validate(snapshot(g)));

// These fixtures exercise the real journal and payment code. Only the Node
// scenario supplies XP and simulates kills; it is not a combat playthrough.
export function chooseCards(g){
  while(g.run.choices){
    const prefer=[1,0,2,4,3][g.run.history.length%5];
    const i=g.run.choices.findIndex(c=>c[0]===prefer);
    assert.ok(g.take(Math.max(i,0)));
  }
}
export function grow(g,to,full=false){
  chooseCards(g);
  while(g.run.level<to){
    g.run.earn(Math.max(0,need(g.run.level)-g.run.xp));
    assert.ok(g.advanceLevel(),'未开启 '+g.run.level+' → '+to);
    chooseCards(g);
  }
  if(full)g.run.earn(Math.max(0,need(to)+7-g.run.xp));
}
export function encounter(g,kind,part,...actions){
  const root=g.jianghu.towns.anchors[kind];
  visit(g,root);
  const p=g.jianghu.points.find(x=>x.site.id===root.id&&x.part===part);
  assert.ok(p,root.id+'/'+part);
  visit(g,p);
  const m=new Meeting(g,p,()=>!!validate(snapshot(g)));
  for(const id of actions){
    assert.ok(m.actions.some(a=>a.id===id),part+' / '+id);
    m.choose(id);assert.ok(!m.retry,'存储失败 '+id);
  }
  m.close();
}
export function meetQuest(g,n,option=0,check=()=>true){
  let m=converse(g,n.place,check);
  assert.equal(m.node?.id,n.id,'对话错位 '+n.place);
  if(n.fight||n.duel){
    const action=m.choose('take');
    assert.equal(g.saga.battle?.id,n.id,'未能开战 '+n.id);
    if(n.fight){
      g.started=true;
      for(let i=0;i<n.fight;i++){
        const t=g.jianghu.towns;t.nextSpawn=0;t.update(g,1/120);
        const e=g.foes.find(f=>f.mission===n.id&&!f.dead);
        assert.ok(e,n.id+' 缺少任务敌人 '+i);
        e.looted=e.dead=true;g.stats.killed++;g.grant(e);g.advanceLevel();chooseCards(g);
        assert.equal(g.saga.battle.count,i+1);
        assert.equal(t.defeat(g,e),0);
      }
      g.foes.length=0;
    }else{
      assert.equal(action.battle.node,n);
      const game=enterMemory(g,n);
      assert.ok(game);assert.equal(finishMemory(g,game,()=>true),false);
      if(game.memory.tide)for(let i=0;i<50;i++)game.step();
      for(const e of game.foes){e.dead=true;game.waves.killed(game,e)}
      game.status='won';
      assert.equal(finishMemory(g,game,()=>false),false);
      assert.equal(g.saga.battle.count,0);
      assert.equal(finishMemory(g,game,check),true);
      assert.equal(finishMemory(g,game,check),false);
    }
    m=converse(g,n.place,check);
  }
  assert.ok(m.actions.some(a=>a.id==='answer'+option),n.id+' / 缺少答复 '+option);
  m.choose('answer'+option);assert.ok(!m.retry,'存储失败 '+n.id);
  assert.equal(g.saga.log.get(n.id),option);m.close();chooseCards(g);
}
export function playTo(g,stop,{herb=false,alternate=false,checkpoint=()=>{},audit=false}={}){
  const save=()=>{if(audit)validate(snapshot(g));return true};
  for(let turn=0;turn<300;turn++){
    const n=storyNow(g),key=typeof n==='string'?n:n.id;
    if(key===stop||stop instanceof Function&&stop(g,n))return g;
    if(key==='ending')throw Error('未到目标即终章 '+stop);
    try{
      if(n==='letter'){
        encounter(g,'field','begin','unravel');
        const part=herb?'herb':'letter';
        encounter(g,'field',part,part);
      }else if(n==='fire'){
        encounter(g,'forest','begin','fetch');encounter(g,'forest','wood','wood');
        encounter(g,'forest','fire','fire');
        if(g.jianghu.hasLetter())encounter(g,'forest','deliver','read_knot','reply');
      }else if(n==='maple'){
        grow(g,5);mapleReward(g.travel.book,0,()=>.3);
      }else if(n==='bell'){
        grow(g,10,true);visit(g,g.passage.signs.bell);
        for(let i=0;i<3;i++)assert.ok(g.passage.settle(i));
        assert.ok(commitTideBreak(g,save));chooseCards(g);
      }else if(n==='wind'||n==='forge'){
        const b=books.find(b=>b.id===n);
        grow(g,b.level,true);visit(g,g.passage.signs[n]);
        for(let i=0;i<3;i++)assert.ok(settle(g.passage.volumes[n],i));
        assert.ok(breakthrough(g,b,save));chooseCards(g);
      }else if(n==='break'){
        const mark=g.saga.open+10,at=closingScene(g.saga,mark);
        grow(g,mark,true);
        const m=converse(g,at.place,save);
        assert.ok(m.rise,mark+' · '+m.model.title);
        const before=sagaSnapshot(g.saga),xp=g.run.xp;
        assert.equal(confirmRise(g,()=>false),false);assert.deepEqual(sagaSnapshot(g.saga),before);
        assert.equal(g.run.xp,xp);assert.ok(!g.run.choices);
        m.choose('rise');assert.ok(!m.retry);assert.equal(g.saga.open,mark);
        assert.equal(g.run.xp,xp-need(mark));chooseCards(g);
      }else if(n==='ascend'){
        grow(g,100);visit(g,'city.platform');
        const w=g.saga.world;
        assert.equal(transfer(g,w+1,()=>false),false);assert.equal(g.saga.world,w);
        const m=converse(g,'city.platform',save);
        m.choose('ascend');const crossed=m.choose('cross');
        assert.ok(crossed.cross);assert.equal(g.saga.world,w+1);assert.equal(g.run.level,1);
      }else{
        assert.equal(hudGoal(g).node?.id,n.id);
        if(n.limit===100&&n.place==='city.platform')grow(g,100);
        meetQuest(g,n,alternate?(n.third?2:n.alt?1:0):0,save);
      }
      checkpoint(g,key);
      if(audit)validate(snapshot(g));
    }catch(e){e.message='['+g.saga.world+'·'+key+'·'+g.run.level+'] '+e.message;throw e}
  }
  throw Error('主线未收束 '+stop);
}
