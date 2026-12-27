import {proj,blend} from '../../math.js';
import {HEAD} from '../../proportions.js';
import {line,oval,poly} from '../../paint.js';
import {pen} from '../../realms/yan/silks.js';

const ink='#142220',coal='#24302f',jade='#376054',reed='#899767',silk='#f5e8c9',brass='#bb8842';
const edge=(c,a,b,w,col)=>line(c,[a,b],col,w);
const dot=(c,p,r,col)=>oval(c,...p,r,r,col);
function along(c,a,b,draw){
  const x=b[0]-a[0],y=b[1]-a[1],l=Math.hypot(x,y);
  if(l<.05)return;
  c.save();c.translate(...a);c.rotate(Math.atan2(y,x));draw(l);c.restore();
}
function limb(c,bones,leg,rank,near){
  const [a,b,d,toe]=bones.map(proj);
  line(c,[a,b,d],ink,leg?6.7:5.4);
  along(c,a,b,l=>{
    c.scale(l/31,leg?1:.71);
    const p=pen(c);
    if(leg){
      p('M -3 -5 Q 6 -9 21 -7 L 24 -8 Q 32 -6 34 -1 Q 35 7 27 7 L 26 6 Q 13 9 -2 6 Z',near?'#364341':'#25312f',ink,1.15);
      p('M 3 -4 L 27 -5 L 18 -2 L 24 -2 L 12 2 Z','#495450');
      p('M 24 5 L 29 0 L 27 4 L 31 2',null,'#152122',.8);
    }else{
      p('M -2 -6 Q 9 -10 19 -7 L 24 -8 Q 29 -8 32 -4 L 34 3 Q 30 8 25 7 Q 21 10 14 8 L -1 6 Z',near?silk:'#d3ccb4',ink,1.4);
      p('M 4 4 L 17 -1 L 12 5 L 22 2 L 25 6 L 18 7 Z','#b9ad8d');
      p('M 21 -6 L 26 -3 L 25 -6 M 26 6 Q 27 2 31 1',null,'#88795c',.84);
    }
  });
  along(c,b,d,l=>{
    const p=pen(c);c.scale(l/28,1);
    if(leg){
      p('M 1 -4 L 8 -5 L 25 -3 L 26 3 L 6 5 L 1 4 Z',near?'#e9debf':'#cdc5ac',ink,.95);
      for(const k of [6,13,20]){
        edge(c,[k,-3.6],[k+6,3.1],1.05,'#3e5947');
        edge(c,[k,3.6],[k+6,-3.1],1.05,'#536d53');
      }
      edge(c,[2,-4],[2,4],2.25,'#afa98c');
    }else{
      p('M -1 -4 L 7 -4 L 26 -2.6 L 27 2.6 L 4 4 L 0 3 Z',coal,ink,.88);
      if(rank>=3){
        p('M -5 -10 L 5 -6 L 9 -6.6 L 23 -3 L 23 3 L 6 5 L 1 4 Z',jade,ink,.85);
        p('M -2 -6 L 6 -4 L 22 -2.5 M 5 -5 L 7 4 M 20 -3 L 21 3',null,'#c7ac6e',1);
        p('M 6 -1 L 15 -2 L 10 0 L 17 1 L 11 1 Z','#c0c48a');
      }
      for(const k of [23,25])edge(c,[k,-2.65],[k,2.65],1.45,silk);
    }
  });
  if(leg){
    edge(c,d,toe,5.4,ink);
    along(c,d,toe,l=>{
      c.scale(l/10,1);pen(c)('M -2 -3 Q 4 -4 7 -2 L 12 -1 Q 14 2 11 2 L -2 2 Z',coal,ink,.85);
      edge(c,[-1,1.6],[11,1.6],.9,'#b4a17c');
    });
  }else dot(c,d,3.3,ink);
}
function blade(c,q){
  const [tip,guard,pommel,hand]=[q.tip,q.guard,q.pommel,q.hand].map(proj);
  along(c,guard,tip,l=>{
    const blade=[[0,-1.75],[l*.88,-1.15],[l,0],[l*.88,1.15],[0,1.75]];
    line(c,[...blade,blade[0]],ink,1.4);poly(c,blade,'#fffefa');
    poly(c,[[0,.05],[l,0],[l*.88,1.15],[0,1.75]],'#80a39b');
    edge(c,[0,0],[l*.9,0],.45,'#71613a');
    oval(c,0,0,2.3,6.7,ink);oval(c,.13,-.15,1.6,5.9,'#e1b762');
    edge(c,[.2,-4],[.2,3],.8,'#956430');
  });
  edge(c,pommel,guard,4.6,ink);edge(c,pommel,guard,2.96,'#64502d');
  for(let j=1;j<7;j++)dot(c,proj(blend(q.pommel,q.guard,j/7)),1.35,j%2?brass:coal);
  dot(c,pommel,2.9,ink);dot(c,pommel,2,brass);dot(c,hand,3.68,ink);
  const d=Math.cos(q.angle),b=-d*(1.2+q.flow*8)+Math.sin(q.clock*8)*1.4;
  c.save();c.translate(...pommel);c.rotate(-b*.07);
  const p=pen(c);
  p('M 0 1 L 0 9 M 0 6 C -6 1 -6 10 0 6 C 6 0 5 10 0 6',null,'#a5361c',.97);
  p('M 0 8 Q -6 11 -7 18 Q -2 15 0 8 M 0 8 Q 5 12 2 21 Q -2 15 0 8 M 1 8 Q 8 10 9 16 Q 3 14 1 8','#8aab51','#34492b',.61);
  c.restore();
}
function body(c,q,sign,rank){
  const [hip,neck]=[q.hip,q.neck].map(proj);
  const t=q.clock,wind=q.flow,wave=Math.sin(t*5)*1.1;
  c.save();c.translate(...hip);c.scale(sign,1);
  const hem=pen(c,(x,y)=>[x-(wind*13+wave)*Math.max(0,y/26),y-wind*5*(1-x/35)]);
  hem('M -8 -4 Q -15 9 -29 17 Q -21 16 -18 24 L -5 20 L -7 26 Q 4 25 17 19 Q 11 12 8 -3 Z','#234539',ink,1.25);
  hem('M -8 -3 Q -11 12 -26 17 Q -13 15 -7 20 L -1 22 Q 5 20 9 15 L 4 -3 Z','#527967');
  hem('M 0 -2 Q 1 12 -6 24 Q 7 24 16 19 L 6 -3 Z',silk,ink,.65);
  hem('M 4 1 Q 6 14 14 18 L 1 20 Z','#497764');
  hem('M -6 0 L -12 14 L -7 12 L -4 17 L -1 4','#395849');
  c.restore();
  along(c,hip,neck,l=>{
    c.scale(l/32,sign);
    const p=pen(c);
    p('M -2 -8 L 13 -9 Q 26 -15 32 -6 L 34 2 Q 30 13 24 11 L 6 8 L -2 9 Z',jade,ink,1.5);
    p('M 31 -7 Q 20 -4 15 5 L 18 6 L 32 -3 Z','#c6c6a4');
    p('M 30 7 Q 16 3 6 -7 L 10 -7 Q 22 2 32 4 Z',silk);
    p('M 7 -8 L 21 -9 L 13 -6 L 15 -4 M 7 6 L 15 3 L 19 8 Z','#223f35');
    p('M -1 -10 L 5 -10 L 6 9 L 0 10 Z',ink,ink);
    edge(c,[3,-9],[3,9],1.55,'#b7a065');dot(c,[3,3],2.5,brass);dot(c,[3,3],1.5,'#465c42');
  });
  if(rank<2)return;
  c.save();c.translate(...neck);c.scale(sign,1);
  const p=pen(c,(x,y)=>[x-wind*y*.31,y-(wind*4+wave)*Math.max(0,-x/35)]);
  p('M 6 2 Q -8 -5 -18 7 L -31 18 L -26 17 L -28 22 L -20 19 L -20 22 L -12 18 L -6 20 L 0 16 L 12 15 L 10 12 L 15 11 L 9 5 Z','#213c33',ink,1.05);
  p('M 7 3 Q -8 -5 -18 8 L -28 17 L -18 14 L -20 18 L -12 15 L -7 17 L 1 12 L 11 13 Z','#527055');
  for(let j=-8;j<=4;j++){
    const x=j*3.3,y=12-j*.65+Math.sin(j*13.7)*1.4;
    p(`M ${j*.74} 2 Q ${x*.74} ${y-5} ${x} ${y}`,null,j%2?'#9eaa76':'#2b4838',.78);
  }
  p('M -18 9 Q -6 -3 7 2 L 12 9 M -6 4 Q 0 12 9 11',null,'#d4bc78',.89);
  dot(c,[5,8],2,brass);c.restore();
}
function head(c,q,sign,rank){
  const t=q.clock,yaw=Math.sin(q.angle),w=q.flow;
  c.save();c.translate(...proj(q.head));c.scale(sign,1);
  const p=pen(c);
  const top=rank===4?-18:-11;
  for(let j=0;j<2;j++){
    const ribbon=pen(c,(x,y)=>[x-4*w,y+top+(j*5+Math.sin(-x*.16-t*6+j)*3.2+3-w*8)*Math.min(1,-x/27)]);
    ribbon('M -5 -1 C -21 -4 -30 9 -45 3 Q -53 0 -60 9 Q -57 1 -43 6 C -22 13 -22 0 -5 2 Z',j?'#94ae75':'#658e72','#294738',.7);
  }
  oval(c,-4,top-3,5.1,4.25,ink,-.3);
  edge(c,[-7,top+1],[-1,top-.3],2.8,reed);
  oval(c,0,0,HEAD,HEAD+.3,'#10191a');
  p('M -9 -3 Q -8 -8 -3 -9',null,'#61756c',.7);
  if(yaw>-.64){
    const cx=6.1*(1-Math.max(0,yaw)),cy=1.1+yaw*2.1+q.nod*.31;
    for(const i of (yaw>.45?[-1,1]:[1])){
      c.save();c.translate(cx+(yaw>.45?i*3.8:0),cy);c.scale(i,1);
      pen(c)('M -3 -1.45 Q 0 -.8 3 .94 Q -1 2.49 -3 -1.45 Z','#fff5ce');c.restore();
    }
  }
  if(rank===4){
    c.rotate(.13+q.nod*.021);c.translate(0,-1.4+yaw*1.25);
    p('M -25 -2 L -4 -16 Q 6 -14 25 0 Q 15 1 4 0 L 1 -3 L -3 0 Q -16 1 -25 -2 Z','#745a37',ink,1.16);
    p('M -23 -2 L -4 -15 L 18 -3 L 6 -2 L 2 -5 L -3 -2 Z','#b69c68');
    for(let j=-5;j<=5;j++)edge(c,[-3,-14],[j*4.1,-2.6-(j===0?2:0)],.68,j%2?'#5c4528':'#dfcc94');
    p('M -19 -5 Q -2 -4 15 -6 M -13 -9 L 8 -9 M -23 -2 L -5 -1 L -1 -4 M 5 -1 L 23 0',null,'#e2ce9c',.78);
    p('M -24 -1 Q -10 1 -4 0 M 5 0 L 24 1',null,'#322b1f',1);
  }
  c.restore();
}
function joints(c,q){
  for(const pts of [q.L,q.R,q.left,q.right,[q.hip,q.neck,q.head]]){
    line(c,pts.map(proj),'#c64121',1.23);
    for(const v of pts){const p=proj(v);dot(c,p,1.94,ink);dot(c,p,1.28,'#ffcb63')}
  }
}
export function paintBamboo(c,q,{rank=4,bones=false,silhouette=false}={}){
  const sign=Math.cos(q.angle)<0?-1:1,near=q.right[0][1]>=q.left[0][1];
  c.save();c.lineJoin=c.lineCap='round';
  if(silhouette)c.filter='brightness(0)';
  const farArm=near?q.left:q.right,nearArm=near?q.right:q.left;
  const legs=q.L[2][1]>q.R[2][1]?[q.R,q.L]:[q.L,q.R];
  limb(c,legs[0],true,rank,false);limb(c,legs[1],true,rank,true);
  limb(c,farArm,false,rank,false);if(!near)blade(c,q);
  edge(c,proj(q.neck),proj(q.head),7,ink);
  body(c,q,sign,rank);
  limb(c,nearArm,false,rank,true);if(near)blade(c,q);
  head(c,q,sign,rank);
  c.restore();
  if(bones)joints(c,q);
}
