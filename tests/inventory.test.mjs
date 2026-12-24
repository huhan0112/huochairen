import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {piece} from '../src/catalogue.js';
import {inventory,bagPage} from '../src/inventory.js';
import {FieldKit} from '../src/field-kit.js';
import {SWORDS} from '../src/weapons.js';
import {collection,empty} from '../src/seal/loot.js';

const example=file=>JSON.parse(readFileSync(new URL('../examples/'+file,import.meta.url),'utf8'));
const ids=rows=>rows.map(e=>e.id);
const full=()=>{
  const book=collection(),gear=empty();
  book.piles.forEach((row,i)=>{row.fill(1);gear[i]=i%4});
  return {book,gear};
};

test('legacy scrolls expose just the three permanent weapons until gear drops',()=>{
  const data=example('Inkbound-60.json');
  assert.equal(data.schema,3);
  const kit=new FieldKit(data.kit);
  for(let s=0;s<3;s++){
    kit.sword=s;
    const rows=inventory(kit);
    assert.deepEqual(ids(rows),SWORDS.map(w=>'weapon-'+w.id));
    assert.deepEqual(rows.filter(e=>e.worn).map(e=>e.s),[s]);
    assert.ok(rows.every(e=>e.kind==='weapon'&&e.i===5&&e.q===-1&&e.count===1));
    assert.equal(bagPage(rows,{filter:'gear'}).total,0);
    assert.deepEqual(bagPage(rows,{filter:'item',page:13}),{items:[],total:0,page:0,pages:1,count:0});
  }
  assert.equal(kit.snapshot(),null);
});

test('six-piece scroll keeps its gift, owned counts, equipped ranks and sword across reload',()=>{
  const data=example('Inkbound-60-maple.json'),kit=new FieldKit(data.kit);
  const before=kit.snapshot(),all=inventory(kit);
  const drops=all.filter(e=>e.kind==='gear');
  assert.equal(drops.length,7);
  assert.equal(drops.filter(e=>e.worn).length,6);
  assert.equal(drops.reduce((n,e)=>n+e.count,0),7);
  assert.deepEqual(bagPage(all,{slot:1}).items.map(e=>[e.q,e.worn]),[[1,true],[0,false]]);
  const weapons=bagPage(all,{filter:'weapon'}).items;
  assert.equal(weapons.length,4);
  assert.deepEqual(ids(weapons.filter(e=>e.worn)),['gear-5-1']);
  assert.equal(weapons[0].name,piece(0,1,5).name);
  assert.deepEqual(kit.snapshot(),before);
  assert.deepEqual(inventory(new FieldKit(before)),all);
  kit.gear[5]=-1;kit.sword=2;
  assert.deepEqual(ids(inventory(kit).filter(e=>e.i===5&&e.worn)),['weapon-moon']);
  assert.deepEqual(ids(inventory(kit)),ids(all));
});

test('all 24 slot/rank stacks fit unchanged and filters classify steel with the three weapons',()=>{
  const source=full(),all=inventory(source);
  const {items,page,pages,total}=bagPage(all);
  assert.equal(total,27);assert.equal(new Set(ids(items)).size,27);
  assert.equal(page,0);assert.equal(pages,1);
  assert.equal(items.filter(e=>e.worn).length,6);
  assert.equal(bagPage(all,{filter:'gear'}).total,20);
  assert.equal(bagPage(all,{filter:'weapon'}).total,7);
  for(let slot=0;slot<6;slot++){
    const rows=bagPage(all,{slot}).items;
    assert.ok(rows.every(e=>e.i===slot));
    assert.deepEqual(rows.slice(0,4).map(e=>e.q),[3,2,1,0]);
    assert.equal(rows.filter(e=>e.worn).length,1);
  }
  assert.equal(bagPage(all,{filter:'weapon',slot:0}).total,0);
  assert.equal(bagPage(all,{filter:'gear',slot:5}).total,0);
});

test('a worn duplicate is counted once in its original stack, not as a second item',()=>{
  const source=full();
  source.book.piles[2][2]=400;
  source.book.piles[3][0]=8;
  const before=structuredClone(source),all=inventory(source),original=structuredClone(all);
  const count=bagPage(all,{order:'count'}).items;
  assert.deepEqual(count.slice(0,2).map(e=>[e.id,e.count,e.worn]),[
    ['gear-2-2',400,true],['gear-3-0',8,false]
  ]);
  const ranked=bagPage(all,{order:'rank'}).items;
  assert.deepEqual(ranked.slice(0,6).map(e=>e.q),Array(6).fill(3));
  assert.deepEqual(ids(bagPage([...all].reverse(),{order:'rank'}).items),ids(ranked));
  assert.deepEqual(all,original);assert.deepEqual(source,before);
  source.gear[2]=-1;
  assert.equal(inventory(source).find(e=>e.id==='gear-2-2').count,400);
});

test('future supplies paginate without padding, duplicate rows merge only at matching quality',()=>{
  const items=Array.from({length:73},(_,i)=>({id:'test-'+i,name:'fixture',count:1}));
  items.push({...items[0],count:3},{...items[0],q:1},{...items[1],count:0});
  const before=structuredClone(items),all=inventory({...full(),items});
  assert.deepEqual(items,before);
  const supplies=bagPage(all,{filter:'item',size:100});
  assert.equal(supplies.total,74);
  assert.equal(supplies.items.find(e=>e.id==='item-test-0').count,4);
  assert.ok(supplies.items.every(e=>e.kind==='item'&&!e.worn&&e.i===-1));
  const expected=bagPage(all,{size:150}).items;
  assert.equal(expected.length,101);
  const pages=[0,1,2,3].map(page=>bagPage(all,{page}));
  assert.deepEqual(pages.map(p=>p.items.length),[30,30,30,11]);
  assert.deepEqual(pages.flatMap(p=>p.items),expected);
  assert.deepEqual(bagPage(all,{page:99}),pages[3]);
  assert.deepEqual(bagPage(all,{page:-1,size:0}),pages[0]);
  assert.equal(bagPage(all,{filter:'gear',page:3}).page,0);
});
