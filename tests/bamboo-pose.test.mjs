import test from 'node:test';
import assert from 'node:assert/strict';
import {sub,PI} from '../src/math.js';
import {UPPER_SCALE,THIGH,SHIN} from '../src/proportions.js';
import {UPPER,FORE} from '../src/release.js';
import {BLADE,bambooPose} from '../src/jianghu/bamboo/pose.js';
import {frames,chapters,sample} from '../src/study/bamboo/score.js';

const distance=(a,b)=>Math.hypot(...sub(a,b));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
test('the bamboo study holds its grip, limb lengths and support through every turn',()=>{
  for(const yaw of [0,PI/2,PI,-PI/2]){
    const start=sample(0,yaw).q;
    let previous=sample(frames-1,yaw).q;
    for(let j=0;j<frames;j++){
      const {q}=sample(j,yaw);
      for(const limb of [q.left,q.right]){
        close(distance(limb[0],limb[1]),UPPER*UPPER_SCALE);
        close(distance(limb[1],limb[2]),FORE*UPPER_SCALE);
      }
      for(const limb of [q.L,q.R]){
        close(distance(limb[0],limb[1]),THIGH);
        close(distance(limb[1],limb[2]),SHIN);
      }
      close(distance(q.R[3],start.R[3]),0);
      close(distance(q.right[2],q.guard),7);
      close(distance(q.right[2],q.pommel),10);
      close(distance(q.guard,q.tip),BLADE);
      assert.ok(q.tip[2]>0&&q.L[3][2]>.999);
      assert.ok(distance(q.head,previous.head)<4&&distance(q.tip,previous.tip)<9,'discontinuity at '+j);
      previous=q;
    }
  }
});
test('the false lift moves the wrist alone and the second thrust keeps the planted lead',()=>{
  const first=chapters[2][0],ready=sample(first).q;
  for(let j=first;j<first+36;j++){
    const {q}=sample(j);
    assert.equal(q.stage,'fake');
    for(const key of ['L','R','hip','neck'])assert.deepEqual(q[key],ready[key]);
  }
  assert.ok(sample(first+18).q.tip[2]>ready.tip[2]+30);
  const end=bambooPose({stage:'rest',move:'first',u:1});
  const reply=bambooPose({stage:'wind',move:'reply',u:0});
  for(const key of ['L','R','hip','neck','hand','tip'])assert.deepEqual(end[key],reply[key]);
});
