import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const style=read('art/portable/style.json');
const rig=read('art/portable/rig.json');
const actions=read('art/portable/actions.json');
const manifest=read('art/portable/manifest.json');

test('portable style has one palette and fixed role tiers',()=>{
  assert.equal(style.palette.ink,'#101b21');
  assert.deepEqual(Object.keys(style.roles),['hero','villager','merchant','knife','elite','wind']);
  assert.equal(style.roles.hero.scale,1);
  assert.ok(style.roles.wind.scale>style.roles.elite.scale);
  assert.equal(style.gold,0);
});

test('portable cast manifest has front and side frames with bounds',()=>{
  assert.equal(manifest.texture,'cast.png');
  assert.deepEqual(manifest.size,[3456,4992]);
  for(const id of ['hero','villager','merchant','knife','elite','wind']){
    for(const facing of ['front','right','left']){
      const f=manifest.frames[id+'-'+facing];
      assert.ok(f, id+'/'+facing);
      assert.equal(f.frameCount,1);
      assert.equal(f.durationMs,0);
      assert.equal(f.bounds.length,4);
      assert.equal(f.referenceHeight,400);
    }
  }
});

test('portable rig and actions expose engine-neutral joints and timings',()=>{
  assert.equal(rig.root,'ground');
  assert.equal(rig.parents.head,'neck');
  assert.ok(rig.toolLength.wind>0);
  assert.equal(actions.columns.length,10);
  for(const [name,clip] of Object.entries(actions.motion)){
    assert.ok(clip.frames.length>=2,name);
    assert.equal(clip.frames[0][0],0,name);
    assert.ok(clip.frames.some(f=>f[0]===1),name);
  }
});
