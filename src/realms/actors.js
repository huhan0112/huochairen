import {drawYan} from './yan/draw.js';
import {drawSoldier} from './soldier-costume.js';
import {drawForge} from './forge-costume.js';
import {DEPTH,HEIGHT,clamp,mix} from '../math.js';
const {sin,cos,PI}=Math,ink='#14191b',gold='#edbd6c',pale='#fff1c8',red='#b0321d';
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
function between(p,q,k){return [mix(p[0],q[0],k),mix(p[1],q[1],k)]}
function section(c,a,b,fn){
  const x=b[0]-a[0],y=b[1]-a[1];
  c.save();c.translate(...a);c.rotate(Math.atan2(y,x));fn(Math.hypot(x,y));c.restore();
}
function blade(c,a,b,curve=1){
  section(c,a,b,d=>{
    line(c,ink,4,[-5,0],[4,0]);
    metal(c,'#a5c4c2',[2,-3],[d*.63,-2],[d,-curve*8],[d*.83,0],[d*.53,3],[2,3]);
    line(c,'#fff8da',1.5,[3,2],[d*.6,2],[d*.83,0],[d,-curve*8]);
    line(c,'#ad7231',3,[2,-5],[2,5]);
  });
}
function chain(c,a,b,loft,t,casting){
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const n=casting?Math.max(10,Math.ceil(len/6)):10;let p=a;
  for(let i=1;i<=n;i++){
    const u=i/n,q=between(a,b,u);q[1]+=(loft+sin(t*7+u*5)*1.2)*sin(u*PI);
    line(c,ink,3.3,p,q);line(c,i%2?gold:'#83552f',1.4,p,q);p=q;
  }
  section(c,a,b,d=>{
    c.beginPath();c.arc(d+7,0,7,PI*.73,PI*2.23);c.strokeStyle=ink;c.lineWidth=4;c.stroke();
    c.strokeStyle=gold;c.lineWidth=1;c.stroke();
    poly(c,ink,[d+14,4],[d+8,1],[d+11,6]);
  });
}
function weapons(c,e,g,pose,project,hand){
  const k=e.role,t=g.time,r=e.rig,m=e.plan;
  const a=project(pose.grip),b=project(pose.tip),tail=project(pose.butt),back=project(pose.arms[1][2]);
  if(k==='saber'){
    if(hand===1)blade(c,back,project(pose.offTip),-1);
    else blade(c,a,b);
    return;
  }
  if(k==='bow'){
    const lean=sin(r.a)*6,L=[a[0]+lean-4*cos(r.a),a[1]-31],R=[a[0]-lean-4*cos(r.a),a[1]+30];
    const hinge=[a[0]+4*cos(r.a),a[1]];
    c.beginPath();c.moveTo(...L);c.quadraticCurveTo(hinge[0],a[1],...R);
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
      if(st.launch)tip=between(b,project(st.launch.to),f);
    }
    chain(c,a,tip,mix(16,3,r.weight),t,tip!==b);return;
  }
  if(k==='coal'){
    if(m?.launch||!m&&e.next>t+.35)return;
    disc(c,...a,8,'#772914');disc(c,...a,5,'#f58922');disc(c,...a,2.6,pale);
    poly(c,'#ff9a37',a,[a[0]-6,a[1]-7],[a[0]-2,a[1]-16],[a[0]+4,a[1]-2]);return;
  }
  const hammer=k==='shield';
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
      braid(c,t,-20,0,red,24,15);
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
  if(m.kind==='lob'){
    disc(c,...q,7.8,'#b53718');disc(c,...q,5,'#ffb025');disc(c,...q,2.5,pale);
  }else{
    // The shaft has a physical length independent of distance travelled.
    const from=project(m.launch.from),end=project(m.launch.to);
    const a=Math.atan2(end[1]-from[1],end[0]-from[0]);
    const p=[q[0]-31*cos(a),q[1]-31*sin(a)];
    line(c,'#fff5c4bd',4,p,q);line(c,'#2b3935',1.9,p,q);
    section(c,p,q,d=>poly(c,ink,[d+5,0],[d-3,-3],[d-3,3]));
  }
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
  if(e.role==='wind')return drawYan(c,g,e,showRig);
  const t=g.time,r=e.rig,p=r.pose,s=r.s,k=e.role;
  const P=v=>[(v[0]-e.x)/s,((v[1]-e.y)*DEPTH-v[2]*HEIGHT)/s];
  const side=cos(r.lag)>=0?1:-1;
  c.save();c.translate(e.x,e.y*DEPTH);c.scale(s,s);
  if(e.dead){const v=e.fall/e.deathTime;c.globalAlpha=v;c.rotate((1-v)*1.39*side)}
  if(k==='forge'){
    drawForge(c,g,e,P);if(showRig)rigOverlay(c,p,P);
    c.restore();return;
  }
  drawSoldier(c,g,e,P,hand=>weapons(c,e,g,p,P,hand));
  missiles(c,e,t,P);if(showRig)rigOverlay(c,p,P);
  c.restore();
}
