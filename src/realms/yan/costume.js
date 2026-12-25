import {proj,blend,cos,sin,PI,mix,clamp,DEPTH} from '../../math.js';
import {limb} from '../../swordsman.js';
import {line,oval,poly,glow} from '../../paint.js';
import {duration,overhead} from './score.js';
import {LENGTH} from './pose.js';
const black='#0b181e',ink='#152830',blue='#254954',gold='#cca15b',shine='#ffdfa0';
function edge(c,a,b,w,col){line(c,[a,b],col,w)}
function plate(c,v,color,border=gold,w=.64){
  poly(c,v,color);line(c,[...v,v[0]],border,w);
}
function dot(c,p,r,col){oval(c,...p,r,r,col)}
const along=(p,q,t)=>[mix(p[0],q[0],t),mix(p[1],q[1],t)];
function align(c,a,b,fn){
  c.save();c.translate(...a);c.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));
  fn(Math.hypot(b[0]-a[0],b[1]-a[1]));c.restore();
}
function strip(c,points,width,colors,kind){
  const pts=points.map(proj),n=pts.length;
  const border=(scale,offset=0)=>pts.map(([x,y],i)=>{
    const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)];
    const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;
    const u=i/(n-1),v=kind==='flag'?(.37+sin(u*PI)*.33+u*.31)*(1-.91*u**9):.16+.95*sin((u*.92+.08)*PI)**.77;
    const k=width*scale*v+offset*u*u;
    return [x-dy/d*k,y+dx/d*k];
  });
  function fill(a,b,col){
    c.beginPath();
    for(const list of [a,b.reverse()]){
      c.lineTo(...list[0]);
      for(let j=1;j<list.length-1;j++)c.quadraticCurveTo(...list[j],...along(list[j],list[j+1],.5));
      c.lineTo(...list.at(-1));
    }
    c.closePath();c.fillStyle=col;c.fill();
  }
  fill(border(-1),border(1),colors[0]);
  fill(border(-.84),border(.47),colors[1]);
  fill(border(-.68),border(-.53),colors[2]);
  fill(border(.04),border(.1),colors[2]);
  fill(border(.37,kind==='flag'?7:3),border(.92,kind==='flag'?7:3),colors[0]);
}
function sleeves(c,bones,near,leg=false){
  limb(c,bones,leg?(near?8.8:8.5):(near?7.4:7),near,null,leg);
  const [a,b,d]=bones.map(proj);
  align(c,b,d,len=>{
    if(len<7)return;
    const u=leg?.17:.4,l=len*u,r=len-.9,w=leg?4.7:4;
    const v=[[l-1,0],[l+1,-w],[r,-w*.71],[r+.72,.05],[r,w*.71],[l+1,w]];
    plate(c,v,black,'#fff4d5b0',1.18);plate(c,v,near?blue:ink);
    line(c,[[l+.55,0],[l+2,-w*.61],[r-1,-1.7]],gold,.69);
    line(c,[[l+3,1],[r-2,1.3],[r-1,0]],'#48747a',1.15);
    edge(c,[r-1,-2.8],[r-1,2.8],1.45,gold);
    edge(c,[l+3,-3.5],[l+3,3.5],.79,gold);
  });
  if(leg){
    dot(c,b,4.3,black);dot(c,b,3.23,gold);dot(c,b,2.52,ink);dot(c,b,1.1,'#dab660');
  }else{
    align(c,a,b,len=>{
      const w=5.4,r=Math.min(len*.57,10);
      for(let j=1;j>=0;j--){
        const start=-3+j*4.1;
        const v=[[start-1,0],[start+1,-w],[start+r*.76,-w-1],[start+r+2,-1],[start+r*.82,4.9],[start+1,4]];
        plate(c,v,j?ink:blue,gold,.75);
        line(c,[[start+r*.65,-4],[start+r,-1],[start+r*.79,2]],shine,.54);
      }
      dot(c,[1,0],.92,shine);
    });
  }
}
function cuirass(c,q){
  const a=proj(q.hip),b=proj(q.neck);
  edge(c,a,b,10.1,black);
  align(c,a,b,len=>{
    c.rotate(PI/2);
    c.save();c.translate(0,-2);
    const lean=sin(q.c.chest)*.22+Math.sin(q.t*2*PI/duration*4)*.07;
    for(const h of [-1,0,1]){
      c.save();c.translate(h*5,0);c.rotate(-h*.4+lean);
      plate(c,[[-3.1,0],[3,0],[4.9,9],[2.1,12.6],[-4.6,10.7]],h?ink:blue,gold,.62);
      line(c,[[-3,7.4],[1.7,9.2],[3.55,7.2]],'#88a19a',.69);
      c.restore();
    }c.restore();
    plate(c,[[-6.8,0],[-10.4,-len+2],[-6.5,-len-1],[8,-len],[10.3,-len+4],[6,0]],ink,'#162f37',1.2);
    const rows=4;
    for(let j=0;j<rows;j++){
      const y=-2-(len-4)*j/rows,h=(len-4)/rows+1,w=6.5+j*.94;
      plate(c,[[-w-.8,y-h],[w+.8,y-h],[w,y-.5],[1.9,y+1.3],[-w,y]],j%2?'#1b3642':'#284955','#a38250',.48);
      for(let k=-1;k<=1;k++)edge(c,[k*w*.55,y-h+.8],[k*w*.51,y-.9],.42,'#749695');
    }
    const mid=sin(q.c.chest)*2;
    line(c,[[-9,-len+2],[mid,-len+9.4],[9,-len+2]],gold,1.15);
    dot(c,[mid,-len+8.4],2.6,ink);dot(c,[mid,-len+8.4],1.62,shine);
    edge(c,[-8,0],[7.8,0],4.7,'#552b1f');edge(c,[-8,-1.55],[7.8,-1.55],.9,gold);
    dot(c,[2,0],3.28,gold);dot(c,[2,0],2,black);dot(c,[2,0],.97,shine);
  });
}
function visor(c,q){
  const p=proj(q.head),f=q.c.face,dir=cos(f),tilt=sin(f);
  const neck=proj(q.neck);
  edge(c,p,neck,8,black);
  oval(c,...neck,10.1,4.9,'#70241c',.12*dir);
  oval(c,neck[0],neck[1]-1.6,9.5,3.6,'#b73621',.12*dir);
  c.save();c.translate(...p);c.rotate((q.neck[0]-q.hip[0])*.008);
  dot(c,[0,0],14.4,'#fff5d8ca');dot(c,[0,0],13.45,black);
  c.beginPath();c.arc(0,0,12.55,1.82,4.01);c.strokeStyle='#35515b';c.lineWidth=1.08;c.stroke();
  c.save();c.beginPath();c.arc(0,0,13.3,0,2*PI);c.clip();
  if(tilt>-.72){
    const blink=clamp(Math.abs(q.t-(duration-.55))*22,.09,1);
    for(const h of [-1,1]){
      if(tilt<.46&&h*dir<0)continue;
      const x=dir*8.6-tilt*h*4.15,y=1.2+dir*h*1.56+tilt*3.62;
      oval(c,x,y,3.37,1.19*blink,'#fff9e0',-h*.22+dir*.13);
    }
  }c.restore();
  // Separate brow band, lamellar crown and gilded finial.
  const brim=[[-15.4,-3.7],[-12.7,-6.3],[-11.2,-10.8],[-6.2,-14.1],[-1.7,-15.1],[4,-14.4],[10.4,-11.1],[13.5,-6.6],[15.1,-4.3],[1,-3.15]];
  plate(c,brim,ink,'#fff6de',1.96);plate(c,brim,ink,'#956b32',.88);
  for(const h of [-1,1]){
    const center=dir*3;
    plate(c,[[center,-14.85],[center+h*6,-12],[center+h*10,-6.3],[center+h*3,-5.7]],h>0?'#22444c':'#335765','#c39858',.54);
  }
  line(c,[[-14.9,-4.2],[dir*5,-5.18],[14.7,-4.1]],gold,1.85);
  line(c,[[-12,-4.35],[dir*5,-5.62],[14,-4.28]],shine,.61);
  const emblem=dir*8;
  plate(c,[[emblem,-11.5],[emblem+2.75,-7.4],[emblem,-4.1],[emblem-2.75,-7.6]],gold,'#392e21',.48);
  dot(c,[emblem,-7.4],1.17,'#823921');
  const b=proj(q.helm);const x=b[0]-p[0];
  edge(c,[0,-12.6],[x,-17.8],2.8,'#97662f');dot(c,[x,-16.6],2.27,gold);dot(c,[x-.48,-17.3],.81,shine);
  c.restore();
}
function spear(c,q){
  const butt=proj(q.butt),tip=proj(q.tip),f=proj(q.ferrule);
  edge(c,butt,tip,4.65,'#fff6d4cf');edge(c,butt,tip,3.72,black);
  edge(c,butt,tip,2.38,'#66432f');edge(c,butt,tip,.6,'#e9bb7b');
  align(c,butt,tip,len=>{
    const at=len/LENGTH;
    for(const start of [3,33,43,53,63,73,145,151,155,159]){
      edge(c,[start*at,-1.49],[(start+1.8)*at,1.49],1.13,gold);
    }
    plate(c,[[-6,0],[.9,-2.3],[4,-1.45],[4,1.45],[.9,2.3]],'#664a32',gold,.77);
  });
  strip(c,q.fringe,3.1,['#942c1e','#df5034','#ffbe65'],'tuft');
  align(c,f,tip,len=>{
    const v=[[-1,0],[len*.24,-4.05],[len*.57,-2.44],[len,0],[len*.5,2.17],[len*.21,3.8]];
    plate(c,v,'#80a7ab','#fffbe9',1.6);plate(c,v,'#84acb2',black,.92);
    poly(c,[[len*.12,0],[len*.26,-3.14],[len-.5,0]],'#effff9');
    edge(c,[len*.16,0],[len*.92,0],.75,'#365667');
    edge(c,[0,-2.65],[0,2.65],2.74,gold);edge(c,[2,-2],[2,2],1.27,'#67451c');
  });
}
function shadow(c,q){
  const cast=p=>[p[0]+p[2]*.58,p[1]*DEPTH+p[2]*.18];
  c.save();c.globalAlpha=.104;const col='#1b332d';
  for(const limb of [q.L,q.R,q.left,q.right,[q.hip,q.neck,q.head]])line(c,limb.map(cast),col,7);
  dot(c,cast(q.head),11,col);edge(c,cast(q.butt),cast(q.tip),2,col);c.restore();
  for(const leg of [q.L,q.R]){
    const p=blend(leg[2],leg[3],.55);
    const fade=clamp(1-leg[3][2]/17);
    glow(c,p[0],p[1]*DEPTH+1.1,17,'#342318',.59*fade,.22);
    glow(c,leg[3][0],leg[3][1]*DEPTH+.65,9,'#392f20',.54*fade,.28);
  }
}
function skeleton(c,q){
  for(const limb of [q.L,q.R,q.left,q.right,[q.hip,q.neck,q.head],[q.left[0],q.right[0]],[q.butt,q.tip]]){
    const pts=limb.map(proj);line(c,pts,black,2.4);line(c,pts,'#73ffde',.94);
    for(const p of pts){dot(c,p,2.2,black);dot(c,p,1.54,'#ffdb77')}
  }
}
export function paintYan(c,q,options){
  shadow(c,q);
  const nearLeg=q.L[2][1]>q.R[2][1]?q.L:q.R,farLeg=nearLeg===q.R?q.L:q.R;
  const near=q.left[0][1]>q.right[0][1]?q.left:q.right,far=near===q.right?q.left:q.right;
  // The overhead pass is behind the head. A depth sort on the two
  // palms can flip the entire shaft several times during one sweep.
  const front=q.t<overhead[0]||q.t>=overhead[1];
  if(options.cloth){
    strip(c,q.silk,9.6,['#7a241e','#ab3927','#e5ab5e'],'flag');
    strip(c,q.hair,5.5,['#806f56','#fff5dd','#fffdf6'],'plume');
  }
  sleeves(c,far,false);sleeves(c,farLeg,false,true);sleeves(c,nearLeg,true,true);
  cuirass(c,q);
  if(front)visor(c,q);
  sleeves(c,near,true);
  spear(c,q);
  for(const arm of [q.left,q.right]){
    const p=proj(arm[2]);dot(c,p,4.2,black);
    const wrist=proj(blend(arm[1],arm[2],.88));
    edge(c,wrist,p,3.8,black);
    align(c,p,proj(q.tip),()=>{
      line(c,[[-2,-1.6],[-.8,-2.1],[1.45,-1.8]],'#557475',.83);
    });
  }
  if(!front)visor(c,q);
  if(options.bones)skeleton(c,q);
}
