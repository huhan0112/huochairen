import test from 'node:test';
import assert from 'node:assert/strict';
import {dist,STEP} from '../math.js';
import {Duo} from './duo.js';
import {kit,dualGrip,motion,previewBeat,toolLength} from './motion-library.js';
import {rehearsal} from './rehearsal.js';
import {UPPER,FORE} from '../release.js';
import {LEG,UPPER_SCALE,LENGTH} from './yan/pose.js';
import {joint,sampleClip} from './enemy-rig.js';
const distance=(p,q)=>Math.hypot(...p.map((v,i)=>v-q[i]));
const near=(a,b,err=1e-6)=>assert.ok(Math.abs(a-b)<err,a+' vs '+b);
const entries=Object.entries(kit).flatMap(([role,clips])=>clips.map(clip=>[role,clip]));

test('演武谱覆盖全招式，关键帧时序、命中帧、武器长度与出招类别完整',()=>{
  assert.deepEqual(new Set(entries.map(v=>v[1])),new Set(Object.keys(motion)));
  for(const [role,clip] of entries){
    const {frames,after}=motion[clip],beat=previewBeat(role,clip);
    assert.ok(toolLength[role]>0&&after>0&&beat[2]>0);
    assert.ok(frames.some(f=>f[0]===1));
    assert.equal(frames[0][0],0);
    for(let i=0;i<frames.length;i++){
      const f=frames[i];
      assert.equal(f.length,10);assert.ok(f.every(Number.isFinite));
      if(i>0)assert.ok(f[0]>frames[i-1][0]);
      const pose=sampleClip(clip,f[0]);f.forEach((v,j)=>near(pose[j],v));
    }
  }
});

test('四向逐步回放时臂长、腿长、双手握距和枪锤长度恒定，站稳的脚不滑',()=>{
  for(const [role,clip] of entries)for(let dir=0;dir<4;dir++){
    const {g,e,advance,duration}=rehearsal(role,clip,dir);
    const s=e.rig.s,yan=role==='wind';let old=e.rig.pose,active=false;
    while(g.time<duration){
      advance();
      const p=e.rig.pose;active||=e.rig.clip===clip;
      for(let j=0;j<2;j++){
        const [a,b,c]=p.arms[j], [x,y,z]=p.legs[j],foot=old.legs[j][2];
        const fit=yan?1:role==='forge'?.8:0;
        near(distance(a,b),(fit?UPPER*UPPER_SCALE*fit:18)*s);near(distance(b,c),(fit?FORE*UPPER_SCALE*fit:18)*s);
        near(distance(x,y),25*(fit?LEG*fit:1)*s);near(distance(y,z),(fit?26*LEG*fit:25)*s);
        if(z[2]<1e-5&&foot[2]<1e-5)near(distance(z,foot),0);
        if(yan){
          const {gap,tail}=e.rig.actor;
          near(distance(c,p.tip),(LENGTH-tail-(j?0:gap))*s,.002);
        }else if(dualGrip.has(role)){
          const h=role==='forge'?9+(j?0:p.feed):11;
          near(distance(p.grip,c),h*s);
          near(distance(c,p.tip),(toolLength[role]+(j?h:-h))*s);
        }
      }
      if(yan)near(distance(p.butt,p.tip),LENGTH*s);
      else near(distance(p.grip,p.tip),toolLength[role]*s);
      assert.equal('trail' in e.rig,false);old=p;
    }
    assert.ok(active,role+'/'+clip);
  }
});

test('两节骨骼在弯曲参考方向平行和端点重合时仍有有限解',()=>{
  for(const goal of [[0,0,0],[0,0,29],[21,0,0]]){
    const arm=joint([0,0,0],goal,goal,18,18);
    near(distance(arm,[0,0,0]),18);near(distance(arm,goal),18);
  }
});

test('九类敌人均主动调整位置，活动场地和坐标始终有效',()=>{
  const roles=new Set();
  for(let n=0;n<6;n++){
    const g=new Duo(+(n>2),n%3),list=[...g.foes];
    for(let j=0;j<720;j++){
      g.step();
      for(const e of list){
        assert.ok(Math.hypot(e.x,e.y)<g.ring);
        assert.ok(Number.isFinite(e.rig.pose.head.reduce((a,b)=>a+b,0)));
      }
    }
    for(const e of list){
      roles.add(e.role);
      assert.ok(e.rig.travel>78,e.role+' remained planted');
    }
  }
  assert.deepEqual(roles,new Set(Object.keys(kit)));
});

test('锁定后玩家绕背不改攻向和落点，出招按已锁定的位置判定',()=>{
  for(const [role,key] of [['wind','vault'],['pike','lift'],['saber','fleche'],['forge','leap'],['bow','draw'],['hook','chain']]){
    const {g,e,advance}=rehearsal(role,key);
    while(!e.plan?.origin)advance();
    const m=e.plan,a=m.a,q={...m.q},o={...m.origin};
    g.p.x=-g.p.x;g.p.y-=197;
    while(e.plan){
      advance();near(m.a,a);near(dist(q,m.q),0);near(dist(o,m.origin),0);
    }
    near(dist(e,o),0);near(g.time,m.hit,STEP+.00001);
  }
});

test('破架的硬直期暂停脚步与招式，被打断的招式不会滞后造成伤害',()=>{
  const g=new Duo(0,2),e=g.boss;g.begin(e);
  for(let i=0;i<31;i++)g.step();
  assert.ok(e.plan);g.interrupt(e,1.4);
  const q={x:e.x,y:e.y};
  for(let i=0;i<149;i++){g.step();near(dist(q,e),0);assert.equal(e.plan,null)}
  assert.ok(e.rig.open>.1);assert.equal(g.stats.hurt,0);
});
test('弱动效与正常渲染共享移动、锁定和攻击时间',()=>{
  for(const [role,key] of entries){
    const a=rehearsal(role,key),b=rehearsal(role,key,0,true);
    while(a.g.time<a.duration){a.advance();b.advance();near(dist(a.e,b.e),0);near(a.e.a,b.e.a)}
  }
});
