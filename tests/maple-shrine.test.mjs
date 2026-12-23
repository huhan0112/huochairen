import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Land} from '../src/world.js';
import {nearbyShrines,drawShrine} from '../src/maple-shrine.js';

test('a fixed northern shrine and a walkable, dry seal in every sampled maple cell',()=>{
  let checked=0;
  for(const seed of ['Jade','Tea','Lotus','Snow','Ink','d147','云中']){
    const land=new Land(seed);
    const north=nearbyShrines(land,0,0).find(s=>s.id==='0,-1');
    assert.ok(north&&north.y<0);
    for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
      const cell=land.atlas.cell(i,j);
      if(cell.type!=='maple')continue;
      const sites=nearbyShrines(land,cell.x,cell.y);
      const s=sites.find(s=>s.id===cell.key);
      assert.ok(s);
      assert.equal(land.atlas.sample(s.x,s.y).zone.key,s.id);
      assert.equal(nearbyShrines(land,s.x,s.y)[0].id,s.id);
      land.stream(s.x,s.y,155,155);
      for(const dy of [-94,0,64]){
        assert.ok(land.river(s.x,s.y+dy)<-49);
        const p={x:s.x,y:s.y+dy};
        land.separate(p,26);
        assert.deepEqual(p,{x:s.x,y:s.y+dy});
      }
      checked++;
    }
  }
  assert.ok(checked>60);
});

test('navigation preserves the seeded world and needs no chunk streaming or game RNG',()=>{
  const land=new Land('Jade'),control=new Land('Jade');
  land.stream(0,0);
  const ids=[...land.chunks.keys()],revision=land.revision,random=Math.random;
  const first=nearbyShrines(land,0,0).map(s=>({...s}));
  try{
    Math.random=()=>{throw new Error('navigation consumed game RNG')};
    for(let i=-23;i<=24;i++){
      const x=i*25711.8,y=-i*4912.7;
      const sites=nearbyShrines(land,x,y),d=s=>(s.x-x)**2+(s.y-y)**2;
      assert.ok(sites.length);
      assert.equal(new Set(sites.map(s=>s.id)).size,sites.length);
      for(let j=1;j<sites.length;j++)assert.ok(d(sites[j])>=d(sites[j-1]));
    }
    assert.deepEqual(nearbyShrines(land,0,0),first);
    assert.deepEqual(nearbyShrines(control,0,0),first);
    assert.deepEqual([...land.chunks.keys()],ids);
    assert.equal(land.revision,revision);
    assert.equal(land.sleepers.size,0);
    assert.equal(land.edits.size,0);
    for(const s of first)drawShrine(null,{cam:{x:0,y:0,halfW:925,halfH:680}},null,s);
  }finally{Math.random=random}
  assert.deepEqual(land.chunk(0,-4),control.chunk(0,-4));
});
