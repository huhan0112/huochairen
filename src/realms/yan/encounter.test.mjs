import test from 'node:test';
import assert from 'node:assert/strict';
import {Duo,rocks} from '../duo.js';
import {rehearsal,facings,start} from '../rehearsal.js';
import {STEP,dist,sub} from '../../math.js';
import {contacts,defaultRate,duration} from './score.js';
import {chain,gather,size,practiceSection} from './encounter.js';
import {LENGTH,pose} from './pose.js';

const tick=(g,n)=>{for(let i=0;i<n;i++)g.step()};
const near=(a,b,err=1e-6)=>assert.ok(Math.abs(a-b)<err,a+' vs '+b);
const length=(a,b)=>Math.hypot(...sub(a,b));
function cut(g,e){
  g.startAttack(0);
  g.p.action.crit=0;
  g.hit(e,0,[e.x,e.y,20],g.p.action);
}
test('止马台败退按所在阶段推荐练习，护旗与回马枪分开，其他关卡不推荐',()=>{
  for(let drill=0;drill<4;drill++)assert.equal(practiceSection(new Duo(0,2,{drill})),drill);
  for(const [book,room] of [[0,1],[1,2]])assert.equal(practiceSection({book,room,phase:2}),0);
});
test('四式沿用 1.5 倍整段动作，四个出枪帧与判定时刻逐一重合',()=>{
  for(let dir=0;dir<facings.length;dir++){
    const {g,e,advance,marks}=rehearsal('wind','phrase',dir);
    const release=g.release.bind(g),seen=[];
    g.release=(foe,m)=>{
      near(g.time,marks[m.link]);near(m.a,e.phrase.a);near(dist(foe,m.origin),0);
      seen.push(m.name);release(foe,m);
    };
    let previous;
    while(g.time<start+gather+duration/defaultRate){
      advance();
      const q=e.rig.actor;
      if(e.phrase?.base){
        if(!previous)Object.assign(g.p,{x:-200,y:120});
        for(const [j,key] of ['L','R'].entries()){
          const old=previous?.[j],foot=e.rig.pose.legs[j][3];
          if(old&&q.t>.19&&q.feet[j].planted&&old[2]<1&&foot[2]<1&&pose(q.t-defaultRate*STEP).feet[j].planted)
            near(length(foot,old),0,.001);
        }
        previous=e.rig.pose.legs.map(l=>l[3]);
      }
      if(marks.some(v=>Math.abs(v-g.time)<1e-6)){
        const source=contacts[seen.length-1],authored=pose(source);
        near(q.t,source);
        near(length(q.hip,q.tip),length(authored.hip,authored.tip));
        near(length(q.left[2],q.right[2]),authored.gap,.002);
      }
    }
    assert.deepEqual(seen,chain.map(row=>row[0]));
  }
});
test('弹开连枪中止剩余判定，保留一次有完整起手的贯崖冲',()=>{
  const g=new Duo(0,2),e=g.boss;
  g.begin(e);tick(g,33);
  g.p.action={kind:'guard',t:.08,dir:0};g.harm(e,e.plan.name,1,true);
  assert.equal(g.stats.parries,1);assert.equal(e.plan,null);assert.equal(e.phrase,null);
  tick(g,95);assert.equal(e.plan,null);tick(g,6);
  assert.equal(e.plan.name,'贯崖冲');near(e.plan.hit-e.plan.lock,.45);
  assert.equal(g.stats.hurt,0);assert.equal(e.queue.length,0);
});
test('七成换势清除旧枪线，护旗时不能正面跳过门槛',()=>{
  const g=new Duo(0,2),e=g.boss;
  g.begin(e);tick(g,30);e.hp=e.maxHp*.7+.01;cut(g,e);
  assert.equal(g.phase,1);assert.equal(e.phrase,null);assert.equal(e.plan,null);
  tick(g,45);assert.equal(e.rig.clip,'salute');assert.equal(g.stats.hurt,0);
  e.hp=e.maxHp*.35+.01;cut(g,e);assert.equal(g.flag,true);
  near(e.hp,e.maxHp*.35);cut(g,e);near(e.hp,e.maxHp*.35);
  e.a+=Math.PI;cut(g,e);
  assert.equal(g.breakMethod,'绕背斩扣');assert.equal(g.phase,2);
  near(e.tornAt,g.time);assert.equal(g.flag,false);assert.ok(e.hp<e.maxHp*.35);
});
test('选择分段只改变首领起点。绷旗快扫和垂旗慢刺的预告与实际相符',()=>{
  for(const [drill,phase,fraction,flag] of [[0,0,1,false],[1,1,.7,false],[2,1,.35,true],[3,2,.35,false]]){
    const g=new Duo(0,2,{drill}),e=g.boss;
    assert.equal(g.phase,phase);assert.equal(g.flag,flag);near(e.hp/e.maxHp,fraction);
    assert.equal(g.p.hp,g.p.maxHP);assert.equal(g.collect(),null);
  }
  for(const sweep of [true,false]){
    const g=new Duo(0,2,{drill:1}),e=g.boss;e.turn=sweep?0:1;
    g.begin(e);tick(g,31);
    assert.equal(e.plan.sweep,sweep);
    assert.ok(e.rig.actor.signal*(sweep?1:-1)>.8);
    for(let i=0;i<220&&!e.plan?.finisher;i++)g.step();
    const m=e.plan;
    assert.ok(m?.finisher&&m.parry);assert.equal(m.sweep,sweep);
    near(m.hit-m.lock,sweep?.48:.86);assert.equal(m.len,sweep?156:309);
  }
});
test('诱撞后整段 1.6 秒可反击，接着侧步离石再出招，不在同一块石头里循环失衡',()=>{
  const g=new Duo(0,2,{drill:2}),e=g.boss;
  Object.assign(e,{x:rocks[1].x-69,y:rocks[1].y});
  const rush={a:0,len:300,distance:0};
  g.charge(e,rush);g.charge(e,rush);
  assert.equal(g.breakMethod,'诱撞止马石');near(e.open,1.6);
  const before={x:e.x,y:e.y};tick(g,191);near(dist(e,before),0);
  tick(g,57);assert.ok(dist(e,rocks[1])>87);assert.equal(e.rebound,null);
  assert.ok(g.time>e.open);
});
test('双刃从左右交替进场，第二道留出重叠缺口。击败清空残阵并完整收势',()=>{
  const g=new Duo(0,2,{drill:3}),e=g.boss;
  g.begin(e);const [a,b]=g.gales;
  near(b.at-a.at,.57);near(b.gap-a.gap,35);
  e.queue=[];g.begin(e);assert.equal(g.gales[2].dir,-a.dir);
  e.hp=.01;cut(g,e);assert.equal(g.gales.length,0);assert.ok(e.dead);
  tick(g,111);assert.equal(e.rig.clip,'fallen');assert.equal(g.status,'fighting');
  assert.ok(e.rig.actor.hip[2]<34);
  tick(g,55);assert.equal(g.status,'won');assert.equal(g.stats.killed,1);assert.equal(g.stats.hurt,0);
});
test('演武谱十项能从四个方向完整播放，枪杆刚性、衣料锚点和数值始终有效',()=>{
  for(const key of ['phrase','vault','lift','drive','wheel','return','salute','stagger','gust','fallen']){
    for(let dir=0;dir<4;dir++){
      const {g,e,advance,duration}=rehearsal('wind',key,dir,true);
      let active=false;
      while(g.time<duration){
        advance();active||=e.rig.clip===key;
        const r=e.rig,q=r.actor;
        near(length(r.pose.butt,r.pose.tip),LENGTH*size);
        near(length(q.pin,q.silk[0]),0);near(length(q.helm,q.hair[0]),0);near(length(q.ferrule,q.fringe[0]),0);
        assert.ok([...q.head,...q.L[3],...q.R[3],...q.silk.at(-1),...q.hair.at(-1)].every(Number.isFinite));
      }
      assert.ok(active,key);
    }
  }
});
