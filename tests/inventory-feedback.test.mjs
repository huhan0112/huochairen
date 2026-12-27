import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,NEUTRAL} from '../src/game.js';
import {STEP} from '../src/math.js';
import {FieldKit} from '../src/field-kit.js';
import {newScroll} from '../src/scroll-record.js';
import {snapshot,restore,validate} from '../src/archive.js';
import {piece,byId} from '../src/catalogue.js';
import {inventory} from '../src/inventory.js';
import {applyGlamour,rowIds,unpainted} from '../src/glamour.js';
import {addPiece,owned,unlocked,settle,empty,fieldKill,DROUGHT} from '../src/seal/loot.js';
import {salvageOne,singleInfo,salvage,exchange,exchangeInfo,restoreWorkshop,SALVAGE} from '../src/workshop.js';
import {Wanderings} from '../src/jianghu/field.js';
import {draftTreasure} from '../src/jianghu/treasure.js';

function hero(){
  const g=new Game({seed:'Records',wide:true,quiet:true});
  g.scroll=newScroll('normal',2);new FieldKit().attach(g);g.jianghu=new Wanderings(g);
  return g;
}
function grant(k,x,n=1){
  addPiece(k.book,x,n);k.book.fieldDrops+=n;k.book.herbs+=n;
}
const again=g=>restore(JSON.parse(JSON.stringify(snapshot(g))));

test('新掉落按 ID 去重，读旧档、翻页和读取行囊不清除未读记录',()=>{
  const g=hero(),k=g.travel,b=k.book;
  const x=fieldKill(b,2,DROUGHT,()=>0);
  fieldKill(b,2,DROUGHT,()=>0);
  const fresh=kit=>inventory(kit).filter(e=>e.fresh).map(e=>[e.id,e.count]);
  assert.deepEqual(fresh(k),[[x.id,2]]);
  assert.deepEqual(fresh(again(g).travel),fresh(k));assert.equal(b.crystals,0);
  const old=snapshot(g);delete old.kit.unseen;
  assert.deepEqual(fresh(restore(old).travel),[]);
  for(const bad of [null,'abc',[x.id,x.id],['missing'],[piece(1,2,5).id]]){
    const file=snapshot(g);file.kit.unseen=bad;assert.throws(()=>validate(file));
  }
  b.unseen.delete(x.id);assert.deepEqual(fresh(again(g).travel),[]);
  fieldKill(b,2,DROUGHT,()=>0);assert.deepEqual(fresh(k),[[x.id,3]]);
});

test('分解只消耗选中的一件，保护穿戴和墨晶，零库存仍可整套幻化',()=>{
  const g=hero(),k=g.travel,b=k.book,x=piece(2,1,1),ids=rowIds(x);
  for(const id of ids)grant(k,byId(id));
  k.equip(g,Array(6).fill(1),1,Array(6).fill(2));
  grant(k,x,2);
  assert.equal(singleInfo(b,x.id,k).count,1);assert.equal(owned(b,x),3);
  assert.ok(salvageOne(b,x.id,k).ok);assert.equal(owned(b,x),2);
  assert.equal(salvage(b).count,1);assert.equal(owned(b,x),1);
  assert.equal(salvageOne(b,x.id,k).ok,false);assert.equal(b.crystals,6);
  k.equip(g,empty(),1);
  for(const id of ids)assert.ok(salvageOne(b,id,k).ok);
  assert.equal(k.quickSword(),null);assert.equal(k.blade,undefined);
  assert.deepEqual(k.book.best,empty());assert.equal(b.unseen.size,0);
  applyGlamour(b,ids);k.restyle(g.p);
  const h=again(g);
  assert.equal(h.travel.book.crystals,24);assert.equal(h.travel.book.earned[1],8);
  assert.deepEqual(h.travel.book.glamour,ids);assert.deepEqual(h.travel.gear,empty());
  assert.equal(h.p.school,-1);assert.equal(h.p.weapon.id,'sun');
  assert.deepEqual(h.p.parts,Array(6).fill(10));
  assert.equal(inventory(h.travel).filter(e=>e.kind==='gear').length,0);
  assert.throws(()=>h.travel.equip(h,Array(6).fill(1),1,Array(6).fill(2)));
  assert.throws(()=>applyGlamour(h.travel.book,ids.toReversed()));
  assert.equal(salvageOne(b,x.id,k).ok,false);assert.equal(b.crystals,24);
});

test('分解首胜双礼、兑换所得以及高品质装备后，保底、快捷穿戴和来源账目仍可验证',()=>{
  const g=hero(),k=g.travel,b=k.book;
  const prizes=settle(b,0,()=>0);
  for(const x of prizes)assert.ok(salvageOne(b,x.id,k).ok);
  const old=again(g);assert.equal(old.travel.book.total,1);
  assert.equal(settle(old.travel.book,0,()=>0).length,1);
  const high=piece(2,3,5),low=piece(2,0,5),buy=piece(1,1,0);
  grant(k,high);grant(k,low);salvageOne(b,high.id,k);
  assert.equal(b.best[5],0);assert.equal(b.crystals,17);
  assert.ok(exchange(b,buy.id).ok);assert.ok(b.unseen.has(buy.id));
  assert.ok(salvageOne(b,buy.id,k).ok);assert.equal(exchangeInfo(b,buy.id).ok,false);
  const h=again(g),ids=unpainted();ids[0]=buy.id;
  applyGlamour(h.travel.book,ids);assert.equal(again(h).travel.book.crystals,10);
  const data=snapshot(g);
  for(const change of [
    w=>w.removed.push(w.removed[0]),w=>w.removed[0][1]++,w=>w.removed[0][0]='unknown',
    w=>w.removed[0][1]=-1,w=>w.removed[0][1]=.5,w=>w.removed=null,w=>w.redeemed.push(buy.id)
  ]){
    const bad=structuredClone(data);change(bad.kit.workshop);assert.throws(()=>validate(bad));
  }
});

test('分解最后一件宝箱装备可重载，重遇同款仍计为重复，不可挪用同品质收据',()=>{
  const g=hero(),k=g.travel,j=g.jianghu;
  let s;
  for(let i=-5;i<=5&&!s;i++)for(let z=-5;z<=5&&!s;z++)
    s=j.getArea(g.land,i,z).find(v=>v.kind==='guard'&&v.tier===3);
  assert.ok(s);assert.ok(j.clear(g,s,()=>true));assert.ok(j.settle(g,s,j.loot(s),()=>true));
  const x=byId(j.chests.get(s.id).itemId);
  assert.ok(salvageOne(k.book,x.id,k).ok);
  const h=again(g),b=h.travel.book;
  assert.ok(unlocked(b,x));assert.equal(owned(b,x),0);
  assert.equal(b.crystals,j.chests.get(s.id).crystals+SALVAGE[x.q]);
  assert.equal(draftTreasure(g.land.seed,s,b).duplicate,true);
  assert.equal(h.jianghu.settle(h,s,j.loot(s),()=>true),false);
  const file=snapshot(g);file.kit.workshop.removed[0][0]=piece((x.series+1)%3,x.q,x.i).id;
  assert.throws(()=>validate(file));
});

test('旧账的现有幻化与兑换记录可延续，不会从品质总数猜出同品质外观',()=>{
  const g=hero(),k=g.travel,b=k.book,base=piece(0,0,0),bought=piece(1,1,1),other=piece(2,0,0);
  grant(k,base,11);salvage(b);
  assert.ok(exchange(b,bought.id).ok);
  const ids=unpainted();ids[0]=base.id;ids[1]=bought.id;applyGlamour(b,ids);k.restyle(g.p);
  const file=snapshot(g);
  delete file.kit.unseen;delete file.kit.workshop.removed;
  const old=restore(file),kit=old.travel;
  assert.equal(kit.book.unseen.size,0);assert.deepEqual(kit.book.glamour,ids);
  assert.ok(unlocked(kit.book,bought));assert.equal(unlocked(kit.book,other),false);
  for(const x of [base,bought])assert.ok(salvageOne(kit.book,x.id,kit).ok);
  const fresh=again(old).travel.book;
  assert.deepEqual(fresh.glamour,ids);assert.equal(fresh.crystals,4);
  assert.deepEqual(fresh.earned,[11,0,0,0]);assert.deepEqual(fresh.redeemed,[bought.id]);
  assert.equal(unlocked(fresh,other),false);assert.ok(unlocked(fresh,bought));
  assert.throws(()=>applyGlamour(fresh,[other.id,...ids.slice(1)]));
});

test('不得用兑换装备事后分解所得预支购买本件',()=>{
  const b=hero().travel.book,x=piece(1,0,0);
  const data={version:1,wish:-1,salvaged:[1,0,0,0],redeemed:[x.id],removed:[[x.id,1]]};
  const before=structuredClone(b);
  assert.throws(()=>restoreWorkshop(b,data,3));assert.deepEqual(b,before);
  restoreWorkshop(b,data,4);assert.equal(b.crystals,1);
  assert.deepEqual(b.earned,[0,0,0,0]);assert.ok(unlocked(b,x));assert.equal(owned(b,x),0);
});

test('分解最后一把备用剑再掉落，重载前后都选最高品质，实际换剑才清掉新标记',()=>{
  const g=hero(),k=g.travel,b=k.book,low=piece(0,0,5),high=piece(1,3,5);
  grant(k,low);grant(k,high);
  k.equip(g,[-1,-1,-1,-1,-1,0]);k.equip(g,empty());
  const draft=structuredClone(b);
  assert.ok(salvageOne(draft,low.id,k).ok);
  assert.equal(k.blade.id,low.id); // A discarded transaction keeps the selection.
  Object.assign(b,draft);assert.equal(k.blade,undefined);
  const h=again(g);
  for(const game of [g,h]){
    const kit=game.travel;grant(kit,low);
    assert.ok(kit.quickSword());assert.ok(kit.book.unseen.has(high.id));
    game.tick(STEP,{...NEUTRAL,sword:3});
    assert.equal(kit.blade.id,high.id);assert.equal(kit.gear[5],3);
    assert.ok(!kit.book.unseen.has(high.id));assert.ok(kit.book.unseen.has(low.id));
    assert.equal(again(game).travel.blade.id,high.id);
  }
  assert.equal(g.run.stats.power,h.run.stats.power);
});

test('守印重新掉落已分解的旧款，按同款入囊并重新标为未读',()=>{
  const g=hero(),k=g.travel,b=k.book,[first]=settle(b,0,()=>0);
  assert.ok(salvageOne(b,first.id,k).ok);assert.ok(!b.unseen.has(first.id));
  const [next]=settle(b,0,()=>0);
  assert.equal(next.id,first.id);assert.equal(next.duplicate,true);
  assert.equal(owned(b,next),1);assert.ok(again(g).travel.book.unseen.has(next.id));
});
