import test from 'node:test';
import assert from 'node:assert/strict';
import alea from 'alea';
import {Game} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {Wanderings} from '../src/jianghu/field.js';
import {Meeting} from '../src/jianghu/meetings.js';
import {STORIES,REGIONS,SMALL} from '../src/jianghu/routes.js';
import {attitude,directions,deed} from '../src/jianghu/reputation.js';
import {treasure,fortune,pageAfter,blankPage,describeTreasure} from '../src/jianghu/treasure.js';
import {newScroll} from '../src/scroll-record.js';
import {restore,snapshot,validate} from '../src/archive.js';
import {byId,CATALOGUE} from '../src/catalogue.js';
import {owned} from '../src/seal/loot.js';
import {exchange} from '../src/workshop.js';

const yes=()=>true;
function hero(){
  const g=new Game({seed:'Records',wide:true,quiet:true});
  g.scroll=newScroll('normal',2);new FieldKit().attach(g);
  g.jianghu=new Wanderings(g);return g;
}
function site(g,kind='guard',tier=3){
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
    const s=g.jianghu.getArea(g.land,i,j).find(s=>s.kind===kind&&s.tier===tier&&
      !g.jianghu.done(s)&&fortune(g.land.seed,s).tier===tier);
    if(s)return s;
  }
  assert.fail('缺少目标地点');
}
const file=g=>JSON.parse(JSON.stringify(snapshot(g)));
function inspect(g){validate(file(g));return true}
function meet(g,kind){
  const j=g.jianghu;
  for(let i=j.schedule.small[1]+1;i<9999;i++){
    const id='small:'+i;
    if(SMALL[Math.floor(alea(j.seed,'story',id)()*SMALL.length)]!==kind)continue;
    j.schedule.small[1]=i;
    const s={id,kind,x:0,y:0,zone:g.land.atlas.sample(0,0).zone.type};
    j.events.push(s);j.change();j.refresh(g);
    return s;
  }
  assert.fail(STORIES[kind][0]);
}
test('五档补给、固定越阶、品质、许愿与残拓互不改写',()=>{
  for(let tier=1;tier<=5;tier++){
    let s;
    for(let i=0;i<100;i++){
      s={id:'wild:'+i+',0',kind:'wild',zone:'forest',tier};
      if(fortune('Ink',s).tier===tier)break;
    }
    const row=treasure('Ink',s,-1);
    const receipt=describeTreasure(row);
    assert.deepEqual(receipt.items.filter(x=>x.kind==='herb').map(x=>x.count),[row.herbs]);
    assert.deepEqual(receipt.items.filter(x=>x.kind==='crystal').map(x=>x.count),row.crystals?[row.crystals]:[]);
    assert.deepEqual(receipt.items.filter(x=>x.kind==='gear').map(x=>x.id),row.itemId?[row.itemId]:[]);
    for(const item of receipt.items)assert.ok(receipt.detail.includes(item.name));
    assert.deepEqual([row.herbs,row.crystals],[[1,0],[1,1],[1,1],[1,2],[2,3]][tier-1]);
    assert.equal(!!row.itemId,tier>=3);
    if(tier<3)continue;
    const x=byId(row.itemId);
    assert.ok([[0,1],[1,2],[2]][tier-3].includes(x.q));
    const other=treasure('Ink',s,2);
    assert.equal(x.i,byId(other.itemId).i);assert.equal(x.q,byId(other.itemId).q);
    assert.equal(row.collect,other.collect);assert.deepEqual(row,treasure('Ink',s,-1));
  }
  const s={kind:'wild',zone:'bowl',id:'opening',tier:4,bonus:true};
  let page=blankPage();
  for(const gain of ['stamp','rubbing','rubbing','rubbing','full']){
    const r=treasure('Ink',s,-1,page);
    assert.equal(r.tier,5);assert.equal(r.reason,'given');assert.equal(r.collect,gain);
    const card=describeTreasure(r);
    assert.equal(card.complete,gain==='full');
    assert.deepEqual(card.items.filter(x=>['stamp','rubbing'].includes(x.kind)).map(x=>x.id),
      gain==='full'?[]:['bowl-'+gain]);
    page=pageAfter(page,r.collect);
  }
  assert.deepEqual(page,{stamp:true,rubbings:3});
});
test('宝箱图文只在入卷后出现，重试、重访与读档均沿用同一张收据',t=>{
  const g=hero(),j=g.jianghu,s=site(g,'guard',4);
  Object.assign(g.p,{x:s.x,y:s.y});
  assert.ok(j.clear(g,s,yes));
  let write=false;
  const open=game=>new Meeting(game,{site:s,...s},()=>write&&inspect(game));
  const m=open(g);
  assert.equal(m.choose('open').items,undefined);
  assert.equal(m.choose('inspect').reward,undefined);
  assert.equal(j.chests.size,0);assert.equal(j.notes.size,0);
  write=true;
  const result=m.choose('retry'),gear=result.items.find(v=>v.kind==='gear');
  assert.equal(gear.id,j.chests.get(s.id).itemId);
  assert.equal(gear.name,byId(gear.id).name);assert.equal(gear.quality,byId(gear.id).q);
  assert.equal(gear.note,'新获');assert.equal(result.bloom,!g.fx.reduced);
  assert.equal(m.choose('open'),result);
  assert.ok(result.comparison.delta>0);
  // snapshot stamps the current wall clock on every read. Freeze it only
  // for this comparison so all persisted fields can still be checked.
  const now=Date.now();
  t.mock.method(Date,'now',()=>now);
  const saved=file(g);
  assert.equal(m.choose('inspect').reward.id,gear.id);
  assert.deepEqual(m.choose('inspect'),{closed:true});
  assert.deepEqual(file(g),saved);
  for(const game of [g,restore(file(g))]){
    const replay=open(game);
    assert.equal(replay.model.bloom,false);assert.doesNotMatch(replay.model.body,/新获/);
    assert.deepEqual(replay.model.items.map(v=>[v.id,v.count]),result.items.map(v=>[v.id,v.count]));
    assert.match(replay.model.aside,/不再结算/);
    assert.equal(replay.model.comparison,undefined);assert.equal(replay.choose('inspect'),replay.model);
    assert.equal(owned(game.travel.book,byId(gear.id)),1);
    assert.equal(game.jianghu.chests.size,1);replay.close();
  }
});
test('清场与领箱分开落笔，失败不发奖，改许愿再重试仍是同一件',()=>{
  const g=hero(),j=g.jianghu,s=site(g),code=j.loot(s),b=g.travel.book;
  b.wish=2;
  assert.equal(j.settle(g,s,code,yes),false);
  assert.ok(j.clear(g,s,()=>inspect(g)));assert.equal(j.clear(g,s,yes),false);
  const before=structuredClone(b);let first;
  assert.equal(j.settle(g,s,code,()=>{first=file(g);return false}),false);
  assert.deepEqual(b,before);assert.equal(j.chests.size,0);
  b.wish=0;
  assert.ok(j.settle(g,s,code,()=>inspect(g)));
  assert.deepEqual(j.chests.get(s.id),first.jianghu.chests[0][1]);
  assert.equal(j.settle(g,s,code,yes),false);
  const h=restore(file(g)),record=h.jianghu.chests.get(s.id);
  assert.equal(owned(h.travel.book,byId(record.itemId)),1);
  assert.equal(h.travel.book.herbs,1);assert.equal(h.travel.book.crystals,1);
  assert.equal(h.travel.book.total,0);assert.equal(h.travel.book.gifts,0);
  assert.equal(h.travel.book.fieldDrops,0);assert.equal(h.travel.book.fieldTime,0);
  assert.ok(h.travel.gear.every(q=>q===-1));
  assert.equal(h.jianghu.settle(h,s,code,yes),false);
  assert.deepEqual(h.jianghu.describe(s.id,code),j.describe(s.id,code));
});
test('未打过守印即可积攒箱内墨晶、兑装和读回，拒绝伪造余额与来源',()=>{
  const g=hero(),j=g.jianghu;
  for(let i=0;i<4;i++){
    const s=site(g,'wild',2);
    assert.ok(j.settle(g,s,j.loot(s),()=>inspect(g)));
    assert.equal(restore(file(g)).travel.book.crystals,i+1);
  }
  const x=CATALOGUE[0];
  assert.ok(exchange(g.travel.book,x.id).ok);
  const h=restore(file(g));assert.equal(h.travel.book.crystals,0);
  assert.equal(owned(h.travel.book,x),1);assert.deepEqual(h.travel.book.earned,[0,0,0,0]);
  for(const change of [
    d=>d.kit.crystals=9,d=>d.kit.materials[0][1]--,d=>d.kit.spentHerbs++,
    d=>d.jianghu.chests[0][1].crystals++,d=>d.jianghu.chests[0][1].tier++,
    d=>d.jianghu.chests.pop(),d=>d.jianghu.chests.push(d.jianghu.chests[0]),
    d=>d.jianghu.chests[0][1].collect='stamp',d=>d.jianghu.chests[0][1].itemId=x.id,
    d=>d.jianghu.chests[0][1].source='cache',d=>d.jianghu.notes[0][0]='wild:99,99'
  ]){
    const d=file(g);change(d);assert.throws(()=>validate(d));
  }
});
test('第七版旧箱只计旧药，不追记旧目击，升级后新账单独核验',()=>{
  const g=hero(),s=site(g,'wild',2);
  g.travel.book.herbs=g.travel.book.foundHerbs=1;
  const d=file(g);d.schema=7;delete d.scroll;delete d.medicine;delete d.kit.spentHerbs;
  const v=d.jianghu;
  v.version=1;v.notes=[[s.id,'wild','loot2'],['road:home','road','exposed']];
  for(const key of ['legacyCount','chests','social','clues'])delete v[key];
  const h=restore(d);h.scroll=newScroll('normal',1);
  assert.equal(h.travel.book.crystals,0);assert.equal(h.travel.book.herbs,1);
  assert.equal(h.jianghu.standing.size,0);assert.equal(h.jianghu.settle(h,s,'loot2',yes),false);
  assert.equal(restore(file(h)).jianghu.legacyCount,2);
});
test('确认时目击变化先提醒，保存重试不改判，指路与救人可挽回声望',()=>{
  const g=hero(),j=g.jianghu,s=j.home;
  Object.assign(g.p,{x:s.x,y:s.y});
  let watched='unseen',write=false;
  j.witnessed=()=>watched;
  const m=new Meeting(g,{site:s,part:'begin',...s},()=>write&&inspect(g));
  m.choose('consider');m.choose('risk');watched='watched';
  assert.equal(m.choose('take').phase,'warning');assert.equal(j.notes.size,0);
  m.choose('take');assert.ok(m.retry);assert.equal(j.standing.size,0);
  watched='unseen';write=true;m.choose('retry');m.close();
  assert.equal(j.notes.get(s.id).code,'exposed');assert.equal(j.standing.get(s.zone),-1);
  assert.equal(directions(j,g,s).clue,undefined);
  const home=meet(g,'villager');assert.ok(j.settle(g,home,'home',()=>inspect(g)));
  assert.equal(j.standing.get(s.zone),0);
  const bag=meet(g,'road');assert.ok(j.settle(g,bag,'returned',()=>inspect(g)));
  const patient=meet(g,'injured');
  assert.equal(j.settle(g,patient,'aid',()=>false),false);
  assert.equal(g.travel.book.herbs,1);assert.equal(j.standing.get(s.zone),1);
  assert.ok(j.settle(g,patient,'aid',()=>inspect(g)));
  assert.equal(g.travel.book.herbs,0);assert.equal(g.travel.book.spentHerbs,1);
  assert.equal(g.medicine||0,0);
  const h=restore(file(g));assert.equal(h.jianghu.standing.get(s.zone),2);
  for(const zone of REGIONS.filter(z=>z!==s.zone))assert.equal(h.jianghu.standing.get(zone),undefined);
  const bad=file(h);bad.jianghu.social.at(-1)[1].before=-1;assert.throws(()=>validate(bad));
  assert.equal(deed(s,'returned',2).after,2);assert.equal(deed(s,'exposed',-2).after,-2);
  assert.equal(attitude(0),'寻常');
});
test('问路只保留八方和类别，不报隐宝，不改图雾',()=>{
  const g=hero(),j=g.jianghu,s=j.home;
  assert.ok(j.settle(g,s,'returned',()=>inspect(g)));
  const before=g.passage.snapshot();
  const hidden={id:'cache:1,1#3',kind:'cache',zone:s.zone,x:440,y:0};
  j.localRoutes=[hidden];assert.equal(directions(j,g,s).clue,undefined);
  j.localRoutes.push({...hidden,id:'wild:1,1',kind:'wild',x:-700,y:-720});
  const {clue}=directions(j,g,s);
  assert.deepEqual(clue,{word:'西北',kind:'野箱'});
  assert.ok(j.hear(g,s,clue,()=>inspect(g)));
  assert.deepEqual(g.passage.snapshot(),before);
  assert.deepEqual(restore(file(g)).jianghu.clues.get(s.zone),clue);
});
