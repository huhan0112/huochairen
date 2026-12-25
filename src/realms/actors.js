import {DEPTH,clamp} from '../math.js';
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
function pennant(c,t,m,broken){
  const high=m?.finisher&&m.sweep,low=m?.finisher&&!m.sweep;
  const wave=high?0:sin(t*5)*5,tail=broken?21:high?83:68;
  const y=low?37:high?-3:-14+wave;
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
function weapon(c,e,m,t,a,action,release){
  const k=e.role,shaft='#47322b',steel='#accace';
  if(k==='bow'){
    const flex=action*14;
    c.beginPath();c.moveTo(9,-31);c.quadraticCurveTo(38,0,9,31);c.strokeStyle=shaft;c.lineWidth=3;c.stroke();
    line(c,pale,1,[9,-31],[-flex,0],[9,31]);line(c,ink,1.8,[-flex,0],[32,0]);
    poly(c,steel,[39,0],[30,-3],[30,3]);
  }else if(k==='hook'){
    for(let i=0;i<10;i++)disc(c,3+i*3,5*sin(i*.4)+5,2.8,i%2?gold:ink,1.9);
    c.beginPath();c.arc(35,1,8,-1,PI*.73);c.strokeStyle=ink;c.lineWidth=4;c.stroke();
    line(c,gold,1.3,[30,6],[38,6],[43,0]);
  }else if(k==='coal'){
    disc(c,3,0,9,'#8a3516');disc(c,3,-1,6,'#f8761f');disc(c,3,-2,3,pale);
    poly(c,'#ffb936',[0,-3],[2,-16-action*3],[5,-4]);
  }else if(k==='forge'||k==='shield'){
    const h=k==='forge'?53:25,z=k==='forge'?1:.6;
    line(c,ink,6,[-14,0],[h+4,0]);line(c,'#c48a47',1.6,[-14,-1],[h,-1]);
    c.save();c.translate(h,0);c.scale(z,z);
    metal(c,'#4c3530',[-13,-21],[11,-21],[16,-16],[16,16],[11,21],[-13,21],[-16,17],[-16,-17]);
    for(const i of [-1,1])line(c,gold,2,[-14,i*14],[14,i*14]);
    plate(c,0,-8,9,16,'#8e3c20');disc(c,0,0,4,'#ff8b2a');
    if(m?.kind==='hammer'&&t>=m.lock)line(c,'#fffde5',4,[-12,19],[12,19]);
    c.restore();
  }else if(k==='saber'){
    for(const i of [1,-1]){
      c.save();c.rotate(i*.32);metal(c,steel,[0,-3],[28,-3],[44,-10],[32,2],[0,3]);c.restore();
    }
  }else{
    const l=k==='wind'?87:56;
    line(c,ink,3.8,[-35,0],[l,0]);line(c,gold,.86,[-35,-1],[l,-1]);
    braid(c,t,l-8,1,k==='wind'?'#fff5ec':red,20,16);
    metal(c,steel,[l-5,0],[l+3,-4],[l+22,0],[l+2,4]);
    line(c,'#fff',.9,[l+2,-1],[l+18,0]);disc(c,l-6,0,2,gold);
  }
}
export function actor(c,g,e){
  const boss=e.boss,k=e.role,forge=k==='forge',wind=k==='wind',t=g.time;
  const m=e.plan,st=e.strike,dt=st?t-st.at:9;
  const u=m?clamp((t-m.at)/(m.hit-m.at)):0;
  const lunge=m?.distance!=null,release=dt<.35?sin(PI*(dt/.35)**.62):0;
  const bend=e.open>t?1:0,dir=cos(e.a)>0?1:-1;
  const phase=sin(e.anim)*e.pace,stance=forge?32:boss?27:22;
  const lean=4+6*bend+release*9+(lunge?13:0)-u*3;
  const bob=sin(t*3+e.phase)*1.15+Math.abs(phase)*3+bend*8+(lunge?6:0)+release*5;
  const arm=k==='coal'||k==='bow'?'#866235':g.book?'#583934':'#24404c';
  c.save();c.translate(e.x,e.y*DEPTH);
  disc(c,0,0,boss?42:26,'#30160844',boss?8:6);
  c.scale(dir*(boss?1.22:.91),boss?1.22:.91);
  if(e.dead){const v=e.fall/e.deathTime;c.globalAlpha=v;c.rotate((1-v)*1.4)}
  if(e.flash>0)c.rotate(-.085*e.flash/.109);
  c.translate(0,bob);
  if(wind)pennant(c,t,m,g.phase===2);
  if(k==='pike')for(let i=0;i<2;i++){
    line(c,ink,2,[-2,-37],[-16+i*8,-75]);poly(c,i?'#97502d':'#143a43',[-16+i*8,-75],[-39+i*4,-78+i*11],[-14+i*8,-66]);
  }
  if(forge)for(const j of [-1,1]){
    const x=-13+j*11,y=-51+j*5;
    disc(c,x,y,13,ink);disc(c,x,y,11.5,u>(j<0?.12:.5)?'#ff981d':'#bd7b39');disc(c,x,y,8.4,ink);
    disc(c,x,y,7,'#57362c');
  }
  if(k==='coal'){
    plate(c,-12,-47,11,21,'#8c643d');
    for(let j=0;j<4;j++)disc(c,-19+5*j,-47+sin(j*3)*3,3,'#fd6c20');
  }
  for(const j of [-1,1]){
    const foot=[j*(stance+phase*13+release*7),-bob-max(0,j*phase*9)],knee=[foot[0]*.69+5,-17];
    line(c,ink,4.9,[0,-30],knee,foot,[foot[0]+j*5,foot[1]]);
    if(boss){
      line(c,gold,5.6,knee,[foot[0]*.92+knee[0]*.08,foot[1]-4]);
      line(c,arm,3.5,knee,[foot[0]*.92+knee[0]*.08,foot[1]-4]);disc(c,...knee,2.5,gold);
    }
  }
  line(c,ink,6,[0,-29],[lean,-56]);
  if(boss||k==='shield'||k==='guard'){
    for(let i=-1;i<=1;i++)plate(c,i*10,-34,6,11+2*i,arm);
    for(let j=0;j<3;j++)plate(c,lean*.76,-53+j*6,10-j,9,arm);
    plate(c,lean-9,-54,9,8,arm);plate(c,lean+8,-53,8,7,arm);
    line(c,gold,2,[-9,-33],[10,-33]);
  }else plate(c,lean-3,-51,8,8,arm);
  const x=lean+1,y=-65;
  if(boss)braid(c,t,x-2,y-12,forge?'#d53617':'#fff',forge?43:59,wind&&m?.kind==='rush'?29:0);
  disc(c,x,y,12,ink);
  if(e.flash>.035)disc(c,x,y,12,'#fff3bd66');
  for(const j of [0,1])line(c,forge?'#ffc759':'#fffbe8',1.55,[x+1+j*7,y-1+j*2],[x+5+j*6,y+1-j*2]);
  if(boss){
    metal(c,arm,[x-14,y-4],[x-8,y-12],[x,y-16],[x+9,y-12],[x+14,y-4]);
    disc(c,x,y-16,2.6,gold);line(c,gold,1,[x,y-14],[x,y-5]);
  }else if(k!=='saber'){
    metal(c,arm,[x-17,y-5],[x-2,y-16],[x+15,y-5]);line(c,gold,1,[x-13,y-5],[x+8,y-5]);
  }else braid(c,t,x-4,y-6,gold,36);
  let angle=sin(e.a)*.53+sin(t*3)*.038-(forge?.28:0);
  if(m?.kind==='hammer'||(dt<.38&&st?.kind==='hammer'))angle=m?-.38-1.43*Math.min(u*1.75,1):.59-1.09*(dt/.38)**2;
  else if(k==='coal')angle=-1.1*u;
  else if(m?.kind==='sweep')angle-=u*.9;
  else if(lunge)angle=sin(e.a)*.55;
  if((m?.kind==='line'||lunge||st?.kind==='line'&&dt<.26)&&k!=='shield'){
    const target=Math.atan2(sin(e.a)*DEPTH,Math.abs(cos(e.a)));
    angle+=(target-angle)*(lunge||!m?1:.35+.65*u);
  }
  const hand=[lean+17+release*16-u*7,-43-(forge?13*u:0)-(k==='coal'?u*20:0)];
  line(c,ink,4.4,[lean-6,-48],[lean-3,-36],[hand[0]-11,hand[1]]);
  line(c,ink,5,[lean+6,-48],[lean+13,-42],hand);
  if(boss){line(c,gold,5.6,[lean+14,-42],hand);line(c,arm,3.4,[lean+14,-42],hand)}
  c.save();c.translate(...hand);c.rotate(angle);weapon(c,e,m,t,e.a,u,release);c.restore();
  if(k==='shield'||k==='guard'){
    const hot=m?.kind==='rush';
    plate(c,16,-49,11,36,hot?'#cd4320':arm);disc(c,16,-34,6,ink);disc(c,16,-34,4,hot?'#fff1a4':gold);
  }
  if(forge&&g.armored){
    const exposed=e.core>t;disc(c,lean,-43,9,ink);disc(c,lean,-43,7,gold);disc(c,lean,-43,5,exposed?'#fffde8':'#fc681b');
    if(exposed){disc(c,lean,-43,13+sin(t*12)*3,'#fff4ae70');disc(c,lean,-43,6,'white')}
    else line(c,ink,1,[lean-7,-42],[lean+7,-42]);
  }
  if(wind&&g.flag){disc(c,-9,-47,7,'#ffe38c');disc(c,-9,-47,4,red);disc(c,-9,-47,2,'white')}
  c.restore();
}
