import {DEPTH,HEIGHT,clamp,mix} from '../math.js';
const {sin,cos,PI,max}=Math,ink='#14191b',gold='#edbd6c',pale='#fff1c8',red='#b0321d';
export function line(c,col,w,...pts){
  c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);
  c.strokeStyle=col;c.lineWidth=w;c.stroke();
}
export function poly(c,color,...pts){
  c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);
  c.closePath();c.fillStyle=color;c.fill();
}
export function disc(c,x,y,r,color,h=r){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,h,0,0,2*PI);c.fill();
}
function metal(c,color,...pts){
  line(c,ink,2.6,...pts,pts[0]);poly(c,color,...pts);
  line(c,gold,.85,...pts,pts[0]);
}
function braid(c,t,x,y,col,span,droop=0){
  c.save();c.translate(x,y);c.scale(span/60,1);
  const f=sin(t*5)*4;
  for(let i=0;i<2;i++){
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-18,-16+f,-35,-1+droop,-63+i*13,-18+i*6+droop+f);
    c.bezierCurveTo(-45,0+i*6+droop,-21,-9+f,0,4);c.fillStyle=col;c.fill();c.strokeStyle='#4c2415';c.lineWidth=.55;c.stroke();
  }c.restore();
}
function plate(c,x,y,w,h,col){
  metal(c,col,[x-w,y],[x+w,y],[x+w*.78,y+h-2],[x,y+h+1],[x-w*.78,y+h-2]);
  line(c,'#f4d99f',.85,[x-w*.78,y+2],[x,y+4],[x+w*.76,y+2]);
}
function pennant(c,t,m,broken,drift){
  const high=m?.finisher&&m.sweep,low=m?.finisher&&!m.sweep;
  const wave=high?0:sin(t*5)*5,tail=broken?21:high?83:68;
  const y=low?37:high?-3:-14+wave+drift;
  c.save();c.translate(-7,-50);
  line(c,ink,2.5,[2,14],[-6,-24]);disc(c,-6,-24,2.7,gold);
  for(let j=0;j<2;j++){
    c.save();c.translate(0,j*9);c.scale(j?.79:1,j?.87:1);
    const a=[-7,-18],b=[-tail*.44,-17+y*.59],d=[-tail,-20+y+j*7];
    poly(c,j?'#762125':'#a22c20',a,b,d,[-tail*.81,-12+y],[-tail*.96,-6+y],[-tail*.4,-6+y*.59],[-6,-6]);
    line(c,gold,.85,[-6,-15],[-tail*.43,-13+y*.59],[-tail*.79,-14+y]);
    c.restore();
  }
  c.restore();
}
function between(p,q,k){return [mix(p[0],q[0],k),mix(p[1],q[1],k)]}
function section(c,a,b,fn){
  const x=b[0]-a[0],y=b[1]-a[1];
  c.save();c.translate(...a);c.rotate(Math.atan2(y,x));fn(Math.hypot(x,y));c.restore();
}
function band(c,a,b,w,tint){
  section(c,a,b,len=>{
    if(len<2)return;
    const start=len*.18,end=len*.87;
    metal(c,tint,[start,-w],[end,-w*.68],[len-1,0],[end,w*.66],[start,w]);
    line(c,gold,.9,[start+2,-w*.87],[start+2,w*.87]);
    line(c,'#eabc734c',.8,[start,0],[end,0]);
  });
}
function blade(c,a,b,curve=1){
  section(c,a,b,d=>{
    line(c,ink,4,[-5,0],[4,0]);
    metal(c,'#a5c4c2',[2,-3],[d*.63,-2],[d,-curve*8],[d*.83,0],[d*.53,3],[2,3]);
    line(c,'#fff8da',1.5,[3,2],[d*.6,2],[d*.83,0],[d,-curve*8]);
    line(c,'#ad7231',3,[2,-5],[2,5]);
  });
}
function chain(c,a,b,loft,t){
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const n=Math.max(4,Math.ceil(len/6));let p=a;
  for(let i=1;i<=n;i++){
    const u=i/n,q=between(a,b,u);q[1]+=loft*sin(u*PI)+sin(t*11+u*5)*2;
    line(c,ink,3.3,p,q);line(c,i%2?gold:'#83552f',1.4,p,q);p=q;
  }
  section(c,a,b,d=>{
    c.beginPath();c.arc(d+4,2,7,PI*.73,PI*2.23);c.strokeStyle=ink;c.lineWidth=4;c.stroke();
    c.strokeStyle=gold;c.lineWidth=1;c.stroke();
    poly(c,ink,[d+13,3],[d+8,-5],[d+9,5]);
  });
}
function weapons(c,e,g,pose,project){
  const k=e.role,t=g.time,r=e.rig,u=r.u,m=e.plan;
  const a=project(pose.grip),b=project(pose.tip),tail=project(pose.butt),back=project(pose.arms[1][2]);
  if(k==='saber'){
    blade(c,back,project(pose.offTip),-1);blade(c,a,b);return;
  }
  if(k==='bow'){
    const lean=sin(r.a)*6,L=[a[0]+lean-4*cos(r.a),a[1]-31],R=[a[0]-lean-4*cos(r.a),a[1]+30];
    const hinge=[a[0]+10*cos(r.a),a[1]];
    c.beginPath();c.moveTo(...L);c.quadraticCurveTo(hinge[0]+cos(r.a)*6,a[1],...R);
    c.strokeStyle=ink;c.lineWidth=3.9;c.stroke();c.strokeStyle='#d0954f';c.lineWidth=1.8;c.stroke();
    line(c,'#3b2d1b',1.5,L,back,R);line(c,pale,.7,L,back,R);
    if(m&&!m.launch){
      line(c,ink,1.7,back,b);
      section(c,back,b,d=>poly(c,'#214e50',[d+5,0],[d-3,-3],[d-3,3]));
    }
    return;
  }
  if(k==='hook'){
    let tip=b;
    if(m?.kind==='line'&&m.launch)tip=projectile(m,t,project);
    else if(e.strike?.kind==='line'&&t-e.strike.at<.31){
      const st=e.strike,f=1-clamp((t-st.at)/.31)**1.6;
      tip=between(b,project([st.origin.x+cos(st.a)*st.len,st.origin.y+sin(st.a)*st.len,14]),f);
    }
    chain(c,a,tip,r.weight>.41?3:19,t);return;
  }
  if(k==='coal'){
    if(m?.launch||!m&&e.next>t+.35)return;
    disc(c,...a,8,'#772914');disc(c,...a,5,'#f58922');disc(c,...a,2.6,pale);
    poly(c,'#ff9a37',a,[a[0]-6,a[1]-7],[a[0]-2,a[1]-16],[a[0]+4,a[1]-2]);return;
  }
  const hammer=k==='forge'||k==='shield';
  line(c,ink,hammer?6:4.1,tail,b);line(c,hammer?'#b37437':'#a37d4c',hammer?2.4:1.4,tail,b);
  line(c,'#fff2b1',.65,[tail[0],tail[1]-1],[b[0],b[1]-1]);
  disc(c,...tail,2.7,gold);
  section(c,a,b,d=>{
    c.translate(d,0);
    if(hammer){
      if(k==='shield')c.scale(.62,.62);
      metal(c,'#4a3228',[-15,-18],[-10,-22],[13,-22],[17,-17],[17,18],[11,22],[-11,22],[-15,17]);
      poly(c,'#724634',[-11,-20],[12,-20],[7,-15],[-14,-15]);
      for(const side of [-1,1]){
        line(c,gold,2.3,[-13,side*15],[15,side*15]);
        line(c,'#f99e3f',1,[-7,side*18],[10,side*18]);
      }
      plate(c,0,-8,8,16,'#8e3c20');disc(c,0,0,4,'#ff8b2a');disc(c,0,0,1.9,pale);
      if(m?.kind==='hammer'&&t>=m.lock)line(c,'#fffde5',3.6,[-10,21],[11,21]);
    }else{
      braid(c,t,-20,0,k==='wind'?'#fff6e9':red,24,15);
      metal(c,'#b3ccc8',[-22,0],[-15,-4],[1,0],[-15,4]);line(c,'#fff8e0',1.1,[-19,0],[0,0]);
      line(c,gold,2.4,[-21,-3],[-21,3]);line(c,gold,1,[-26,-2],[-26,2]);
    }
  });
}
function projectile(m,t,project){
  const {from,to,start,peak}=m.launch,v=clamp((t-start)/(m.hit-start));
  return project([mix(from[0],to[0],v),mix(from[1],to[1],v),mix(from[2],to[2],v)+sin(v*PI)*peak]);
}
function missiles(c,e,t,project){
  const m=e.plan;if(!m?.launch||e.role==='hook')return;
  const q=projectile(m,t,project);
  const p=projectile(m,t-.037,project);
  if(m.kind==='lob'){
    line(c,'#c64e18ac',6,p,q);disc(c,...q,7.8,'#b53718');disc(c,...q,5,'#ffb025');disc(c,...q,2.5,pale);
  }else{
    line(c,'#fff5c4bd',4,p,q);line(c,'#2b3935',1.9,p,q);
    section(c,p,q,d=>poly(c,ink,[d+5,0],[d-3,-3],[d-3,3]));
  }
}
function edgeTrail(c,g,e,project){
  const r=e.rig,trail=r.trail;
  if(g.fx.reduced||trail.length<2)return;
  const color=g.book?'#ffbd69':'#fafff7',rim=g.book?'#d95021':'#367f83';
  c.save();
  c.lineCap='butt';
  for(let j=1;j<trail.length;j++){
    const a=trail[j-1],b=trail[j],u=clamp(1-(g.time-b.t)/.12);
    const p=project(a.p),q=project(b.p);
    c.globalAlpha=.33*u;poly(c,rim,p,q,project(b.q),project(a.q));
    c.globalAlpha=.86*u;line(c,rim,4*u+.5,p,q);line(c,color,2*u+.4,p,q);
  }
  c.restore();
}
function armor(c,g,e,p,P,col){
  const t=g.time,r=e.rig,k=e.role,forge=k==='forge',wind=k==='wind',boss=e.boss;
  const hip=P(p.pelvis),chest=P(p.chest);
  line(c,ink,boss?8:6,hip,chest);
  if(boss||k==='guard'||k==='shield'){
    section(c,hip,chest,len=>{
      c.rotate(PI/2);
      for(let h=-1;h<=1;h++){
        c.save();c.translate(h*6,-2);c.rotate(-h*.33+clamp(r.lean*.00095,-.19,.19));
        plate(c,0,0,5.8,10+2*h,col);c.restore();
      }
      for(let i=0;i<3;i++)plate(c,0,-len+i*len*.26,10-i,len*.32,col);
      line(c,'#5e3424',4,[-9,0],[9,0]);line(c,gold,1.4,[-9,0],[9,0]);disc(c,0,0,2.7,gold);
    });
  }else plate(c,chest[0],chest[1]-2,7,8,col);
  if(forge&&g.armored){
    const [x,y]=between(chest,hip,.36),exposed=e.core>t;
    disc(c,x,y,8.6,ink);disc(c,x,y,7.1,gold);disc(c,x,y,5.4,exposed?'#fffde8':'#fc681b');
    if(exposed){disc(c,x,y,14+(g.fx.reduced?0:sin(t*12)*3),'#fff4ae70');disc(c,x,y,6,'white')}
    else for(const h of [-1,1])line(c,ink,1.1,[x-6,y+h*2],[x+6,y+h*2]);
  }
  if(wind&&g.flag){
    const x=chest[0]-cos(r.a)*10,y=chest[1];
    disc(c,x,y,6.4,'#ffe38c');disc(c,x,y,4,red);disc(c,x,y,2,'white');
  }
}
function headgear(c,g,e,p,P,col){
  const [x,y]=P(p.head),r=e.rig,k=e.role,boss=e.boss;
  const dx=cos(r.a),dy=sin(r.a),face=dx*5;
  c.save();c.translate(x,y);c.rotate(.009*r.controls[1]*dx);
  disc(c,0,0,11.7,ink);
  if(e.flash>.035)disc(c,0,0,11.7,'#fff3bd66');
  for(const h of [-1,1]){
    const u=face+h*(4.7-Math.abs(dx)),v=1+2*dy;
    line(c,k==='forge'?'#ffcf78':'#fffbe8',1.6,[u+h*2,v-1],[u-h*1.8,v+.8]);
  }
  if(boss){
    metal(c,col,[-14,-4],[-9,-11],[-2,-15],[8,-12],[14,-4]);
    disc(c,0,-15,2.5,gold);line(c,gold,1.2,[0,-14],[face,-4]);
    line(c,'#fff6c4',.75,[-12,-5],[12,-5]);
  }else if(k!=='saber'){
    metal(c,col,[-17,-5],[-3,-16],[16,-5]);line(c,gold,1,[-13,-5],[13,-5]);
  }
  c.restore();
}
function rigOverlay(c,p,P){
  const chains=[...p.arms,...p.legs,[p.pelvis,p.chest,p.head],[p.arms[0][0],p.arms[1][0]],
    [p.legs[0][0],p.legs[1][0]],[p.butt,p.grip,p.tip]];
  for(const chain of chains){
    line(c,'#100e11ba',2.8,...chain.map(P));line(c,'#5df9ed',1.2,...chain.map(P));
    for(const v of chain){disc(c,...P(v),2.35,'#102e32');disc(c,...P(v),1.45,'#fcdf6a')}
  }
}
export function actor(c,g,e,showRig=false){
  const t=g.time,r=e.rig,p=r.pose,s=r.s,k=e.role,m=e.plan;
  const P=v=>[(v[0]-e.x)/s,((v[1]-e.y)*DEPTH-v[2]*HEIGHT)/s];
  const col=k==='coal'||k==='bow'?'#956b34':g.book?'#623b30':'#24404c';
  const hip=P(p.pelvis),chest=P(p.chest),head=P(p.head);
  const side=cos(r.lag)>=0?1:-1,back=cos(r.lag);
  const air=clamp(r.controls[9]/35),u=r.u;
  c.save();c.translate(e.x,e.y*DEPTH);c.scale(s,s);
  if(e.dead){const v=e.fall/e.deathTime;c.globalAlpha=v;c.rotate((1-v)*1.39*side)}
  disc(c,0,0,(29-air*9),'#30160838',6-air*2);
  for(const [, ,foot] of p.legs)if(foot[2]<4)disc(c,...P(foot),8,'#33170e3c',2.8);
  edgeTrail(c,g,e,P);
  c.save();c.translate(...chest);c.scale(back,1);
  if(k==='wind'){
    c.translate(0,49);pennant(c,t,m,g.phase===2,clamp(-r.lean*.046,-12,10)+r.controls[9]*.35);
  }else if(k==='pike'){
    for(let i=0;i<2;i++){
      line(c,ink,2,[-2,7],[-15+i*9,-26]);
      poly(c,i?'#9d4026':'#1a444a',[-15+i*9,-26],[-43+i*4,-28+i*11+4*sin(t*6)],[-12+i*9,-17]);
    }
  }else if(k==='forge')for(const h of [-1,1]){
    const x=-13+h*12,y=-2+h*6;
    disc(c,x,y,13,ink);disc(c,x,y,11.5,u>(h<0?.12:.5)&&r.weight>.5?'#ff981d':'#bd7b39');
    disc(c,x,y,8.4,ink);disc(c,x,y,7,'#57362c');
  }
  if(k==='coal'){
    plate(c,-13,-2,11,21,'#8c643d');
    for(let j=0;j<4;j++)disc(c,-20+5*j,-4+sin(j*3)*2,3,'#fd6c20');
  }
  c.restore();
  if(e.boss||k==='saber'){
    c.save();c.translate(...head);c.scale(back,1);
    braid(c,t,-2,e.boss?-13:-7,k==='forge'?'#d53617':k==='wind'?'#fff':gold,e.boss?54:35,
      k==='wind'&&m?.kind==='rush'?25:clamp(-r.lean*.064,-10,9)+r.controls[9]*.32);
    c.restore();
  }
  const depth=chain=>chain[1][1]+chain[2][1];
  for(const leg of [...p.legs].sort((a,b)=>depth(a)-depth(b))){
    const [h,knee,foot,toe]=leg.map(P);
    line(c,ink,4.8,hip,h,knee,foot,toe);
    if(e.boss||k==='guard'||k==='shield'){band(c,knee,foot,3.6,col);disc(c,...knee,2.7,gold);disc(c,...knee,1.6,ink)}
  }
  const arms=[...p.arms].sort((a,b)=>depth(a)-depth(b));
  function limb(arm){
    const [sh,el,hand]=arm.map(P);
    line(c,ink,4.6,chest,sh,el,hand);
    if(e.boss||k==='guard'||k==='shield'){
      band(c,el,hand,e.boss?3.8:3.1,col);plate(c,sh[0],sh[1]-3,e.boss?7.9:5.8,6,col);
    }else line(c,gold,1.7,between(el,hand,.72),between(el,hand,.78));
  }
  limb(arms[0]);
  if(p.grip[1]<p.chest[1]-5)weapons(c,e,g,p,P);
  armor(c,g,e,p,P,col);headgear(c,g,e,p,P,col);limb(arms[1]);
  if(p.grip[1]>=p.chest[1]-5)weapons(c,e,g,p,P);
  for(const arm of arms)disc(c,...P(arm[2]),3.3,ink);
  if(k==='shield'||k==='guard'){
    const [x,y]=P(p.arms[1][2]),hot=m?.kind==='rush';
    c.save();c.translate(x,y);c.rotate(cos(r.a)*r.controls[1]*.017);
    plate(c,0,-16,11,34,hot?'#c34122':col);disc(c,0,0,6,ink);disc(c,0,0,4,hot?'#fff7c9':gold);c.restore();
  }
  missiles(c,e,t,P);if(showRig)rigOverlay(c,p,P);
  c.restore();
}
