import test from 'node:test';
import assert from 'node:assert/strict';
import {Archive,snapshot,validate} from '../src/archive.js';
import {Game} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {Wanderings} from '../src/jianghu/field.js';
import {letterFixture,memoryStore,reopen} from './letter-fixture.mjs';

const ids=m=>m.actions.map(a=>a.id);
const state=g=>[g.jianghu.snapshot(),g.travel.snapshot(true),g.scroll.revision];

function firstKite(){
  const g=new Game({seed:'Reed',wide:true,quiet:true});
  new FieldKit().attach(g);g.jianghu=new Wanderings(g);
  const archive=new Archive(memoryStore());
  archive.open(0,null);archive.save(g);archive.close();
  const run=reopen(archive.storage);
  const start=run.talk(run.reed,'begin','unravel');
  assert.match(start.model.body,/向东.*收信.*向西.*药包.*折返/);start.close();
  return run;
}

test('Reed 拾线后手册和场景优先指向家书，东行途中重载仍可收信和追踪借火人',()=>{
  const {g,j,reed,archive,talk}=firstKite();
  const target=j.points.find(p=>p.id===reed.id&&p.part==='letter');
  assert.equal(j.guide(j.tracked),target);assert.ok(target.x>reed.x);
  assert.match(j.ledger(g).near[0].detail,/^东.*收信.*西侧药包.*二选一/);
  const west=talk(reed,'herb');assert.match(west.model.body,/家书.*飞走/);west.choose('cancel');
  assert.equal(g.travel.book.herbs,0);assert.equal(j.done(reed),false);
  for(const x of [1230,1350]){
    g.p.x=x;g.land.stream(x,g.p.y,g.cam.halfW,g.cam.halfH);g.passage.observe(g);j.refresh(g);
    assert.equal(j.guide(j.tracked).part,'letter');
    assert.match(j.ledger(g).near[0].detail,/^东.*收信/);
  }
  archive.save(g);archive.close();
  const next=reopen(archive.storage);
  assert.match(next.j.ledger(next.g).near.find(v=>v.id===reed.id).detail,/^东.*收信/);
  assert.equal(next.j.guide(next.j.track(reed.id)).part,'letter');
  const letter=next.talk(next.reed,'letter','letter');
  assert.ok(next.j.hasLetter());assert.ok(ids(letter).includes('follow_letter'));
  letter.choose('follow_letter');assert.equal(next.j.tracked.kind,'forest');
  next.archive.close();
});

test('看过东边家书仍能折返取药，重载重访只领一株枫露草',()=>{
  const {g,j,reed,talk,archive}=firstKite();
  const east=talk(reed,'letter');assert.match(east.model.body,/药包.*取不回来/);east.choose('cancel');
  assert.equal(j.done(reed),false);assert.equal(j.hasLetter(),false);
  talk(reed,'herb','herb').close();
  assert.equal(g.travel.book.herbs,1);assert.equal(j.tracked,null);
  const paid=archive.read(0).raw;archive.close();
  const next=reopen(archive.storage);
  assert.equal(next.j.notes.get(reed.id).code,'herb');assert.equal(next.j.hasLetter(),false);
  assert.deepEqual(next.j.points.filter(p=>p.id===reed.id).map(p=>p.part),['remember']);
  const again=next.talk(next.reed,'remember');assert.deepEqual(ids(again),['cancel']);
  again.choose('herb');again.choose('letter');again.close();
  assert.equal(next.g.travel.book.herbs,1);assert.equal(next.archive.read(0).raw,paid);
  next.archive.close();
});

test('交信后另遇纸鸢只可取药或放飞，不再指引收信',()=>{
  const {g,j,talk,archive}=letterFixture();
  const other=j.getArea(g.land,-1,1).find(s=>s.kind==='field');
  const start=talk(other,'begin','unravel');
  assert.match(start.model.body,/向西取药.*向东放飞纸鸢/);assert.doesNotMatch(start.model.body,/收信|家书/);start.close();
  assert.equal(j.guide(j.tracked).part,'herb');
  assert.doesNotMatch(j.ledger(g).near.find(v=>v.id===other.id).detail,/收信/);
  const kite=talk(other,'letter');assert.deepEqual(ids(kite),['release','cancel']);
  kite.choose('release');assert.equal(j.notes.get(other.id).code,'release');
  kite.close();archive.close();
});

for(const [code,cost,echo] of [['return_aid',1,/已经不疼了/],['return_knot',0,/换我教爹/]]){
  test(`Reed 异地交信后从画卷找回原芦花原，${code} 只结算一次`,()=>{
    const first=letterFixture(),{storage}=first.archive;
    const far=first.archive.read(0).data;first.archive.close();
    const {g,j,reed,pine,talk,archive}=reopen(storage);
    assert.deepEqual(far.jianghu.notes.slice(-3),[[reed.id,'field','letter'],[pine.id,'forest','fire'],['letter:reply','forest','reply']]);
    assert.ok(!j.localRoutes.some(s=>s.id===reed.id));
    assert.deepEqual(j.returnSite,reed);assert.equal(j.ledger(g).near[0].id,reed.id);
    assert.equal(j.track(reed.id).id,reed.id);assert.deepEqual([g.p.x,g.p.y],[far.x,far.y]);
    assert.match(talk(reed,'remember').model.body,/他用小指/);
    assert.equal(j.standing.get('forest'),1);
    const m=talk(reed,'return');assert.deepEqual(ids(m),['return_aid','return_knot','cancel']);
    assert.equal(m.choose(code).seal,'回访');
    const paid=archive.read(0);
    assert.equal(paid.data.scroll.revision,far.scroll.revision+1);
    assert.equal(paid.data.scroll.receipt,`${far.scroll.id}/event/letter:return/${code}`);
    assert.deepEqual(paid.data.jianghu.notes,[...far.jianghu.notes,['letter:return','field',code]]);
    assert.deepEqual(paid.data.jianghu.social,[...far.jianghu.social,
      ['letter:return',{zone:'field',x:reed.x,y:reed.y,before:0,after:cost}]]);
    assert.deepEqual(paid.data.kit.materials,cost?[]:[['maple-herb',1]]);
    assert.equal(paid.data.kit.spentHerbs,cost);assert.equal(paid.data.kit.foundHerbs,1);
    m.choose('return_aid');m.choose('return_knot');m.close();archive.close();
    const next=reopen(storage);
    assert.equal(next.j.standing.get('field'),cost);assert.equal(next.j.returnSite,null);
    assert.equal(next.g.travel.book.herbs,1-cost);assert.equal(next.j.focus,null);
    const again=next.talk(next.reed,'remember');
    assert.match(again.model.body,echo);assert.deepEqual(ids(again),['cancel']);
    again.choose('return_aid');again.choose('return_knot');again.close();
    assert.equal(next.archive.read(0).raw,paid.raw);
    assert.deepEqual(next.j.snapshot(),paid.data.jianghu);
  });
}

test('交信与赠药连续写入失败，保留原选择，重试只产生一笔新记录',()=>{
  const {g,archive,pine,reed,talk}=letterFixture({deliver:false});
  const {storage}=archive,write=storage.setItem;
  for(const [site,part,action] of [[pine,'deliver','reply'],[reed,'return','return_aid']]){
    const m=talk(site,part),body=m.model.body,choices=ids(m);
    const before=archive.read(0),live=structuredClone(state(g));
    let attempts=0;
    storage.setItem=(k,v)=>{
      if(++attempts<=2)throw new DOMException('空间不足','QuotaExceededError');
      write(k,v);
    };
    for(const id of [action,'retry']){
      m.choose(id);assert.equal(m.model.body,body);assert.deepEqual(ids(m),['retry',...choices]);
      assert.ok(m.actions.every(a=>['retry','cancel'].includes(a.id)||a.disabled));
      m.choose('return_knot');m.choose(action);
      assert.deepEqual(state(g),live);assert.equal(archive.read(0).raw,before.raw);
    }
    m.choose('retry');m.choose('retry');m.choose(action);m.close();
    assert.equal(attempts,3);
    const saved=archive.read(0).data;
    assert.equal(saved.scroll.revision,before.data.scroll.revision+1);
    assert.equal(saved.jianghu.notes.length,before.data.jianghu.notes.length+1);
    assert.equal(saved.jianghu.notes.at(-1)[2],action);
    assert.deepEqual(state(reopen(storage).g),state(g));
  }
});

test('已交信的第七版旧卷升级后可以系线，旧槽与备份原样保留',()=>{
  const {g}=letterFixture({merchant:false,layout:1});
  g.scroll=null;
  const old=snapshot(g);assert.equal(old.schema,7);assert.equal(old.jianghu.version,1);
  const raw=JSON.stringify(old),storage=memoryStore(),slot=new Archive(storage);
  storage.setItem(slot.legacy+0,raw);
  const {archive,g:hero}=reopen(storage);assert.ok(archive.preserve());
  archive.save(hero,'upgrade/7');archive.close();
  const migrated=reopen(storage);
  assert.equal(migrated.j.legacyCount,old.jianghu.notes.length);
  const m=migrated.talk(migrated.reed,'return','ask_return');
  assert.ok(m.actions.find(a=>a.id==='return_aid').disabled);
  m.choose('return_aid');assert.ok(!m.retry);m.choose('return_knot');
  const saved=slot.read(0).data;
  assert.equal(saved.schema,8);assert.equal(saved.jianghu.legacyCount,old.jianghu.notes.length);
  assert.deepEqual(saved.jianghu.notes,[...old.jianghu.notes,['letter:return','field','return_knot']]);
  assert.equal(saved.kit,undefined);assert.equal(slot.backup(0).raw,raw);
  assert.equal(storage.getItem(slot.legacy+0),raw);
  assert.equal(reopen(storage).j.returnSite,null);
});

test('拒读错误的家书顺序、地点、回访结局、乡评与药草账，不覆写原始记录',()=>{
  const {archive,reed,talk}=letterFixture();
  talk(reed,'return','return_aid');
  const good=archive.read(0).data;
  const slot=new Archive(memoryStore()),key=slot.prefix+0;
  for(const [label,edit] of [
    ['未拾信',v=>v.notes.splice(1,1)],['未点火',v=>v.notes.splice(2,1)],
    ['未交信',v=>v.notes.splice(3,1)],['先回访后交信',v=>v.notes.push(v.notes.splice(3,1)[0])],
    ['重复回访',v=>v.notes.push(v.notes.at(-1))],['未知结局',v=>v.notes.at(-1)[2]='release'],
    ['错误地貌',v=>v.notes.at(-1)[1]='forest'],['冒用普通地点',v=>v.notes.at(-1)[0]='story:-1,1'],
    ['非原拾信处',v=>v.notes[1][0]='story:-1,1'],['错误坐标',v=>v.social.at(-1)[1].x++],
    ['虚增乡评',v=>v.social.at(-1)[1].after=2],['缺少乡评',v=>v.social.pop()],
    ['未耗药',(_,kit)=>{kit.spentHerbs=0;kit.materials=[['maple-herb',1]]}],
    ['伪装旧纪事',v=>{v.legacyCount=v.notes.length;v.social=[]}]
  ]){
    const bad=structuredClone(good);edit(bad.jianghu,bad.kit);
    assert.throws(()=>validate(bad),label);
    const raw=JSON.stringify(bad);slot.storage.setItem(key,raw);
    assert.equal(slot.read(0).damaged,true,label);assert.equal(slot.storage.getItem(key),raw);
  }
});
