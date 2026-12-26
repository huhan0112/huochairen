import {proj,blend,cos,sin,PI,mix,clamp,DEPTH} from '../../math.js';
import {limb} from '../../swordsman.js';
import {line,oval,glow} from '../../paint.js';
import {duration,overhead} from './score.js';
import {HEAD,LENGTH} from './pose.js';
import {pen,mantle,plume,tassel} from './silks.js';

const black='#0c0c11',ink='#10141b',deep='#1b2331',blue='#303c4a',slate='#52606b';
const brass='#986338',gold='#cf994e',shine='#ffe59b',pearl='#fff9e6';
const edge=(c,a,b,w,col)=>line(c,[a,b],col,w);
const dot=(c,p,r,col)=>oval(c,...p,r,r,col);
function align(c,a,b,fn){
  c.save();c.translate(...a);c.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));
  fn(Math.hypot(b[0]-a[0],b[1]-a[1]));c.restore();
}
function metal(c,x,y,w,h,colors){
  const g=c.createLinearGradient(x,y,x+w,y+h);
  colors.forEach((value,i)=>g.addColorStop(i/(colors.length-1),value));
  return g;
}
function boss(c,x,y,r){
  dot(c,[x,y],r+.33,black);dot(c,[x,y],r,gold);dot(c,[x,y],r*.7,brass);
  dot(c,[x-.2*r,y-.26*r],r*.52,shine);
}
// The plain black upper limbs should remain visible between the armour
// pieces. Each vambrace and greave narrows towards a moving wrist or ankle.
function sleeve(c,bones,near,leg=false){
  const dark=near?black:'#1c1a1d';
  const [a,b,d,toe]=bones.map(proj);
  limb(c,bones,leg?3.05:2.9,near,dark,leg,true);
  if(leg){
    edge(c,d,toe,3.1,dark);
    align(c,d,toe,l=>{
      if(l<1)return;
      c.scale(l/11.5,1);
      pen(c)('M -1.2 -1.2 Q 2 -3.8 7 -2 Q 13 -1 13.3 .8 Q 12 2.8 .6 2.4 Q -2 2 -1.2 -1.2Z',dark);
    });
  }else dot(c,a,2.5,dark);
  align(c,b,d,len=>{
    if(len<4)return;
    const p=pen(c),v=leg?.72:.66;
    c.translate(len*(1-v)-1.45,0);c.scale((len*v+1.45)/20,leg?.92:.78);
    const face=metal(c,0,-4,0,4,[ink,near?slate:blue,deep,ink]);
    p('M -2 -1 Q -1 -4 2 -4.25 Q 8 -3 19 -2.3 L 20 2.4 Q 7 2.7 2 4.2 Q -1 3 -2 -1Z',face,black,1.24);
    p('M -1.2 -1 Q -1 -3 2 -4 Q 11 -2.5 19 -2.2 L 19 2 Q 9 2.4 2 3.7 Q 0 3 -1.2 -1Z',null,gold,.68);
    p('M 0 -.8 Q 2 -3.7 5 -1 Q 7 1 4 1.5 Q 2.4 1.3 3.6 .15 M 5 -1 Q 8 1 12 -1 L 10 .5 Q 13 .9 15 -.4 M 8 -.2 Q 6 2.1 4.3 2.2',null,gold,.67);
    p('M 1.2 -2.9 Q 9 -1.9 15 -1.7 M 16 -2 L 16 2',null,shine,.45);
    edge(c,[18,-2.45],[18,2.35],1.1,gold);edge(c,[19.4,-2.3],[19.4,2.24],.54,shine);
    if(leg){
      p('M 1 -3.8 Q -3 -4.9 -5 -.6 Q -3 2.7 .4 3.6 L 2.5 1.7 Q 0 .1 1 -3.8Z',deep,gold,.57);
      p('M -3 -.8 Q -1 -3 .2 -.5 L -1 1Z',shine);
    }
  });
}
// Individual crescent-shaped scales in staggered rows, recessed shadows
// and a short warm highlight. Sizes are specified in armour-local space.
function scales(c,x,y,rows,n,size,step){
  const p=pen(c);
  for(let j=0;j<rows;j++){
    const count=n-(j%2);
    for(let i=0;i<count;i++){
      c.save();c.translate(x+(i-(count-1)*.5)*size,y+j*step);c.scale(size/4,step/3.4);
      p('M -1.94 -.8 L 1.94 -.8 L 1.72 1 Q 1.4 2.12 0 2.76 Q -1.75 2 -1.94 -.8Z',j%2?'#273646':'#344150',ink,.46);
      p('M -1.61 .04 Q -.9 2.06 .04 2.32 L 1.4 1.31',null,i%3?'#ac8955':'#dec08a',.44);
      dot(c,[.1,.2],.33,i%2?gold:shine);c.restore();
    }
  }
}
function wing(c,side,near,turn){
  c.save();c.scale(side*(near?1:.88),near?1:.89);
  c.rotate(.05+turn*.12);
  const p=pen(c);
  for(let i=2;i>=0;i--){
    c.save();c.translate(i*2.83,i*2.8);c.rotate(i*.074);
    const fold=metal(c,1,-5,9,7,[slate,blue,deep,ink]);
    p('M -1 1 Q 1 -4 7.2 -3 Q 12 -2.3 15.1 -5.7 Q 14 1 10 4.8 Q 5.5 6.3 -.9 3Z',fold,black,1.22);
    p('M -.6 .5 Q 3 -3.8 8 -2.4 Q 11.5 -2 14.1 -4.4 Q 10 8 0 3.2',null,gold,.72);
    p('M .4 3 Q 8 7 12.75 -1.3 M 9 -2 Q 12 -2.1 14 -4',null,shine,.42);
    if(i===0){
      p('M 1.7 2.4 Q 6 -2.7 8 .8 Q 8.1 3.3 6.4 2.8 Q 4.7 2.2 6.3 1.1 M 8 1 Q 10.4 1.2 11.4 -.9 M 5 -.6 L 7 -1.78',null,'#ddb872',.61);
      boss(c,1.4,1.8,1.2);
    }else for(let k=0;k<3;k++)edge(c,[4+k*2,3],[4.6+k*2,1.35],.5,'#a99a78');
    c.restore();
  }
  c.restore();
}
function pauldron(c,q,arm,near){
  const neck=proj(q.neck),shoulder=proj(arm[0]);
  // Near/far pairs exchange sides with the turn. The downturned rim
  // rides the shoulder, independent of the drawing angle of the elbow.
  // The projected outer rims retain their side at profile, even
  // while the arms exchange depth underneath them.
  const side=near?-1:1;
  const sideAmount=sin(q.c.chest),sweep=Math.abs(sideAmount);
  c.save();c.translate(neck[0]+side*(4.1+1.5*sweep),mix(neck[1],shoulder[1],.38));
  c.rotate((q.neck[0]-q.hip[0])*.012);
  c.scale(.81+.19*sweep,.91);
  wing(c,side,near,sideAmount);c.restore();
}
function coatTails(c,q){
  const hip=proj(q.hip),t=2*PI*q.t/duration;
  const trail=proj(q.silk[7]),pin=proj(q.silk[0]);
  const flutter=clamp((trail[1]-pin[1])*.31,-6,8);
  // Lift the trailing split when the rear leg extends into a low stance.
  const flow=q.flow??1;
  const extension=clamp(((q.hip[0]-q.R[2][0])*flow-26)/23);
  c.save();c.translate(...hip);c.scale(flow,1);
  for(const s of [1,0]){
    c.save();c.rotate(-.04-s*.115-flutter*.018+.115*sin(4*t+s)+extension*.36);
    c.scale(1.2-s*.25,s?.88:1);
    const p=pen(c);
    p('M 4 0 C -10 -2 -17 8 -28 5 Q -39 1 -47 5 Q -42 5 -40 10 Q -48 9 -54 15 Q -46 13 -42 17 Q -30 25 -21 17 Q -7 18 4 0Z',
      s?ink:deep,black,1.05);
    p('M 3 2 Q -11 17 -21 16 Q -31 22 -41 16 Q -46 12 -52 14 Q -44 11 -39 10 L -43 6 Q -28 4 -25 10Z',s?'#222731':blue,gold,.53);
    p('M -10 8 Q -21 20 -33 14 Q -38 11 -35 9 Q -32 8 -32.5 11 Q -33 12 -35 11 M -32 13 Q -28 9 -25 11 Q -23 13 -27 14 M -45 13 Q -40 12 -38 14',null,'#c09960',.62);
    p('M -4 3 Q -23 14 -36 6 Q -21 10 -16 4Z',ink);
    c.restore();
  }
  c.restore();
}
function skirt(c,q){
  const [x,y]=proj(q.hip),t=2*PI*q.t/duration;
  c.save();c.translate(x,y);
  const p=pen(c);
  c.save();c.rotate(.14+.13*sin(q.c.hip)+.1*sin(4*t));c.scale(1,.9);
  p('M -6 1 L 6 1 Q 7 13 13 21 Q 11 24 7 23 L 5 29 Q 1 28 -4 25 L -10 26 L -13 19 Q -7 11 -6 1Z',deep,black,1.15);
  p('M -11 18 L -9 25 L -4 24 Q 1 27 4.8 27.6 L 7 22 L 11.9 21.5',null,gold,.79);
  p('M -3 3 Q -3 19 -8 22 L -1 19 L 4 27 L 3 10 L 7 22 L 10 21 L 3 6Z',blue);
  p('M -.6 2 Q -1 12 2 20 M 2 5 L 5 15 M 1 20 L 4 22 L 3 25Z',null,gold,.54);
  c.restore();
  const legs=[q.L,q.R].sort((a,b)=>a[2][1]-b[2][1]);
  for(const leg of legs){
    const k=proj(leg[1]),dx=k[0]-x,dy=k[1]-y;
    const side=leg===q.L?1:-1;
    const flare=clamp(Math.atan2(dx,Math.max(3,dy)),-1.35,1.35);
    c.save();c.rotate(-flare*.65-side*.16-.085*sin(4*t+side));
    c.translate(side*3,-1);c.scale(1.04,1+.23*Math.abs(flare));
    const panel='M -4 0 L 4 0 Q 6 11 9 18 Q 1 22 -8 20 Q -5 9 -4 0Z';
    p(panel,metal(c,-7,0,10,20,[ink,blue,deep,ink]),black,1.3);
    c.save();c.clip(new Path2D(panel));scales(c,0,3.2,4,4,3.5,3.45);c.restore();
    p(panel,null,gold,.63);p('M -7.4 18 Q 0 20 8 16.5 M -4 2 Q -6 9 -6.1 15',null,shine,.47);
    c.restore();
  }
  c.restore();
}
function cuirass(c,q){
  const a=proj(q.hip),b=proj(q.neck);
  align(c,a,b,len=>{
    c.rotate(PI/2);c.scale(1,len/31);
    const p=pen(c),f=cos(q.c.chest);
    const shell='M -6.4 0 Q -6.1 -12 -10.6 -23 L -10 -29 Q 0 -32 10 -29 Q 8 -15 6.1 0Z';
    p(shell,metal(c,-9,-30,15,28,[blue,slate,deep,ink]),black,1.4);
    c.save();c.clip(new Path2D(shell));scales(c,0,-21,5,5,3.68,3.58);c.restore();
    p('M -6 0 Q -6 -14 -10 -24 L -4 -19 L 0 -20 L 6 -17 L 10 -25 Q 7 -12 6 0 L 4 -1 Q 6 -6 6 -14 Q 0 -12 -6 -15 L -4 -2Z','#10151e73');
    p('M -8 -25 Q -7 -9 -5 -3 M 8 -24 Q 7 -10 5 -3 M -6 -6 Q 0 -5 6 -6',null,brass,.79);
    c.save();c.translate(f*1.25,0);
    p('M -10 -30 L -2 -29 L 0 -26 L 2 -29 L 10 -30 Q 8 -23 3 -22 L 0 -17 L -3 -22 Q -9 -23 -10 -30Z',ink,gold,.93);
    p('M -8 -28 Q -6 -26 0 -24 Q 6 -26 8 -28 Q 8 -23 2 -22 L 0 -19 L -2 -22 Q -8 -23 -8 -28Z',brass,shine,.54);
    p('M -4 -25 L 0 -27 L 4 -25 L 0 -21Z',gold,black,.55);
    p('M -1.7 -24.5 L 0 -25.8 L 1.8 -24.5 L 0 -22.9Z','#8e3724',shine,.42);
    c.restore();
    p('M -7.6 -4 Q 0 -2.2 7.6 -4 L 7.9 .6 Q 0 3.1 -7.9 .6Z','#4a2720',black,1.28);
    p('M -7.6 -3.4 Q 0 -1.8 7.6 -3.4 M -7.9 .4 Q 0 2.4 7.9 .4',null,gold,.88);
    c.translate(3.1*f,-1);
    p('M -4 0 L -1.8 -2.35 L 1.4 -2.37 L 3.9 0 L 1.3 2.7 L -1.6 2.7Z',brass,shine,.8);
    boss(c,0,0,1.75);
  });
}
function visor(c,q){
  const h=proj(q.head),neck=proj(q.neck),pin=proj(q.helm);
  const f=q.c.face,dir=cos(f),toward=sin(f);
  edge(c,h,neck,4.8,black);
  c.save();c.translate(...neck);
  const gorget=pen(c);
  gorget('M -8 -2.4 Q -2 -.9 6 -3 L 7 -.1 Q -2 4 -8 1Z','#50221e','#241913',.73);
  gorget('M -7 -1 Q -1 1 6 -1.9',null,'#a24b35',.74);c.restore();
  c.save();c.translate(...h);
  const tilt=(q.neck[0]-q.hip[0])*.007;
  c.rotate(tilt);
  const p=pen(c);
  oval(c,0,0,HEAD+.45,HEAD+.48,'#faf2d9');
  oval(c,0,0,HEAD,HEAD+.16,metal(c,-5,-7,10,14,['#202126','#0a0a0d','#08080b']));
  p('M -9.5 -1.6 Q -9 4 -6 6 M 8.8 3 Q 8.2 6 5.5 7.3',null,'#43434a',.56);
  // White, tapered eyes remain readable in the three-quarter stance.
  const blink=clamp(Math.abs(q.t-(duration-.55))*24,.08,1);
  c.save();c.beginPath();c.arc(0,0,HEAD-.32,0,2*PI);c.clip();
  const visibility=clamp((toward+.83)/.32);
  for(const side of [-1,1]){
    const away=side*dir;
    c.save();c.translate(dir*3.28+side*4.18,1.3+toward*2.1+side*dir*.5);
    c.scale(side*(1-.21*Math.max(0,away)),blink);
    c.globalAlpha=visibility*(away>0?clamp(1+toward*1.65):1);
    p('M -2.82 1.1 Q -.8 -.05 2.68 -1.65 Q 1.54 1.5 -2.82 1.1Z','#fff8df');
    p('M -2.3 .9 L 2.2 -1.29 Q .9 .94 -2.3 .9Z','#fffefa');
    c.restore();
  }
  c.restore();
  // Black lacquer, an upturned gold brim, scrolling brass wire and a
  // spear-shaped finial. Draw the plume behind the actual crown pin.
  const dome='M -12 -3 Q -10 -5.4 -9 -8.9 Q -7.5 -12.8 -2.7 -14.2 L -.6 -16.4 L 1.8 -14.4 Q 8 -13 9.8 -7.7 L 11.8 -3.4 Q .2 -2 -12 -3Z';
  p(dome,metal(c,-10,-12,20,3,['#15191d','#434346','#16191e','#07090c','#202126']),black,1.2);
  p('M -10 -5 Q -8 -11 -3 -13.5 Q -10 -7 -7 -4 M 7 -4 Q 8 -9 3 -12',null,brass,.57);
  p('M -12.6 -2.55 Q -6.4 -5.75 1 -5.15 Q 9 -5.2 12 -3.7 L 12.4 -2.45 Q 1 -3 -12 -1.5Z',gold,black,.72);
  p('M -11.6 -2.33 Q .2 -4.89 11.4 -3.4 M -9 -5.3 Q -5.8 -6 -6.8 -7.7 Q -7.2 -9.8 -4.6 -8.4 Q -.9 -5 -3.9 -5.1 Q -5.4 -5.46 -4 -6.76 M 2.6 -5 Q 7.4 -10 7.2 -6 Q 6.6 -5 5.7 -5.9',null,shine,.58);
  p('M -1.9 -13.5 L -.6 -18.4 L .6 -14 L 2 -13.6 L .1 -12Z',gold,black,.57);
  c.restore();
  c.save();c.translate(...pin);
  edge(c,[0,-2],[h[0]-pin[0]+Math.sin(tilt)*14,h[1]-pin[1]-13.8],2.3,black);
  p('M -1.5 -.7 L .1 -7.7 L 1.15 -.8 L .1 1Z',brass,black,.63);
  p('M 0 -6 L .1 -.8 L -.96 -.6Z',shine);
  boss(c,0,0,1.66);oval(c,0,1.6,2.6,.86,black);oval(c,0,1.33,2.06,.58,gold);
  c.restore();
}
function spear(c,q){
  const butt=proj(q.butt),tip=proj(q.tip),socket=proj(q.ferrule);
  edge(c,butt,socket,3.1,'#fff6dfb0');edge(c,butt,socket,2.34,black);
  edge(c,butt,socket,1.3,'#433333');edge(c,[butt[0],butt[1]-.31],[socket[0],socket[1]-.31],.53,'#c2afa0');
  align(c,butt,tip,len=>{
    c.scale(Math.min(1,len/LENGTH*1.4),1);
    const p=pen(c);
    p('M -9 0 L -3 -2.2 L 0 -1.75 L 1 -2.2 L 6 -1 L 5 1.36 L 0 2.26 L -3 2Z',gold,black,.79);
    p('M -8 0 L -2 -1.27 L 2 0Z',shine);
    for(const x of [1,3,6,13,15,61,63])edge(c,[x,-1.28],[x,1.28],.72,gold);
  });
  tassel(c,q);
  align(c,socket,tip,len=>{
    const p=pen(c);
    c.scale(Math.max(.09,len/30),1);
    const steel=metal(c,0,-4,0,8,['#15161c','#969798','#fffcf6','#706d6f','#26232c']);
    p('M -1 -1 L 4 -1.9 L 7 -4.3 Q 15 -2.7 30 0 Q 15 3 6.7 4.2 L 3 1.8 L -1 1Z',steel,black,.94);
    p('M 3 -.4 L 7 -2.77 Q 17 -1.24 28 0 L 8 .1Z','#343039');
    p('M 6 -.6 L 15 0 L 6.9 2.7 L 9 .48 L 4 1Z','#e9e3d3');
    p('M 6.7 -3.8 L 27 -.3 M 7.55 3.54 L 29 0',null,pearl,.55);
    p('M -3 -1.45 L -.2 -2 L 1 -2.9 L 3.2 -1.8 L 4 1.8 L 1 3 L 0 2 L -3 1.55Z',brass,black,.66);
    for(const x of [-2.4,0,2.6])edge(c,[x,-2],[x,2],.78,gold);
    boss(c,.6,0,1.27);
  });
}
function shadow(c,q){
  const cast=p=>[p[0]+p[2]*.5,p[1]*DEPTH+p[2]*.18];
  c.save();c.globalAlpha=.09;const col='#1b332d';
  for(const limb of [q.L,q.R,q.left,q.right,[q.hip,q.neck,q.head]])line(c,limb.map(cast),col,4.6);
  edge(c,cast(q.hip),cast(q.neck),15,col);
  dot(c,cast(q.head),10,col);edge(c,cast(q.butt),cast(q.tip),2,col);c.restore();
  for(const leg of [q.L,q.R]){
    const p=blend(leg[2],leg[3],.55);
    const fade=clamp(1-leg[3][2]/17);
    glow(c,p[0],p[1]*DEPTH+.5,17,'#342318',.59*fade,.22);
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
  const phase=q.overhead??q.t,front=phase<overhead[0]||phase>=overhead[1];
  if(options.cloth){mantle(c,q);plume(c,q)}
  if(q.displayStance)spear(c,q);
  coatTails(c,q);
  sleeve(c,far,false);pauldron(c,q,far,false);
  sleeve(c,farLeg,false,true);sleeve(c,nearLeg,true,true);
  skirt(c,q);cuirass(c,q);
  if(front)visor(c,q);
  sleeve(c,near,true);pauldron(c,q,near,true);
  if(!q.displayStance)spear(c,q);
  for(const arm of [q.left,q.right]){
    const p=proj(arm[2]);dot(c,p,3.13,black);
    const wrist=proj(blend(arm[1],arm[2],.9));
    edge(c,wrist,p,3.18,black);
    align(c,p,proj(q.tip),()=>line(c,[[-1.7,-1],[-.6,-1.73],[1.12,-1.4]],'#615754',.59));
  }
  if(!front)visor(c,q);
  if(options.bones)skeleton(c,q);
}
