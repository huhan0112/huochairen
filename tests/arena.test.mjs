import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,NEUTRAL} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {AIM_LIFT,DEPTH,dist,wrap} from '../src/math.js';
import {followArena,RADIUS} from '../src/arena.js';
import {Practice} from '../src/practice/session.js';
import {SealTrial} from '../src/seal/trial.js';
import {TideTrial} from '../src/tide-trial.js';
import {Duo,rocks,springs,onWater,windEdge,channelEnd} from '../src/realms/duo.js';
import {frame,aimAt,captionRow} from '../src/realms/camera.js';
import {windFront} from '../src/realms/yan/arena.js';

const near=(a,b,d=.0001)=>assert.ok(Math.abs(a-b)<d,a+' vs '+b);
const location=(a,r)=>({x:r*Math.cos(a),y:r*Math.sin(a)});

test('练剑、守印、沉钟渡和六关共用翻倍后的实心碰撞边界',()=>{
  const field=new Game({quiet:true});new FieldKit().attach(field);
  const fights=[new Practice(),new SealTrial(2),...[0,1,2].map(i=>new TideTrial(i,field)),
    ...Array.from({length:6},(_,i)=>new Duo(+(i>2),i%3))];
  for(const g of fights){
    assert.equal(g.ring,672);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,pt=location(a,590);
      g.land.separate(pt,12);near(Math.hypot(pt.x,pt.y),590);
      Object.assign(pt,location(a,900));g.land.separate(pt,12);
      near(Math.hypot(pt.x,pt.y),672-12*.68);
    }
  }
  // Run a real retreat against a live opponent past the previous limit.
  const g=fights.at(-4),p=g.p;
  for(let i=0;i<340;i++)g.step({...NEUTRAL,mx:-1,evade:i===0?'dash':null});
  assert.ok(p.x<-600&&Math.hypot(p.x,p.y)<RADIUS);
  assert.equal(g.status,'fighting');
  assert.equal(p.dashCD,0);
});

test('双卷全方位取景与鼠标反算同源，相隔两端仍看得到双方',()=>{
  for(const book of [0,1]){
    const g=new Duo(book,2);
    for(let i=0;i<48;i++)for(let j=0;j<48;j++){
      Object.assign(g.p,location(i*Math.PI/24,663));
      Object.assign(g.boss,location(j*Math.PI/24,645));
      followArena(g,true);
      const f=frame(g),row=captionRow(g,f);
      near(f.x-f.left,(book?716:705)*f.k);near(f.y-f.top,(book?421:404)*f.k);
      assert.ok(f.left<=145*f.k&&f.left+(1440+145)*f.k>=1440);
      assert.ok(f.top<=132*f.k&&f.top+(810+132)*f.k>=810);
      for(const v of [g.p,g.boss]){
        const x=f.x+v.x*f.w,y=f.y+v.y*f.h*DEPTH;
        assert.ok(x>51&&x<1389&&y>132&&y<745,JSON.stringify({book,i,j,x,y}));
        if(Math.abs(x-720)<440)assert.ok(row<y-85*f.h||row>y+35);
      }
      const a=(i+j)*.91,v=location(a,125);
      const mouse={x:f.x+(g.p.x+v.x)*f.w,y:f.y+((g.p.y+v.y)*DEPTH-AIM_LIFT)*f.h};
      near(wrap(aimAt(g,mouse)-a),0);
    }
  }
});

test('拉扯后镜头连续收放，死亡回正时也不甩开玩家',()=>{
  const g=new Duo(0,2),p=g.p,e=g.boss;
  Object.assign(p,{x:-40,y:0});Object.assign(e,{x:40,y:0});followArena(g,true);
  const close=g.cam.arenaZoom;
  for(let j=1;j<=245;j++){
    p.y=-j*2.6;e.y=j*2.6;
    const z=g.cam.arenaZoom;followArena(g);
    assert.ok(Math.abs(g.cam.arenaZoom-z)<.01);
  }
  assert.ok(g.cam.arenaZoom<close-.25);
  e.dead=true;
  for(let j=0;j<300;j++){
    followArena(g);const f=frame(g),y=f.y+p.y*DEPTH*f.h;
    assert.ok(y>=128&&y<=715,'player at '+y);
  }
  near(g.cam.arenaZoom,close,.002);
});

test('旧边界外照常命中、落空和追击，武器距离不跟着场地翻倍',()=>{
  const g=new Duo(0,2),e=g.boss;
  Object.assign(e,{x:-531,y:0});Object.assign(g.p,{x:-403,y:0,immune:0});
  g.plan(e,'line','问路枪',.18,.39,202,24,1.36,.8,{parry:true});
  g.release(e,e.plan);assert.equal(g.stats.hurt,1);
  Object.assign(g.p,{x:-218,immune:0});g.release(e,{...e.strike});
  assert.equal(g.stats.hurt,1);
  for(const book of [0,1]){
    const f=new Duo(book,2),b=f.boss;
    Object.assign(f.p,{x:-590,y:0});Object.assign(b,{x:510,y:0,next:0});
    const d=dist(f.p,b);
    for(let j=0;j<235;j++)f.step();
    assert.ok(dist(f.p,b)<d-200);
    assert.equal(b.plan,null);
    assert.equal(f.stats.hurt,0);
  }
});

test('外圈止马石、双风刃和八方炉可以生效，尚未放出的风刃没有预览图',()=>{
  assert.ok(rocks.every(q=>Math.hypot(q.x,q.y)>450&&Math.hypot(q.x,q.y)+54<RADIUS));
  const g=new Duo(0,2,{drill:3});
  Object.assign(g.p,{x:-413,y:476,immune:0});g.boss.turn=1;g.gale(g.boss);
  const v=g.gales[0];
  assert.equal(v.x,-windEdge);assert.ok(Math.abs(v.gap-g.p.y)<54);
  windFront(new Proxy({},{get(){assert.fail('提前绘制了风刃')}}),v,v.at-.001,false);
  g.p.y=362;g.time=v.at;
  for(let j=0;j<79;j++)g.hazards();
  assert.equal(g.stats.hurt,1);
  const h=new Duo(1,2);h.phase=1;
  for(const [i,s] of springs.entries()){
    assert.ok(Math.abs(s.x)>400&&onWater(s,i));
    h.slam(h.boss,{q:s,n:1,a:0});
    assert.ok(h.water[i]>0);
  }
  assert.ok(channelEnd>600&&channelEnd<RADIUS);
  h.ignite(2);h.time+=.7;Object.assign(h.p,{x:0,y:581,immune:0});h.hazards();
  assert.equal(h.stats.hurt,1);
});

test('旧边界外照常迎击，弹开长枪后双方能继续行动',()=>{
  const g=new Duo(0,2),e=g.boss;
  Object.assign(e,{x:-531,y:0});Object.assign(g.p,{x:-403,y:0,immune:0});
  g.step({...NEUTRAL,aim:Math.PI,guard:true});
  g.plan(e,'line','问路枪',.18,.39,202,24,1.36,.8,{parry:true});
  g.release(e,e.plan);
  assert.equal(g.stats.parries,1);assert.equal(g.stats.hurt,0);
  assert.ok(e.open>g.time);assert.equal(e.plan,null);
  for(let j=0;j<130;j++)g.step({...NEUTRAL,my:1});
  assert.ok(g.p.y>100&&e.open<g.time);
});
