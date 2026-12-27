import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {Wanderings} from '../src/jianghu/field.js';
import {letterScene,letterClue} from '../src/jianghu/letter.js';
import {Meeting} from '../src/jianghu/meetings.js';

const pine={id:'story:1,0',kind:'forest',zone:'forest',x:0,y:0};
const reed={id:'story:0,0',kind:'field',zone:'field',x:0,y:0};
const ids=page=>page.actions.map(a=>a.id);
function journey(){
  const g=new Game({seed:'paper-kite',wide:true,quiet:true});
  new FieldKit().attach(g);
  const j=g.jianghu=new Wanderings(g);
  const settle=(site,code,save=()=>true)=>j.settle(g,site,code,save);
  return {g,j,settle};
}

test('收信可指路，添火后能问线圈或收回，交信后重访有回音且不再入账',()=>{
  const {g,j}=journey();
  const talk=(s,part,save=()=>true)=>new Meeting(g,{...s,site:s,part},save);
  const letter=talk(reed,'letter');
  letter.choose('letter');
  const hearth=j.letterHearth(g);
  assert.ok(hearth);
  assert.equal(j.ledger(g).near[0].id,hearth.id);
  assert.equal(letter.choose('follow_letter').closed,true);
  assert.equal(j.tracked.id,hearth.id);
  const fire=talk(pine,'fire');
  assert.equal(fire.choose('fire').actions[0].id,'offer');
  assert.match(fire.choose('offer').body,/斜松|信封/);
  assert.match(fire.choose('read_knot').body,/小指/);
  fire.choose('cancel');assert.ok(j.hasLetter());
  let ok=false;
  const retry=talk(pine,'deliver',()=>ok);
  retry.choose('read_knot');retry.choose('reply');
  assert.ok(j.hasLetter());ok=true;retry.choose('retry');assert.ok(!j.hasLetter());
  assert.match(j.describe(reed.id,'letter',true).detail,/已把它交给/);
  const before=j.snapshot();
  const again=talk(reed,'remember');
  assert.equal(again.model.seal,'回音');assert.deepEqual(ids(again.model),['cancel']);
  again.choose('reply');assert.deepEqual(j.snapshot(),before);
});

test('断鸢家书只在已点火的松林交付，追问不拆信，写入失败后仍可原样重试',()=>{
  const {g,j,settle}=journey();
  for(const page of [letterScene,letterClue])assert.equal(page(j,pine,false),null);
  assert.ok(settle(reed,'letter'));
  assert.equal(letterScene(j,pine,false),null);
  assert.ok(settle(pine,'fire'));
  assert.equal(letterClue(j,reed,false),null);
  const before=j.snapshot(),kit=g.travel.snapshot(true),hp=g.p.hp;
  const start=letterScene(j,pine,false),question=letterClue(j,pine,false);
  assert.deepEqual(ids(start),['reply','read_knot','cancel']);
  assert.deepEqual(ids(question),['reply','cancel']);
  assert.deepEqual(j.snapshot(),before);assert.ok(j.hasLetter());
  assert.equal(settle(pine,'reply',()=>false),false);
  assert.deepEqual(letterClue(j,pine,false),question);
  assert.ok(settle(pine,'reply'));assert.equal(settle(pine,'reply'),false);
  assert.deepEqual(j.snapshot().notes,[...before.notes,['letter:reply','forest','reply']]);
  assert.deepEqual(g.travel.snapshot(true),kit);assert.equal(g.p.hp,hp);
  for(const page of [letterScene,letterClue])assert.equal(page(j,pine,false),null);
});

test('借火人看本地乡评，鸢线随药草改变，追问照应最近一次助人经历',()=>{
  const {g,j,settle}=journey();
  assert.ok(settle(pine,'fire'));assert.ok(settle(reed,'letter'));
  const ask=()=>letterClue(j,pine,g.travel.book.herbs>0);
  const plain=ask();
  assert.doesNotMatch(plain.aside,/木雀|青石桥/);
  const small=(id,kind,zone='forest')=>({...pine,id:'small:'+id,kind,zone});
  assert.ok(settle(small(1,'villager','field'),'home'));
  assert.match(ask().aside,/青石桥/);assert.equal(ask().body,plain.body);
  assert.ok(settle(small(2,'road'),'exposed'));
  const guarded=ask();assert.notEqual(guarded.body,plain.body);
  assert.ok(settle(small(3,'injured'),'bind'));assert.match(ask().aside,/布边.*木雀/);
  assert.ok(settle(small(4,'doctor'),'medicine'));assert.equal(g.travel.book.herbs,1);
  assert.match(letterScene(j,pine,true).aside,/枫露草/);assert.match(ask().title,/枫露草/);
  assert.ok(settle(small(5,'injured'),'aid'));assert.equal(g.travel.book.herbs,0);
  assert.match(ask().aside,/木雀.*回窝/);assert.doesNotMatch(ask().title,/枫露草/);
  assert.ok(settle(small(6,'road'),'returned'));
  const trusted=ask();
  assert.notEqual(trusted.body,guarded.body);assert.notEqual(trusted.body,plain.body);
  assert.deepEqual(ids(trusted),ids(guarded));assert.ok(j.hasLetter());
});
