import test from 'node:test';
import assert from 'node:assert/strict';
import {tourData} from '../src/wardrobe-tour.js';
import {Archive,restore,snapshot} from '../src/archive.js';
import {CATALOGUE,piece,byId} from '../src/catalogue.js';
import {frames} from '../src/icon-frames.js';
import {inventory} from '../src/inventory.js';

test('12 trial outfits agree with their art, ownership, matching school, weapon and portable scroll',()=>{
  const shelf=new Archive({setItem:()=>assert.fail('tour may not write')});
  for(let row=0;row<12;row++){
    const data=JSON.parse(JSON.stringify(tourData(row)));
    const g=restore(data),s=Math.floor(row/4);
    assert.deepEqual(g.p.parts,Array(6).fill(row+1));
    assert.equal(g.p.school,s);assert.equal(g.run.level,60);
    assert.equal(g.p.hp,g.p.maxHP);assert.equal(g.p.weapon.id,'plain');
    assert.equal(g.travel.book.fieldDrops,72);assert.equal(g.travel.book.herbs,6);
    const all=inventory(g.travel);
    assert.equal(all.length,76);assert.equal(all.filter(v=>v.worn).length,6);
    assert.deepEqual(snapshot(g).kit,data.kit);
    shelf.save(g);
    for(let i=0;i<6;i++){
      const x=piece(s,row%4,i);assert.equal(byId(x.id),x);assert.equal(x.style,row+1);
      assert.equal(data.kit.worn[i],x.id);
      assert.equal(all.find(v=>v.id===x.id).worn,true);
      const [l,t,r,b]=frames[row][i];assert.ok(l>=0&&t>=0&&r<=1536&&b<=1024&&r-l>70&&b-t>70);
    }
  }
  assert.equal(new Set(CATALOGUE.map(x=>x.id)).size,72);
  assert.equal(new Set(CATALOGUE.map(x=>x.name)).size,72);
  assert.throws(()=>tourData(-1));assert.throws(()=>tourData(12));
});
