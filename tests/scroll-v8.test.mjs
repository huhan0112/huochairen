import test from 'node:test';
import assert from 'node:assert/strict';
import {Archive,restore,snapshot,validate} from '../src/archive.js';
import {newScroll} from '../src/scroll-record.js';
import {commitSeal,commitTideBreak} from '../src/settlement.js';
import {Game} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {Journey,need} from '../src/growth.js';
import {SealTrial} from '../src/seal/trial.js';
import {STEP} from '../src/math.js';

function memory(){
  const m=new Map();
  return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
}
function hero(){
  const g=new Game({seed:'Archive',wide:true,quiet:true});
  new FieldKit().attach(g);return g;
}
test('old source stays read only, a damaged slot and a cleared marker both suppress fallback',()=>{
  const storage=memory(),a=new Archive(storage),b=new Archive(storage,{preview:true});
  const raw=JSON.stringify(snapshot(hero()));
  storage.setItem(a.legacy+0,raw);
  assert.ok(a.read(0).legacy);assert.equal(b.read(0).data,null);
  a.open(0,raw);assert.ok(a.preserve());const g=restore(a.read(0).data);
  a.save(g,'upgrade/7');const v=a.read(0);
  assert.equal(v.data.schema,8);assert.equal(v.data.scroll.mode,'normal');
  assert.equal(a.backup(0).raw,raw);assert.equal(storage.getItem(a.legacy+0),raw);
  a.remove(0,v.raw);assert.equal(a.read(0).data,null);
  assert.throws(()=>a.save(g));a.import(0,raw);
  assert.equal(a.read(0).data.scroll.revision,3);
  storage.setItem(a.prefix+0,'bad');assert.ok(a.read(0).damaged);
  assert.equal(storage.getItem(a.legacy+0),raw);assert.throws(()=>a.import(0,raw));
});
test('hardcore field death locks before reset, failed terminal write is retryable, no old page can revive it',()=>{
  const storage=memory(),a=new Archive(storage),stale=new Archive(storage),g=hero();
  g.scroll=newScroll('permadeath');g.run=new Journey({history:[[1,0],[2,0]]});
  a.open(0,null);a.save(g);const v=a.read(0);stale.open(0,v.raw);
  assert.throws(()=>a.import(1,v.raw));assert.ok(a.preserve());assert.equal(a.backup(0),null);
  g.p.hp=1;g.p.immune=0;g.wound({x:10,y:0,kind:0,cause:'刀锋'});
  assert.ok(g.ended);assert.equal(g.run.level,3);g.tick(STEP);assert.equal(g.time,0);
  assert.throws(()=>a.save(g));
  const write=storage.setItem;storage.setItem=()=>{throw Error('quota')};
  assert.throws(()=>a.end(g));storage.setItem=write;
  const end=a.end(g);assert.equal(end.level,3);assert.equal(end.cause,'刀锋');
  assert.equal(a.read(0).ended.hp,undefined);
  assert.throws(()=>stale.save(restore(v.data)));
  a.remove(0,a.read(0).raw);
  const replay=JSON.parse(v.raw);replay.scroll.mode='normal';
  assert.throws(()=>a.import(0,JSON.stringify(replay)));
});
test('a partially acknowledged write has exactly one revision and rejects invalid metadata',()=>{
  const storage=memory(),a=new Archive(storage),g=hero();a.open(0,null);
  const write=storage.setItem;storage.setItem=(k,v)=>{write(k,v);throw Error('lost reply')};
  a.save(g,'tide/0');
  const d=a.read(0).data;
  assert.equal(d.scroll.revision,1);assert.equal(d.scroll.receipt,d.scroll.id+'/tide/0');
  for(const patch of [{mode:'other'},{revision:-1},{retired:[d.scroll.id]},{layout:3}])
    assert.throws(()=>validate({...d,scroll:{...d.scroll,...patch}}));
  assert.throws(()=>validate({...d,medicine:18.1}));
});
test('写入后首次核读失败时只认原候选，切槽不继承候选',()=>{
  const storage=memory(),a=new Archive(storage),g=hero();
  a.open(0,null);a.save(g,'create');
  const read=storage.getItem,write=storage.setItem;
  let fail=false,writes=0;
  storage.setItem=(k,v)=>{write(k,v);writes++;fail=true};
  storage.getItem=k=>{if(fail){fail=false;throw Error('read-back')}return read(k)};
  assert.throws(()=>a.save(g,'room/1'));
  const written=read(a.prefix+0);
  a.save(g,'room/1');assert.equal(writes,1);assert.equal(a.raw,written);
  assert.equal(g.scroll.revision,2);assert.deepEqual(g.scroll,JSON.parse(written).scroll);
  assert.throws(()=>a.save(g,'room/2'));assert.ok(a.candidate);
  a.close();a.open(1,null);assert.equal(a.candidate,null);
});
test('主卷和副本拒绝孤立的重生时钟、错位地物及非法用药账',()=>{
  const storage=memory(),a=new Archive(storage),g=hero();
  g.travel.book.fieldTime=1;a.open(0,null);a.save(g);
  const good=a.read(0).data;
  for(const change of [
    d=>d.until=[['0,0',10,1]],d=>d.world=[['bad','1']],
    d=>d.forming=[['0,0#7',.2]],d=>delete d.kit.spentHerbs,d=>d.kit.spentHerbs++
  ]){
    const d=structuredClone(good);change(d);
    const text=JSON.stringify(d);
    storage.setItem(a.prefix+0,text);storage.setItem(a.prefix+'0.backup',text);
    assert.ok(a.read(0).damaged);assert.equal(a.backup(0),null);
    assert.throws(()=>a.import(1,text));assert.equal(a.read(1).raw,null);
  }
});
test('普通卷重生保留已经取得的突破，独立副本失败不终结绝命卷',()=>{
  const g=hero();g.scroll=newScroll('normal',2);
  g.passage.stage=4;
  for(const x of Object.values(g.passage.volumes))Object.assign(x,{advanced:true,inherited:true});
  g.run=new Journey({history:Array.from({length:30},()=>[1,0])});
  g.p.hp=1;g.wound({x:10,y:0,kind:0});
  const copy=restore(snapshot(g));
  assert.equal(copy.run.level,1);assert.ok(copy.passage.done);
  assert.ok(Object.values(copy.passage.volumes).every(x=>x.advanced));
  assert.equal(copy.stats.downs,1);assert.equal(copy.scroll.id,g.scroll.id);
  const field=hero();field.scroll=newScroll('permadeath',2);
  const trial=new SealTrial(0,{travel:{field,kit:field.travel,passage:field.passage,run:field.run.snapshot(),sword:0}});
  trial.p.hp=1;trial.wound({x:12,y:0,kind:0});
  assert.ok(trial.p.down);assert.ok(!field.ended);assert.equal(field.stats.downs,0);
});
test('maple gear, first victory, herbs, rest and pity are one frozen roll',()=>{
  const g=hero(),kit=g.travel,t={kit,id:'0,-1'},trial=new SealTrial(0);
  trial.status='won';
  const initial=structuredClone(kit.book);
  assert.equal(commitSeal(trial,t,()=>false),false);
  assert.deepEqual(kit.book,initial);assert.equal(kit.remaining(t.id),0);
  const draft=structuredClone(trial.draft.book);
  trial.collect=()=>assert.fail('must not roll twice');
  assert.ok(commitSeal(trial,t,()=>true));assert.ok(commitSeal(trial,t,()=>true));
  assert.deepEqual(kit.book,draft);assert.equal(kit.remaining(t.id),90);
});
test('failed 10th level breakthrough restores all three goods and reuses the exact offer',()=>{
  const g=hero();g.run=new Journey({history:Array.from({length:9},()=>[0,0]),xp:need(10)+35});
  g.passage.stage=3;const before=g.passage.epoch;
  let draft;
  assert.equal(commitTideBreak(g,()=>{draft=g.run.choices;return false}),false);
  assert.equal(g.run.level,10);assert.equal(g.run.xp,need(10)+35);
  assert.equal(g.passage.stage,3);assert.equal(g.passage.epoch,before);
  assert.ok(commitTideBreak(g,()=>true));assert.equal(g.run.choices,draft);assert.equal(g.run.xp,35);
  assert.equal(commitTideBreak(g,()=>true),false);
});
