import {sin,cos,frac,clamp,ease,mix,max,min,DEPTH,HERO_SCALE,TAU,PI,abs,proj} from './math.js';
import {FLOATER} from './feedback.js';
import {sprite,spear,line,gleam,glow,oval,poly,offscreen} from './paint.js';

const brush='"Scroll Brush", KaiTi, serif';
function drawNumber(c,label,x,y,size,color,edge,angle,crit,ink){
  c.save();c.translate(x,y);c.rotate(angle);c.transform(1,0,-.095,1,0,0);
  c.font=size+'px '+(ink?.font??brush);c.lineJoin='round';c.lineCap='round';c.textAlign='center';c.textBaseline='middle';
  if(crit){
    const w=c.measureText(label).width*.55;
    spear(c,-w-size*.33,size*.35,w+size*.45,size*.12,size*.105,'#b4431dce');
    spear(c,-w-size*.18,size*.45,w+size*.25,size*.21,size*.04,'#ffbc35');
    gleam(c,w+size*.08,-size*.29,size*.32,.37,'#ffa637');
  }
  c.strokeStyle=edge;c.lineWidth=size*(ink?.outline??.173);c.strokeText(label,0,size*.041);
  c.fillStyle=color;c.fillText(label,0,0);
  c.lineWidth=.034*size;c.strokeStyle=color;c.strokeText(label,0,0);
  c.restore();
}
// Text outlines, brush weight and a crit glint are independent of the
// moving lane. Rasterize a label once at 2x and animate the finished ink.
const numberCache=new Map();
function numberInk(c,b,ink){
  const key=(ink?.font??brush)+b.style.tint+b.label;
  let plate=numberCache.get(key);
  if(!plate){
    const size=b.style.size*2;
    plate=offscreen(size*(b.label.length*.78+1.7),size*1.85);
    const ctx=plate.getContext('2d',{willReadFrequently:true});
    drawNumber(ctx,b.label,plate.width*.5,plate.height*.5,size,b.style.tint,b.style.edge,b.angle,b.crit,ink);
    if(numberCache.size>=128)numberCache.delete(numberCache.keys().next().value);
    numberCache.set(key,plate);
  }
  const s=b.font/(b.style.size*2),w=plate.width*s,h=plate.height*s;
  c.drawImage(plate,b.x-w/2,b.y-h/2,w,h);
}
function inBox(x,y,w,h,occupied){
  return occupied.some(b=>abs(x-b.x)<w+b.w&&abs(y-b.y)<h+b.h);
}
// Reserve the head and chest, then lay the highest-priority impacts first.
// Keep an assigned lane while possible; most movement is the ballistic arc.
export function floaters(c,g,view,ink){
  const fb=g.feedback,p=g.p;
  if(!fb.visible||!fb.numbers.length)return;
  const f=fb.focus,portrait=f?.big&&view.u<.87;
  const [hx,hy]=proj(p.pose.head);
  const occupied=[{x:p.x+hx*HERO_SCALE,y:p.y*DEPTH+hy*HERO_SCALE+12,w:23,h:33}];
  const matrix=c.getTransform();
  const scale=clamp(1.1*(ink?.ratio??1)/matrix.a,.79,ink?.scaleCap??1.21);
  const crowd=fb.numbers.length,draw=[];
  for(const b of [...fb.numbers].sort((a,b)=>b.rank-a.rank||a.id-b.id)){
    const style=ink?.numbers?.[b.kind]??FLOATER[b.kind],dt=g.time-b.at,t=dt/style.duration;
    const crit=b.kind==='crit',hero=b.target==='player';
    if(portrait&&!hero)continue;
    const q=clamp((g.time-b.born)/style.duration);
    const pop=g.fx.reduced?1:t<.12?mix(.66,1.18,ease(t,0,.12)):1+.18*ease(t,.35,.12);
    const font=style.size*scale*(crowd>13&&b.rank<2?.85:1);
    const x0=b.x+b.drift*q*(g.fx.reduced?.2:1),y0=b.y-b.lift*(q*2.07-q*q*1.21)*(g.fx.reduced?.55:1);
    const label=(b.kind==='heal'?'+':b.kind==='pain'?'−':'')+Math.max(1,Math.round(b.value));
    const w=font*(.304*label.length+(crit?.36:.11)),h=font*.51;
    let x,y,placed=false;
    for(let i=-1;i<8;i++){
      const k=i<0?b.lane||0:i;
      x=x0+(k%3===0?0:(k%3===1?1:-1)*b.bias*(w+7));y=y0-h*2.25*Math.floor(k/3);
      if(ink){
        // A full-room view leaves less margin beyond the circle on a phone.
        // Clamp before lane testing so two labels at the rim can still split.
        const pad=w*1.15+3;
        x=clamp(x,pad-matrix.e/matrix.a,(c.canvas.width-matrix.e)/matrix.a-pad);
      }
      if(!inBox(x,y,w,h,occupied)){b.lane=k;placed=true;break}
    }
    if(!placed&&!hero)continue;
    occupied.push({x,y,w,h});
    const fade=ease(t,1,.64)*(!hero&&f?.big?ease(view.u,.87,1):1);
    draw.push({label,x,y,font:font*pop,style,angle:crit?-.17:hero?-.045:-.072,crit,fade});
  }
  for(let i=draw.length-1;i>=0;i--){
    const b=draw[i];c.globalAlpha=b.fade;
    numberInk(c,b,ink);
  }
  c.globalAlpha=1;
}
function dryStroke(c,left,right,width,seed,ink){
  // Broken bristles at the ends retain the white of the paper.
  for(let i=0;i<23;i++){
    const z=(i/22-.5)*2,d=frac(i*.618+seed);
    const x=left*(.78+.24*d),b=right*(.66+.39*frac(1.33*i+seed));
    const y=z*width*.82;
    const r=width*(.052+.061*d);
    c.beginPath();c.moveTo(x,y*.5);
    c.quadraticCurveTo(left*.41,y-r*1.43,b,y*.88-1.6);
    c.quadraticCurveTo(left*.5,y+r*1.32,x,y*.5+2);
    c.fillStyle=ink;c.fill();
  }
}
// Wash only the frame behind the fighter. Avoid CPU color blending on
// high resolution screens. Terrain uses its own cached ink-only texture.
function wash(c,W,H,art,dry){
  c.save();
  c.globalAlpha=dry*.18;c.fillStyle='#fff9df';c.fillRect(0,0,W,H);
  c.restore();
}
function stamp(c,x,y,value,size,alpha,visible,ink){
  c.save();c.translate(x,y);c.rotate(-.108);c.scale(size,size);
  const label=String(value);
  c.globalAlpha=alpha;
  if(visible){
    c.font='79px '+(ink?.font??brush);
    const half=c.measureText(label).width*.5;
    c.save();c.rotate(-.024);
    dryStroke(c,-half-56,half+94,44,.14,'#151b1d');
    spear(c,-half-24,30,half+96,22,1.42,'#dd8b2e');
    c.restore();
    const fill=c.createLinearGradient(0,-35,0,37);
    fill.addColorStop(0,'#fffce7');fill.addColorStop(.45,'#ffe793');fill.addColorStop(1,'#ee831c');
    drawNumber(c,label,0,-3,79,fill,'#211919',0,false,ink);
    c.translate(-half-32,-9);c.rotate(.126);
  }
  c.rotate(-.04);c.fillStyle='#ba291b';c.fillRect(-13,-24,26,48);
  c.strokeStyle='#f7dab4';c.lineWidth=1;c.strokeRect(-11,-22,22,44);
  c.fillStyle='#fff2d3';c.font='19px '+(ink?.font??brush);c.textAlign='center';c.textBaseline='middle';
  c.fillText('暴',0,-10);c.fillText('击',0,10);c.restore();
}
// Cache the bristles, embossed type and vignette as neutral-sized plates.
// Drawing a live full-screen gradient and a transformed gradient font can
// stall the first portrait on some hardware backends.
// Hint software backing for these two small, infrequently updated plates.
// This avoids a cold gradient shader stall on the gameplay canvas.
export function inkEdge(){
  const rim=offscreen(768,768),c=rim.getContext('2d',{willReadFrequently:true});
  const grad=c.createRadialGradient(384,384,38,384,384,384);
  grad.addColorStop(0,'#fff3d100');grad.addColorStop(.41,'#19212004');
  grad.addColorStop(.77,'#131820da');grad.addColorStop(1,'#110e17');
  c.fillStyle=grad;c.fillRect(0,0,768,768);return rim;
}
function signature(c,x,y,value,size,alpha,visible,r){
  const key=visible?value:0;
  if(r.seal?.key!==key){
    const plate=offscreen(920,380),b=plate.getContext('2d',{willReadFrequently:true});
    stamp(b,460,190,value,2,1,visible,r.battleInk);
    r.seal={key,plate};
  }
  c.save();c.globalAlpha=alpha;
  c.drawImage(r.seal.plate,x-230*size,y-95*size,460*size,190*size);
  c.restore();
}
export function inkPortrait(r,matrix,view){
  const {c,game:g,art}=r,f=g.feedback.focus;
  if(!f||!f.big||g.fx.reduced)return;
  const {u,strength}=view,W=c.canvas.width,H=c.canvas.height;
  const dry=ease(u,.81,.26);
  const w=1/matrix.a*W,h=1/matrix.a*H;
  c.save();c.resetTransform();wash(c,W,H,art,dry);
  // An asymmetric charcoal edge points toward the actual sword contact.
  c.globalAlpha=dry*.91;
  const sx=matrix.a*f.x+matrix.e,sy=matrix.d*f.y+matrix.f;
  const reachEdge=Math.max(Math.hypot(W,H)*.64,sx,W-sx,sy,H-sy);
  c.drawImage(r.inkEdge,sx-reachEdge,sy-reachEdge,reachEdge*2,reachEdge*2);
  c.setTransform(matrix);
  c.save();c.translate(f.x,f.y);c.rotate(f.slash);
  const swell=.7+.3*ease(u,0,.21);
  c.scale(swell,swell);
  c.globalAlpha=.83*strength;
  sprite(c,art.splat,415,292);
  c.globalAlpha=.70*strength;
  dryStroke(c,-w*.61,w*.59,26,.32,'#172024');
  c.globalAlpha=strength;
  const reach=.37+.63*ease(u,0,.14),tail=ease(u,.82,.14);
  for(let i=0;i<54;i++){
    const a=TAU*frac(i*.618+.041),k=frac(i*.317+.56);
    const x=cos(a)*(.12+.69*k)*w*.51*(.45+u),y=sin(a)*(33+154*k)*(.89+u);
    const radius=1.3+4*frac(i*.211);
    oval(c,x,y,radius*(.63+1.93*k),radius*.69,i%4===1?'#be2d17':i%5===0?'#e99923':'#14191b',a*.3);
    if(i%4===1){
      c.save();c.translate(x,y);c.rotate(a);c.globalAlpha*=.85;
      sprite(c,art.splat,12+radius*4,6+radius*2.1,'cinnabar');c.restore();
    }
  }
  c.globalAlpha=tail;
  glow(c,0,0,135,'#ff6c16',.9,.51);
  spear(c,-w*.65,0,w*.68*reach,0,8,'#ff7d0f');
  spear(c,-w*.5,3,w*.72*reach,-1,4.5,'#fffade');
  spear(c,-w*.24,13,w*.37*reach,-5,1.67,'#ffd552');
  spear(c,-w*.41,-11,w*.2*reach,-7,1.2,'#ffc44a');
  gleam(c,0,0,95*strength+.01,-.12,'#ffb12b');
  c.restore();
  const side=f.x>=g.p.x?1:-1;
  const textScale=clamp(min(w/1080,h/649),.72,1.12)*(.76+.33*ease(u,0,.16)-.09*ease(u,.16,.42));
  const anchorX=clamp(f.x+side*100,(135*textScale-matrix.e)/matrix.a,(W-135*textScale-matrix.e)/matrix.a);
  const anchorY=clamp(f.y-97-17*u,(65*textScale-matrix.f)/matrix.d,(H-65*textScale-matrix.f)/matrix.d);
  signature(c,anchorX,anchorY,f.damage,textScale,ease(u,.95,.59),g.feedback.visible,r);
  c.restore();
}
