import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOGUE} from '../src/catalogue.js';
import {partFor,dressParts,bladeLook,slotRect,styleName} from '../src/attire.js';
import {player} from '../src/equipment.js';
import {SWORDS} from '../src/weapons.js';
import {portraitPoint,portraitPose} from '../src/portrait-rig.js';
import {STEP,hypot} from '../src/math.js';

const steel=player(Array(6).fill(true),0).weapon;
const distance=(a,b)=>hypot(...a.map((v,i)=>v-b[i]));
test('all 72 appearance IDs resolve per socket and leave the weapon mounting dimensions intact',()=>{
  for(const item of CATALOGUE){
    const {q,i,series,style,name}=item;
    assert.equal(partFor(q,series),style);
    assert.equal(styleName(style,i),name);
    const {x,y,cols,rows}=slotRect(i,style);
    assert.ok(x>=0&&x<cols&&y>=0&&y<rows);
    const look=bladeLook(steel,style);
    assert.equal(look.attire,style);
    for(const key of ['length','grip','wind','guard','speed','power'])assert.equal(look[key],steel[key]);
    for(const w of SWORDS)assert.equal(bladeLook(w,style),w);
  }
  const p={};
  dressParts(p,[0,2,3,-1,0,1],[0,1,2,2,1,0]);
  assert.deepEqual(p.parts,[1,7,12,0,5,2]);assert.equal(p.style,7);
  dressParts(p,[0,1,2,3,-1,-1]);assert.deepEqual(p.parts,[1,2,3,4,0,0]);
});
test('a full idle cycle keeps the raised plain sword in frame and the feet fixed through every accent',()=>{
  const seen=new Set();
  let prev;
  for(let i=0;i<=3400;i++){
    const pose=portraitPose(i*STEP,steel,false,true);
    const [x,y]=portraitPoint(pose.blade.tip);
    assert.ok(x>948&&x<1130&&y>52&&y<165);
    assert.equal(pose.right[2],pose.blade.hand);
    for(const [joint,u,v] of [[pose.L[2],705,642],[pose.R[2],898,637]]){
      const [x,y]=portraitPoint(joint);
      assert.ok(hypot(x-u,y-v)<1e-5);
    }
    if(prev)for(const [a,b] of [[pose.blade.tip,prev.blade.tip],[pose.left[2],prev.left[2]],[pose.head,prev.head]]){
      assert.ok(distance(a,b)<2.7);
    }
    if(pose.release>.95)seen.add('release');
    if(pose.blink<.1)seen.add('blink');
    if(pose.weight>.8)seen.add('lead');
    if(pose.weight<-.8)seen.add('back');
    if(pose.glance<-.5)seen.add('glance');
    prev=pose;
  }
  assert.equal(seen.size,5);
  assert.deepEqual(portraitPose(1.6,steel,true,true),portraitPose(11.2,steel,true,true));
});

test('grips, elbow poles and silk remain continuous at each beat and idle wrap, in both layouts',()=>{
  for(const w of [...SWORDS,steel])for(const compact of [false,true]){
    let prev,closeLead=0,closeSupport=0;
    for(let i=0;i<=3456;i++){
      const t=i*STEP,q=portraitPose(t,w,false,compact);
      const anchors=[q.head,q.neck,q.hip,q.L[1],q.R[1],...q.left,...q.right,q.blade.tip,q.blade.pommel];
      if(q.offBlade)anchors.push(q.offBlade.tip,q.offBlade.pommel);
      assert.equal(q.blade.hand,q.right[2]);
      if(q.offBlade)assert.equal(q.offBlade.hand,q.left[2]);
      if(q.twoHanded){
        const projected=portraitPoint(q.left[2]),grip=portraitPoint(q.blade.hand);
        const butt=portraitPoint(q.blade.pommel),guard=portraitPoint(q.blade.guard);
        assert.ok(distance(grip,projected)>29);
        assert.ok(Math.abs(distance(guard,projected)+distance(projected,butt)-distance(guard,butt))<1e-6);
      }
      if(t>1&&t<2){
        if(!closeLead&&q.grip>.5)closeLead=t;
        if(!closeSupport&&q.supportGrip>.5)closeSupport=t;
      }
      if(prev){
        anchors.forEach((a,k)=>assert.ok(distance(a,prev.anchors[k])<2.7,w.id+' joint '+k+' at '+t));
        for(const key of ['sway','offSway','grip','supportGrip','glance','release'])
          assert.ok(Math.abs(q[key]-prev.q[key])<.08,w.id+' '+key+' at '+t);
      }
      prev={anchors,q};
    }
    if(w.dual)assert.ok(closeSupport-closeLead>.12);
    if(w.twoHanded)assert.ok(closeLead-closeSupport>.07);
    assert.deepEqual(portraitPose(1.5,w,true,compact),portraitPose(15.8,w,true,compact));
  }
});
