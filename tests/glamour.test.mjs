import test from 'node:test';
import assert from 'node:assert/strict';
import {applyGlamour,rowIds,unpainted,appearance} from '../src/glamour.js';
import {bladeLook} from '../src/attire.js';
import {tourData} from '../src/wardrobe-tour.js';
import {piece} from '../src/catalogue.js';
import {Archive,snapshot,restore,validate} from '../src/archive.js';
import {Game,NEUTRAL} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {addPiece} from '../src/seal/loot.js';
import {SealTrial} from '../src/seal/trial.js';
import {SWORDS} from '../src/weapons.js';

const copy=x=>JSON.parse(JSON.stringify(x));
test('the twelve appearances stay separate from equipped school, HP, mask, reach and attack speed',()=>{
  const g=restore(tourData(7)),k=g.travel;
  g.p.hp-=42;
  const hp=g.p.hp,stats=copy(g.run.stats),gear=copy(k.gear),series=copy(k.series);
  const steel=g.p.weapon;
  for(let s=0;s<3;s++)for(let q=0;q<4;q++){
    const ids=rowIds(piece(s,q,0));applyGlamour(k.book,ids);k.restyle(g.p);
    ids[0]=null;
    assert.ok(k.book.glamour[0]);
    assert.deepEqual(g.p.parts,Array(6).fill(1+s*4+q));assert.equal(g.p.look,31);
    assert.deepEqual(g.run.stats,stats);assert.equal(g.p.hp,hp);assert.equal(g.p.school,1);
    assert.deepEqual(k.gear,gear);assert.deepEqual(k.series,series);assert.equal(g.p.weapon,steel);
    for(const w of SWORDS){
      const dyed=bladeLook(w,g.p.parts[5],g.p.glamourBlade);
      for(const name of ['id','art','length','power','grip','speed','dual','twoHanded','wind'])assert.equal(dyed[name],w[name],name);
      assert.equal(dyed.attire,s*4+q+1);
    }
    const file=copy(snapshot(g));assert.equal(file.schema,6);
    const h=restore(file);
    assert.deepEqual(h.travel.snapshot(),k.snapshot());assert.deepEqual(h.p.parts,g.p.parts);
    assert.equal(h.p.hp,hp);assert.deepEqual(h.run.stats,stats);
  }
  applyGlamour(k.book,unpainted());k.restyle(g.p);
  assert.equal(snapshot(g).schema,5);assert.deepEqual(g.p.parts,Array(6).fill(8));
  assert.equal(g.p.glamourBlade,false);
});

test('a cosmetic on an empty socket remains visible on the road, in the seal and after save/reload',()=>{
  const g=restore(tourData(0)),k=g.travel,ids=unpainted();
  k.equip(g,Array(6).fill(-1),2,Array(6).fill(0));
  ids[0]='mask-0-3';ids[1]='mohist-1-3';ids[5]='gear-5-2';
  applyGlamour(k.book,ids);k.restyle(g.p);
  const h=restore(copy(snapshot(g)));
  assert.equal(h.p.look,3);assert.equal(h.p.school,-1);
  assert.deepEqual(h.p.parts,[8,12,0,0,0,3]);assert.equal(h.p.weapon,SWORDS[2]);
  assert.equal(h.p.outfit.head.name,'点睛狮首');assert.equal(h.p.outfit.body.name,'浑天仪甲');
  const a=new SealTrial(2,{gear:k.gear,series:k.series,sword:2,glamour:ids});
  assert.deepEqual(a.p.parts,h.p.parts);assert.equal(a.p.school,-1);assert.equal(a.p.look,3);
  a.step({...NEUTRAL,sword:1});assert.equal(a.p.weapon,SWORDS[1]);assert.equal(a.p.glamourBlade,true);
  assert.deepEqual(a.p.parts,h.p.parts);
  const b=appearance(k.gear,k.series,ids);b.visible[0]=3;assert.equal(k.gear[0],-1);
});

test('a new traveller can display an owned armband and revert without gaining starter clothes',()=>{
  const g=new Game({seed:'new-ink',quiet:true}),k=new FieldKit();k.attach(g);
  addPiece(k.book,piece(0,2,2));k.book.fieldDrops++;
  const ids=unpainted();ids[2]='gear-2-2';applyGlamour(k.book,ids);k.restyle(g.p);
  const h=restore(copy(snapshot(g)));
  assert.equal(h.travel.fitted,false);assert.equal(h.p.look,4);assert.equal(h.p.school,-1);
  assert.equal(h.p.parts[2],3);assert.equal(h.run.stats.speed,100);
  applyGlamour(h.travel.book,unpainted());h.travel.restyle(h.p);
  assert.equal(h.p.parts[2],0);assert.equal(h.p.look,0);
});

test('unowned, mismatched and malformed appearances cannot become wearable or overwrite a scroll',()=>{
  const initial=tourData(1),slots=new Map();
  const shelf=new Archive({getItem:k=>slots.get(k)??null,setItem:(k,v)=>slots.set(k,v)});
  shelf.import(0,JSON.stringify(initial));const before=shelf.read(0).raw;
  for(const bad of [[null],null,'gear-1-2',{},['gear-4-1',null,null,null,null,null],['foo',null,null,null,null,null]]){
    const v=copy(initial);v.schema=6;v.kit.glamour=bad;
    assert.throws(()=>shelf.import(1,JSON.stringify(v)));assert.equal(shelf.read(0).raw,before);
    assert.equal(shelf.read(1).raw,null);
  }
  const v=copy(initial);v.schema=6;v.kit.glamour=['mohist-0-0',null,null,null,null,null];
  v.kit.stacks=v.kit.stacks.filter(row=>row[0]!=='mohist-0-0');v.kit.fieldDrops--;
  assert.throws(()=>validate(v));
  const k=restore(initial).travel;applyGlamour(k.book,rowIds(piece(1,1,0)));
  const valid=k.book.glamour;
  assert.throws(()=>applyGlamour(k.book,Array(6)));assert.equal(k.book.glamour,valid);
});
