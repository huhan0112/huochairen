import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {Journey,need} from '../src/growth.js';
import {FieldKit} from '../src/field-kit.js';
import {Archive,snapshot,restore} from '../src/archive.js';
import {example} from '../src/seal/trial.js';
import {compassAngle,steadySite,landmarkKey,OPEN,CYCLE,Passage} from '../src/passage.js';
import {materialGuide} from '../src/passage-guide.js';

function rank(g,n,xp=0){
  g.run=new Journey({history:example(1).history.slice(0,n-1),xp});
  g.p.hp=g.p.maxHP=g.run.stats.life;g.passage.observe(g);
}
function hero(n=10,xp=0){
  const g=new Game({seed:'tide-preview',wide:true,quiet:true});
  new FieldKit().attach(g);rank(g,n,xp);return g;
}
function move(g,s){
  g.p.x=s.x;g.p.y=s.y;g.passage.observe(g);
}
test('unexplored material clues have only one compass word, no coordinates or distance',()=>{
  const g=hero(5),p=g.passage;
  assert.equal(p.guideKind(g),'maple');
  assert.equal(materialGuide(g).action,'map');
  rank(g,10,need(10)+19);
  const old=p.snapshot(),page=materialGuide(g,p.gate);
  assert.equal(page.action,'listenBell');assert.equal(page.target,undefined);
  assert.equal(page.canEnter,false);assert.equal(page.ready,false);
  assert.ok(!page.detail.includes('步')&&page.detail.includes(p.guideBearing(g)));
  assert.equal(p.pin(landmarkKey(p.gate)),false);
  assert.deepEqual(p.snapshot(),old);
  for(const [i,label] of ['东','东南','南','西南','西','西北','北','东北'].entries()){
    assert.equal(compassAngle(label),i*Math.PI/4);
  }
  assert.equal(compassAngle('此处'),null);
});
test('the sign stays on a close tie but yields near a real entrance',()=>{
  const origin={x:-1000,y:0};
  const a={id:'a',kind:'bell',x:-2000,y:0},b={id:'b',kind:'bell',x:-75,y:0};
  assert.equal(steadySite(origin,a,b),a);
  assert.equal(steadySite({x:-900,y:0},a,b),b);
  const close={...a,x:-1480},closer={...b,x:-550};
  assert.equal(steadySite(origin,close,closer),closer);
});
test('G keeps manual and automatic goals separate across level changes and autosaves',()=>{
  const g=hero(5),p=g.passage;
  move(g,p.guide(g));
  const key=landmarkKey(p.guide(g));
  assert.ok(p.pin(key));assert.equal(p.toggleGuide(g),false);
  assert.equal(p.focusSite(),undefined);assert.equal(p.guide(g),null);
  assert.equal(restore(snapshot(g)).passage.focus,key);
  rank(g,10);
  assert.equal(p.guide(g).kind,'bell');assert.equal(p.toggleGuide(g),false);
  assert.ok(p.toggleGuide(g));assert.equal(p.focus,key);
  assert.equal(p.guide(g).kind,'bell');
  assert.ok(p.pin(''));assert.equal(p.snapshot().focus,'');
});
test('the next material, gate timing and overflow follow the same live passage',()=>{
  const g=hero(10,need(10)+17),p=g.passage;
  move(g,p.gate);
  const page=()=>materialGuide(g);
  assert.equal(page().action,'enter');assert.equal(page().next.n,3);
  p.advance(OPEN);
  assert.equal(page().canEnter,false);assert.equal(page().action,'gate');
  assert.match(page().time,/10:00/);
  p.advance(CYCLE-OPEN);
  for(let i=0;i<3;i++){
    const before=p.snapshot(),m=page();
    assert.equal(m.rows.filter(v=>v.state==='next').length,1);
    assert.equal(m.next,m.rows[i]);assert.deepEqual(p.snapshot(),before);
    assert.ok(p.settle(i));assert.equal(p.settle(i),false);
  }
  assert.equal(page().action,'ascend');assert.ok(p.ascend(g));
  assert.equal(g.run.level,11);assert.equal(g.run.xp,17);
  assert.ok(page().rows.every(r=>r.state==='used'));
  assert.equal(page().canEnter,false);assert.equal(page().action,'map');
});
test('receipts stay in the bag while the player earns missing XP again',()=>{
  const g=hero(),p=g.passage;move(g,p.gate);
  for(let i=0;i<3;i++)p.settle(i);
  rank(g,1);
  assert.match(materialGuide(g).detail,/已保留/);
  rank(g,10,need(10)-1);
  assert.equal(materialGuide(g).action,'field');assert.match(materialGuide(g).detail,/1 点/);
  g.run.earn(1);assert.equal(materialGuide(g).action,'ascend');
});
test('fog snapshots remain immutable as old negative-coordinate pages gain new bits',()=>{
  const g=hero(),p=g.passage;
  p.reveal(-5370,-5360);
  const old=p.snapshot(),saved=JSON.stringify(old);
  const rows=new Map(old.pages),k='-3,-3';
  assert.ok(rows.has(k));assert.equal(p.reveal(-5370,-5360),0);
  p.reveal(-5930,-5860);
  const next=p.snapshot();
  assert.notEqual(new Map(next.pages).get(k),rows.get(k));
  assert.equal(JSON.stringify(old),saved);
  const loaded=new Passage(g,old);
  loaded.reveal(-5930,-5860);
  assert.deepEqual(loaded.snapshot(),next);
  next.pages[0][1]='damaged';
  assert.notEqual(p.snapshot().pages[0][1],'damaged');
});
test('preview import, autosave and removal never touch the live slot on a shared origin',()=>{
  const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)};
  const live=new Archive(storage),dev=new Archive(storage,{preview:true});
  const g=hero(5);
  live.open(0,null);live.save(g);
  const original=live.read(0).raw;
  assert.equal(dev.read(0).raw,null);
  dev.import(0,original);
  dev.open(0,dev.read(0).raw);
  const imported=restore(dev.read(0).data);imported.run.earn(1);dev.save(imported);
  assert.notEqual(dev.read(0).raw,original);assert.equal(live.read(0).raw,original);
  dev.remove(0,dev.read(0).raw);
  assert.equal(dev.read(0).raw,null);assert.equal(live.read(0).raw,original);
});
