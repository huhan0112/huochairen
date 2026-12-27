import assert from 'node:assert/strict';
import {Archive,restore} from '../src/archive.js';
import {Game} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {Wanderings} from '../src/jianghu/field.js';
import {Meeting} from '../src/jianghu/meetings.js';

export function memoryStore(){
  const files=new Map();
  return {getItem:key=>files.get(key)??null,setItem:(key,value)=>files.set(key,value)};
}

// Only the Node fixture moves between sites. The browser imports a validated
// scroll and walks between the paper kite and the girl with its own controls.
function session(archive,g){
  const j=g.jianghu;
  const reed=j.getArea(g.land,0,1).find(s=>s.kind==='field');
  const pine=j.getArea(g.land,-2,-1).find(s=>s.kind==='forest');
  assert.ok(reed&&pine,'Reed 地块已变化');
  function move({x,y}){
    Object.assign(g.p,{x,y});
    g.land.stream(x,y,g.cam.halfW,g.cam.halfH);j.refresh(g);
  }
  function visit(s,part){
    move(s);
    const point=j.points.find(p=>p.id===s.id&&p.part===part);
    assert.ok(point,s.id+' / '+part);move(point);
    assert.deepEqual([j.focus?.id,j.focus?.part],[s.id,part]);
  }
  function talk(s,part,...choices){
    visit(s,part);
    const m=new Meeting(g,j.focus,key=>{archive.save(g,key);return true});
    for(const id of choices){
      assert.ok(m.actions.some(a=>a.id===id&&!a.disabled),id);
      m.choose(id);assert.ok(!m.retry,'未能写入 '+id);
    }
    return m;
  }
  return {archive,g,j,reed,pine,visit,talk};
}

export function reopen(storage){
  const archive=new Archive(storage),file=archive.read(0);
  assert.ok(file.data,'画卷应当可以读回');
  archive.open(0,file.raw);
  return session(archive,restore(file.data));
}

export function letterFixture({merchant=true,deliver=true,layout=2}={}){
  const g=new Game({seed:'Reed',wide:true,layout,quiet:true});
  new FieldKit().attach(g);g.jianghu=new Wanderings(g);
  const archive=new Archive(memoryStore());
  archive.open(0,null);archive.save(g);
  const run=session(archive,g),{j,reed,pine,talk}=run;
  if(merchant)talk(j.home,'begin','consider','returned').close();
  talk(reed,'begin','unravel').close();talk(reed,'letter','letter').close();
  talk(pine,'begin','fetch').close();talk(pine,'wood','wood').close();
  talk(pine,'fire','fire').close();
  if(deliver)talk(pine,'deliver','read_knot','reply').close();
  assert.ok(!j.localRoutes.some(s=>s.id===reed.id));
  return run;
}
