import test from 'node:test';
import assert from 'node:assert/strict';
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
import {setLook,FULL_LOOK,TRAVEL,dressAxes,wheelMount} from '../src/drape.js';
import {snapshot} from '../src/archive.js';
import {FORMS,SWORDS} from '../src/weapons.js';
import {characterData} from '../src/character-stats.js';
import {spawn} from '../src/spirits.js';
import {STEP,TAU,cos,sin,hypot} from '../src/math.js';

const action=o=>({...NEUTRAL,...o});
const tick=(g,n,o={})=>{for(let i=0;i<n;i++)g.tick(STEP,action(o))};
function clearGround(){
  const g=new Game({quiet:true,seed:'linen'});
  g.land.stream=()=>{};g.land.tree.clear();g.land.animals=[];g.land.props=[];
  return g;
}
const snapshotAt=g=>({...snapshot(g),updated:0});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,[a,b].join(' vs '));
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);

test('汲水轮甲随胸廓换面，始终固定于脊背，翻滚与收势不改变握点',()=>{
  const g=clearGround(),p=g.p;
  p.style=10;setLook(p,2);
  const sample=()=>{
    const q=p.pose.display||p.pose,before=structuredClone([q.right,q.left,q.blade,q.L,q.R]);
    const m=wheelMount(q),back=m.center.map((x,i)=>x-m.spine[i]);
    const spine=q.neck.map((x,i)=>x-q.hip[i]),axes=dressAxes(q.c,q.c.chest);
    close(hypot(...back),14*m.tuck);close(dot(back,spine),0);close(dot(back,axes.side),0);
    assert.ok(dot(back,axes.front)<0);
    assert.ok([m.depth,...m.axis,...m.up,...m.side,...m.anchors.flat()].every(Number.isFinite));
    assert.deepEqual([q.right,q.left,q.blade,q.L,q.R],before);
    return m;
  };
  for(const [mx,my] of [[0,-1],[0,1],[-1,0],[1,0]]){
    const aim=Math.atan2(my,mx);
    tick(g,86,{mx,my,aim});
    const m=sample();
    if(my)assert.ok(m.depth*my<0);
    else assert.ok(m.axis[0]*mx<0);
    for(const input of [{evade:'roll',mx,my,aim},{click:true,aim},{guard:true,aim},{}]){
      tick(g,1,input);
      for(let i=0;i<20;i++){tick(g,4,{aim});sample()}
    }
  }
  p.wound=.16;
  for(let i=0;i<24;i++){tick(g,1);sample()}
});

test('all 32 field looks keep the real weapon, formation, stats and v3 save identical',()=>{
  const g=clearGround(),p=g.p;
  tick(g,31,{mx:-1,fire:true,aim:0});
  const scene=snapshotAt(g),weapon=p.weapon,original=characterData(g),pose=p.pose;
  for(let mask=0;mask<=FULL_LOOK;mask++){
    setLook(p,mask);
    const sheet=characterData(g);
    assert.deepEqual(sheet.stats,original.stats);
    assert.deepEqual(sheet.gear.slice(0,5).map(row=>row.value),TRAVEL.map((name,i)=>mask&(1<<i)?name:'空位'));
    assert.equal(p.weapon,weapon);assert.equal(p.pose,pose);
    assert.deepEqual(snapshotAt(g),scene);
  }
});

test('right-handed roll frame is orthonormal in all directions and closes after a turn',()=>{
  for(let i=0;i<16;i++)for(let j=0;j<=80;j++){
    const face=TAU*i/16,roll=j*TAU/80;
    const q=dressAxes({face,roll},face+.32);
    for(const dir of [q.front,q.side,q.up])close(hypot(...dir),1);
    close(dot(q.front,q.side),0);close(dot(q.front,q.up),0);close(dot(q.side,q.up),0);
    if(j===0||j===80){close(q.up[2],1);close(q.front[0],cos(face+.32))}
  }
});

test('actual displacement drives the three folds, sprint wake, tuck and retained after-images',()=>{
  for(let d=0;d<8;d++){
    const a=d*TAU/8,mx=cos(a),my=sin(a),g=clearGround(),p=g.p;
    setLook(p,FULL_LOOK);
    tick(g,90,{mx,my});
    assert.ok(p.fabric.panels.every(v=>v[0]*mx+v[1]*my<-.4));
    const before=p.fabric;
    g.tick(STEP,action({evade:'dash',mx,my}));
    const ghost=g.fx.ghosts.at(-1);
    assert.equal(ghost.fabric,before);
    const copy=structuredClone(ghost.fabric);
    tick(g,10,{mx,my});
    const ends=p.fabric.panels;
    assert.ok(ends[1][0]*mx+ends[1][1]*my<-9);
    assert.notDeepEqual(ends[0],ends[2]);
    assert.deepEqual(ghost.fabric,copy);
    assert.equal(ghost.look,FULL_LOOK);
    tick(g,65);g.tick(STEP,action({mx,my,evade:'roll'}));tick(g,17,{mx,my});
    assert.ok(p.pose.c.crouch>.8);
    assert.ok(p.fabric.panels.every(v=>hypot(...v)<6));
    tick(g,180);
    assert.ok(p.fabric.panels.every(v=>hypot(...v)<6));
    assert.ok(p.fabric.cuffs.every(v=>hypot(...v)<4));
  }
});

test('cloth shares contact stop and shard pause, then releases with the pose',()=>{
  const g=clearGround(),p=g.p;
  setLook(p,FULL_LOOK);tick(g,52,{mx:1});
  const cloth=p.fabric,pose=p.pose,start=p.clock;
  p.freeze=STEP*4.5;tick(g,5,{mx:-1});
  assert.equal(p.fabric,cloth);assert.equal(p.pose,pose);assert.equal(p.clock,start);
  g.run.earn(210);assert.ok(g.run.advance());tick(g,120,{auto:true});
  assert.equal(p.fabric,cloth);assert.equal(p.pose,pose);
  g.take(0);tick(g,2,{mx:-1});assert.notEqual(p.fabric,cloth);assert.notEqual(p.pose,pose);
});

function strike(w,cut,speed,look,dir){
  Math.random=alea('cut '+cut.id+w.id+speed);
  const g=clearGround(),p=g.p,events=[];
  g.sound=(...args)=>events.push([g.time,...args]);
  p.weapon=w;g.run.stats.speed=speed;g.run.stats.crit=30;
  if(look)setLook(p,FULL_LOOK);
  for(const radius of [95,124,-114]){
    const e=spawn(g,radius*cos(dir),radius*sin(dir),0,true);e.r=7;e.maxHp=e.hp=110;
  }
  const frames=[];
  g.beginCut(cut,dir);
  for(let i=0;i<140&&p.action;i++){
    g.tick(STEP,action(i<12?{mx:-cos(dir),my:-sin(dir)}:{}));
    const q=p.pose;
    frames.push([p.clock,p.x,p.y,p.freeze,p.recoil,p.action?.t,q.right[2],q.blade.tip,q.blade.tipWind,
      g.stats.hits,g.foes.map(e=>e.hp),g.fx.trails.length,g.fx.particles.length,g.fx.shake,g.fx.light]);
    if(look)assert.ok(Object.values(p.fabric).flat(2).every(Number.isFinite));
  }
  return {frames,events};
}
test('all 12 forms × 3 blades × 3 speeds preserve every grip, tip, hit, stop, recoil, sound and flash',()=>{
  const random=Math.random;
  try{
    for(const w of SWORDS)for(const speed of [100,166,250])for(const [i,form] of FORMS.entries()){
      const dir=i*TAU/FORMS.length;
      assert.deepEqual(strike(w,form,speed,true,dir),strike(w,form,speed,false,dir));
    }
  }finally{Math.random=random}
});
