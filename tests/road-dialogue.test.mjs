import test from 'node:test';
import assert from 'node:assert/strict';
import {Wanderings} from '../src/jianghu/field.js';
import {Meeting} from '../src/jianghu/meetings.js';
import {roadPlay} from '../src/jianghu/dialogue/road-play.js';
import {makePlay} from '../src/study/dialogue/play.js';

// No game loop, archive or browser storage. Keep the real journal transaction,
// sight line, choice validation and the continuation across a failed write.
function scene({score=0,blocked=false}={}){
  const site={id:'road:home',kind:'road',zone:'forest',x:0,y:0};
  const route={id:'wild:1,0',kind:'wild',zone:'forest',x:480,y:0};
  const j=Object.create(Wanderings.prototype);
  for(const key of ['notes','progress','clears','rankByZone','chests','pages','social','standing','clues','pendingWishes'])j[key]=new Map();
  Object.assign(j,{locals:[site],localRoutes:[site,route],clock:0,watchTime:0,refresh(){},change(){}});
  j.standing.set(site.zone,score);
  const g={jianghu:j,p:{x:70,y:0,hp:75,maxHP:100},travel:{book:{herbs:0}},fx:{},sound(){},
    land:{near:()=>blocked?[{solid:true,kind:'rock',x:420,y:0,r:100}]:[]}};
  const t={j,g,site,writes:[],ok:true,seen:new Set()};
  function open(){
    const m=t.meeting=new Meeting(g,{site,x:0,y:0},key=>{t.writes.push(key);return t.ok});
    function send(id,finish){
      const value=m.choose(id);
      if(m.retry){t.retry=()=>send('retry',finish);return}
      if(!value.closed)finish(value);
    }
    t.play=roadPlay(m,send,t.seen);
    t.play.v.reduced=true;
  }
  t.open=open;open();return t;
}
function to(play,key){
  for(let i=0;i<15&&play.v.key!==key;i++){
    assert.ok(!play.v.node.choices,'不可跳过选择 '+play.v.key);
    play.update(.3);if(play.v.key!==key)play.advance();
  }
  assert.equal(play.v.key,key);play.update(.5);
}
function pick(play,id){
  const i=play.v.node.choices.findIndex(a=>a[1]===id);
  assert.notEqual(i,-1,id);play.choose(i);
}
function find(play,id='point'){
  to(play,'question');pick(play,id);to(play,'decide');
}
test('归还前不发药，写入失败回滚，重试后再演递物，重访不重领',()=>{
  const t=scene({score:2}),{play,g,j}=t;
  find(play,'child');assert.match(play.v.log.flat().join(''),/束脩/);
  t.ok=false;pick(play,'give');
  assert.equal(play.v.key,'decide');assert.equal(j.notes.size,0);
  assert.equal(g.travel.book.herbs,0);assert.equal(j.social.size,0);
  t.ok=true;t.retry();assert.equal(play.v.key,'give');
  assert.equal(g.travel.book.herbs,1);assert.equal(j.notes.size,1);
  to(play,'end');assert.match(play.v.status[1],/松风林乡评 不变/);
  assert.deepEqual(play.v.node.choices.map(a=>a[1]),['ask','cancel']);
  pick(play,'cancel');assert.ok(t.meeting.closed);
  t.open();assert.equal(t.play.v.key,'end');assert.match(t.play.v.node.aside,/不再结算/);
  t.play.update(1);pick(t.play,'ask');assert.equal(t.play.v.key,'directions');
  assert.deepEqual(t.play.v.node.choices.map(a=>a[1]),['cancel']);
  assert.equal(g.travel.book.herbs,1);assert.equal(t.writes.filter(k=>k.startsWith('event/')).length,2);
});
test('问路按本地乡评给出线索，失败可重试，接谈仍可原样放下',()=>{
  const t=scene({score:1}),{play,j}=t;
  to(play,'question');t.ok=false;pick(play,'ask');assert.equal(j.clues.size,0);
  t.ok=true;t.retry();assert.equal(play.v.key,'directions');assert.equal(j.clues.size,1);
  assert.match(play.v.node.text,/野箱/);play.update(.4);pick(play,'resume');
  find(play);pick(play,'leave');to(play,'end');pick(play,'cancel');
  assert.equal(j.notes.size,0);assert.equal(j.social.size,0);assert.ok(t.meeting.closed);
});
test('视线突变后按下确认只更新警示，旧按压失效，重试沿用确认时的目击',()=>{
  const t=scene(),{play,j}=t;
  find(play);pick(play,'risk');play.update(.5);
  assert.ok(play.v.watched);
  j.watchTime=6.1;pick(play,'take');
  assert.equal(play.v.key,'risk');assert.ok(!play.v.watched);assert.equal(j.notes.size,0);
  const serial=play.v.serial;
  j.watchTime=12.2;t.meeting.refresh();play.refresh();
  assert.ok(play.v.watched);pick(play,'take');assert.equal(t.writes.length,0);
  play.update(.5);play.choose(1,serial);assert.equal(t.writes.length,0);
  t.ok=false;pick(play,'take');assert.equal(j.notes.size,0);
  j.watchTime=18.3;t.ok=true;t.retry();
  assert.equal(play.v.key,'exposed');assert.match(play.v.status[1],/－1/);
  assert.equal(j.standing.get('forest'),-1);assert.equal(j.notes.get(t.site.id).code,'exposed');
});
test('遮挡可阻止目击，收手不记账，重新开口后私取只结算一次',()=>{
  const t=scene({blocked:true});
  find(t.play);pick(t.play,'risk');t.play.update(.3);pick(t.play,'cancel');
  assert.ok(t.meeting.closed);assert.equal(t.writes.length,0);
  t.open();find(t.play);pick(t.play,'risk');t.play.update(.5);
  assert.equal(t.play.v.watched,false);pick(t.play,'take');
  assert.equal(t.play.v.key,'kept');assert.equal(t.writes.length,1);
  assert.equal(t.j.standing.get('forest'),0);assert.equal(t.g.travel.book.herbs,0);
});
test('回看冻结时钟，自动和已读快进停在选项，样稿的重播不进入正式事件',()=>{
  const {play}=scene();const {v}=play;
  v.panel=true;play.update(10);assert.equal(v.clock,0);
  v.panel=false;v.auto=true;v.fast=true;
  for(let i=0;i<200;i++)play.update(.1);
  assert.equal(v.key,'question');assert.equal(v.node.choices.length,4);
  const study=makePlay();study.v.reduced=true;find(study);pick(study,'give');to(study,'end');
  assert.deepEqual(study.v.node.choices.map(a=>a[1]),['opening','decide']);
});
test('旧纪事重访按三种结果续谈，商人不认出未被目击的少侠，不追加奖励或乡评',()=>{
  for(const [code,words] of [['returned','死结'],['kept','再找一遍'],['exposed','指给我看了']]){
    const t=scene();t.meeting.close();t.j.notes.set(t.site.id,{kind:'road',code});t.open();
    const {play}=t;
    to(play,'end');const status=play.v.status;
    pick(play,'reunion');to(play,'answer');assert.ok(play.v.node.text.includes(words));
    to(play,'end');assert.deepEqual(play.v.status,status);
    assert.deepEqual(play.v.node.choices.map(a=>a[1]),['ask','cancel']);
    assert.equal(t.writes.length,0);assert.equal(t.j.social.size,0);
    assert.equal(t.g.travel.book.herbs,0);
  }
});
