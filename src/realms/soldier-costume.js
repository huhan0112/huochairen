import {clamp} from '../math.js';
import {line,oval,glow} from '../paint.js';
import {pen} from './yan/silks.js';
import {rhythm} from '../locomotion.js';

// Wind pass: cold ink, teal and ivory. Furnace: iron, lacquer and copper.
// Black faces and the gaps between the articulated pieces stay visible.
const ink='#10131a',black='#0c0e14',gold='#d39952',lit='#ffdf9b',cord='#653321';
const {sin,cos,abs,PI,hypot,atan2}=Math;
const kits={
  hook:  ['#27212d','#594255','#af4631','#e4ae68'],
  coal:  ['#3c261e','#895137','#de652c','#ead2a0'],
  shield:['#221d23','#583435','#a72c19','#fc9a47'],
  guard: ['#16253a','#344e69','#82271c','#eabe72'],
  pike:  ['#152a39','#286268','#ac3924','#d7e7c7'],
  saber: ['#191c2b','#414360','#a22d35','#e3bf71'],
  bow:   ['#1d3433','#40655b','#889c75','#ecdbac']
};
const stroke=(c,a,b,col,w)=>line(c,[a,b],col,w);
const dot=(c,x,y,r,col)=>oval(c,x,y,r,r,col);
const rim=(c,x,y,r,col,w)=>{
  c.beginPath();c.arc(x,y,r,0,PI*2);c.strokeStyle=col;c.lineWidth=w;c.stroke();
};
function sheen(c,x,y,X,Y,...stops){
  const g=c.createLinearGradient(x,y,X,Y);
  stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));return g;
}
function stud(c,x,y,r=1){
  dot(c,x,y,r+.3,ink);dot(c,x,y,r,gold);dot(c,x-.17*r,y-.24*r,.52*r,lit);
}
function align(c,a,b,fn){
  const dx=b[0]-a[0],dy=b[1]-a[1];
  c.save();c.translate(...a);c.rotate(atan2(dy,dx));fn(hypot(dx,dy));c.restore();
}
function knot(c,x,y,dir,col,t,speed,length){
  c.save();c.translate(x,y);c.scale(dir*length/42,1);
  const wave=sin(t*5.1)*2.1;
  const p=pen(c,(a,b)=>[a,b+(-a/42)*(wave+6-14*speed+sin(t*6+a*.18)*2)]);
  p('M 0 0 Q -8 -5 -17 -1 Q -26 3 -42 -6 Q -36 1 -27 3 L -34 5 Q -25 7 -15 3 Q -6 0 0 3 Z',col,ink,.72);
  p('M -1 .7 Q -7 -2 -19 2 Q -26 4 -34 .3',null,'#ffdaa075',.65);
  p('M 0 2 Q -12 4 -21 9 L -29 8 Q -17 2 0 1 Z',col,ink,.46);
  c.restore();
}
function backGear(c,k,chest,dir,t,travel,colors){
  const [base,cloth,accent,trim]=colors;
  c.save();c.translate(...chest);c.scale(dir,1);
  const p=pen(c);
  if(k==='pike'){
    // Two short banners fixed to the shoulder yoke.
    for(const j of [0,1]){
      c.save();c.translate(-7-j*4,5);c.rotate(-.16-j*.34);
      stroke(c,[0,3],[0,-31],ink,1.7);stud(c,0,-31,1.3);
      const f=pen(c,(x,y)=>[x,y-x*.09*sin(t*6+x*.13)]);
      f('M 0 -29 L -23 -28 L -17 -22 L -24 -17 L 0 -16 Z',j?accent:cloth,ink,.82);
      f('M -1 -28 L -20 -27 M -1 -17 L -19 -18 M -6 -25 L -11 -22 L -6 -19 L -3 -22 Z',null,trim,.67);
      c.restore();
    }
  }else if(k==='bow'){
    c.save();c.translate(-11,4);c.rotate(-.41);
    for(let j=-1;j<=1;j++){
      const x=3.4*j,y=-19+j%2*3;
      stroke(c,[x,0],[x,y],cord,1.2);
      line(c,[[x-1.6,y],[x,y+5],[x+1.6,y+.4]],trim,1.5);
    }
    p('M -6 -8 L 6 -8 L 4 17 L -3 18 Z',base,black,1.1);
    p('M -6 -6 L 6 -6 M -4 -1 L 0 3 L 4 -1 M -3 14 L 4 14',null,gold,1.1);
    c.restore();
  }else if(k==='coal'){
    c.save();c.translate(-14,6);c.rotate(-.24+.03*sin(t*5));
    for(let i=0;i<7;i++){
      const x=i*3.2-10,y=-7+(i%3)*1.1;
      dot(c,x,y,3.8,black);dot(c,x-.5,y-1,2.5,i%2?'#6b392b':'#ca531e');
      dot(c,x-1,y-2,1.1,lit);
    }
    p('M -13 -5 L 11 -5 L 8 14 Q 0 18 -9 14 Z',cloth,black,1.3);
    for(let i=0;i<5;i++)stroke(c,[-10+4.5*i,-3],[-8+i*3.5,14],base,1.1);
    p('M -13 -4 L 11 -4 M -11 2 L 10 2 M -10 9 L 9 9 M -9 13 Q 0 16 8 13',null,trim,1);
    glow(c,0,-7,16,'#ff6b19',.43,.6);c.restore();
  }else if(k==='hook'){
    // A bronze chain reel, with an empty centre and three spokes.
    c.save();c.translate(-12,6);c.rotate(t*.35);
    dot(c,0,0,10,base);rim(c,0,0,9,ink,3.9);rim(c,0,0,9,gold,1.9);
    for(let i=0;i<3;i++){
      c.rotate(2*PI/3);stroke(c,[0,0],[8,0],trim,1.2);stud(c,8,0,.92);
    }
    dot(c,0,0,4,ink);rim(c,0,0,4,bronze,1);
    c.restore();
  }
  if(k==='saber'||k==='hook'||k==='guard'){
    knot(c,-4,-2,1,accent,t,travel.amount*(.54+.46*travel.fast),k==='saber'?45:29);
  }
  c.restore();
}
const bronze='#ae673b';
function leg(c,parts,heavy,near,colors){
  const [h,k,a,toe]=parts,[base,cloth,,trim]=colors,dark=near?black:'#27232a';
  line(c,[h,k,a],dark,3.3);
  align(c,k,a,d=>{
    if(d<3)return;
    c.scale(d/25,heavy?1:.81);const p=pen(c);
    p('M 4 -3.1 L 20 -2.2 L 22 2 L 4 3.3 L 1 0 Z',sheen(c,0,-3,0,3,ink,cloth,base),ink,1.03);
    if(heavy){
      p('M 2 0 L 5 -3 L 20 -2 L 21 1.8 L 5 3 Z M 6 0 L 17 0',null,trim,.65);
      stud(c,5,0,1.25);
    }else{
      for(let x=6;x<=15;x+=4)stroke(c,[x,-2.4],[x+2.7,2.3],trim,.77);
    }
    stroke(c,[19,-2.2],[19,2.2],gold,1.1);
  });
  align(c,a,toe,d=>{
    c.scale(Math.max(.28,d/6),1);
    pen(c)('M -1.8 -2 L 1 -3 L 3 -1 Q 8 -1 8 1 L 7 1.8 L -1 1.8 Z',dark);
    stroke(c,[0,1.1],[7,1.1],bronze,.61);
  });
}
function coat(c,k,hip,chest,dir,swing,drive,colors,heavy){
  const [base,cloth,accent,trim]=colors;
  c.save();c.translate(...hip);c.scale(dir,1);
  const p=pen(c);
  c.save();c.rotate(.07*swing+drive*.18);
  const hem=heavy?12:k==='hook'?21:k==='saber'?18:15;
  c.scale(1,hem/17);
  p('M -8 -5 Q -10 6 -19 15 L -10 14 L -13 18 Q -3 16 1 5 L 5 15 L 14 12 Q 9 5 8 -4 Z',base,ink,1.05);
  p('M -6 -3 L -12 14 L -5 10 L 0 2 L 9 12 L 11 11 L 6 -3 Z',cloth);
  p('M -16 13 L -6 12 L 0 3 L 6 13 L 13 11',null,trim,.7);
  if(heavy){
    for(const i of [-1,0,1]){
      c.save();c.translate(i*6,-1);c.rotate(-i*.29);
      p('M -4 0 L 4 0 L 4 13 L 0 16 L -4 13 Z',cloth,ink,1);
      p('M -3 3 L 0 5 L 3 3 M -3 8 L 0 10 L 3 8 M -3 12 L 0 14 L 3 12',null,trim,.77);
      c.restore();
    }
  }else{
    p('M -2 0 L 3 0 L 1 12 L -4 16 Z',accent,ink,.59);
    p('M -2 10 L 0 12 L 1 9',null,lit,.6);
  }
  c.restore();c.restore();
  align(c,hip,chest,d=>{
    c.rotate(PI/2);c.scale(dir,Math.max(.2,d/24));
    const body=sheen(c,-10,0,9,0,base,cloth,base);
    p('M -7 0 L -11 -22 Q -6 -28 0 -26 Q 7 -27 10 -21 L 7 0 Z',body,ink,1.35);
    if(heavy||k==='pike'){
      for(let i=0;i<4;i++){
        c.save();c.translate(0,-21+i*4.6);c.scale(1-i*.066,1);
        p('M -10 -1 L 0 1 L 10 -1 L 9 3 L 0 6 L -9 3 Z',body,ink,.88);
        p('M -9 2 L 0 4.7 L 9 2',null,trim,.65);stud(c,-6,1,.64);stud(c,6,1,.64);c.restore();
      }
    }else{
      p('M 7 -24 L -6 -9 L -8 -12 L 3 -25 Z',trim,ink,.58);
      p('M -8 -23 Q 0 -12 8 -10 L 7 -5 L -10 -19 Z',accent,ink,.81);
      p('M -8 -21 L 6 -9 M -6 -4 L 0 -7',null,trim,.7);
      if(k==='coal')p('M 1 -19 L 9 -15 L 8 -3 L -2 -3 Z',cord,gold,.64);
      if(k==='hook'){
        for(let i=0;i<5;i++)rim(c,-6+2.6*i,-19+2.1*i,1.84,i%2?gold:trim,.81);
      }
    }
    p('M -9 -4 L 9 -4 L 9 0 L -9 1 Z',cord,ink,1);
    p('M -8 -.5 L 8 -1 M -8 -3 L 8 -3.5',null,gold,.61);
    stud(c,2,-2,2.36);dot(c,2,-2,1.15,base);
    p('M -9 -25 Q -2 -22 9 -26 L 8 -22 L 1 -19 L -9 -22 Z',accent,ink,.92);
    p('M -8 -23 L 0 -20 L 7 -22',null,trim,.69);
  });
}

// Sleeve and vambrace follow separate bones. A foreshortened link must
// never scale its trim past the elbow or cover the neighbouring hand.
function arm(c,parts,heavy,colors){
  const [s,e,w]=parts,[base,cloth,accent,trim]=colors;
  stroke(c,s,e,black,heavy?3.45:3.05);
  align(c,s,e,d=>{
    if(d<1.4)return;
    c.scale(d/17,heavy?1:.79);
    const p=pen(c);
    p('M -2 -3 Q 1 -6 5 -5 L 12 -4 L 11 4 Q 6 6 -2 3 Z',sheen(c,0,-5,0,4,base,cloth,base),ink,1);
    p('M 8 -4 Q 10 0 8 4 M 10 -4 Q 12 0 10 4',null,trim,.73);
    if(heavy){
      p('M -4 0 L -2 -6 L 4 -7 L 8 -4 L 6 5 L 0 6 Z',cloth,black,1.07);
      p('M 0 -5 L 5 -5 L 4 4 L 0 5',null,trim,.9);
    }else stroke(c,[5,-4.6],[5,4.6],accent,1.6);
    stud(c,1,0,1.3);
  });
  bracer(c,e,w,heavy,colors);
}
function bracer(c,e,w,heavy,colors){
  const [base,cloth,accent,trim]=colors;
  stroke(c,e,w,black,heavy?3.45:3.05);
  align(c,e,w,d=>{
    if(d<2.2)return;
    c.scale(d/17,heavy?1:.81);
    const p=pen(c);
    p('M 3 -3.6 L 14 -2.6 L 14 2.5 L 3 3.6 L 1 0 Z',sheen(c,0,-3,0,3,base,cloth,base),black,.96);
    p('M 4 -3 L 4 3 M 12 -2.6 L 12 2.6 M 4 -1.7 L 11 -1.3',null,trim,.85);
    if(heavy)stud(c,6,0,1);
    else stroke(c,[6,2.7],[9,-2.5],accent,1.3);
  });
}
function headgear(c,k,e,head,dir,colors){
  const [base,cloth,accent,trim]=colors,r=e.rig;
  const p=pen(c);
  c.save();c.translate(...head);c.scale(dir,1);c.rotate(.008*r.controls[1]*abs(cos(r.a)));
  const cap=sheen(c,-11,0,10,0,base,cloth,base);
  if(k==='hook'){
    p('M -14 11 Q -11 7 -12 -6 Q -11 -10 -6 -12 L 1 -15 Q 13 -10 11 1 L 8 10 Q 0 6 -14 11 Z',cap,ink,1.1);
    p('M -12 8 Q -10 2 -10 -3 L -6 -6 L -7 6 Z',cloth,trim,.67);
  }
  dot(c,0,0,r.body.head,black);
  if(e.flash>.035)dot(c,0,0,r.body.head,'#fff3bd66');
  const gaze=abs(cos(r.a)),look=sin(r.a);
  for(const j of [-1,1]){
    const x=3.8*gaze+j*(3.95-gaze),y=.85+1.5*look;
    stroke(c,[x+j*1.52,y-1],[x-j*1.5,y+.58],'#fffce1',1.48);
  }
  if(k==='bow'){
    p('M -20 -2 Q -11 -6 -1 -15 Q 10 -7 21 -3 Q 10 0 -20 -2 Z',cap,ink,1.2);
    p('M -18 -2 L 0 -4 L 19 -3 M -9 -4 L -1 -13 L 9 -4 M 0 -4 L -1 -11',null,trim,.78);
    p('M -5 -12 L 0 -16 L 4 -12 Z',gold,ink,.8);
    p('M -14 -2 L -13 5 L -10 9',null,gold,.82);dot(c,-10,9,1.3,accent);
  }else if(k==='saber'||k==='coal'){
    if(k==='saber'){
      dot(c,-4,-11,5.3,black);
      p('M -9 -10 L 0 -9 L 0 -7 L -9 -8 Z',gold);
      stroke(c,[-11,-12],[2,-8],trim,1);stud(c,-11,-12,1.2);
      p('M -9 -2 L -12 6 L -12 -4 Q -6 -14 7 -7 L 10 -2 L 4 -5 L 6 -2 L -4 -5 Z',black);
    }else{
      p('M -12 -4 Q -8 -16 6 -10 L 10 -4 L 1 -4 L -9 1 L -14 6 L -12 -1 L -17 0 Z',cloth,ink,.95);
      p('M -11 -4 Q -7 -8 0 -9 M -12 -1 L -13 3',null,trim,.71);
    }
    p('M -11 -6 Q -2 -3 10 -6 L 10 -3 Q 0 -1 -11 -3 Z',accent,ink,.74);
    p('M -9 -5 Q 0 -3 9 -5',null,trim,.64);stud(c,-8,-4,1.45);
  }else if(k==='hook'){
    p('M -12 -1 L -8 -10 L 1 -14 L 9 -9 L 12 -2 L 3 -5 L -6 -4 L -8 5 L -11 8 Z',cap,ink,.89);
    p('M -10 6 L -7 -5 L 2 -7 L 11 -3 M -7 -9 L 1 -12 L 7 -9',null,trim,.91);
    rim(c,2,-8,2.6,gold,1.2);rim(c,-10,5,2.1,trim,1.08);
    p('M -6 4 L 2 6 L 9 3 L 7 8 L 0 11 L -6 8 Z',cloth,ink,.8);
    p('M -4 6 L 1 8 L 7 6',null,gold,.7);
  }else{
    if(k==='guard'){
      p('M 1 -11 Q -4 -23 -16 -19 Q -22 -16 -26 -16 L -21 -14 L -26 -11 Q -13 -17 -8 -13 L -1 -10 Z',accent,ink,1);
      p('M -1 -12 Q -8 -21 -19 -16',null,'#fe9454',.8);
    }
    p('M -11 -4 L -9 -10 L 0 -14 L 9 -10 L 12 -4 L 15 -2 L 3 -3 L -7 -1 L -7 7 L -14 9 L -12 -3 Z',cap,ink,1.14);
    p('M -13 7 L -9 5 L -9 -3 L 2 -5 L 13 -3 M -10 -6 L -4 -10 L 0 -12 L 2 -5 M -12 2 L -9 1',null,trim,.88);
    if(k==='shield'){
      p('M -6 4 L 2 6 L 10 3 L 8 9 L 1 12 L -6 8 Z',cap,black,.99);
      p('M -4 6 L 0 9 L 7 6 M 2 6 L 2 10',null,trim,.92);
      p('M -8 -16 L 1 -10 L 10 -16 L 7 -9 L 2 -6 L -5 -10 Z',accent,gold,.7);
    }else if(k==='pike'){
      p('M -16 -2 L -8 -6 L 9 -6 L 17 -3 L 0 -4 Z',cloth,trim,.78);
      stud(c,0,-14,1.84);
    }
    stud(c,2,-6,2.04);
  }
  c.restore();
}
function shield(c,k,hand,r,hot,colors){
  const [base,cloth,accent,trim]=colors;
  c.save();c.translate(...hand);c.rotate(cos(r.a)*r.controls[1]*.012);
  c.scale(k==='shield'?1:.82,k==='shield'?1:.91);
  const p=pen(c),edge=hot?'#fff7c9':trim;
  p('M -12 -15 L 0 -21 L 12 -15 L 11 11 L 0 21 L -11 11 Z',sheen(c,-12,0,12,0,base,hot?'#f34416':cloth,base),black,1.58);
  p('M -10 -14 L 0 -19 L 10 -14 L 9 10 L 0 18 L -9 10 Z M 0 -18 L 0 17',null,edge,.95);
  p('M -8 -11 L 0 -6 L 8 -11 L 6 -4 L 0 1 L -6 -4 Z M -7 3 L 0 8 L 7 3 L 0 14 Z',accent,edge,.8);
  for(const x of [-8,8])for(const y of [-13,9])stud(c,x,y,.85);
  dot(c,0,0,5.9,ink);rim(c,0,0,5.3,edge,1.06);stud(c,0,0,3.36);
  if(hot)glow(c,0,0,21,'#ff6824',.8);
  c.restore();
}

export function drawSoldier(c,g,e,P,weapons){
  const r=e.rig,p=r.pose,k=e.role,colors=kits[k],travel=e.travelPose;
  const dir=cos(r.a)>=0?1:-1,heavy=k==='guard'||k==='shield';
  const hip=P(p.pelvis),chest=P(p.chest),head=P(p.head);
  const near=p.arms[0][0][1]>p.arms[1][0][1]?0:1;
  const nearLeg=p.legs[0][0][1]>p.legs[1][0][1]?0:1;
  const air=clamp(r.controls[9]/35);
  oval(c,0,0,29-air*9,6-air*2,'#30160838');
  for(const [, ,foot] of p.legs)if(foot[2]<4)oval(c,...P(foot),8,2.8,'#33170e3c');
  backGear(c,k,chest,dir,g.time,travel,colors);
  leg(c,p.legs[1-nearLeg].map(P),heavy,false,colors);
  leg(c,p.legs[nearLeg].map(P),heavy,true,colors);
  const drawArm=j=>arm(c,p.arms[j].map(P),heavy,colors);
  const drawHand=j=>{
    const hand=P(p.arms[j][2]);
    dot(c,...hand,3.17,black);
    if(heavy&&j===1)shield(c,k,hand,r,e.plan?.kind==='rush',colors);
  };
  // Use wrist depth when moving along the camera axis. At these
  // angles both hands can be in front, or both behind the collar.
  const shared=k==='bow'||k==='pike';
  const order=[1-near,near];
  const inFront=j=>p.arms[j][2][1]+p.arms[j][0][1]>=2*p.chest[1];
  const front=order.filter(inFront),back=order.filter(j=>!inFront(j));
  const shaftFront=p.grip[1]>=p.chest[1]-6*r.s;
  function layer(group,foreground){
    for(const j of group)drawArm(j);
    if(shared&&shaftFront===foreground){
      // Both wrists close over the same shaft, even if the far upper
      // arm is hidden by the torso.
      if(foreground)for(const j of back){
        const [,elbow,wrist]=p.arms[j];
        bracer(c,P(elbow),P(wrist),heavy,colors);
      }
      weapons(0);
      if(foreground)for(const j of back)drawHand(j);
    }
    for(const j of group){
      if(!shared&&(!j||k==='saber'))weapons(j);
      if(!shared||foreground||!shaftFront)drawHand(j);
    }
  }
  layer(back,false);
  stroke(c,head,chest,black,4);
  coat(c,k,hip,chest,dir,rhythm(travel).swing,clamp(r.lean/172,-1,1),colors,heavy);
  const faceLast=sin(r.a)<-.25;
  if(!faceLast)headgear(c,k,e,head,dir,colors);
  layer(front,true);
  if(faceLast)headgear(c,k,e,head,dir,colors);
}
