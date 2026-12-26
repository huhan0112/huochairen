import test from 'node:test';
import assert from 'node:assert/strict';
import {STEP,DEPTH} from '../src/math.js';
import {advanceTravel,footTrack,paperFoot,travelContact} from '../src/locomotion.js';
import {samplePatrol} from '../src/jianghu/field.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} ≠ ${b}`);

test('追击按净位移计步，受击、归位瞬移和原地转身不空踩',()=>{
  const e={x:0,y:0,a:0},h=100,r=advanceTravel(e,h);
  e.y+=100*STEP;advanceTravel(e,h);
  assert.ok(r.amount>0&&r.phase>0);
  near(r.dx,0);near(r.dy,1);
  const phase=r.phase;
  e.x+=1;advanceTravel(e,h,false);
  e.x+=300;advanceTravel(e,h);
  e.a=Math.PI;
  for(let i=0;i<90;i++)advanceTravel(e,h);
  near(r.phase,phase);near(r.amount,0);
  e.x-=.8;advanceTravel(e,h);near(r.dx,-1);
});

test('巡行以场景时钟重采样，回头时收步，重复绘制不改变目击快照',()=>{
  for(const vertical of [false,true]){
    const route={origin:34,frequency:.72,offset:-.8,radius:17,vertical};
    const n={route,x:11,y:19,a:Math.PI};
    const t=.8/.72,s=samplePatrol(n,t),axis=vertical?'y':'x';
    near(s[axis],51);near(s.travelPose.amount,0);
    const before=samplePatrol(s,t-1),after=samplePatrol(s,t+1);
    near(before[axis],after[axis]);near(s[axis],51);
    const dir=vertical?'dy':'dx';
    near(before.travelPose[dir],1);near(after.travelPose[dir],-1);
    assert.deepEqual(samplePatrol(s,t+1),after);
    assert.equal(n.a,Math.PI);assert.equal(n.x,11);assert.equal(n.y,19);
  }
});

test('前进、后退和纵向移动的落地段抵消根节点位移',()=>{
  for(const fast of [0,1])for(const [dx,dy] of [[1,0],[-1,0],[0,1],[.6,-.8]]){
    const h=100,r={phase:.04,span:.78,dx,dy,fast,amount:1};
    const a=paperFoot(r,1,-1,h,14),d=3;
    r.phase+=d/(h*r.span);
    const b=paperFoot(r,1,-1,h,14);
    near(-b.x+d*dx,-a.x);near(b.y+d*dy*DEPTH,a.y);
    assert.ok(footTrack(r,1).support&&!footTrack(r,-1).support);
  }
});

test('转向时支撑脚留在原地，摆腿时解除锚点',()=>{
  const r={phase:.09,span:.7,dx:1,dy:0,fast:0,amount:1};
  const e={x:0,y:0,travelPose:r},foot={};
  const a=travelContact(e,1,foot,1,87,0);
  e.x+=1;r.phase+=.015;
  assert.deepEqual(travelContact(e,1,foot,1,87,.09),a);
  r.phase=.76;
  assert.ok(travelContact(e,1,foot,1,87,.1)[2]>0);
  assert.equal(foot.anchor,null);
});

test('匀速行走时脚掌在离地和落地两端保持连续的水平速度',()=>{
  const h=1e-5,r={phase:0,span:.69,amount:1,fast:0};
  const x=phase=>footTrack({...r,phase},1).along;
  for(const seam of [0,.535]){
    const left=(x(seam)-x(seam-h))/h,right=(x(seam+h)-x(seam))/h;
    assert.ok(Math.abs(left+r.span)<.001&&Math.abs(right+r.span)<.001);
  }
});
