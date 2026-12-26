import test from 'node:test';
import assert from 'node:assert/strict';
import {STEP,offset,sub,keyframe,wrap} from '../../math.js';
import {UPPER,FORE} from '../../release.js';
import {bake,portrait,LEG,UPPER_SCALE,HEAD,LENGTH,frames} from './pose.js';
import {body,weapon,chapters,contacts,duration,defaultRate,lead,rear,leadRoll,rearRoll} from './score.js';

const take=bake();
const dist=(a,b)=>Math.hypot(...sub(a,b));
const close=(actual,expected,error=1e-7)=>assert.ok(Math.abs(actual-expected)<error,actual+' vs '+expected);
const at=t=>take[Math.round(t/STEP)];
test('one continuous take has ordered beats and well formed foot tracks',()=>{
  assert.equal(take.length,frames);assert.equal(frames,Math.round(duration/STEP));
  for(const list of [body,weapon,chapters,leadRoll,rearRoll]){
    assert.equal(list[0][0],0);
    for(let i=1;i<list.length;i++)assert.ok(list[i][0]>list[i-1][0]);
  }
  for(const foot of [lead,rear]){
    let last=0;
    for(const path of foot){
      assert.ok(path[0][0]>last&&path.at(-1)[0]<duration);
      assert.equal(path[0][3],0);assert.equal(path.at(-1)[3],0);
      for(let i=1;i<path.length;i++)assert.ok(path[i][0]>path[i-1][0]);
      last=path.at(-1)[0];
    }
  }
});
test('both wrists follow the same rigid shaft, with constant limb lengths',()=>{
  for(const q of take){
    close(dist(q.tip,q.butt),LENGTH);
    close(dist(q.ferrule,q.tip),30);
    close(dist(q.right[2],offset(q.butt,q.axis,q.tail)),0);
    close(dist(q.left[2],offset(q.butt,q.axis,q.tail+q.gap)),0);
    close(dist(q.neck,q.hip),33*UPPER_SCALE);
    for(const limb of [q.left,q.right]){close(dist(limb[0],limb[1]),UPPER*UPPER_SCALE);close(dist(limb[1],limb[2]),FORE*UPPER_SCALE)}
    for(const limb of [q.L,q.R]){close(dist(limb[0],limb[1]),25*LEG);close(dist(limb[1],limb[2]),26*LEG)}
  }
});
test('toe pivots stay planted with no skating or unintended flight',()=>{
  for(const [i,q] of take.entries()){
    const p=take.at(i-1);
    assert.ok(q.feet.some(foot=>foot.planted),'no support at '+q.t);
    assert.ok((q.hip[2]-.92)/LEG+.92>=keyframe(body,q.t)[2]-1.7,'forced squat at '+q.t);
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
  // Compare reach relative to the moving pelvis, not a fixed world x.
  assert.ok(stab.tip[0]-stab.hip[0]>200&&low.tip[0]-low.hip[0]>200);
  assert.ok(stab.tip[2]-low.tip[2]>20&&block.tip[2]>stab.tip[2]+20);
  assert.ok(at(1.966).tip[0]<-170&&sweep.tip[0]>145);
  assert.ok(at(contacts[2]-.09).tip[1]>110&&at(contacts[2]+.145).tip[1]<-120);
  assert.ok(at(.46).gap>stab.gap+15&&at(2.775).gap>low.gap+15);
});
test('no elbow or knee flips, and the full pose closes cleanly at the loop',()=>{
  const limits={hip:2,neck:3,head:3.5,L:4.2,R:4.2,left:3.3,right:4.7};
  for(const [key,max] of Object.entries(limits)){
    const points=take.map(q=>Array.isArray(q[key][0])?q[key][1]:q[key]);
    for(const [j,p] of points.entries()){
      // Compare against the approved motion in its original local space.
      const d=points.at(j-1),prev=take.at(j-1);
      const toSource=(p,hip)=>key==='L'||key==='R'||key==='hip'?p.map(v=>v/LEG):
        p.map((v,i)=>(v-hip[i])/UPPER_SCALE+hip[i]/LEG);
      assert.ok(dist(toSource(p,take[j].hip),toSource(d,prev.hip))<max,key+' jumped at '+take[j].t);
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

test('five purposeful landings, a single pivot and no resetting between blows',()=>{
  assert.ok(duration<=4.5&&contacts[0]<.75&&contacts.at(-1)<3);
  const changes=[];
  for(const [i,q] of take.entries()){
    const prev=take.at(i-1);
    for(const [leg,key] of ['L','R'].entries()){
      if(q.feet[leg].planted&&!prev.feet[leg].planted)changes.push(key);
    }
    if(q.t>=contacts[1]&&q.t<=contacts[2])assert.ok(q.feet[1].planted);
    if(q.t>=contacts[2]&&q.t<=contacts[3])assert.ok(q.feet.every(f=>f.planted));
  }
  assert.deepEqual(changes,['L','R','L','L','R']);
  // Catch in-place stutters even when the foot lifts and lands correctly.
  for(const path of [...lead,...rear]){
    const travel=path.slice(1).reduce((s,p,i)=>s+Math.hypot(p[1]-path[i][1],p[2]-path[i][2]),0);
    assert.ok(travel>25);
  }
});
test('the spear keeps travelling from the parry through the sweep',()=>{
  const yaw=q=>Math.atan2(q.axis[1],q.axis[0]);
  const spin=take.filter(q=>q.t>=contacts[1]&&q.t<=contacts[2]+.1);
  let turn=0;
  for(let i=1;i<spin.length;i++){
    const delta=wrap(yaw(spin[i])-yaw(spin[i-1]));
    assert.ok(delta<0,'stall or reversal at '+spin[i].t);
    turn+=delta;
  }
  assert.ok(turn< -Math.PI*2);
  assert.ok(at(contacts[3]).hip[0]-at(2.76).hip[0]>11);
});

test('approved tempo and tall silhouette survive the retarget',()=>{
  close(defaultRate,1.5);close(duration/defaultRate,176/60);
  close(contacts[0]/defaultRate,.45);
  const q=take[0];
  assert.ok((q.head[2]*.86+HEAD)/(2*HEAD)>5,'shortened standing silhouette');
  assert.ok(dist(q.L[0],q.L[1])+dist(q.L[1],q.L[2])>1.8*dist(q.hip,q.neck));
  assert.ok(LEG>UPPER_SCALE);
});
test('portrait keeps the same equipment, stance and attachment points while breathing',()=>{
  const still=bake(portrait);
  for(const q of still){
    for(const leg of ['L','R'])close(dist(q[leg][3],still[0][leg][3]),0);
    close(dist(q.tip,q.butt),LENGTH);
    close(dist(q.butt,q.right[2]),8);
    close(dist(q.butt,q.left[2]),118.21);
    for(const [cloth,pin] of [['hair','helm'],['silk','pin'],['fringe','ferrule']])close(dist(q[cloth][0],q[pin]),0);
  }
  assert.ok(dist(still[0].hair.at(-1),still[70].hair.at(-1))>1);
});
