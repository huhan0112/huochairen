import test from 'node:test';
import assert from 'node:assert/strict';
import {Wanderings} from '../src/jianghu/field.js';
import {Meeting} from '../src/jianghu/meetings.js';
import {encounterPlay} from '../src/jianghu/dialogue/encounter-play.js';
import {doctor} from '../src/jianghu/dialogue/doctor.js';
import {injured} from '../src/jianghu/dialogue/injured.js';
import {villager} from '../src/jianghu/dialogue/villager.js';

// Keep the actual Meeting and journal transaction. No running world or storage.
function encounter(script,herbs=0){
  const site={id:'small:1',kind:script.kind,zone:'hills',x:0,y:0};
  const j=Object.create(Wanderings.prototype);
  for(const key of ['notes','progress','clears','rankByZone','chests','pages','social','standing','clues','pendingWishes'])j[key]=new Map();
  Object.assign(j,{refresh(){},change(){},clock:0,watchTime:0});
  const book={herbs,spentHerbs:0,foundHerbs:herbs};
  const g={jianghu:j,p:{x:10,y:0,hp:80,maxHP:100},travel:{book},fx:{},sound(){}};
  const state={j,book,site,ok:true,writes:[],seen:new Set(),open};
  function open(){
    const m=state.meeting=new Meeting(g,{site,x:0,y:0},key=>{
      state.writes.push(key);return state.ok;
    });
    function send(id,after){
      const value=m.choose(id);
      if(m.retry){state.retry=()=>send('retry',after);return}
      if(!value.closed)after(value);
    }
    state.play=encounterPlay(script,m,send,state.seen);
    state.play.v.reduced=true;
  }
  open();return state;
}
function to(play,key){
  for(let i=0;i<24&&play.v.key!==key;i++){
    assert.ok(!play.v.node.choices,'不可越过选择 '+play.v.key);
    play.update(.35);
    if(play.v.key!==key)play.advance();
  }
  assert.equal(play.v.key,key);play.update(.5);
}
function choose(play,id){
  const index=play.v.node.choices.findIndex(a=>a[1]===id);
  assert.notEqual(index,-1,id);play.choose(index);
}
const ids=play=>play.v.node.choices.map(a=>a[1]);

test('没有枫露草时赠药不可选，仍可裹伤，离开后也可再谈',()=>{
  const t=encounter(injured);
  to(t.play,'question');assert.deepEqual(ids(t.play),['aid','bind','cancel']);
  assert.ok(t.play.v.node.choices.find(a=>a[1]==='aid')[3]);
  choose(t.play,'aid');assert.equal(t.play.v.key,'question');
  assert.deepEqual(t.writes,[]);assert.equal(t.j.notes.size,0);
  choose(t.play,'cancel');assert.ok(t.meeting.closed);
  t.open();to(t.play,'question');choose(t.play,'bind');to(t.play,'end');
  assert.equal(t.book.herbs,0);assert.equal(t.book.spentHerbs,0);
  assert.equal(t.j.notes.get(t.site.id).code,'bind');assert.equal(t.writes.length,1);
});

for(const [script,id,start,earned,spent,score] of [
  [injured,'aid',1,0,1,1],
  [injured,'bind',1,0,0,0],
  [doctor,'medicine',0,1,0,null],
  [villager,'home',0,0,0,1]
]){
  test(`${script.title} · ${script.choices[id].label}写入失败回滚，重试和重访只结算一次`,()=>{
    const t=encounter(script,start),{j,site,book,play}=t;
    assert.equal(play.v.key,'opening');to(play,'question');
    assert.deepEqual(ids(play),t.meeting.actions.map(a=>a.id));
    const before=structuredClone(book),serial=play.v.serial;
    t.ok=false;choose(play,id);
    assert.equal(play.v.key,'question');assert.equal(play.v.serial,serial);
    assert.deepEqual(book,before);assert.equal(j.notes.size,0);assert.equal(j.social.size,0);
    assert.equal(j.standing.size,0);assert.equal(typeof t.retry,'function');
    t.ok=true;t.retry();to(play,'end');
    assert.deepEqual(book,{herbs:start+earned-spent,spentHerbs:spent,foundHerbs:start+earned});
    assert.deepEqual(j.notes.get(site.id),{kind:script.kind,code:id});
    assert.equal(j.standing.get(site.zone),score??undefined);
    assert.equal(j.social.size,score===null?0:1);
    assert.deepEqual(ids(play),['cancel']);assert.equal(play.v.status[0],t.meeting.model.title);
    assert.ok(play.v.log.some(([,text])=>text===script.choices[id].lines[0].text));
    const settled=structuredClone({book,notes:j.notes,social:j.social,standing:j.standing});
    choose(play,'cancel');assert.ok(t.meeting.closed);
    t.open();to(t.play,'end');
    assert.ok(t.play.v.log.some(([,text])=>text===script.revisit[id][0].text));
    assert.deepEqual(ids(t.play),['cancel']);choose(t.play,'cancel');
    assert.deepEqual({book,notes:j.notes,social:j.social,standing:j.standing},settled);
    assert.deepEqual(t.writes,Array(2).fill(`event/${site.id}/${id}`));
  });
}
