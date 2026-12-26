import test from 'node:test';
import assert from 'node:assert/strict';
import {Land,TILE} from '../src/world.js';
import {buriedTier} from '../src/field-density.js';
import {localRealms} from '../src/passage.js';
import {routes,canSee,canApproach,interactionPoint} from '../src/jianghu/routes.js';
import {Wanderings} from '../src/jianghu/field.js';
import {Game} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {newScroll} from '../src/scroll-record.js';
import {snapshot,restore,validate} from '../src/archive.js';

const seed='Rain on the pass';
const tileKey=(i,j)=>i+','+j;
test('相邻地块逆序载入时道路、宿主和入口不变，清场不改变位置',()=>{
  const tiles=[[6,-3],[7,-3],[6,-4],[7,-4],[-11,2],[-11,3]];
  function survey(order){
    const land=new Land(seed,true),out=new Map();
    for(const [i,j] of order){
      land.stream(i*TILE,j*TILE,320,280);
      const {items}=land.chunks.get(tileKey(i,j));
      out.set(tileKey(i,j),items.map(e=>[e.id,e.kind,e.x,e.y]));
      for(const host of land.chunk(i,j,true).items.filter(e=>buriedTier(seed,e))){
        assert.ok(items.some(e=>e.id===host.id));
      }
    }
    return out;
  }
  assert.deepEqual(survey(tiles),survey([...tiles].reverse()));
  const land=new Land(seed,true);
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    const cell=land.atlas.cell(i,j),points=routes(land,cell);
    for(const s of points){
      for(const gate of Object.values(localRealms(land,s.x,s.y)))
        assert.ok(Math.hypot(s.x-gate.x,s.y-gate.y)>=550);
      s.rank=4;
    }
    assert.ok(routes(land,cell).every(s=>s.rank===undefined));
  }
});
test('受损旧石只补回自己的位置，未改动的邻物保留原取舍',()=>{
  const land=new Land(seed,true),i=8,j=4;
  for(let a=i;a<i+12;a++){
    const before=land.chunk(a,j).items.map(e=>e.id);
    const rejected=land.chunk(a,j,true).items.find(e=>e.solid&&!before.includes(e.id));
    if(!rejected)continue;
    land.edits.set(rejected.id,.5);
    const loaded=land.chunk(a,j).items;
    assert.equal(loaded.find(e=>e.id===rejected.id).hp,.5);
    assert.deepEqual(loaded.filter(e=>e.id!==rejected.id).map(e=>e.id),before);
    return;
  }
  assert.fail('缺少可用于旧卷对照的地物');
});
test('目击按朝向、距离和实体判断，重生中的岩石与镜头位置无关',()=>{
  const n={x:-480,y:0,a:0},p={x:480,y:0},rock={x:10,y:0,r:38,kind:'rock',solid:true};
  const land={near:()=>[rock]};
  assert.equal(canSee(n,p,land),false);
  rock.germ=0;assert.equal(canSee(n,p,land),true);
  rock.germ=null;rock.dead=true;assert.equal(canSee(n,p,land),true);
  assert.equal(canSee({...n,a:Math.PI},p,land),false);
  assert.equal(canSee(n,{x:486,y:0},land),false);
  assert.equal(canSee({...n,range:950},p,land),false);
});
test('路口的旧障碍和待重生物让交互脚点偏移，地点身份不改',()=>{
  const n={x:0,y:0,r:45,solid:true,dead:true,id:'1,2#5',loaded:false};
  const land={near:()=>[],sleepers:new Map([[n.id,n]])};
  const p={id:'wild:1,2',x:0,y:0,site:{kind:'wild'}};
  const q=interactionPoint(land,p);
  assert.ok(q.shifted&&canApproach(land,q));assert.equal(q.id,p.id);
  assert.equal(q.site,p.site);assert.equal(p.x,0);assert.equal(p.y,0);
  const cache={...p,id:'cache:'+n.id};
  assert.equal(interactionPoint(land,cache),cache);
});

function buried(g){
  for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++){
    const e=g.land.chunk(i,j).items.find(o=>buriedTier(seed,o));
    if(e)return e;
  }
  assert.fail('没有找到可重放的藏物宿主');
}
test('旧卷已显未领的石头不会压回箱上，领完再生，无重复记录',()=>{
  const g=new Game({seed,quiet:true,wide:true,layout:1});
  new FieldKit().attach(g);g.jianghu=new Wanderings(g);
  const e=buried(g);e.hp=0;e.dead=true;
  g.p.x=e.x+285;g.p.y=e.y;
  assert.ok(g.jianghu.broken(g,e));assert.equal(g.jianghu.broken(g,e),false);
  // A v7 save in which the original regeneration timer already expired.
  const old=snapshot(g);assert.equal(old.schema,7);assert.equal(old.jianghu.version,1);
  const restored=restore(old);restored.scroll=newScroll('normal',1);
  const id=e.id,j=restored.jianghu,s=j.hidden[0];
  assert.equal(restored.land.edits.get(id),0);
  restored.time=1000;restored.land.renew(restored);
  assert.ok(restored.land.sleepers.has(id));
  const raw=snapshot(restored);validate(raw);
  for(const index of [1,2,3,4]){
    const bad=structuredClone(raw),row=bad.jianghu.hidden[0];
    row[index]=index===3?(row[index]==='field'?'forest':'field'):index===4?7-row[index]:row[index]+1;
    assert.throws(()=>validate(bad));
  }
  assert.ok(j.settle(restored,s,j.loot(s),()=>!!validate(snapshot(restored))));
  assert.equal(j.unclaimedHost(id),false);
  restored.time+=1;restored.land.animals=[];restored.land.renew(restored);
  assert.equal(restored.land.sleepers.has(id),false);
  assert.equal(j.broken(restored,e),false);assert.equal(j.hidden.length,1);
  assert.equal(restore(snapshot(restored)).jianghu.chests.size,1);
});
