import test from 'node:test';
import assert from 'node:assert/strict';
import {Archive,restore} from '../src/archive.js';
import {piece} from '../src/catalogue.js';
import {FieldKit} from '../src/field-kit.js';
import {Game} from '../src/game.js';
import {applyGlamour} from '../src/glamour.js';
import {Journey} from '../src/growth.js';
import {STEP} from '../src/math.js';
import {Passage} from '../src/passage.js';
import {admit} from '../src/realms/challenge.js';
import {books,count} from '../src/realms/scrolls.js';
import {injuryName,newScroll} from '../src/scroll-record.js';
import {lifeText} from '../src/scroll-ui.js';
import {addPiece,owned,unlocked} from '../src/seal/loot.js';
import {SealTrial} from '../src/seal/trial.js';
import {commitSeal} from '../src/settlement.js';
import {salvageOne} from '../src/workshop.js';

const coat=piece(0,0,1),wheel=piece(2,1,1),cuffs=piece(1,0,2);

// A real coat, its already dismantled appearance, and a distinct unread stack.
// All storage, including the simulated second tab, belongs to this test only.
function fixture(mode='permadeath',level=5){
  const g=new Game({seed:'feedback-recovery',wide:true,quiet:true});
  g.scroll=newScroll(mode,2);
  g.run=new Journey({history:Array.from({length:level-1},()=>[0,0])});
  g.passage=new Passage(g);
  const kit=new FieldKit(),b=kit.book;
  kit.attach(g);
  for(const x of [coat,wheel,cuffs,cuffs]){
    addPiece(b,x);b.fieldDrops++;b.herbs++;
  }
  b.unseen.delete(coat.id);kit.equip(g,[-1,0,-1,-1,-1,-1]);
  assert.ok(salvageOne(b,wheel.id,kit).ok);
  applyGlamour(b,[null,wheel.id,null,null,null,null]);kit.restyle(g.p);
  g.p.hp=g.p.maxHP;
  const m=new Map(),storage={
    getItem:key=>m.get(key)??null,setItem:(key,value)=>m.set(key,value),removeItem:key=>m.delete(key)
  };
  const a=new Archive(storage);
  a.open(0,null);a.save(g,'create');
  const save=tag=>{a.save(g,tag);return true};
  return {g,kit,a,storage,save,before:kit.snapshot(true)};
}
function checkKit(g,expected){
  const k=g.travel,b=k.book;
  assert.deepEqual(k.snapshot(true),expected);
  assert.equal(g.p.parts[1],wheel.style);
  assert.ok(unlocked(b,wheel));assert.equal(owned(b,wheel),0);
  assert.equal(b.crystals,3);assert.equal(b.removed[wheel.id],1);
  assert.equal(owned(b,cuffs),2);assert.ok(b.unseen.has(cuffs.id));
}
function fatal(g,attack={cause:'arrow'}){
  g.p.hp=1;g.p.immune=0;g.wound({x:20,y:0,...attack});
  assert.ok(g.p.down>0);
}

test('最后一击保留旧招式和中文称谓，未知代号或非法值回退为墨灵',()=>{
  const known={slash:'刀锋',thrust:'突刺',quake:'震地',rush:'冲撞',arrow:'流矢',fissure:'地裂',maple:'落枫'};
  for(const [code,name] of Object.entries(known))assert.equal(injuryName(code),name);
  for(const name of ['刀锋','潮眼','圆面短刀','双尾狐影','墨'.repeat(48)])assert.equal(injuryName(name),name);
  for(const bad of ['unknown','constructor','__proto__','toString','','短\n刀','墨'.repeat(49),null,undefined,1,{},['knife']])
    assert.equal(injuryName(bad),'墨灵');
});

for(const brief of [false,true])test(`绝命卷${brief?'配额不足时的简要摘要':'完整生平'}显示中文招式，回看旧卷不改写原件`,()=>{
  for(const [kind,name] of Object.entries({knife:'短刀',pounce:'狐影突进',shield:'盾撞',sweep:'横扫',charge:'冲撞'})){
    const {g,a,storage}=fixture(),{setItem}=storage;
    fatal(g,{move:{kind}});
    if(brief)storage.setItem=(key,value)=>{
      if(!JSON.parse(value).brief)throw Error('quota');
      setItem(key,value);
    };
    const end=a.end(g),line='\n最后一击　'+name+'\n';
    assert.equal(end.brief===true,brief);assert.equal(end.cause,name);
    assert.deepEqual(a.read(0).ended,end);
    assert.ok(lifeText('测试卷',end).includes(line));
    const oldRaw=JSON.stringify({...end,cause:kind});
    setItem(a.prefix+0,oldRaw);
    const old=new Archive(storage).read(0).ended;
    assert.ok(lifeText('测试卷',old).includes(line));
    assert.equal(old.cause,kind);assert.equal(a.read(0).raw,oldRaw);
  }
});

test('普通卷倒下时重载和原地复起均保留实装、零库存幻化和未读叠装',()=>{
  const {g,a,before}=fixture('normal'),id=g.scroll.id;
  fatal(g);a.save(g);
  const interrupted=restore(a.read(0).data);
  for(let i=0;i<2/STEP&&g.p.down;i++)g.tick(STEP);
  a.save(g);
  for(const h of [interrupted,g,restore(a.read(0).data)]){
    assert.equal(h.scroll.id,id);assert.equal(h.run.level,1);assert.equal(h.stats.downs,1);
    assert.equal(h.p.down,0);assert.equal(h.p.hp,h.p.maxHP);assert.ok(h.p.immune>0);
    checkKit(h,before);
  }
});

for(const brief of [false,true])test(`绝命卷${brief?'配额不足回退简要摘要':'终局写入后核读中断'}，不遗留可恢复的行囊`,()=>{
  const {g,a,before,storage}=fixture(),file=a.read(0),stale=new Archive(storage);
  stale.open(0,file.raw);fatal(g);assert.ok(g.ended);checkKit(g,before);
  const {setItem,getItem}=storage;
  let interrupted=false,writes=0;
  storage.setItem=(key,value)=>{
    if(brief&&!JSON.parse(value).brief)throw Error('quota');
    setItem(key,value);writes++;interrupted=!brief;
  };
  storage.getItem=key=>{
    if(interrupted){interrupted=false;throw Error('read-back')}
    return getItem(key);
  };
  const end=a.end(g);
  assert.deepEqual(a.end(g),end);assert.equal(writes,1);
  assert.equal(end.brief===true,brief);assert.equal(end.cause,'流矢');
  assert.equal(end.revision,file.data.scroll.revision+1);assert.deepEqual(end.retired,[g.scroll.id]);
  assert.equal(end.level,brief?undefined:5);
  for(const key of ['kit','run','hp','scroll'])assert.ok(!(key in end));
  Object.assign(storage,{setItem,getItem});
  assert.throws(()=>stale.save(restore(file.data)),/其他窗口/);
  assert.deepEqual(a.read(0).ended,end);assert.equal(a.backup(0),null);
});

test('丹枫谷败退、中断和奖励两次重试，实装重掉只标新一次且不重复发首胜',()=>{
  const {g,kit,a,storage,before,save}=fixture(),t={kit,id:'0,-1'};
  const start=()=>new SealTrial(0,{gear:kit.gear,series:kit.series,
    travel:{field:g,kit,passage:g.passage,run:g.run.snapshot(),sword:kit.sword}});
  const lost=start();fatal(lost);lost.step();assert.equal(lost.status,'lost');
  assert.ok(!commitSeal(lost,t,save));assert.ok(!g.ended);assert.equal(g.stats.downs,0);
  const trial=start();trial.step();assert.equal(trial.p.parts[1],wheel.style);
  assert.ok(!commitSeal(trial,t,save));checkKit(restore(a.read(0).data),before);
  // Supply the victory state. Force one duplicate coat and a new first-clear hat.
  trial.status='won';
  const draws=[0,.18,0],collect=trial.collect.bind(trial);
  trial.collect=book=>collect(book,()=>draws.shift());
  const {setItem,getItem}=storage;
  storage.setItem=()=>{throw Error('quota')};
  assert.ok(!commitSeal(trial,t,save));checkKit(g,before);checkKit(restore(a.read(0).data),before);
  assert.equal(draws.length,0);trial.collect=()=>assert.fail('重复抽奖');
  let fail=false,writes=0;
  storage.setItem=(key,value)=>{setItem(key,value);writes++;fail=true};
  storage.getItem=key=>{
    if(fail){fail=false;throw Error('read-back')}
    return getItem(key);
  };
  assert.ok(!commitSeal(trial,t,save));checkKit(g,before);
  const written=new Archive(storage).read(0),reloaded=restore(written.data);
  assert.ok(commitSeal(trial,t,save));assert.ok(commitSeal(trial,t,save));
  assert.equal(writes,1);assert.equal(a.read(0).raw,written.raw);
  for(const h of [g,reloaded]){
    checkKit(h,kit.snapshot(true));
    const b=h.travel.book,hat=piece(0,0,0);
    assert.equal(h.scroll.revision,2);assert.equal(b.total,1);assert.equal(b.gifts,1);
    assert.equal(b.herbs,5);assert.equal(h.travel.remaining(t.id),90);
    assert.equal(owned(b,coat),2);assert.equal(owned(b,hat),1);
    assert.deepEqual(b.unseen,new Set([cuffs.id,coat.id,hat.id]));
  }
});

for(const b of books)test(`${b.name}绝命卷重试后关间中断，首关信物、实装和幻化随主卷恢复`,()=>{
  const {g,a,save,before}=fixture('permadeath',b.level),gate=g.passage.gates[b.id];
  Object.assign(g.p,{x:gate.x,y:gate.y+72});g.passage.observe(g);a.save(g);
  const visit=admit(g,b),lost=visit.start();
  fatal(lost);lost.step();assert.equal(lost.status,'lost');
  assert.ok(!visit.finish(lost,save));assert.ok(!g.ended);assert.equal(g.stats.downs,0);
  const retry=visit.start();assert.equal(retry.p.parts[1],wheel.style);
  // Exercise only the settlement and recovery boundary after the first room.
  for(const e of retry.foes)e.dead=true;
  retry.closing=retry.time;retry.status='won';
  assert.ok(visit.finish(retry,save));assert.ok(!visit.finish(retry,save));
  const room=visit.start();room.step();assert.equal(room.room,1);
  const h=restore(a.read(0).data),progress=h.passage.volumes[b.id];
  assert.equal(progress.seals,1);assert.equal(count(progress,b,0),b.rooms[0][2]);
  assert.equal(count(progress,b,1),0);assert.equal(admit(h,b).start().room,1);
  assert.equal(h.scroll.revision,3);assert.equal(h.stats.downs,0);
  checkKit(h,before);
});
