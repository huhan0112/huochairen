import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {localBuild} from '../scripts/bundle.mjs';
import {Game} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {Wanderings} from '../src/jianghu/field.js';
import {Meeting} from '../src/jianghu/meetings.js';

const ids=m=>m.actions.map(a=>a.id);
function start(demo=false){
  const g=new Game({seed:'return-kite',wide:true,quiet:true});
  new FieldKit().attach(g);
  g.jianghu=new Wanderings(g,null,{demo});
  return g;
}
function move(g,{x,y}){
  Object.assign(g.p,{x,y});
  g.land.stream(x,y,g.cam.halfW,g.cam.halfH);g.jianghu.refresh(g);
}
function talk(g,site,part,save){
  const j=g.jianghu;
  const point=j.points.find(p=>p.id===site.id&&p.part===part);
  assert.ok(point,site.id+' / '+part);
  move(g,point);assert.equal(j.focus?.id,site.id);assert.equal(j.focus.part,part);
  return new Meeting(g,j.focus,save);
}
function deliver(){
  const g=start(),j=g.jianghu;
  const reed=j.getArea(g.land,1,1).find(s=>s.kind==='field');
  const pine=j.getArea(g.land,-1,-1).find(s=>s.kind==='forest');
  move(g,reed);talk(g,reed,'begin').choose('unravel');talk(g,reed,'letter').choose('letter');
  move(g,pine);talk(g,pine,'begin').choose('fetch');talk(g,pine,'wood').choose('wood');
  const fire=talk(g,pine,'fire');
  for(const id of ['fire','offer','read_knot','reply'])fire.choose(id);
  assert.ok(ids(fire).includes('follow_return'));
  return {g,j,reed,pine,fire};
}

test('交信后能从远处找回原芦花原，重载后迷雾内只给方位，回音和寻鸢人分别交互',()=>{
  const {g,j,reed,fire}=deliver();
  assert.ok(!j.localRoutes.some(s=>s.id===reed.id));
  const here=[g.p.x,g.p.y];
  assert.deepEqual(fire.choose('follow_return'),{closed:true});
  assert.deepEqual([g.p.x,g.p.y],here);assert.equal(j.tracked.id,reed.id);
  const before=j.snapshot(),restored=g.jianghu=new Wanderings(g,before);
  g.passage={seen:()=>false};
  const row=restored.ledger(g).near[0];
  assert.equal(row.id,reed.id);assert.equal(row.done,false);
  assert.match(row.detail,/找寻鸢人/);assert.doesNotMatch(row.detail,/步/);
  assert.equal(restored.track(reed.id).id,reed.id);
  move(g,reed);
  const echo=talk(g,reed,'remember');
  assert.equal(echo.model.seal,'回音');assert.match(echo.model.body,/小指/);
  assert.deepEqual(ids(echo),['cancel']);echo.choose('cancel');
  const target=restored.guide(restored.tracked);assert.equal(target.part,'return');
  assert.ok(target.x>echo.p.x&&Math.hypot(target.x-echo.p.x,target.y-echo.p.y)>79+113);
  const npc=restored.people.find(n=>n.s.id===reed.id);
  assert.ok(Math.hypot(target.x-npc.x,target.y-npc.y)<113);
  const m=talk(g,reed,'return');assert.deepEqual(ids(m),['ask_return','cancel']);
  m.choose('ask_return');m.choose('cancel');assert.deepEqual(restored.snapshot(),before);
});

test('交信后回芦花原可赠药，保存失败可重试且乡评只变一次',()=>{
  const {g,j,reed}=deliver();move(g,reed);
  j.standing.set('forest',1);g.travel.book.herbs=1;
  assert.equal(j.returnReady(reed),true);
  const writes=[],retry=talk(g,reed,'return',key=>writes.push(key)===3);
  assert.deepEqual(ids(retry),['return_aid','return_knot','cancel']);
  const before=j.snapshot(),book=structuredClone(g.travel.book),body=retry.model.body;
  retry.choose('return_aid');
  retry.choose('retry');retry.choose('return_knot');
  assert.ok(retry.retry);assert.equal(retry.model.body,body);
  assert.deepEqual(ids(retry),['retry','return_aid','return_knot','cancel']);
  assert.ok(retry.actions.filter(a=>a.id.startsWith('return_')).every(a=>a.disabled));
  assert.deepEqual(j.snapshot(),before);assert.deepEqual(g.travel.book,book);
  assert.equal(j.standing.get('field'),undefined);
  retry.choose('retry');retry.choose('retry');retry.choose('return_aid');
  assert.deepEqual(writes,Array(3).fill('event/letter:return/return_aid'));
  assert.equal(g.travel.book.herbs,0);
  assert.equal(g.travel.book.spentHerbs,(book.spentHerbs||0)+1);
  assert.deepEqual(j.snapshot().notes,[...before.notes,['letter:return','field','return_aid']]);
  assert.equal(j.standing.get('field'),1);
  assert.equal(j.returnSite,null);assert.equal(j.returnReady(reed),false);
  assert.equal(j.settle(g,reed,'return_knot',()=>true),false);
  const loaded=g.jianghu=new Wanderings(g,j.snapshot());
  assert.equal(loaded.standing.get('field'),1);
  assert.deepEqual(loaded.points.filter(p=>p.id===reed.id).map(p=>p.part),['remember']);
  assert.match(talk(g,reed,'remember').model.body,/已经不疼了/);
  assert.match(loaded.ledger(g).near.find(v=>v.id===reed.id).detail,/已赠药/);
});

test('乡评低时仍能主动询问，系线不消耗药草并留下独立纪事',()=>{
  const {g,j,reed}=deliver();move(g,reed);
  j.standing.set('forest',-1);g.travel.book.herbs=0;
  const m=talk(g,reed,'return');
  assert.match(m.model.body,/袖里/);assert.deepEqual(ids(m),['ask_return','cancel']);
  m.choose('return_knot');assert.ok(j.returnReady(reed));
  m.choose('ask_return');
  assert.equal(m.model.actions.find(a=>a.id==='return_aid').disabled,true);
  m.choose('return_aid');assert.ok(j.returnReady(reed));assert.ok(!m.retry);
  const before=structuredClone(g.travel.book);
  m.choose('return_knot');
  assert.deepEqual(g.travel.book,before);
  assert.equal(j.notes.get('letter:return').code,'return_knot');
  assert.equal(j.social.get('letter:return').after,0);
  assert.match(j.describe('letter:return','return_knot').detail,/系线/);
  assert.match(talk(g,reed,'remember').model.body,/换我教爹/);
  assert.match(j.ledger(g).near.find(v=>v.id===reed.id).detail,/已系线/);
});

test('乡评已满会明确提示，失败后离开、倒地或走远不会代替玩家确认',()=>{
  const {g,j,reed}=deliver();move(g,reed);
  j.standing.set('field',2);g.travel.book.herbs=1;
  const m=talk(g,reed,'return',()=>false);m.choose('ask_return');
  assert.match(m.actions[0].note,/已满/);
  m.choose('return_aid');m.choose('cancel');assert.ok(!m.retry);m.choose('retry');
  const far=talk(g,reed,'return');far.choose('ask_return');g.p.x+=200;
  assert.ok(far.choose('return_aid').closed);
  const down=talk(g,reed,'return');down.choose('ask_return');g.p.down=true;
  assert.ok(down.choose('return_aid').closed);g.p.down=false;
  assert.ok(j.returnReady(reed));assert.equal(g.travel.book.herbs,1);
  const last=talk(g,reed,'return');last.choose('ask_return');last.choose('return_aid');
  assert.equal(j.standing.get('field'),2);assert.equal(g.travel.book.herbs,0);
});

// Use the tour's real visit, choice and tracking handlers without a browser or storage.
const [bundle]=(await localBuild({entryPoints:[fileURLToPath(new URL('../src/jianghu/journey.js',import.meta.url))],
  // Skip registration of the unrelated ink-gear element in this module only.
  banner:{js:'const customElements={get:name=>name==="ink-gear"};'},
  bundle:true,format:'esm',write:false,loader:{'.png':'empty','.css':'text','.html':'text','.woff2':'empty'}})).outputFiles;
const {JourneyUI}=await import('data:text/javascript;base64,'+Buffer.from(bundle.contents).toString('base64'));
function tour(){
  const g=start(true),j=g.jianghu;
  const ui=Object.assign(Object.create(JourneyUI.prototype),{
    game:()=>g,save:()=>true,story:{active:false},panel:{show(){}},toast(){},draw(){},
    close(){this.current?.close();this.current=null}
  });
  const act=(part,...ids)=>{
    ui.current=talk(g,j.visit,part,ui.save);
    for(const id of ids)ui.choose(id);
  };
  return {g,j,ui,act};
}

test('试游先添柴后拾信，切场不丢进度，交信后能直达回音并在结局后重读',()=>{
  const {j,ui,act}=tour();
  ui.visit('story_forest');act('begin','fetch');
  ui.visit('story_field');act('begin','unravel');
  ui.visit('story_forest');act('wood','wood');act('fire','fire');
  ui.visit('story_field');act('letter','letter','follow_letter');
  assert.equal(j.visit.id,'story_forest');assert.equal(j.notes.get('story_forest').code,'fire');
  act('deliver','read_knot','cancel');ui.visit('story_field');assert.ok(j.hasLetter());
  ui.visit('story_forest');act('deliver','reply','follow_return');
  assert.equal(j.visit.id,'story_field');assert.equal(j.focus.part,'remember');
  assert.equal(j.guide(j.tracked).part,'return');
  act('remember','cancel');act('return','ask_return','return_knot','cancel');
  const before=j.snapshot();ui.visit('story_forest');ui.visit('story_field');
  assert.equal(j.returnSite,null);assert.equal(j.focus.part,'remember');
  act('remember');assert.match(ui.current.model.body,/换我教爹/);
  assert.deepEqual(j.snapshot(),before);
});

test('试游失效的回程按钮不会切场，手册可从别处返回，不影响其他试游场景重置',()=>{
  const {g,j,ui,act}=tour();
  ui.visit('story_field');act('begin','unravel');act('letter','letter','follow_letter');
  act('begin','fetch');act('wood','wood');act('fire','fire','offer','reply');
  g.p.x+=200;ui.choose('follow_return');assert.equal(j.visit.id,'story_forest');
  ui.visit('story_hills');act('left','rubbing');assert.ok(j.stage(j.visit));
  ui.visit('story_hills');assert.equal(j.stage(j.visit),0);
  const first=j.ledger(g).near[0];assert.equal(first.id,'story_field');
  ui.track(first.id);assert.equal(j.visit.id,'story_field');assert.equal(j.focus.part,'remember');
  assert.equal(j.tracked.id,first.id);ui.track(first.id);assert.equal(j.tracked,null);
  assert.equal(ui.current,null);assert.ok(j.returnReady(j.visit));
});
