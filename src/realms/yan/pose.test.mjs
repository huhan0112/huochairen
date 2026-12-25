import test from 'node:test';
import assert from 'node:assert/strict';
import {STEP,offset,sub,keyframe} from '../../math.js';
import {UPPER,FORE} from '../../release.js';
import {bake,LENGTH,frames} from './pose.js';
import {body,chapters,contacts,duration,lead,rear} from './score.js';

const take=bake();
const dist=(a,b)=>Math.hypot(...sub(a,b));
const close=(actual,expected,error=1e-7)=>assert.ok(Math.abs(actual-expected)<error,actual+' vs '+expected);
const at=t=>take[Math.round(t/STEP)];
test('one continuous take has ordered beats and well formed foot tracks',()=>{
  assert.equal(take.length,frames);assert.equal(frames,Math.round(duration/STEP));
  for(const list of [body,chapters,lead,rear]){
    assert.equal(list[0][0],0);
    for(let i=1;i<list.length;i++)assert.ok(list[i][0]>list[i-1][0]);
  }
  for(const feet of [lead,rear]){
    for(let i=1;i<feet.length;i++){
      assert.ok(feet[i][0]>=feet[i-1][1]&&feet[i][1]>feet[i][0]);
    }
  }
});
test('both wrists follow the same rigid shaft, with constant limb lengths',()=>{
  for(const q of take){
    close(dist(q.tip,q.butt),LENGTH);
    close(dist(q.ferrule,q.tip),25);
    close(dist(q.right[2],offset(q.butt,q.axis,q.tail)),0);
    close(dist(q.left[2],offset(q.butt,q.axis,q.tail+q.gap)),0);
    close(dist(q.neck,q.hip),33);
    for(const limb of [q.left,q.right]){close(dist(limb[0],limb[1]),UPPER);close(dist(limb[1],limb[2]),FORE)}
    for(const limb of [q.L,q.R]){close(dist(limb[0],limb[1]),25);close(dist(limb[1],limb[2]),26)}
  }
});
test('toe pivots stay planted with no skating or unintended flight',()=>{
  for(const [i,q] of take.entries()){
    const p=take.at(i-1);
    assert.ok(q.feet.some(foot=>foot.planted),'no support at '+q.t);
    assert.ok(q.hip[2]>=keyframe(body,q.t)[2]-1.7,'forced squat at '+q.t);
    for(const [j,key] of ['L','R'].entries()){
      close(dist(q.feet[j].pos,q[key][2]),0);
      const toe=q[key][3];assert.ok(toe[2]>0);
      if(!q.feet[j].planted)continue;
      close(toe[2],.92);
      if(p.feet[j].planted)close(dist(toe,p[key][3]),0);
    }
  }
  for(const t of contacts)assert.ok(at(t).feet[0].planted,'lead foot must land before contact');
});
test('high thrust, deflection, turning sweep and low pursuit have distinct endpoints',()=>{
  const [stab,block,sweep,low]=contacts.map(at);
  assert.ok(stab.tip[0]>180&&low.tip[0]>180&&stab.tip[2]-low.tip[2]>20);
  assert.ok(block.tip[2]>stab.tip[2]+20);
  assert.ok(at(4.63).tip[0]<-185&&sweep.tip[0]>125);
  assert.ok(at(5.03).tip[1]>110&&at(5.27).tip[1]<-120);
  assert.ok(at(1.7).gap>stab.gap+15&&at(6.2).gap>low.gap+15);
});
test('no elbow or knee flips, and the full pose closes cleanly at the loop',()=>{
  const limits={hip:2,neck:3,head:3.5,L:4.2,R:4.2,left:3.3,right:4.7};
  for(const [key,max] of Object.entries(limits)){
    const points=take.map(q=>Array.isArray(q[key][0])?q[key][1]:q[key]);
    for(const [j,p] of points.entries()){
      assert.ok(dist(p,points.at(j-1))<max,key+' jumped at '+take[j].t);
    }
  }
  for(const key of ['L','R','right','left','hip','neck','head','tip','butt','silk','hair','fringe']){
    const start=take[0][key].flat(),end=take.at(-1)[key].flat();
    for(const [i,v] of start.entries())close(v,end[i],.04);
  }
});
test('flag, plume and tassel stay attached, with deterministic follow-through',()=>{
  const again=bake();
  for(const [i,q] of take.entries()){
    for(const [key,pin] of [['silk','pin'],['hair','helm'],['fringe','ferrule']]){
      close(dist(q[key][0],q[pin]),0);
      assert.ok(q[key].every(v=>v[2]>0&&v.every(Number.isFinite)));
      assert.deepEqual(q[key].at(-1),again[i][key].at(-1));
    }
  }
});
