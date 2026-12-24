import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Archive,restore,snapshot,validate} from '../src/archive.js';
import {CATALOGUE,byId,piece} from '../src/catalogue.js';
import {Game,NEUTRAL} from '../src/game.js';
import {FieldKit,REST} from '../src/field-kit.js';
import {inventory,bagPage} from '../src/inventory.js';
import {STEP} from '../src/math.js';
import {SWORDS} from '../src/weapons.js';
import {SealTrial} from '../src/seal/trial.js';
import {bestOutfit,schoolOf,addPiece,fieldKill,settle,COOLDOWN,LIMIT,HERB} from '../src/seal/loot.js';

function full(){
  const g=new Game({seed:'72 pieces',quiet:true}),k=new FieldKit();
  k.attach(g);
  for(const x of CATALOGUE){addPiece(k.book,x);k.book.fieldDrops++}
  k.book.herbs=6;g.p.hp=61;
  return g;
}
const six=n=>Array(6).fill(n);
const legacy=()=>JSON.parse(readFileSync(new URL('../examples/Inkbound-60-maple.json',import.meta.url),'utf8'));
const wear=(g,series,gear=six(3))=>g.travel.equip(g,gear,2,series);
const again=g=>restore(JSON.parse(JSON.stringify(snapshot(g))));

test('72 stable item keys span 12 looks and four pages, even when names change',()=>{
  assert.equal(CATALOGUE.length,72);assert.equal(new Set(CATALOGUE.map(x=>x.id)).size,72);
  for(const x of CATALOGUE){
    assert.equal(byId(x.id),piece(x.series,x.q,x.i));
    assert.equal(x.style,1+4*x.series+x.q);
  }
  const g=full();wear(g,six(1));
  const rows=inventory(g.travel),pages=[0,1,2,3].map(page=>bagPage(rows,{page,size:20}));
  assert.deepEqual(pages.map(p=>p.items.length),[20,20,20,16]);
  assert.equal(new Set(pages.flatMap(page=>page.items.map(x=>x.id))).size,76);
  for(const series of [0,1,2]){
    assert.equal(bagPage(rows,{series}).total,24);
    assert.equal(bagPage(rows,{series,filter:'weapon'}).total,4);
  }
  assert.equal(bagPage(rows,{filter:'item'}).count,6);
  const hats=bagPage(rows,{slot:0}).items.filter(e=>e.q===3);
  assert.equal(hats.length,3);assert.deepEqual(hats.filter(x=>x.worn).map(x=>x.series),[1]);
  assert.deepEqual(inventory(again(g).travel),rows);
});

test('same-rank replacement, filtered bulk wear and three-piece ties survive saving without healing',()=>{
  const g=full(),k=g.travel;wear(g,six(2));
  assert.equal(g.p.school,2);assert.deepEqual(g.p.parts,six(12));
  const previous=k.snapshot().stacks;
  wear(g,[2,1,2,1,2,1]);assert.equal(g.p.school,1);
  assert.equal(schoolOf(six(1),[1,2,2,1,1,2]),2);
  assert.equal(schoolOf(six(3),[1,2,0,1,2,0]),-1);
  assert.deepEqual(bestOutfit(k.book,k.gear,k.series).series,k.series);
  const chosen=bestOutfit(k.book,k.gear,k.series,1);
  k.equip(g,chosen.gear,0,chosen.series);assert.deepEqual(g.p.parts,six(8));
  assert.deepEqual(k.snapshot().stacks,previous);
  const h=again(g);assert.deepEqual(h.travel.series,six(1));assert.equal(h.p.school,1);
  h.travel.equip(h,six(-1));assert.equal(h.p.school,-1);assert.equal(h.p.hp,61);
  assert.deepEqual(h.travel.snapshot().stacks,previous);
  assert.throws(()=>h.travel.equip(h,six(3),0,six(3)));
});

test('fourth weapon remembers the chosen lower rank and series after a permanent swap and restart',()=>{
  const g=full(),gear=[3,3,-1,-1,-1,0],series=[1,1,0,0,0,1];
  wear(g,series,gear);assert.equal(g.p.school,1);
  const total=g.run.stats.power;
  g.tick(STEP,{...NEUTRAL,sword:1});assert.equal(g.p.weapon,SWORDS[1]);assert.equal(g.p.school,-1);
  const h=again(g);assert.equal(h.travel.blade.id,piece(1,0,5).id);
  h.tick(STEP,{...NEUTRAL,sword:3});assert.deepEqual(h.travel.gear,gear);
  assert.equal(h.p.school,1);assert.equal(h.p.parts[5],5);assert.equal(h.run.stats.power,total);
  assert.match(h.swapNotice.text,/\+3$/);
  const trial=new SealTrial(1,{gear,series});
  assert.equal(trial.p.school,1);assert.equal(trial.p.weapon.name,piece(1,0,5).name);
  trial.step({...NEUTRAL,sword:2});assert.equal(trial.p.school,-1);
  trial.step({...NEUTRAL,sword:3});assert.equal(trial.p.school,1);
  assert.deepEqual(trial.p.parts,h.p.parts);
});

test('field and seal rolls split each original slot evenly without another random draw or extra pity credit',()=>{
  const g=full(),k=g.travel,b=k.book;
  for(const s of [0,1,2]){
    const r=(2+(s+.5)/3)/6;
    const draws=[0,0,r];
    const x=fieldKill(b,0,COOLDOWN,()=>draws.shift());
    assert.equal(x.id,piece(s,0,2).id);assert.equal(draws.length,0);
    const roll=[0,r,0],picks=settle(b,2,()=>roll.shift());
    assert.equal(picks[0].id,x.id);
    assert.equal(picks.length,s?1:2);
  }
  assert.equal(b.herbs,12);assert.equal(b.fieldDrops,75);
  assert.equal(b.dry,3);assert.equal(b.total,3);assert.equal(b.gifts,1);
  assert.equal(inventory(k).filter(x=>x.kind==='item').length,1);
  const stats=k.snapshot();
  assert.equal(k.useHerb(g),15);assert.equal(k.useHerb(g),15);assert.equal(k.useHerb(g),9);
  assert.equal(k.useHerb(g),0);assert.equal(b.herbs,9);
  assert.deepEqual(k.snapshot(),{...stats,materials:[[HERB.id,9]]});
  const h=again(g);assert.equal(h.travel.book.herbs,9);assert.equal(h.p.hp,100);
  assert.equal(h.travel.book.dry,3);assert.equal(h.travel.book.total,3);
});

test('v4 migration preserves large inventory, sword, field clock, shrine clock and the next guaranteed gold',()=>{
  const d=legacy(),t=d.kit;
  t.piles=Array.from({length:6},()=>[1,1,1,1]);t.piles[5][0]=400;
  t.runs=[0,0,LIMIT-1];t.dry=LIMIT-1;t.fieldDrops=423-LIMIT;t.fieldTime=25.75;
  t.rest=[['-1,0',REST-.7]];
  const g=restore(d),k=g.travel,page=bagPage(inventory(k));
  assert.equal(page.total,27);assert.equal(page.count,426);
  const h=again(g);assert.equal(snapshot(h).schema,5);
  assert.deepEqual(h.travel.book.piles,t.piles);assert.deepEqual(h.travel.gear,t.gear);
  assert.deepEqual(h.travel.series,six(0));assert.equal(h.travel.book.herbs,0);
  assert.equal(h.travel.book.fieldTime,t.fieldTime);assert.equal(h.travel.remaining('-1,0'),REST-.7);
  const prize=settle(h.travel.book,2,()=>0);assert.equal(prize.length,1);assert.equal(prize[0].pity,true);
  assert.equal(again(h).travel.book.rarePity,1);
});

test('bad IDs, duplicate stacks, invalid sources and two competing schemas never overwrite a valid scroll',()=>{
  const g=full();wear(g,six(2));const data=snapshot(g),raw=JSON.stringify(data);
  const files=new Map(),storage={getItem:key=>files.get(key)??null,setItem:(key,value)=>files.set(key,value)};
  const archive=new Archive(storage);archive.import(0,raw);
  const before=archive.read(0).raw;
  for(const damage of [
    t=>t.stacks[0][0]='missing',t=>t.stacks[0][1]=-1,t=>t.stacks[0][1]=.5,t=>t.stacks[0][1]=0,
    t=>t.stacks[0]=t.stacks[1],t=>t.worn[0]=t.worn[1],t=>t.worn[0]='maple-herb',
    t=>t.materials[0][1]=73,t=>t.materials[0][0]='unknown',t=>t.materials.push([HERB.id,1]),
    t=>delete t.fieldTime,t=>delete t.fieldDrops,t=>t.gear=six(0),t=>t.piles=[],t=>t.fieldDrops--,t=>t.blade=t.worn[0],t=>t.fitted=false
  ]){
    const d=structuredClone(data);damage(d.kit);
    assert.throws(()=>validate(d));
    for(const i of [0,1])assert.throws(()=>archive.import(i,JSON.stringify(d)));
    assert.equal(archive.read(0).raw,before);assert.equal(archive.read(1).data,null);
  }
  const orphan=structuredClone(data);orphan.kit.stacks.pop();orphan.kit.fieldDrops--;
  assert.throws(()=>validate(orphan));
  assert.throws(()=>validate({...data,schema:4}));assert.throws(()=>validate({...legacy(),schema:5}));
  archive.import(1,JSON.stringify(legacy()));
  assert.equal(archive.read(1).data.kit.stacks.length,7);assert.equal(archive.read(0).raw,before);
});
