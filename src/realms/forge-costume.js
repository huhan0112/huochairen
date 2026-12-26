import {clamp,mix,DEPTH,HEIGHT} from '../math.js';
import {line,oval,glow} from '../paint.js';
import {pen} from './yan/silks.js';
import {forgeBody} from './forge-body.js';

// All pieces are attached to the same solved bones used by the manual.
// In particular the hammer is one rigid shaft passing through both palms.
const ink='#100f12',iron='#262126',shade='#342328',bronze='#99532a',
  gold='#d4974f',light='#ffe4a2',red='#8d201c',fire='#ff7a18';
const {cos,sin,atan2,hypot,abs,PI}=Math;
const edge=(c,a,b,color,w)=>line(c,[a,b],color,w);
const dot=(c,x,y,r,color)=>oval(c,x,y,r,r,color);
function sheen(c,x,y,X,Y,...colors){
  const g=c.createLinearGradient(x,y,X,Y);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
}
function stud(c,x,y,r){
  dot(c,x,y,r+.23,ink);dot(c,x,y,r,gold);dot(c,x-.19*r,y-.2*r,r*.53,light);
}
function along(c,a,b,draw){
  const x=b[0]-a[0],y=b[1]-a[1];
  c.save();c.translate(...a);c.rotate(atan2(y,x));draw(hypot(x,y));c.restore();
}
function greave(c,a,b,near,leg){
  along(c,a,b,d=>{
    if(d<2)return;
    c.translate(d*.18,0);c.scale(d*.82/20,leg?.88:1);
    const p=pen(c),steel=sheen(c,0,-4,0,4,iron,near?'#816455':'#504443',iron,ink);
    p('M -2 -4 L 2 -5 L 19 -2.6 L 20 2.7 L 2 5 L -2 4 Z',steel,ink,1.1);
    p('M 1 -4 L 18 -2 L 18 2 L 1 4 Z',null,gold,.6);
    p('M 4 -2.5 L 16 -.7 L 17 0 L 5 .7 Z',near?'#bd481c':bronze,bronze,.38);
    p('M 5 -1.8 L 14 -.6 M 2 2.6 L 5 1.5 L 10 1.4',null,near?light:gold,.48);
    for(const x of [0,17.4]){
      const w=x?3:5;
      edge(c,[x,-w],[x,w],ink,3.45);edge(c,[x,-w],[x,w],bronze,2.4);
      edge(c,[x-.6,-w],[x-.6,w],gold,.76);stud(c,x,-1,.8);
    }
    if(!leg)for(let x=4;x<=12;x+=4)edge(c,[x,-3],[x+1.5,2.7],gold,.45);
  });
}
function limb(c,pts,near,leg){
  const [a,b,d,toe]=pts,col=near?ink:'#241c20';
  line(c,[a,b,d],col,leg?3.35:3.04);greave(c,b,d,near,leg);
  if(leg)along(c,d,toe,len=>{
    c.scale(Math.max(.26,len/10),1);
    pen(c)('M -2 .7 L -1.5 -2.4 L 2 -2.7 Q 5 -.5 9 -.7 Q 12 0 10 1.5 L -1 1.7 Z',ink);
    edge(c,[.5,1.2],[9,1.1],bronze,.48);
  });
}
function ring(c,x,y,angle,lit){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(.76,1);
  const metal=sheen(c,-10,-12,7,11,'#562913',light,'#b96a2a','#603318',gold);
  if(lit)glow(c,0,0,21,fire,.66);
  for(const [off,r,w,col] of [[-2,10,5.3,ink],[-2,10,4,bronze],[0,10,5.3,ink],
    [0,10,4.3,lit?fire:metal],[0,12,.47,light],[0,8,.75,lit?'#fff7a5':gold]]){
    c.beginPath();c.arc(off,0,r,0,PI*2);c.lineWidth=w;c.strokeStyle=col;c.stroke();
  }
  for(let j=0;j<12;j++){
    c.rotate(PI/6);edge(c,[9,-.8],[11,.1],lit?light:'#764223',.6);
  }
  c.restore();
}
function crest(c,head,q,t){
  c.save();c.translate(head[0],head[1]-forgeBody.head-2);
  const dir=q.flow;
  // Keep the tuft visible through a turn without mirroring an entire pose.
  const at=(x,y)=>{
    const u=x/69;
    return [-dir*x+sin(4*t-3*u)*u*3,y-u*mix(q.red,q.tail,u)+u*sin(t*6-u*8)*3.8];
  };
  const p=pen(c,at);
  p('M 0 0 Q 2 -20 18 -14 Q 30 -8 39 -18 Q 49 -27 58 -19 Q 65 -15 70 -18 Q 65 -12 55 -16 Q 48 -19 39 -11 Q 31 -3 17 -6 Q 7 -8 0 0 Z',red,ink,.83);
  p('M 0 0 Q 6 -14 18 -11 Q 33 -6 43 -18 Q 51 -24 61 -16 Q 46 -22 39 -12 Q 30 -3 14 -8 Q 8 -10 0 0 Z','#cb3421');
  p('M 2 -2 Q 9 -10 23 -6 Q 30 -4 38 -10 M 6 -10 Q 14 -17 24 -11 M 39 -13 Q 49 -23 58 -18 Q 69 -11 75 -17',null,'#4e161c',.84);
  p('M 5 -8 Q 11 -14 18 -12 M 34 -12 Q 49 -26 57 -21',null,'#ff8c45',.51);
  stud(c,0,0,1.85);c.restore();
}
function visor(c,head,r,flash){
  c.save();c.translate(...head);c.rotate(.009*r.controls[1]*cos(r.a));
  const d=forgeBody.head,p=pen(c),look=cos(r.a);
  dot(c,0,0,d,ink);
  if(flash>.035)dot(c,0,0,d,'#fff0c064');
  for(const side of [-1,1]){
    const x=4.3*look+side*(3.5-abs(look)*1.1),y=1.7+sin(r.a)*1.6;
    edge(c,[x+side*1.45,y-.83],[x-side*1.25,y+.72],'#ffdf87',1.26);
  }
  p('M -8.9 -4 Q -5 -9.7 0 -9 Q 7 -9 8.9 -4 L 9 -1.8 Q 0 -3.9 -9 -1.8 Z',iron,ink,.91);
  p('M -8.7 -5 Q 0 -7.9 8.7 -5 L 9.1 -2 Q 0 -4 -9.1 -2 Z',sheen(c,-9,0,9,0,bronze,light,bronze,gold,'#75421f'),gold,.56);
  for(let x=-7;x<=6;x+=3.5){
    c.save();c.translate(x,-4+.016*x*x);p('M 0 0 L 0 -1 L 2 -1 L 2 .65 L 1 .65',null,shade,.53);c.restore();
  }
  c.restore();
}
function skirt(c,hip,q,t){
  c.save();c.translate(...hip);
  const p=pen(c);
  c.save();c.scale(q.flow,1);c.rotate(q.skirt);
  p('M 2 0 Q -11 21 -31 29 L -20 27 L -23 31 L -12 26 L -11 32 Q -3 25 4 11 Z',red,ink,.8);
  p('M -9 16 Q -10 22 -18 24 Q -15 21 -16 20 Q -12 21 -9 16 M -6 19 L -10 25 L -9 21 Z',gold);
  c.rotate(.05*sin(6*t));p('M -4 1 Q -15 3 -28 -2 Q -38 -6 -46 1 Q -37 -3 -28 1 Q -11 7 -5 4 Z',red,bronze,.48);
  c.restore();
  for(const side of [-1,1]){
    c.save();c.scale(side,1);c.rotate(-.17+side*q.skirt*q.flow*.64);
    for(let j=2;j>=0;j--){
      c.save();c.translate(j*2,j*4);
      p('M 1 0 L 10 0 L 17 9 L 12 10 L 5 12 Z',sheen(c,0,0,12,10,ink,'#56453a',iron),ink,.94);
      p('M 4 10 L 12 8.5 L 15 8 M 7 2 L 11 8 M 10 2 L 14 7',null,gold,.51);
      stud(c,8,6,.61);c.restore();
    }
    c.restore();
  }
  c.rotate(q.skirt*q.flow*.51);
  p('M -5 1 L 5 1 L 6 19 L 0 22 L -6 19 Z',iron,ink,1.2);
  p('M -4 1 L 4 1 L 5 18 L 0 20 L -5 18 Z M -3 5 L 0 8 L 3 5 M -3 10 L 0 13 L 3 10',null,gold,.67);
  stud(c,0,16,1.1);c.restore();
}
function torso(c,g,e,hip,chest){
  const exposed=e.core>g.time,armored=g.armored!==false;
  along(c,hip,chest,len=>{
    c.rotate(PI/2);c.scale(1,len/28);
    const p=pen(c);
    p('M -8 0 L -13 -25 L -6 -31 L 6 -31 L 13 -25 L 8 0 Z',iron,ink,1.8);
    for(let i=0;i<5;i++){
      c.save();c.translate(0,-5-i*4.5);c.scale(1+i*.068,1);
      p('M -8 -4 L 0 -2 L 8 -4 L 8 0 L 0 2 L -8 0 Z',sheen(c,-8,0,8,0,ink,'#675349',iron),ink,.75);
      p('M -8 -.7 L 0 1.2 L 8 -.7',null,gold,.5);c.restore();
    }
    p('M -11 -4 Q 0 -1 11 -4 L 10 1 Q 0 4 -10 1 Z',bronze,ink,1.1);
    stud(c,0,0,3.5);dot(c,0,0,2.15,shade);stud(c,0,0,1.29);
    for(const x of [-7,7])stud(c,x,-1,1.1);
    c.translate(5.5*cos(e.rig.a),-19);
    if(armored){
      dot(c,0,0,9.2,ink);dot(c,0,0,8.4,gold);dot(c,0,0,7.5,shade);
      dot(c,0,0,6.3,fire);glow(c,0,0,exposed?15:11,exposed?'#fffcdc':'#ff9422',.9);
      dot(c,0,0,exposed?6.3:4.95,exposed?(e.cold?'#dbfffa':'#ffeaad'):'#ffdf65');
      if(exposed&&!e.cold){
        for(const side of [-1,1]){
          c.save();c.scale(side,1);
          p('M 1.55 -6.7 Q 11 0 1.55 6.7 L 1.55 -6.7 Z',iron,bronze,.82);
          edge(c,[1.7,-5],[1.7,5],light,.84);c.restore();
        }
      }
      if(!exposed){
        c.rotate(-.36);
        for(const x of [-4,0,4]){
          const y=x?5.4:6.5;
          edge(c,[x,-y],[x,y],shade,.72);edge(c,[-y,x],[y,x],shade,.72);
        }
        if(g.cracks)p('M -1 -8 L 2 -3 L -3 1 L 2 5 L 0 8',null,light,1.3);
      }
    }else p('M -7 -4 L -3 2 L 1 -2 L 3 5 L 8 -1 L 4 6 L -2 7 Z',ink,bronze,.74);
  });
}
function shoulder(c,pt,side,heavy){
  c.save();c.translate(...pt);c.scale(side*(heavy?.92:.59),heavy?.85:.6);
  const p=pen(c);
  for(let i=2;i>=0;i--){
    c.save();c.translate(i*2,i*3.7);c.rotate(i*-.1);
    p('M -4 0 Q -2 -11 7 -8 Q 11 -7 16 2 Q 10 5 2 4 Z',
      sheen(c,0,-9,7,4,ink,'#6f6053',iron,ink),ink,1.16);
    p('M -3 0 Q -1 -9 6 -7 Q 10 -7 14 1.8 Q 9 4 2 3 Z',null,gold,.7);
    p('M 1 -5 Q 5 -8 9 -3 M 2 1 Q 8 3 11 1',null,'#d7b984',.53);
    stud(c,1,0,.87);stud(c,10,.3,.71);c.restore();
  }
  c.restore();
}
function hammer(c,tail,tip,locked){
  along(c,tail,tip,len=>{
    const p=pen(c);
    edge(c,[0,0],[len,0],ink,4.5);edge(c,[0,0],[len,0],'#674330',2.9);
    edge(c,[0,-1],[len,-1],'#ffd890',.51);
    for(const x of [1,4,len-27,len-24,len-19]){
      edge(c,[x,-2.3],[x,2.3],bronze,2.83);edge(c,[x-1,-2.3],[x-1,2.3],gold,.64);
    }
    c.translate(len,0);
    const metal=sheen(c,-13,-17,13,15,'#69402c',iron,'#573326',ink);
    p('M -15 -16 L -9 -20 L 10 -20 L 15 -16 L 15 17 L 9 20 L -10 20 L -15 15 Z',metal,ink,1.6);
    p('M -14 -16 L 8 -16 L 14 -19 L -9 -19 Z','#936440',gold,.63);
    p('M 8 -16 L 14 -19 L 14 16 L 8 19 Z','#492a22',gold,.75);
    p('M -13 -14 L 6 -14 L 6 17 L -13 15 Z M -13 -10 L 6 -10 M -13 11 L 6 12',null,gold,.68);
    p('M -11 7 L -7 2 L -9 -3 L -5 -13 M 1 16 L 3 10 L 0 6 L 4 1 L 1 -6 L 5 -11',null,fire,1.15);
    p('M 2 14 L 3 10 L 0 6 L 4 1 M -8 3 L -9 -3',null,light,.55);
    for(const y of [-12,13])for(const x of [-10,3])stud(c,x,y,.86);
    dot(c,-3,0,5.42,ink);dot(c,-3,0,4.71,bronze);dot(c,-3,0,3.69,gold);
    dot(c,-3,0,3.03,'#80432b');stud(c,-3,0,1.81);
    if(locked)edge(c,[-10,19],[10,19],'#fffde5',3.7);
  });
}
export function drawForge(c,g,e,P){
  const r=e.rig,p=r.pose,q=r.trim,t=g.time,hip=P(p.pelvis),chest=P(p.chest),head=P(p.head);
  const order=(a,b)=>a[1][1]+a[2][1]-b[1][1]-b[2][1];
  const legs=[...p.legs].sort(order),arms=[...p.arms].sort(order);
  const side=cos(r.a)>=0?1:-1,twist=cos(r.a+r.controls[3]*PI/180);
  c.save();c.lineJoin=c.lineCap='round';
  c.save();c.globalAlpha*=.09;
  const cast=v=>[(v[0]-e.x+v[2]*.48)/r.s,((v[1]-e.y)*DEPTH+v[2]*.17)/r.s];
  for(const chain of [...legs,...arms,[p.butt,p.tip]])line(c,chain.map(cast),ink,3.6);
  edge(c,cast(p.chest),cast(p.pelvis),ink,17);c.restore();
  for(const leg of legs){
    const foot=P(leg[2]);
    glow(c,foot[0],foot[1]+leg[2][2]*HEIGHT/r.s,10,'#271710',.45*clamp(1-leg[2][2]/10),.24);
  }
  crest(c,head,q,t);
  for(const h of [-1,1]){
    const x=chest[0]-twist*15+h*(12-6*abs(twist)),y=chest[1]-4+q.ring+h*3*twist;
    edge(c,[x+twist*4,y+9],chest,ink,4.3);
    ring(c,x,y,-.32*twist,g.armored!==false&&r.u>(h<0?.12:.5)&&r.weight>.5);
  }
  edge(c,head,chest,ink,4.2);edge(c,hip,chest,ink,8);
  for(const [j,l] of legs.entries())limb(c,l.map(P),!!j,true);
  skirt(c,hip,q,t);
  const shaft=()=>hammer(c,P(p.butt),P(p.tip),e.plan?.kind==='hammer'&&t>=e.plan.lock);
  const behind=p.grip[1]<p.chest[1]-6||e.core>t;
  limb(c,arms[0].map(P),false,false);shoulder(c,P(arms[0][0]),side,false);
  if(behind)shaft();
  torso(c,g,e,hip,chest);
  visor(c,head,r,e.flash);
  limb(c,arms[1].map(P),true,false);
  const near=P(arms[1][0]);
  const slump=g.armored===false?clamp((t-(e.shatteredAt??0))*5):0;
  c.save();c.translate(near[0]-twist*7.1,near[1]-3.6+slump*7);c.rotate(-side*slump*.72);
  shoulder(c,[0,0],-side,true);c.restore();
  if(!behind)shaft();
  if(g.armored&&e.core>t){
    // Light spilling through the hands must stay legible during recovery.
    const x=mix(hip[0],chest[0],19/28)+5.5*cos(r.a);
    const y=mix(hip[1],chest[1],19/28);
    glow(c,x,y,g.fx.reduced?10:12+1.5*sin(t*9),e.cold?'#cdfffa':'#fffad4',e.cold?.78:.36);
  }
  for(const arm of arms){
    if(behind&&arm[2][1]<p.chest[1]&&abs(P(arm[2])[0]-chest[0])<10)continue;
    dot(c,...P(arm[2]),3.05,ink);
  }
  c.restore();
}
