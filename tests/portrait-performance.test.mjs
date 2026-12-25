import test from 'node:test';
import assert from 'node:assert/strict';
import {portraitPose,portraitPoint} from '../src/portrait-rig.js';
import {PortraitMotion,signature,gestures} from '../src/portrait-motion.js';
import {player} from '../src/equipment.js';

const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
function hero(id,w){
  const p=player([true,true,true,true,true,w===3],w%3);
  p.parts=Array(6).fill(id);p.style=id;
  return p;
}
const sample=(m,p,t,weak=false)=>{
  const a=m.sample(p,t,false,weak);
  return portraitPose(t,a?.shown?.weapon??p.weapon,false,true,a);
};
const joints=q=>[q.head,q.neck,q.hip,...q.left,...q.right,q.L[1],q.R[1],q.blade.hand];
function mounted(q,w){
  assert.ok(dist(portraitPoint(q.L[2]),[705,642])<1e-5);
  assert.ok(dist(portraitPoint(q.R[2]),[898,637])<1e-5);
  for(const arm of [q.left,q.right]){
    assert.ok(Math.abs(dist(arm[0],arm[1])-91)<1e-4);
    assert.ok(Math.abs(dist(arm[1],arm[2])-84)<1e-4);
  }
  assert.equal(q.right[2],q.blade.hand);
  if(!q.free&&w.dual)assert.equal(q.offBlade.hand,q.left[2]);
  if(!q.free&&w.twoHanded)assert.ok(Math.abs(dist(q.left[2],q.right[2])-w.gripGap*q.scale)<1e-4);
}
test('thirteen gestures keep their footing through release, contact and recovery with each weapon',()=>{
  const contacts=new Set();
  for(let id=0;id<gestures.length;id++)for(let w=0;w<4;w++){
    const m=new PortraitMotion(),p=hero(id,w);
    assert.equal(signature(p),id);
    sample(m,p,0);assert.ok(m.perform(.1));
    const duration=m.duration;
    let prev;
    for(let j=0;j<=420;j++){
      const t=.1+duration*j/420,q=sample(m,p,t);
      mounted(q,p.weapon);
      if(j===210){
        assert.equal(q.free,1);assert.equal(m.perform(t),false);
        contacts.add(q.left[2].map(Math.round).join(','));
        if(w===2){
          const [x,y]=portraitPoint(q.offBlade.hand),[a,b]=portraitPoint(q.hip);
          assert.ok(Math.hypot(x-a+50,y-b+13)<.01);
        }
      }
      if(prev)joints(q).forEach((v,i)=>assert.ok(dist(v,prev[i])<7,id+' / '+w+' / '+j+' / '+i));
      prev=joints(q);
    }
    const t=.1+duration+.01;
    assert.deepEqual(sample(m,p,t),portraitPose(t,p.weapon,false,true));
    assert.ok(m.start-t>6&&m.start-t<10);
  }
  assert.ok(contacts.size>=gestures.length);
});
test('previews never change the loadout and interruptions leave no prior prop or queued look',()=>{
  const m=new PortraitMotion(),p=hero(8,2),to=hero(12,1),last=hero(7,0);
  const saved=JSON.stringify([p,to,last]);
  sample(m,p,0);m.perform(.1);
  const flying=sample(m,p,1.9),cut=sample(m,to,1.9);
  assert.equal(cut.action.id,-1);
  joints(cut).forEach((v,i)=>assert.ok(dist(v,joints(flying)[i])<.01));
  sample(m,last,1.98);assert.equal(m.style,7);
  assert.ok(m.perform(2));
  assert.equal(sample(m,last,2.85).action.id,7);
  assert.equal(sample(m,last,4.9).prop.id,7);
  assert.equal(JSON.stringify([p,to,last]),saved);
  assert.equal(m.sample(to,5,true),null);assert.equal(m.perform(5),false);
  assert.equal(m.sample(p,6,true),null);assert.equal(m.before,null);
});
test('all weapon exchanges pass through a common wrist mount and catch the new grip',()=>{
  for(let a=0;a<4;a++)for(let b=0;b<4;b++){
    const m=new PortraitMotion(),p=hero(11,a),to=hero(5,b);
    sample(m,p,0);
    let prev;
    for(let k=0;k<=150;k++){
      const t=.1+k/150,q=sample(m,to,t,true);
      mounted(q,q.action?.shown?.weapon??to.weapon);
      if(prev)joints(q).forEach((v,i)=>assert.ok(dist(v,prev[i])<16,[a,b,k,i].join('/')));
      prev=joints(q);
    }
    assert.deepEqual(sample(m,to,1.2),portraitPose(1.2,to.weapon,false,true));
  }
});
test('mixed apparel selects an attached prop, and the weak mode keeps the same articulation',()=>{
  const p=hero(8,3);
  p.parts[1]=11;assert.equal(signature(p),11);
  delete p.outfit.body;assert.equal(signature(p),8);
  delete p.outfit.head;assert.equal(signature(p),0);
  const m=new PortraitMotion();sample(m,p,0);m.perform(.1);
  assert.deepEqual(joints(sample(m,p,1.53)),joints(sample(m,p,1.53,true)));
});
test('idle inspection transfers weight to the wrists without drifting soles or clipping the steel',()=>{
  for(let blade=0;blade<4;blade++){
    const w=hero(5,blade).weapon;
    let prior,peak=0,opposite=0;
    const start=portraitPose(5,w,false,true);
    for(let k=0;k<=452;k++){
      const t=5+k/120,q=portraitPose(t,w,false,true);
      mounted(q,w);
      peak=Math.max(peak,dist(q.blade.tip,start.blade.tip));
      if(q.offBlade)opposite=Math.max(opposite,dist(q.offBlade.tip,start.offBlade.tip));
      if(prior)assert.ok(dist(q.blade.tip,prior.blade.tip)<4,'smooth edge '+blade);
      prior=q;
      const b=portraitPoint(q.blade.tip);
      assert.ok(b[0]<1252&&b[1]>0&&b[1]<650,'framing '+blade+' '+b);
    }
    assert.ok(peak>20);
    if(w.dual)assert.ok(opposite>30);
    assert.deepEqual(portraitPose(6.45,w,true),portraitPose(0,w,true));
  }
});
