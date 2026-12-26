import test from 'node:test';
import assert from 'node:assert/strict';
import {Archive,restore,unpack} from '../src/archive.js';
import {need,oldCost} from '../src/growth.js';
import {source} from './scroll-fixtures.mjs';

for(const version of [2,3,4,5,6,7])test(`第 ${version} 版旧槽升级至 v8，原卷、备份和正式／预览进度各自保留`,()=>{
  const files=new Map(),storage={getItem:k=>files.get(k)??null,setItem:(k,v)=>files.set(k,v)};
  const data=source(version);
  assert.equal(data.schema,version);
  const live=new Archive(storage),preview=new Archive(storage,{preview:true});
  const raw=JSON.stringify(data);
  files.set('inkbound.scroll.hero.0',raw);
  assert.equal(preview.read(0).raw,null);
  assert.equal(preview.backup(0),null);

  function migrate(book,original){
    const f=book.read(0);
    assert.equal(f.legacy,true);assert.equal(f.raw,original);assert.equal(f.data.schema,version);
    book.open(0,f.raw);
    assert.ok(book.preserve());
    const g=restore(f.data);
    book.save(g,`upgrade/${version}`);book.close();
    assert.equal(files.get(book.legacy+'0'),original);
    assert.equal(book.backup(0).raw,original);
    const reopened=new Archive(storage,{preview:book.preview}),v=reopened.read(0);
    assert.equal(v.legacy,false);assert.equal(v.data.schema,8);
    assert.equal(v.data.scroll.mode,'normal');assert.equal(v.data.scroll.revision,1);
    assert.equal(v.data.scroll.receipt,`${v.data.scroll.id}/upgrade/${version}`);
    reopened.open(0,v.raw);
    const h=restore(v.data),level=f.data.run.history.length+1;
    assert.equal(h.run.level,level);assert.deepEqual(h.run.history,f.data.run.history);
    assert.equal(h.run.xp,version===2?Math.floor(f.data.run.xp*need(level)/oldCost(level)):f.data.run.xp);
    assert.deepEqual([h.land.seed,h.p.x,h.p.y,h.p.hp,h.age],[f.data.seed,f.data.x,f.data.y,f.data.hp,f.data.age]);
    assert.deepEqual(h.land.edits,unpack(f.data.world));
    if(version===2)assert.ok(h.land.legacy.size>=9);
    if(version===3)assert.deepEqual(h.land.due,g.land.due);
    if(version===4)assert.deepEqual(h.travel.gear,f.data.kit.gear);
    if(version>=5&&version<=6){
      for(const k of ['stacks','materials','worn','glamour'])assert.deepEqual(v.data.kit[k],f.data.kit[k]);
    }
    if(version===7){
      assert.deepEqual(h.passage.snapshot(),f.data.passage);
      assert.deepEqual(v.data.skills,f.data.skills);
      assert.equal(h.jianghu.legacyCount,1);assert.equal(h.jianghu.standing.size,0);
      assert.deepEqual(v.data.jianghu.notes,f.data.jianghu.notes);
    }
    h.age+=1;reopened.save(h);reopened.close();
    const saved=book.read(0);
    assert.equal(saved.data.scroll.id,v.data.scroll.id);assert.equal(saved.data.scroll.revision,2);
    assert.equal(saved.data.age,f.data.age+1);assert.deepEqual(saved.data.run,v.data.run);
    assert.equal(files.get(book.legacy+'0'),original);assert.equal(book.backup(0).raw,original);
    return saved;
  }

  const actual=migrate(live,raw);
  assert.equal(preview.read(0).raw,null);assert.equal(preview.backup(0),null);
  const other=JSON.stringify({...data,age:data.age+12});
  files.set('inkbound.preview.scroll.hero.0',other);
  const trial=migrate(preview,other);
  assert.notEqual(trial.data.scroll.id,actual.data.scroll.id);
  assert.equal(live.read(0).raw,actual.raw);assert.equal(live.backup(0).raw,raw);
  assert.equal(files.get('inkbound.scroll.hero.0'),raw);
});
