import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {STEP} from '../src/math.js';
import {SealTrial} from '../src/seal/trial.js';
import {Practice} from '../src/practice/session.js';
import {Duo} from '../src/realms/duo.js';
import {GuardTrial} from '../src/jianghu/guard-trial.js';
import {TideTrial} from '../src/tide-trial.js';

const queues=['flashes','rings','stains','ghosts'];
const sizes=fx=>queues.map(key=>fx[key].length);
function fill(fx){
  for(let x=0;x<180;x++){
    fx.flash(x,0,0,1,0,'#fff');fx.ring(x,0,0,1,'#fff',.3);
    fx.stain(x,0,1,'#fff');fx.ghost({x,y:0},.2);
  }
}
function fieldGame(){
  const g=new Game({quiet:true,seed:'seal-effects'});
  new FieldKit().attach(g);
  return g;
}
function spawn(fx,n){
  for(let i=0;i<n;i++)fx.particle('spark',i,0,1,0,0,0,0,'#fff',1,.5);
}

test('守印切换弱动效立即清除震屏、曝光和残影，原队列保留最近的效果',()=>{
  const {fx}=new SealTrial();
  fill(fx);fx.shakeAt(0,5);fx.light=.8;
  assert.deepEqual(sizes(fx),[22,42,112,8]);
  const refs=queues.map(key=>fx[key]);
  fx.reduced=true;
  assert.deepEqual(sizes(fx),[12,28,72,0]);
  for(const [i,key] of queues.entries()){
    const list=fx[key];assert.equal(list,refs[i]);
    assert.deepEqual(list.map(e=>e.x),Array.from({length:list.length},(_,j)=>180-list.length+j));
  }
  assert.equal(fx.light,0);assert.equal(fx.shake,0);
  fill(fx);assert.deepEqual(sizes(fx),[12,28,72,0]);
  fx.reduced=false;fill(fx);assert.deepEqual(sizes(fx),[22,42,112,8]);
});

test('正式和独立守印可直接以弱动效进入并恢复完整效果',()=>{
  const field=fieldGame();
  const travel={field,kit:field.travel,passage:field.passage,run:field.run.snapshot(),sword:0};
  for(const source of [null,travel]){
    const {fx}=new SealTrial(0,{travel:source,reduced:true});
    fill(fx);spawn(fx,520);
    assert.deepEqual(sizes(fx),[12,28,72,0]);assert.equal(fx.particles.length,195);
    fx.reduced=false;fill(fx);spawn(fx,520);
    assert.deepEqual(sizes(fx),[22,42,112,8]);assert.equal(fx.particles.length,510);
    fx.reduced=true;assert.equal(fx.particles.length,510);
    spawn(fx,1);assert.equal(fx.particles.length,510);
    fx.update(.5);assert.equal(fx.particles.length,0);
  }
});

test('山野、练剑、双卷、沉钟渡和据点不套用守印的特效上限',()=>{
  const field=fieldGame();
  const guard=new GuardTrial(field,{id:'bamboo-a',zone:'bamboo',variant:'a',rank:1,kind:'guard'});
  for(const {fx} of [field,new Practice(),new Duo(0,0),new TideTrial(0,field),guard]){
    fill(fx);assert.deepEqual(sizes(fx),[27,55,165,10]);
    fx.reduced=true;fill(fx);assert.deepEqual(sizes(fx),[27,55,165,10]);
    fx.update(.2);fill(fx);assert.deepEqual(sizes(fx),[27,55,165,0]);
  }
});

test('剑风和落地火星在原粒子阈值处停止消耗随机数',t=>{
  const random=t.mock.method(Math,'random',()=>.25);
  for(const n of [374,375,509,510]){
    const g=new SealTrial(),{fx}=g;
    spawn(fx,n);assert.equal(fx.particles.length,n);
    g.startAttack(0);
    const action=g.p.action,[start,end]=action.window;
    action.open=true;
    random.mock.resetCalls();
    g.sweep(action,(start+end)/2);
    assert.equal(random.mock.callCount(),n<375?8:0);
    assert.equal(fx.particles.length,n+(n<375?1:0));
    const count=Math.min(16,510-fx.particles.length);
    random.mock.resetCalls();
    fx.landing(0,0,0,g.p.weapon,true);
    assert.equal(random.mock.callCount(),7*count);
  }
});

test('粒子积分保留原有阻力、触地反弹、过期顺序和对象引用',()=>{
  const {fx}=new SealTrial();
  for(const kind of ['spark','dust','leaf','ink','grit'])
    fx.particle(kind,2,3,kind==='grit'?0:5,42,-17,-8,100,'#eee',2,kind==='dust'?STEP:1);
  const survivors=fx.particles.filter(e=>e.kind!=='dust');
  const expected=survivors.map((e,i)=>{
    const bounce=e.kind==='grit',decay=Math.exp(-[2.3,2.7,1.9,13][i]*STEP);
    return {...e,life:1-STEP,x:2+42*STEP,y:3-17*STEP,z:bounce?0:5-8*STEP,
      vx:42*decay,vy:-17*decay,vz:(-8-100*STEP)*(bounce?-.24:1),
      rot:e.rot+e.spin*STEP,spin:e.spin*(bounce?.62:1)};
  });
  fx.update(STEP);assert.deepEqual(fx.particles,expected);
  survivors.forEach((e,i)=>assert.equal(fx.particles[i],e));
});
