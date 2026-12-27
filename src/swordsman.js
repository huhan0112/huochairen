import styleGuide from '../art/portable/style.json' with {type:'json'};
const {arm,leg:legWidth,spine}=styleGuide.stroke;
import {mix,cos,sin,PI,TAU,abs,proj,hypot,atan2,clamp,DEPTH,HEIGHT,HERO_SCALE,blend,sub} from './math.js';
import {INK,DARK,RED,CREAM,line,oval,ink,poly,spear,glow,gleam} from './paint.js';

import {HEAD,HEAD_SCALE} from './proportions.js';
import {drawOutfit} from './outfit.js';
import {bladeLook} from './attire.js';
import {tassel,bead,sun,ring,flower} from './attire-ink.js';
import {travelBody,fieldHat,hatUnder,hatTies} from './travel-draw.js';

function tapered(c,a,b,widthA,widthB,color){
  const dx=b[0]-a[0],dy=b[1]-a[1],r=hypot(dx,dy)||1;
  const x=-dy/r,y=dx/r;
  poly(c,[[a[0]+x*widthA,a[1]+y*widthA],[b[0]+x*widthB,b[1]+y*widthB],
    [b[0]-x*widthB,b[1]-y*widthB],[a[0]-x*widthA,a[1]-y*widthA]],color);
  oval(c,a[0],a[1],widthA,widthA,color);oval(c,b[0],b[1],widthB,widthB,color);
}
export function limb(c,points,thick,near,ghost,leg,boot=false){
  const pts=points.map(proj);
  const col=ghost||(near?'#10171e':'#25343b');
  if(!ghost)line(c,pts,'#fff4d887',thick+1.42);
  tapered(c,pts[0],pts[1],thick*.57,thick*.42,col);
  tapered(c,pts[1],pts[2],thick*.47,thick*.35,col);
  if(leg){
    if(boot)return;
    tapered(c,pts[2],pts[3],thick*.45,thick*.303,col);
    if(!ghost){
      line(c,[proj(blend(points[1],points[2],.64)),proj(blend(points[1],points[2],.72))],
        near?'#3f4a49':'#505b5c',thick*.82);
      line(c,[pts[2],pts[3]],'#0c161b',thick*.56);
    }
  }else if(!ghost) {
    const one=proj(blend(points[1],points[2],.69)),two=proj(blend(points[1],points[2],.83));
    line(c,[one,two],'#aa7135',thick*.83);
    oval(c,...pts[2],3.02,2.87,col);
  }
}
function scarf(c,p,q){
  const pts=(p.stepFlow?.silk||p.silk).map(pt=>[pt[0]-p.x,(pt[1]-p.y)*DEPTH-pt[2]*HEIGHT]);
  const segs=pts.length,continuous=p.look||p.stepFlow;
  const strip=(lo,hi,col,tip=1)=>{
    const side=s=>pts.map(([x,y],i)=>{
      const prev=pts[Math.max(0,i-1)],next=pts[Math.min(segs-1,i+1)];
      const dx=next[0]-prev[0],dy=next[1]-prev[1],length=hypot(dx,dy)||1;
      const t=i/(segs-1);
      const w=(1-.52*t)*(1+.18*cos(p.clock*11-t*12));
      const flare=tip!==1?sin(t*7-p.clock*8)*t*8+t*9:0;
      return [mix(pts[0][0],x,tip)-dy*s*w/length,mix(pts[0][1],y,tip)+dx*s*w/length+flare];
    });
    if(!continuous){poly(c,[...side(lo),...side(hi).reverse()],col);return}
    // Draw continuous silk around the original simulation points. Keep
    // the end joined when the scarf changes direction during a fast roll.
    const low=side(lo),high=side(hi).reverse();
    const run=a=>{
      for(let i=1;i<a.length-1;i++){
        const [x,y]=a[i],n=a[i+1];
        c.quadraticCurveTo(x,y,(x+n[0])*.5,(y+n[1])*.5);
      }
      c.lineTo(...a[a.length-1]);
    };
    const u=low[segs-1],v=low[segs-3];
    c.beginPath();c.moveTo(...low[0]);run(low);
    c.lineTo(u[0]+(u[0]-v[0])*1.36,u[1]+(u[1]-v[1])*1.24);
    c.lineTo(...high[0]);run(high);c.closePath();c.fillStyle=col;c.fill();
  };
  strip(-2.25,2.7,'#972016',.78);
  strip(-5.32,5.32,'#9c2816');
  const [tx,ty]=pts[pts.length-1],[px,py]=pts[pts.length-3];
  if(!continuous)spear(c,tx,ty,tx+(tx-px)*1.47,ty+(ty-py)*1.26,2.32,'#d82815');
  const hp=p.hp/p.maxHP;
  strip(-5.32,2.76,hp<=.2?'#6f2a2b':hp<=.4?'#ad3223':hp<=.6?'#c6301a':'#e33519');
  strip(-5.2,-3.69,hp<=.2?'#d44534':'#ff6441');
  strip(1.33,1.83,hp<=.4?'#d67352':'#ffad56');
}
function face(c,q,ghost,p){
  const f=q.c.face,x=0,y=0;
  c.save();c.translate(...proj(q.head));c.scale(HEAD_SCALE,HEAD_SCALE);
  const r=13.4,rol=q.c.roll||0;
  const cx=cos(f),cy=sin(f),up=cos(rol),side=sin(rol);
  const dx=side*cx,dy=side*cy*DEPTH-up*HEIGHT;
  if(!ghost){
    if(p.outfit?.head?.travel)oval(c,x,y,r+.74,r+.89,'#efe0b7ad');
    else{
      oval(c,x,y,r+1.5,r+1.85,'#fff8dfd5');
      const bx=x-cx*6+dx*13.9,by=y-cy*4+dy*13.9;
      oval(c,bx,by,5.45,5.6,'#141d21');
      const ux=x-cx*4+dx*11.5,uy=y-cy*2.8+dy*11.5;
      line(c,[[ux-3.7,uy+.6],[ux+3.4,uy-1]],'#d78134',2.4);
      spear(c,bx,by,bx-16,by-2.7*sin(p.clock*7)-4,1.4,'#1e2829');
    }
  }
  oval(c,x,y,r,r+.25,ghost||(p.look?'#1b211f':'#0f181e'));
  if(ghost){c.restore();return}
  c.beginPath();c.arc(x,y,r,0,TAU);c.clip();
  c.beginPath();c.arc(x+.7,y+2,r-.5,3.11,5.24);c.strokeStyle='#4a6368';c.lineWidth=1.48;c.stroke();
  c.beginPath();c.arc(x-2,y-1,r-.4,.23,1.31);c.strokeStyle='#070e14';c.lineWidth=1.6;c.stroke();
  if(cy>-.64&&up>.24){
    const blink=clamp(abs((p.clock+1.61)%4.65-2.325)*24,.09,1);
    for(const i of [-1,1]){
      if(cy<.48&&i*cx<0)continue;
      const tx=x+cx*9-i*cy*4.37,ty=y+cy*3.71+i*cx*1.75+1.15;
      oval(c,tx,ty,2.88,1.42*blink,'#fff6c5',-.19*i+.23*cx);
    }
  }
  c.restore();
}
// A single-edged sabre has a fine, continuous back and a broadened belly
// that curls into the point. All layers meet at the exact combat tip.
function sabre(c,w,l,h,b,hot,view){
  const bow=Math.min(b,l*.14),base='#142b41';
  const ridge=(a,b)=>c.bezierCurveTo(l*.42,a,l*.76,b,l,0);
  c.beginPath();c.moveTo(0,-h*.75);
  ridge(-h*.72-bow*.45,-bow*1.9-h*1.53);
  c.bezierCurveTo(l*.85,h*1.29-bow*.59,l*.61,h*.96-bow*.51,0,h*.86);
  c.closePath();c.strokeStyle=base;c.lineJoin='round';c.lineWidth=view?1.15:2.75;c.stroke();
  c.fillStyle=w.steel;c.fill();
  c.beginPath();c.moveTo(0,-h*.75);ridge(-h*.72-bow*.45,-bow*1.9-h*1.53);
  c.bezierCurveTo(l*.77,-bow*1.36-h*.76,l*.43,-bow*.31,0,-h*.18);
  c.fillStyle=w.spine;c.fill();
  c.beginPath();c.moveTo(0,h*.09);ridge(-bow*.36,h*.27-bow*.79);
  c.bezierCurveTo(l*.85,h*1.29-bow*.59,l*.61,h*.96-bow*.51,0,h*.86);
  c.fillStyle=hot?'#ffffff':'#c1dbfa';c.fill();
  c.beginPath();c.moveTo(1,h*.68);ridge(h*.83-bow*.41,h*.96-bow*.73);
  c.strokeStyle='#ffffff';c.lineWidth=view?.68:1.1;c.stroke();
  line(c,[[.5,-h*.76],[l*.08,-h*.87],[l*.13,-h*.25],[.5,h*.63]],'#70654a',view?.51:1.04);
}
// All sword geometry is expressed in local grip space. It is the only layer
// that knows how to draw profiles, so a new weapon never edits the arms.
export function drawSword(c,pose,w,time,ghost=null,hot=false,view=null){
  const blade=pose.blade,project=view?.project||proj,scale=view?.scale||1;
  const guard=project(blade.guard),tip=project(blade.tip);
  const dx=tip[0]-guard[0],dy=tip[1]-guard[1],l=hypot(dx,dy)/scale,a=atan2(dy,dx);
  const h=w.width*(view?(w.attire?.41:.32):.5),g=w.guard*(view?.78:1),grip=w.grip*l/w.length,b=w.curve;
  c.save();c.translate(...guard);c.rotate(a);c.scale(scale,scale);
  if(ghost){line(c,[[-grip,0],[0,0],[l,0]],ghost,h*1.37);c.restore();return}
  const thick=w.profile==='heavy',s=.8*l;
  if(hot){
    line(c,[[0,0],[s,-b],[l,0]],w.edge+'6b',h*4.9);
    glow(c,l,0,22,w.edge,.72);
  }
  if(w.attire===11&&l>23){
    // Two crystal segments orbit a bead on the very same guard-to-tip axis.
    // Keep the true point even when the blade is heavily foreshortened.
    const x=l*.46,half=Math.min(5.3,l*.11);
    const cuts=[[[0,-h],[x-half,-h],[x-half+1,0],[x-half,h],[0,h]],
      [[x+half,-h],[l*.84,-h*.75],[l,0],[l*.84,h*.75],[x+half,h],[x+half-1,0]]];
    for(const f of cuts){
      line(c,[...f,f[0]],'#321e36',view?1.36:2.4);poly(c,f,w.steel);
      const bevel=f.slice(Math.ceil(f.length/2));poly(c,[[f[0][0],0],[f[1][0],0],...bevel],w.spine);
      line(c,[f[0],f[1]],'#fff9ff',.89);
    }
    bead(c,x,0,Math.min(2.14,half*.46),'#c488ef');
  }else if(w.dual)sabre(c,w,l,h,b,hot,view);
  else{
    const body=[[0,-h],[l*.13,-h*(thick?1.35:1)],[s,-h*.7-b],[l,0],[s,h*.75-b],[l*.13,h*1.04],[0,h]];
    line(c,[...body,body[0]],'#0c242b',view?.85:2.5);
    poly(c,body,w.steel);
    poly(c,[[0,.15],[l*.16,-.1],[s,-b],[l,0],[s,h*.78-b],[0,h]],w.spine);
    line(c,[[2,-h*.73],[l*.13,-h*(thick?1.24:.9)],[s,-h*.63-b],[l,0]],'#fffde9',view?.51:1.42);
    line(c,[[4,.1],[s,-b],[l,0]],hot?'#ffffff':w.edge,view?.52:1.18);
  }
  if(thick){
    line(c,[[l*.03,h*.62],[l*.14,h*.71],[l*.76,h*.48],[l*.92,h*.17]],'#d99b49',view?.54:1.28);
    for(let j=0;j<4;j++){
      const x=l*(.08+j*.047),d=Math.min(1.95,l*.018);
      poly(c,[[x,-d],[x+d,0],[x,d],[x-d,0]],'#ffce6a');
    }
  }
  line(c,[[-grip,0],[0,0]],'#162228',5.42);
  line(c,[[-grip,0],[0,0]],w.hilt,3.48);
  for(let j=-grip+2;j<-1;j+=3.7)line(c,[[j-1,-1.76],[j+1,1.76]],w.trim,1.03);
  oval(c,-grip,0,2.7,3.3,w.trim);
  poly(c,[[-3,-g*.88],[3,-g],[.87,-g*.31],[5,0],[.87,g*.31],[3,g],[-3,g*.88],[-1,0]],'#33291e');
  poly(c,[[-2,-g*.85],[1.8,-g*.92],[0,0],[2.2,g*.92],[-2,g*.84],[-3,0]],w.trim);
  oval(c,.5,0,3.55,3.55,w.trim);
  oval(c,.7,0,1.9,1.9,w.color);
  if(view){
    for(const side of [-1,1]){
      const rim=[[-.5,0],[-1.7,side*g*.53],[.85,side*g*.92],[2.7,side*g*.82],[2,side*g*.52]];
      line(c,rim,'#21160f',2.62);line(c,rim,w.trim,1.47);
      oval(c,1.65,side*g*.54,1.12,1.03,'#362719');oval(c,1.65,side*g*.54,.53,.57,w.trim);
    }
    oval(c,.5,0,2.43,2.43,'#322317');oval(c,.5,0,1.75,1.75,w.trim);
    poly(c,[[-.7,0],[.5,-1.17],[1.7,0],[.5,1.17]],w.color);
    oval(c,-grip,0,3,3,'#161512');oval(c,-grip,0,2.25,2.25,w.trim);oval(c,-grip-.3,0,.98,.98,w.hilt);
  }
  if(w.id==='sun'){
    oval(c,0,0,4.1,4.25,'#5b301b');oval(c,0,0,3.4,3.58,'#f8aa49');
    oval(c,-.52,-.84,1.78,1.83,'#ffefad');
    for(const k of [-1,1])line(c,[[1,4*k],[4.3,8*k],[2.9,13.2*k]],'#d29d4b',1.65);
  }else if(w.id==='moon'){
    c.beginPath();c.arc(.95,0,4.7,.91,5.37);c.strokeStyle='#ecfaff';c.lineWidth=1.94;c.stroke();
    oval(c,1.5,0,1.54,1.54,'#79bce5');
  }else if(w.id==='stream'){
    for(const k of [-1,1])spear(c,-1.2,k*3.4,4.5,k*10,1.93,'#53c4aa');
  }
  if(w.attire){
    const s=w.attire;
    for(const sign of [-1,1]){
      const trim=s===6?'#dceaff':s===7?'#dfc0e3':w.trim;
      c.save();c.scale(1,sign);
      const arm=s===7?[[1,2],[2,7],[6,10],[9,10]]:s===8||s===4?
        [[1,1],[3,6],[7,8],[9,12],[5,11],[1,8],[-2,11],[-3,8]]:s===6?
        [[1,0],[2,5],[6,6],[9,10],[4,9],[-1,7],[-3,10]]:s===11?
        [[0,0],[1,6],[6,8],[7,6]]:[[0,0],[0,6],[2,8]];
      line(c,arm,'#231a1a',3.9);line(c,arm,trim,2.26);
      if(s===7)line(c,[[3,8],[1,12],[1,15]],trim,1.42);
      c.restore();
    }
    if(s===10)ring(c,.7,0,3.8,7.3,1.54);
    if(s===12){c.save();c.scale(.61,.61);sun(c,0,0,17.8);c.restore()}
    else if(s===11)flower(c,0,0,4.7);
    else bead(c,0,0,2.1,w.trim);
  }
  const wave=time*2.9;
  const flash=(time%3.73)/.68;
  if(flash<1)gleam(c,mix(4,l,flash),-b*flash-1,10*sin(flash*PI),-.21,w.edge);
  if(hot)gleam(c,l,0,13+6*cos(time*41),.37,w.edge);
  c.restore();
  if(view){
    // The large view resolves the hanging silk knot; it stays vertical as
    // the wrist turns and trails slightly when the blade is lifted.
    const [x,y]=view.raised?project(blade.pommel):[guard[0]-sin(a)*g*scale*.8,guard[1]+cos(a)*g*scale*.8];
    c.save();c.translate(x,y);c.rotate((view.raised?-.28:.07)+.11*sin(wave)+view.sway);
    const len=view.raised?27:19;
    line(c,[[0,0],[.3,len]],'#241720',4.2);
    line(c,[[0,0],[.3,len]],w.tassel,2.2);
    bead(c,0,len*.64,4.8,w.tassel);
    tassel(c,0,len,view.raised?1.39:1.02,w.tassel,.14*sin(wave-1)+view.sway*.66,4.3*sin(wave-1.67));
    c.restore();return;
  }
  const end=proj(blade.pommel),ay=sin(time*5.1);
  const [joint,tail]=blade.knot?.map(proj)||[[end[0]-2,end[1]+6],[end[0]-6-5*sin(wave),end[1]+13+ay*2]];
  line(c,[end,joint,tail],w.tassel,1.57);
  oval(c,...joint,1.75,1.75,w.trim);
  spear(c,joint[0],joint[1],tail[0]*1.37-joint[0]*.37,tail[1]*1.37-joint[1]*.37,2.44,w.tassel);
}
export function heroShadow(c,p){
  const q=p.pose.display||p.pose;
  const cast=pt=>[pt[0]+pt[2]*.51,pt[1]*DEPTH+pt[2]*.29];
  c.save();c.translate(p.x,p.y*DEPTH);c.scale(HERO_SCALE,HERO_SCALE);
  c.globalAlpha=.34;
  glow(c,0,2,39,'#1e403b',.74,.36);
  c.globalAlpha=.115;
  const col='#092f36';
  for(const list of [q.L,q.R,q.left,q.right])line(c,list.map(cast),col,p.outfit?.body?.travel?8.8:4.65);
  line(c,[cast(q.hip),cast(q.head)],col,8.6);
  oval(c,...cast(q.head),p.outfit?.head?.travel?21:HEAD,6.8,col,.23);
  line(c,[cast(q.blade.guard),cast(q.blade.tip)],col,p.weapon.twoHanded?8:4);
  if(q.offBlade)line(c,[cast(q.offBlade.guard),cast(q.offBlade.tip)],col,4);
  c.globalAlpha=.54;
  for(const leg of [q.L,q.R])if(leg[2][2]<13)glow(c,...proj([leg[2][0],leg[2][1],0]),11,'#263b31',.69,.4);
  c.restore();
}
function collar(c,neck){
  const [x,y]=neck;
  oval(c,x,y,10.45,5.1,'#9f2318',-.19);
  oval(c,x-1,y-1.9,10.35,4.3,'#eb3418',.115);
  line(c,[[x-8,y-2],[x-3,y-2.1],[x+5,y-.7]],'#ff6b2b',1.27);
}
function paintTravellingFigure(c,p,ghost){
  const q=p.pose,hat=p.outfit.head,brim=(p.parts?.[0]??p.style??0)<5;
  const behind=hat&&brim&&hatUnder(q);
  c.lineCap=c.lineJoin='round';
  travelBody(c,p,ghost,limb);
  if(!ghost)collar(c,proj(q.neck));
  if(behind)fieldHat(c,p,ghost);
  face(c,q,ghost,p);
  if(hat){
    if(!ghost&&brim)hatTies(c,q);
    if(!behind)fieldHat(c,p,ghost);
  }
}
// Only the figure uses this small ink surface. The blade, its ribbons,
// the scarf and lighting still composite into the main scene.
// Draw once per distinct pose; a stopped frame and its after-images reuse it.
// Owned by the renderer, rebuilt with it after context restoration.
// Bound storage to three resolutions and the ten most recent silhouettes.
export function costumeSurfaces(){return {actor:new Map(),ghosts:[],next:0}}
function surface(d){
  const canvas=document.createElement('canvas');
  canvas.width=256*d;canvas.height=260*d;
  const pen=canvas.getContext('2d',{willReadFrequently:true});
  pen.setTransform(d,0,0,d,128*d,196*d);
  return {canvas,pen};
}
function costume(c,p,ghost,cache,flash){
  let cell;
  if(ghost){
    cell=cache.ghosts.find(v=>v.pose===p.pose);
    if(!cell){
      const i=cache.next;cache.next=(i+1)%10;
      cell=cache.ghosts[i]??=surface(1);
    }
  }else{
    const scale=Math.abs(c.getTransform().a);
    const d=scale<1.5?1.5:scale<2.4?2.5:3.5;
    cell=cache.actor.get(d);
    if(!cell){cell=surface(d);cache.actor.set(d,cell)}
  }
  if(cell.pose!==p.pose||cell.style!==p.style||cell.parts!==p.parts||cell.outfit!==p.outfit||cell.frame!==p.fabric||cell.flash!==flash){
    cell.pen.clearRect(-128,-196,256,260);
    paintTravellingFigure(cell.pen,p,ghost);
    if(flash){
      // Flash the clothed contour without exposing the stick rig underneath.
      const pen=cell.pen;
      pen.save();pen.globalCompositeOperation='source-atop';
      pen.fillStyle=CREAM;pen.globalAlpha=.76;pen.fillRect(-128,-196,256,260);
      pen.restore();
    }
    cell.pose=p.pose;cell.style=p.style;cell.parts=p.parts;cell.outfit=p.outfit;cell.frame=p.fabric;cell.flash=flash;
  }
  c.drawImage(cell.canvas,-128,-196,256,260);
}
export function drawHero(c,p,ghost=null,cache=null){
  if(p.pose.display)p={...p,pose:p.pose.display};
  const q=p.pose;
  c.save();c.translate(p.x,p.y*DEPTH);c.scale(HERO_SCALE,HERO_SCALE);
  if(!ghost&&p.down>0)c.globalAlpha=clamp((p.down-.93)*4.5);
  if(!ghost&&p.wound>0){
    glow(c,0,-56,72,'#ff4824',.64);
  }
  const behind=b=>b.tip[1]<-20&&b.hand[1]<9;
  const bladeBack=behind(q.blade),offBack=q.offBlade&&behind(q.offBlade);
  const flash=!ghost&&p.wound>.109;
  const hot=!ghost&&p.action?.kind==='attack'&&p.action.swung&&p.action.t/p.action.dur<p.action.cut.active[1]+.082;
  const steel=bladeLook(p.weapon,p.parts?.[5]??p.style,p.glamourBlade);
  const sword=b=>drawSword(c,{blade:b},steel,p.clock,ghost,hot&&b===q.edge);
  if(offBack)sword(q.offBlade);
  if(bladeBack)sword(q.blade);
  if(!ghost)scarf(c,p,q);
  const hip=proj(q.hip),neck=proj(q.neck),head=proj(q.head);
  if(p.look){
    if(cache)costume(c,p,ghost,cache,flash);else paintTravellingFigure(c,p,ghost);
  }else{
    const legs=[q.L,q.R].sort((u,v)=>u[2][1]-v[2][1]);
    const rightNear=q.right[0][1]>q.left[0][1];
    const armNear=rightNear?q.right:q.left,armFar=rightNear?q.left:q.right;
    limb(c,armFar,arm[0],false,ghost,false);
    limb(c,legs[0],legWidth[0],false,ghost,true);
    limb(c,legs[1],legWidth[1],true,ghost,true);
    line(c,[hip,neck,head],ghost||INK,spine);
    tapered(c,hip,neck,3.6,4.62,ghost||'#101920');
    if(!ghost){
      const belt=proj(blend(q.hip,q.neck,.16));
      c.save();c.translate(...belt);
      c.rotate(atan2(neck[1]-hip[1],neck[0]-hip[0])+PI/2);
      poly(c,[[-4.6,-1.7],[4.6,-1.4],[4.4,2],[-4.6,1.6]],'#782b22');
      line(c,[[-4.35,-1.5],[4.45,-1.16]],'#e84a21',1.82);
      c.restore();
    }
    limb(c,armNear,arm[1],true,ghost,false);
    if(!ghost)collar(c,neck);
    face(c,q,ghost,p);
    if(!ghost)drawOutfit(c,p,q,proj,p.clock);
  }
  if(!ghost&&(q.c.collar||q.c.clutch)&&!p.weapon.dual&&!p.weapon.twoHanded){
    const hand=proj(q.left[2]);
    if(q.c.collar>.69)line(c,[neck,hand],'#b32e19',5.7);
    oval(c,...hand,3.04,2.96,INK);
  }
  if(q.offBlade&&!offBack)sword(q.offBlade);
  if(!bladeBack)sword(q.blade);
  if(!ghost&&p.action?.kind==='charge'&&p.action.full){
    const [x,y]=proj(q.blade.guard);
    glow(c,x,y,16,'#ffba38',.58);gleam(c,x,y,8,.52,'#fff0b1');
  }
  if(!ghost&&p.action?.kind==='herb'&&p.action.t>.11&&p.action.t<.86){
    const [x,y]=proj(q.left[2]);
    c.save();c.translate(x,y);c.rotate(-.55+(p.action.t>.47?1.25:0));
    oval(c,0,0,4.4,5.6,'#123e36');oval(c,0,0,3.5,4.6,'#69b08a');
    line(c,[[-2,-5],[2,-5]],'#f5ce7d',2.6);
    line(c,[[-2,0],[2,0]],'#fff3c9',1.4);c.restore();
  }
  if(!ghost){
    const hand=proj(q.right[2]);
    if(!p.look||!bladeBack)oval(c,...hand,3.05,3.14,INK);
    const frontLeft=q.offBlade?!offBack:q.c.grip>.8&&!bladeBack;
    if(frontLeft)oval(c,...proj(q.left[2]),3.05,3.14,INK);
    if(flash){
      c.globalAlpha=.76;
      if(p.look&&cache){
        if(!bladeBack)oval(c,...hand,3.05,3.14,CREAM);
        if(frontLeft)oval(c,...proj(q.left[2]),3.05,3.14,CREAM);
      }else{
        for(const group of [q.L,q.R,q.left,q.right,[q.hip,q.neck]])line(c,group.map(proj),CREAM,4.1);
        oval(c,...head,HEAD,HEAD,CREAM);
      }
    }else if(p.immune>.1&&!p.action){
      glow(c,...neck,29,'#ff8e51',.21+.16*cos(p.clock*31));
    }
  }
  c.restore();
}
