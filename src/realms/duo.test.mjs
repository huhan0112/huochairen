import test from 'node:test';
import assert from 'node:assert/strict';
import {Duo,springs,rocks,anvils} from './duo.js';
import {books,blank,settle,normalize,ascend,windowAt,count} from './scrolls.js';
import {NEUTRAL} from '../game.js';
import {STEP} from '../math.js';
const tick=(g,n,input=NEUTRAL)=>{for(let j=0;j<n;j++)g.step(input)};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);
function cut(g,e,counter=false){
  g.startAttack(0);const a=g.p.action;a.counter=counter;a.crit=0;
  g.hit(e,0,[e.x,e.y,20],a);
}
test('两个等级独立，重复结算、越关、重复突破、畸形存档都不增材',()=>{
  for(const b of books){
    const x=blank();assert.equal(settle(x,2),false);assert.equal(ascend(x),false);
    for(let i=0;i<3;i++){
      assert.ok(settle(x,i));assert.ok(!settle(x,i));assert.equal(count(x,b,i),b.rooms[i][2]);
      assert.deepEqual(normalize(JSON.parse(JSON.stringify(x))),x);
    }
    assert.ok(ascend(x));assert.ok(!ascend(x));assert.ok(!settle(x,0));
    assert.deepEqual(b.rooms.map((_,n)=>count(x,b,n)),[0,0,0]);assert.deepEqual(normalize(x),x);
  }
  assert.deepEqual(normalize({seals:5,advanced:true}),blank());
  assert.deepEqual(normalize({seals:1,advanced:true}),{seals:1,advanced:false});
});
test('入场周期的开关门边界，不给场内战斗设置结束时间',()=>{
  assert.deepEqual([0,299,300,899,900].map(t=>windowAt(t).open),[true,true,false,false,true]);
  const g=new Duo(0,2);g.time=906;g.step();assert.equal(g.status,'fighting');
});
test('六关可独立重试，败北不会生成装备或信物',()=>{
  for(let n=0;n<6;n++){
    const g=new Duo(+(n>2),n%3);assert.equal(g.run.level,n>2?30:20);
    tick(g,120*80);assert.equal(g.status,'lost');assert.equal(g.collect(),null);
    const fresh=new Duo(+(n>2),n%3);assert.equal(fresh.status,'fighting');assert.equal(fresh.p.hp,fresh.p.maxHP);
  }
});
test('弓手先锁向，箭过校尉破架。钩先撞砧不会隔砧拖人',()=>{
  const g=new Duo(),[guard,bow]=g.foes;
  Object.assign(guard,{x:0,y:0});Object.assign(bow,{x:0,y:-160});
  g.plan(bow,'line','逐风箭',.55,.35,720,12,1.12,1.77,{parry:true});
  const m=bow.plan;near(m.hit-m.lock,.35);g.release(bow,m);
  near(guard.open,1.4);assert.equal(g.stats.hurt,0);
  const f=new Duo(1,1),hook=f.foes[1];
  Object.assign(hook,{x:anvils[0].x,y:-200});f.p.x=hook.x;
  f.plan(hook,'line','锁炉钩',.39,.47,493,17,1.15,1.65);f.release(hook,hook.plan);
  assert.ok(hook.open>0);assert.equal(f.stats.hurt,0);
});
test('双锋相撞会失衡，幸存者继承对方招式',()=>{
  const g=new Duo(0,1),[a,b]=g.foes;
  Object.assign(b,{x:a.x+40,y:a.y});g.begin(a);g.release(a,a.plan);g.charge(a,a.plan);
  assert.ok(a.open>0&&b.open>0);a.dead=true;g.fallen(a);assert.equal(b.inherit,true);
  b.seq=1;g.begin(b);assert.equal(b.plan.name,'近身割');
});
test('护旗只在 35% 锁一次，正面不能强杀，绕背、撞石和末击完美弹反均能破旗',()=>{
  for(const method of ['back','rock','guard']){
    const g=new Duo(0,2),e=g.boss;
    e.hp=e.maxHp*.35+.01;cut(g,e);near(e.hp,e.maxHp*.35);assert.ok(g.flag);
    cut(g,e);near(e.hp,e.maxHp*.35);assert.equal(g.stats.killed,0);
    if(method==='back'){e.a+=Math.PI;cut(g,e)}
    if(method==='rock'){Object.assign(e,rocks[0]);g.charge(e,{len:330,distance:0,a:0})}
    if(method==='guard'){
      g.p.action={kind:'guard',t:.09,dir:0};g.harm(e,'返刺',2,true,false,true);
      assert.equal(g.stats.parries,1);
    }
    assert.equal(g.flag,false);assert.equal(g.phase,2);cut(g,e);assert.ok(e.hp<e.maxHp*.35);
  }
});
test('火种落地后可普攻返炭，过时最多留两处余火',()=>{
  const g=new Duo(1,0),q={x:0,y:0,land:0,coal:true,mat:'leaf'};
  g.coals.push(q);g.time=.58;cut(g,q);assert.equal(g.echo.length,1);tick(g,70);
  assert.ok(g.foes.some(v=>v.hp<v.maxHp&&v.open>g.time));
  for(let j=0;j<3;j++)g.coals.push({...q,dead:false});
  g.hazards();assert.equal(g.burn.length,2);assert.equal(g.coals.length,0);
});
test('铸阙的前招被弹仍有落锤。三锻间隔独立于渲染帧率',()=>{
  const g=new Duo(1,2),e=g.boss;
  g.begin(e);g.p.action={kind:'guard',t:.07,dir:0};g.harm(e,'横柄',1,true);
  assert.equal(e.queue.length,1);g.begin(e);assert.equal(e.plan.kind,'hammer');
  const f=new Duo(1,2),h=f.boss;f.phase=2;f.begin(h);
  const hits=[];const slam=f.slam.bind(f);
  f.slam=(a,m)=>{hits.push(f.time);slam(a,m)};tick(f,460);
  assert.equal(hits.length,3);near(hits[1]-hits[0],.9);
  assert.ok(Math.abs(hits[2]-hits[1]-1.42)<STEP);
});
test('冷锻一轮碎甲，干锻每轮只记一次，未破甲保留最后一点生命',()=>{
  for(const wet of [true,false]){
    const g=new Duo(1,2),e=g.boss;g.phase=2;e.hp=1.1;
    cut(g,e);near(e.hp,1);assert.ok(!e.dead);
    const m={q:wet?springs[0]:{x:0,y:0},a:0,n:3};
    g.slam(e,m);near(e.core,wet?2.2:1.2);cut(g,e);
    if(!wet){
      cut(g,e);assert.equal(g.cracks,1);near(e.hp,1);g.time=4;g.slam(e,m);cut(g,e);
    }
    assert.equal(e.dead,true);assert.equal(g.stats.killed,1);assert.equal(g.armored,false);
    tick(g,70);assert.equal(g.status,'won');assert.equal(g.collect(),null);
  }
});
test('开闸灭火，六秒复位，八方炉最多双槽同时燃烧',()=>{
  const g=new Duo(1,2);g.phase=1;g.ignite(2);g.ignite(4);assert.equal(g.slots.length,2);
  g.slam(g.boss,{q:springs[0],a:0,n:0});
  assert.equal(g.water[0],6);near(g.boss.open,1.8);assert.ok(!g.slots.some(v=>v.index===4));
  g.ignite(4);assert.ok(!g.slots.some(v=>v.index===4));
  g.time=6;g.ignite(4);assert.equal(g.slots.length,2);
});
test('极闪触发踏风，反击触发淬骨。地火不消耗护劲，下一次直击减伤三成',()=>{
  const g=new Duo(1,2,{gifts:[true,true]}),e=g.boss,p=g.p;
  p.immune=.16;p.action={kind:'dash',t:.055};g.harm(e,'初锻',1);
  near(g.tailwind,1.2);near(g.windCD,4);assert.ok(p.counterUntil>0);
  cut(g,e,true);near(g.ward,5);near(g.wardCD,12);
  p.immune=0;g.harm(e,'地火',1,false,true);near(g.ward,5);
  const damage=p.maxHP-p.hp,left=p.hp;p.immune=0;g.harm(e,'横柄',1);
  near(left-p.hp,damage*.7);near(g.ward,0);
});
test('正面吃到风刃时受击位移始终有限，踏入缺口安全',()=>{
  for(const dir of [-1,1]){
    const g=new Duo(0,2);
    const start=g.p.x,wall={x:start-dir*3,dir,at:0,spent:false};
    g.gales=[{...wall,gap:g.p.y}];g.step();assert.equal(g.stats.hurt,0);
    g.gales=[{...wall,gap:g.p.y+110}];tick(g,10);assert.equal(g.stats.hurt,1);
    assert.ok(Number.isFinite(g.p.x+g.p.y+g.p.kx+g.p.ky));assert.ok(dir*(g.p.x-start)>0);
  }
});
