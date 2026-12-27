import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SETTLEMENTS} from '../src/jianghu/settlements.js';
import {STORIES} from '../src/jianghu/routes.js';
import {master} from '../scripts/ink-masters.js';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const poses=read('art/portable/residents.json');
const style=read('art/portable/style.json');
const rig=read('art/portable/rig.json');
const actions=read('art/portable/actions.json');
const manifest=read('art/portable/manifest.json');
const colorPolicy=read('art/portable/color-policy.json');

test('portable style has one palette and fixed role tiers',()=>{
  assert.equal(style.palette.ink,'#101b21');
  assert.deepEqual(Object.keys(style.roles),['hero','villager','merchant','knife','elite','wind']);
  assert.equal(style.roles.hero.scale,1);
  assert.ok(style.roles.wind.scale>style.roles.elite.scale);
  assert.equal(style.gold,0);
});

test('portable cast manifest has front and side frames with bounds',()=>{
  assert.equal(manifest.texture,'cast.png');
  const png=fs.readFileSync('art/portable/cast.png');
  assert.deepEqual(manifest.size,[png.readUInt32BE(16),png.readUInt32BE(20)]);
  assert.equal(png[25],6); // RGBA
  const rects=[];
  for(const [name,{rect,pivot,bounds}] of Object.entries(manifest.frames)){
    const [x,y,w,h]=rect,[l,t,r,b]=bounds;
    assert.ok(x>=0&&y>=0&&x+w<=manifest.size[0]&&y+h<=manifest.size[1],name);
    assert.ok(l>0&&t>0&&r>=l&&b>=t&&r<w-1&&b<h-1,name);
    assert.ok(pivot[0]>0&&pivot[0]<w&&pivot[1]>0&&pivot[1]<h,name);
    for(const [u,v,a,b] of rects)assert.ok(x+w<=u||u+a<=x||y+h<=v||v+b<=y,name);
    rects.push(rect);
  }
  for(const id of ['hero',...manifest.residents,'wind']){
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

test('all residents, encounters and four guard skins have their own views',()=>{
  const actors=read('art/jianghu/characters/characters.json').characters.map(a=>a.id);
  assert.deepEqual(new Set(manifest.residents),new Set(actors));
  for(const id of [...SETTLEMENTS.flatMap(t=>t.actors.map(a=>a[2])).filter(Boolean),...Object.values(STORIES).map(a=>a[1])]){
    assert.ok(style.roles[style.residents[id].tier],id);
    assert.equal(manifest.frames[id+'-front'].layer,'upper');
  }
  for(const actor of read('art/jianghu/combat/combat.json').actors.slice(0,4)){
    assert.ok(poses.guards.includes(actor.id));
    for(const face of ['left','right'])assert.equal(manifest.frames['guard-'+actor.id+'-'+face].layer,'guard');
  }
  assert.ok(manifest.actions.includes('residents.json'));
  for(const name of ['idle','chase','wind','hit','hurt','recover','down']){
    const frames=poses.poses[name];assert.equal(frames[0][0],0);
    for(const [i,key] of frames.entries()){
      assert.equal(key.length,poses.columns.length);assert.ok(key.every(Number.isFinite));
      if(i)assert.ok(key[0]>frames[i-1][0]&&key[0]<=1);
    }
  }
  assert.deepEqual(poses.poses.wind.at(-1).slice(1),poses.poses.hit[0].slice(1));
});

test('field mask identities cannot be exported as human soldiers',()=>{
  assert.deepEqual(manifest.nonHuman,['knife','fox','elite','crane','shield']);
  assert.deepEqual(manifest.nonHuman,style.nonHuman.kinds);
  for(const id of manifest.nonHuman){
    assert.throws(()=>master({},id,'front'),/Unknown human/);
    assert.ok(!manifest.frames[id+'-front']);
  }
  assert.deepEqual(style.nonHuman.outline,[.6,.8]);assert.deepEqual(style.nonHuman.inside,[.28,.42]);
});

test('palette and pen weights are enforced on authored residents and realm weapons',()=>{
  assert.deepEqual(style.stroke.outline,[.45,.8]);assert.deepEqual(style.stroke.inside,[.28,.48]);
  const palette=new Set(Object.values(style.palette));
  assert.equal(palette.size,12);
  for(const file of ['scripts/ink-masters.js','src/jianghu/ink-resident.js','src/realms/actors.js']){
    const src=fs.readFileSync(file,'utf8');
    assert.doesNotMatch(src,/#[\da-f]{3,8}\b|\bgold\b|create(?:Linear|Radial)Gradient/i,file);
  }
  const old=globalThis.Path2D;
  try{
    globalThis.Path2D=class {constructor(d){this.d=d}};
    const noop=()=>{};
    for(const id of manifest.residents)for(const view of ['front','right','left']){
      const signatures=[];
      const c={save:noop,restore:noop,beginPath:noop,arc:noop,translate:noop,scale:noop,rotate:noop,
        fill(p){assert.ok(palette.has(this.fillStyle));signatures.push(p?.d||'dot')},
        stroke(p){
          assert.ok(palette.has(this.strokeStyle));
          const width=this.lineWidth*style.height/100*style.roles[style.residents[id].tier].scale;
          assert.ok(width>=style.stroke.inside[0]&&width<=1.8,id+' '+width);
          if(p.d.endsWith('Z'))assert.ok(width<=style.stroke.outline[1],id);
        }};
      master(c,id,view);assert.ok(signatures.length>=5);
      if(poses.guards.includes(id)&&view!=='front')master(c,id,view,true);
    }
  }finally{if(old===undefined)delete globalThis.Path2D;else globalThis.Path2D=old}
});

test('角色绘制颜色必须注册到限定调色板或明确器物/效果组',()=>{
  const files={
    core:['src/realms/actors.js','src/realms/ink-figure.js','src/realms/soldier-costume.js','src/realms/forge-costume.js','src/realms/yan/costume.js'],
    spirit:['src/mask-art.js','src/entities.js','src/realms/ink-spirit.js','src/realms/yan/draw.js'],
    artifact:['src/attire-ink.js','src/attire.js','src/attune.js']
  };
  const palette=new Set(Object.values(style.palette).map(v=>v.toLowerCase()));
  const allowed=new Set([...palette,...colorPolicy.groups.spirit,...colorPolicy.groups.artifact]);
  const violations=[];
  for(const [group,list] of Object.entries(files))for(const file of list){
    const src=fs.readFileSync(file,'utf8');
    for(const m of src.matchAll(/#[0-9a-fA-F]{6,8}/g)){
      const value=m[0].toLowerCase();
      if(!allowed.has(value)){
        const line=src.slice(0,m.index).split('\n').length;
        violations.push(group+' '+file+':'+line+' '+value);
      }
    }
  }
  for(const file of Object.values(files).flat()){
    const src=fs.readFileSync(file,'utf8');
    for(const bad of colorPolicy.forbidden??[])if(src.toLowerCase().includes(bad.toLowerCase()))violations.push('forbidden '+file+' '+bad);
  }
  const artifactPalette=JSON.parse(fs.readFileSync('art/portable/artifact-palette.json','utf8'));
  for(const [key,value] of Object.entries(artifactPalette.colors))if((colorPolicy.forbidden??[]).includes(value.toLowerCase()))violations.push('forbidden artifact-palette '+key+' '+value);
  console.log('palette scan violations:',violations.length);
  assert.deepEqual(violations,[],violations.join('\n'));
  assert.equal(colorPolicy.remainingViolations,0);
  assert.ok(colorPolicy.artifactAreaLimit<=.12);
  assert.ok(colorPolicy.effectAreaLimit<=.08);
});
