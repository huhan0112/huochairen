import alea from 'alea';
import {Renderer} from './render.js';
import {paintFootfalls} from './seal/footfalls.js';
import {DEPTH,TAU,clamp,ease} from './math.js';
import {offscreen,oval,line,poly,glow} from './paint.js';
import {swellProgress,TIDE_EYES} from './tide-trial.js';
const {sin,cos,PI,min,max,hypot}=Math;
// Source-space radius of the cached timber, stone and bronze illustrations.
const PLATE_RADIUS=336;
const stroke=(c,col,w)=>{c.strokeStyle=col;c.lineWidth=w;c.stroke()};
function arc(c,x,y,r,start,end,col,w){
  c.beginPath();c.arc(x,y,r,start,end);stroke(c,col,w);
}
const gold='#e9c27b',ink='#19312e';
function tile(c,x,y,w,h,r){
  const dx=r()*3,dy=r()*4;
  const p=[[x+3,y+dy],[x+w-5,y+1],[x+w,y+4],[x+w-2,y+h-3],[x+w-6,y+h],[x+dx,y+h-1],[x,y+5]];
  poly(c,p,['#c9c4a9','#c0b99a','#cec8b1','#d7ccb0','#c1bfab','#d1c6a9'][Math.floor(r()*6)]);
  line(c,[p[6],p[0],p[1]],'#fff5d5ac',1.55);
  line(c,[p[3],p[4],p[5]],'#30484275',2.25);
  for(let i=0;i<9;i++)oval(c,x+w*r(),y+h*r(),1+4*r(),.42,r()<.5?'#826d5338':'#ffefd545');
}
function planks(c,r){
  // The first ward rests on a timber pontoon held together with bronze pins.
  for(let j=-10;j<10;j++){
    const y=j*37;
    for(let k=-2;k<=1;k++){
      const x=k*317+93*Math.sin(j*1.24),h=36;
      const v=Math.floor(r()*16);
      poly(c,[[x,y+1],[x+313,y],[x+315,y+7],[x+314,y+h-1],[x+4,y+h],[x,y+h-7]],
        'rgb('+(192+v)+','+(152+v)+','+(106+v)+')');
      line(c,[[x+4,y+2],[x+311,y+1]],'#fae7b2ae',1.8);
      line(c,[[x+5,y+h-2],[x+310,y+h-3]],'#7041279c',1.6);
      for(let a=0;a<11;a++){
        const dy=y+4+r()*25,len=46+r()*150,dx=x+r()*(302-len)+6;
        c.beginPath();c.moveTo(dx,dy);c.quadraticCurveTo(dx+len*.6,dy+r()*5-2,dx+len,dy-1);
        stroke(c,a%3?'#69442b47':'#ffedbc67',.6+r()*1.1);
      }
      for(const u of [9,305])for(const v of [8,27])oval(c,x+u,y+v,2.35,2.35,'#59392c');
    }
  }
  for(const sx of [-245,245]){
    line(c,[[sx,-340],[sx,340]],'#4b332994',12);
    line(c,[[sx,-340],[sx,340]],'#cfad73',8);
    for(let v=-280;v<275;v+=6)line(c,[[sx-4,v-2],[sx+4,v+2]],'#5d4931b5',1.8);
  }
}
function waterSeal(c,scale){
  for(const [x,y] of TIDE_EYES){
    c.save();c.scale(1/scale,1/scale);c.translate(x,y);
    for(let k=0;k<7;k++){
      const d=47+16*k;
      arc(c,0,0,d,.2*k,PI*1.55+.2*k,'#185f5960',2);
      arc(c,0,0,d+3,.2*k,PI*1.5+.2*k,'#f9fad79c',1.8);
    }
    c.restore();
  }
}
function bronze(c,r){
  const brass=c.createRadialGradient(-36,-75,12,1,8,344);
  for(const [q,col] of [[0,'#e6d095'],[.49,'#c7aa69'],[.81,'#a58b51'],[1,'#54634b']])brass.addColorStop(q,col);
  c.fillStyle=brass;c.fillRect(-350,-350,700,700);
  for(let i=0;i<1350;i++){
    const a=r()*TAU,d=r()*332;
    arc(c,0,0,d,a,a+.02+r()*.36,i%2?'#6a502621':'#f4db992d',r()*2);
  }
  c.save();
  for(let i=0;i<16;i++){
    c.rotate(PI/8);
    line(c,[[0,176],[-28,210],[0,258],[28,210],[0,176]],'#544c2b99',3.4);
    line(c,[[-27,267],[-27,250],[-14,250],[-14,263],[14,263],[14,250],[27,250],[27,267]],'#3f583f99',3);
    oval(c,0,215,9,13,'#344d3e9e');oval(c,0,212,5,8,'#eac482c7');
  }
  c.restore();
}
function stays(c,index,r){
  // Supports continue out into the water; the inner gold ring remains the
  // exact boundary for collision, even where the old bridge has collapsed.
  for(const x of [-1,1]){
    c.save();c.scale(x,1);
    if(index===0){
      for(const y of [-91,91])line(c,[[274,y+6],[482,y+6]],'#51392e',16);
      for(let i=0;i<5;i++){
        const a=288+i*29,b=-150+r()*36;
        poly(c,[[a,b],[a+26,b+13],[a+26,106+r()*28],[a,130]],i%2?'#a57645':'#c9a977');
        line(c,[[a+6,b+7],[a+3,123]],'#e8c490',2);
      }
    }
    if(index!==1)for(const y of [-164,168]){
      const u=314,v=y-23;
      c.save();c.translate(u,v);c.scale(1,1/DEPTH);
      const size=index===0?58:89;
      for(let i=0;i<6;i++){
        const a=0.52*i,h=-size+3*cos(a*5);
        line(c,[[i*5-14,32],[i*5-14,h]],i%2?'#52473a':'#66523b',7);
      }
      oval(c,0,-size,17,6,'#cfb17d');oval(c,0,-size,11,3.8,'#755935');
      for(let i=0;i<3;i++)line(c,[[-17,9*i-37],[15,9*i-34]],index===2?'#90361b':'#d5af68',5);
      if(index===2){
        line(c,[[0,-size+6],[6,-size-40],[33,-size-78],[50,-size-156]],'#392d1f',9);
        for(let i=0;i<6;i++)oval(c,6+7*i,-size-16-17*i,5,8,i%2?'#b09249':'#7a6041');
        poly(c,[[-13,-29],[-1,-32],[18,27],[10,21],[4,39]],'#a83720');
      }
      c.restore();
    }
    c.restore();
  }
}
function platform(index,art,scale){
  const plate=offscreen(1640,1320),c=plate.getContext('2d');
  c.scale(2,2);c.translate(410,319);c.scale(1,DEPTH);
  const r=alea('tide-floor',index);
  stays(c,index,r);
  oval(c,2,24,356,356,'#173533aa');
  for(let j=22;j>=0;j-=3)oval(c,0,j,351,351,j===0?'#756c51':j%2?'#365a51':'#577067');
  c.save();c.beginPath();c.arc(0,0,343,0,TAU);c.clip();
  if(index===0)planks(c,r);
  if(index===1){
    for(let j=-7;j<7;j++)for(let i=-6;i<=6;i++){
      tile(c,(i+(j%2)*.5)*98,j*58,97,57,r);
    }
    c.fillStyle='#499d9285';c.fillRect(-360,-360,720,720);waterSeal(c,scale);
  }
  if(index===2)bronze(c,r);
  c.globalCompositeOperation='multiply';c.globalAlpha=.31;
  c.drawImage(art.silk,0,0,art.silk.width*.93,art.silk.height*.87,-350,-350,700,700);
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
  const shade=c.createRadialGradient(4,-12,82,0,0,356);
  shade.addColorStop(0,'#fffee730');shade.addColorStop(.65,'#e5d4a40a');
  shade.addColorStop(1,['#6b4a2d85','#1c686776','#98632e8b'][index]);
  c.fillStyle=shade;c.fillRect(-360,-360,720,720);
  for(const radius of (index===2?[90,97,174,279,302,316,333,339]:[293,316,333,339])){
    arc(c,0,0,radius,0,TAU,'#473b265c',radius>270?4.3:2);
    arc(c,0,0,radius-1.5,0,TAU,'#ffebaf9c',1.3);
  }
  c.save();c.rotate(PI/4);
  for(let i=0;i<32;i++){
    c.rotate(TAU/32);
    line(c,[[0,317],[-22,302],[0,282],[22,302],[0,317]],'#463f2b9c',2.6);
    oval(c,0,301,i%4?3:8,i%4?3:8,i%4?gold:'#246c63');
    if(index===2&&i%4===0){
      line(c,[[0,105],[-8,90],[0,49],[8,90],[0,105]],'#7058367e',3.1);
      c.beginPath();c.moveTo(0,113);c.quadraticCurveTo(42,105,45,153);c.quadraticCurveTo(18,116,0,130);stroke(c,'#72563582',3);
    }
  }
  c.restore();
  for(let i=0;i<117;i++){
    const a=r()*TAU,d=242+94*r(),x=d*cos(a),y=d*sin(a);
    if(i%3===0)line(c,[[x,y],[x+r()*9,y+8],[x-2+r()*6,y+16]],'#5144385c',1.6);
    else oval(c,x,y,2+r()*8,1+r()*2,r()<.5?'#89754e65':'#485d4447',a);
  }
  c.restore();arc(c,0,0,PLATE_RADIUS,0,TAU,'#fff0b6dd',2.2);
  return plate;
}
function eye(c,g,e,art){
  const t=g.fx.reduced?0:g.time;
  c.save();c.translate(e.x,e.y*DEPTH);
  if(e.dead)c.globalAlpha=clamp(e.fall/.23);
  oval(c,0,0,34,12,'#152f2f99');oval(c,0,-5,31,11,'#236c69');oval(c,0,-8,28,10,gold);
  oval(c,0,-10,25,8,'#233732');
  c.translate(0,-42+3.4*sin(t*3+e.phase));glow(c,0,0,47,'#88fff5',.83,1.2);
  c.save();c.beginPath();c.arc(0,0,22,0,TAU);c.clip();
  c.drawImage(art.landscape.materials,818,94,505,520,-22,-22,44,44);c.restore();
  arc(c,0,0,26,t*1.6,t*1.6+TAU*.73,'#ebfffb',2.2);
  arc(c,0,0,30,-t*1.7,-t*1.7+TAU*.48,'#177b76',2.5);
  if(e.flash>0)oval(c,0,0,22,22,'#fff5d390');
  c.fillStyle='#132e31';c.fillRect(-25,-44,50,5);c.fillStyle='#66e4cd';c.fillRect(-24,-43,48*e.hp/e.maxHp,3);
  c.restore();
}
// A jointed guardian with an articulated two-handed maul. The head traces
// the same sweep and release as the active hazard, including its handedness.
function keeper(c,g,e){
  const t=g.time,rest=e.finish,spent=e.state==='recover'&&rest;
  const m=e.move||spent,wind=m&&e.state==='wind'?clamp(1-e.timer/m.wind):0;
  const hit=m&&e.state==='rush'?clamp(1-e.timer/m.active):spent?rest.progress:0;
  const tired=spent?1-ease(t-rest.at,.035,Math.max(.12,rest.span*.93)):0;
  const load=spent?tired:m&&e.state==='rush'?1:ease(wind,.03,.85);
  const slam=m?.kind==='quake',sweep=m?.kind==='sweep';
  const walk=min(1,hypot(e.vx,e.vy)/110),phase=e.anim*.92;
  const down=e.dead?1-clamp(e.fall/(e.deathTime||.25)):0;
  const facing=cos(m?m.a:e.a)>=0?1:-1,bob=walk*sin(phase*2)*3+sin(t*2)*1.8;
  const strike=slam?load*(wind>0?ease(wind,.84,1):1):load*hit;
  let angle=-1.04+.12*sin(t*2.4),size=86;
  if(slam)angle+=-1.04*load+2.76*strike;
  if(sweep){
    // Project the actual locked attack arc. A far-side strike shortens the
    // apparent handle, while a parry arrests the swing at the contact angle.
    const a=m.a+(2*hit-1)*m.half*m.side;
    const x=cos(a)*facing,y=sin(a)*DEPTH*.82-.20;
    const target=Math.atan2(y,x);
    angle+=Math.atan2(sin(target-angle),cos(target-angle))*load;
    size+=load*(111*hypot(x,y)-size);
  }
  const lean=7+4*tired+18*strike-9*load;
  c.save();c.translate(e.x,e.y*DEPTH);
  oval(c,0,2,52,11,'#192e3066');c.scale(facing,1);c.rotate(.97*down);
  c.globalAlpha=1-down;
  if(e.state==='born')c.globalAlpha=clamp(1-e.timer/.56);
  const hip=[0,-46+bob+7*strike+4*tired],neck=[lean,-94+bob+3*tired+21*strike];
  const hand=[neck[0]+24-10*load+9*strike,neck[1]+24-18*load+14*strike];
  const axis=[cos(angle),sin(angle)],off=s=>[hand[0]+axis[0]*s,hand[1]+axis[1]*s];
  for(const s of [-1,1]){
    const toe=[s*(24+sin(phase)*15*walk),-max(0,s*cos(phase))*walk*10];
    line(c,[hip,[toe[0]*.7+10,hip[1]*.49-1],toe,[toe[0]+10,toe[1]]],ink,s<0?10:12);
    line(c,[[toe[0]+2,toe[1]-5],toe,[toe[0]+10,toe[1]]],'#896534',5);
  }
  line(c,[hip,neck],ink,21);
  poly(c,[[neck[0]-19,neck[1]],[neck[0]+15,neck[1]+5],[19,hip[1]+17],[-20,hip[1]+13]],'#214842');
  line(c,[[neck[0]-15,neck[1]+1],[11,hip[1]-5],[14,hip[1]+12]],gold,3);
  for(let i=0;i<2;i++){
    const x=neck[0]-5,y=neck[1]+1;
    c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x-29,y+8,x-48,y-19+sin(t*4)*8,x-83-i*14,y+i*14+sin(t*3+i)*9);
    stroke(c,i?'#a82c14':'#cd462a',i?4:7);
  }
  const face=[neck[0]+4,neck[1]-21];
  oval(c,...face,22,23,ink);
  for(const s of [-1,1])oval(c,face[0]+7+s*6,face[1]+3,2.5,5,load>.54?'#ffb344':'#fdedca');
  c.save();c.translate(...face);
  poly(c,[[-30,-1],[-19,-20],[-9,-27],[-6,-34],[7,-34],[10,-26],[20,-20],[29,-1]],'#304b41');
  line(c,[[-29,-1],[-16,-7],[4,-8],[29,-1]],gold,3);
  for(let k=-2;k<=2;k++)line(c,[[k*3,-25],[k*8,-7]],'#a68951',2);
  arc(c,0,-32,6,PI,TAU,'#be8a48',3);c.restore();
  if(sweep&&e.state==='rush'&&!g.fx.reduced){
    for(let i=1;i<=6;i++){
      const a=m.a+(2*max(0,hit-.046*i)-1)*m.half*m.side;
      const end=[hand[0]+cos(a)*facing*111,hand[1]+(sin(a)*DEPTH*.82-.2)*111];
      line(c,[end,off(size)],'rgba(255,218,121,'+(.32-i*.045)+')',10-i);
    }
  }
  const support=off(-18);
  line(c,[[neck[0]-9,neck[1]+7],[-10,hip[1]-14],support],ink,10);
  line(c,[off(-34),off(size)],'#302d24',8);line(c,[off(-34),off(size)],'#9e733c',3);
  line(c,[[neck[0]+8,neck[1]+7],[neck[0]+21,neck[1]+37],hand],ink,11);
  for(const p of [hand,support]){oval(c,...p,7,7,'#835a31');oval(c,...p,4.3,4.3,gold)}
  c.save();c.translate(...off(size));c.rotate(angle);
  const shade=c.createLinearGradient(-19,0,19,0);
  shade.addColorStop(0,'#274038');shade.addColorStop(.43,'#9b9766');shade.addColorStop(.76,'#385748');shade.addColorStop(1,'#1c322e');
  c.fillStyle=shade;c.fillRect(-17,-26,34,52);
  for(const a of [-1,1]){c.fillStyle='#4c3929';c.fillRect(-20,a*22-5,40,10);c.fillStyle=gold;c.fillRect(-20,a*22-2,40,4)}
  arc(c,0,0,10,0,TAU,gold,2.5);line(c,[[-5,0],[0,-5],[5,0],[0,5],[-5,0]],gold,1.6);
  if(wind>.67)glow(c,0,0,39,slam?'#ff6238':'#fff4b9',wind*.69,1);
  c.restore();
  if(e.flash>0)glow(c,0,-73,65,'#fff9dd',.78,1.2);
  c.restore();
}
class FerryPaper{
  constructor(art,g){
    this.land=g.land;this.art=art;
    this.plateScale=g.ring/PLATE_RADIUS;
    this.plate=platform(g.index,art,this.plateScale);
    const r=alea('tidewater');this.wakes=Array.from({length:125},()=>[r()-.5,r()-.5,r(),r()]);
  }
  scatter(){}
  actor(c,g,e){
    if(e.eye)eye(c,g,e,this.art);
    else if(e.boss)keeper(c,g,e);
    else return false;
    return true;
  }
  draw(c,g,w,h){
    const t=g.fx.reduced?0:g.time;
    c.save();
    const bg=this.art.landscape.portal;
    // Parallax the far bank just enough to keep the water painting behind
    // the entire viewport at the farthest reachable points of the platform.
    c.save();c.translate(g.cam.x*.8,g.cam.y*DEPTH*.8);
    const width=w*1.25,height=max(h*1.35,width*.48);
    const [left,top,span]=[[.31,.33,.69],[.34,.10,.61],[.31,0,.69]][g.index];
    c.drawImage(bg,Math.round(bg.width*left),Math.round(bg.height*top),Math.round(bg.width*span),Math.round(bg.height*(1-top)),-width*.5,-height*.54,width,height);
    if(g.index===1){
      c.fillStyle='#377e8054';c.fillRect(-w,-h,w*2,h*2);
    }
    const wash=c.createLinearGradient(0,-h*.59,0,h*.59);
    for(const [v,col] of [[0,'#14363766'],[.38,'#18373026'],[.56,'#20575e96'],[1,'#062b36ed']])wash.addColorStop(v,col);
    c.fillStyle=wash;c.fillRect(-w,-h,w*2,h*2);
    for(const [x,y,a,b] of this.wakes){
      const dx=x*w*1.2+sin(a*31+t)*9,dy=y*h*.61+124;
      line(c,[[dx,dy],[dx+14*b+9,dy+sin(t*1.3+a*11)*1.6]],'rgba(220,255,242,'+(.15+a*.44)+')',.8+b);
    }
    c.restore();
    const scale=this.plateScale;
    c.drawImage(this.plate,-410*scale,-319*scale,820*scale,660*scale);
    for(let i=0;i<8;i++){
      c.save();c.scale(1,DEPTH);
      const a=t*.081+i*TAU/8;
      arc(c,0,0,g.ring-6,a,a+.41,['#fce5ab','#95f6e5','#ffda7e'][g.index],3.7);c.restore();
    }
    paintFootfalls(c,g,()=>{});
    for(const s of g.waves.swells){
      const u=swellProgress(s,g);
      c.save();c.translate(s.e.x,s.e.y*DEPTH);c.scale(1,DEPTH);
      oval(c,0,0,136,136,'#af27192c');arc(c,0,0,136,0,TAU,'#982f1f',2.8);
      arc(c,0,0,136*u,0,TAU,'#ffe3a8',4);c.restore();
    }
    c.restore();
  }
  airPass(c,g,w,h,front){
    if(g.fx.reduced||!front)return;
    const t=g.time;
    c.save();
    for(const [x,y,a,b] of this.wakes){
      const xx=x*w,yy=((y+.5+t*(.13+.21*b))%1-.5)*h-55;
      if(Math.abs(xx)<230&&Math.abs(yy)<220)continue;
      line(c,[[xx,yy],[xx-2,yy+9*b]],'rgba(235,255,248,'+(.08+a*.32)+')',.9);
    }
    c.restore();
  }
}
export class FerryView extends Renderer{
  constructor(c,art,g){super(c,art,g,new FerryPaper(art,g),1)}
  resize(){
    super.resize();
    const s=min(innerWidth/940,innerHeight/798);
    this.zoom=this.goalZoom=s/this.baseScale;
    this.scale=s;this.w=innerWidth/s;this.h=innerHeight/s;
    this.game.cam.halfW=this.w*.5;this.game.cam.halfH=this.h*.5/DEPTH;
  }
}
