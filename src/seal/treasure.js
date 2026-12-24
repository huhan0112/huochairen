import {glow,gleam,oval,poly,sprite,line} from '../paint.js';
import {DEPTH,clamp,TAU,ease,mix} from '../math.js';
import {qualities} from './loot.js';
import {piece} from '../catalogue.js';
import {drawDrop} from '../catalogue-icons.js';
const {sin,cos,PI,abs,min}=Math;

// Work in display units so a narrow screen can still show two legible names.
// Reserve the banner and foot band, then put the pair on the free side of the hero.
function landing(view,count){
  const {c,game:g,ratio,scale}=view,focus=g.feedback.focusView(g);
  const step=164,span=step*(count-1)/2,edge=span+72;
  const k=min(clamp(scale,.78,1.55),c.canvas.width/ratio/(edge*2),c.canvas.height/ratio/430);
  const unit=ratio*k,w=c.canvas.width/unit,h=c.canvas.height/unit;
  const x=p=>w/2+scale/k*((p.x-g.cam.x)*focus.zoom-focus.dx);
  const y=(p,lift=0)=>h/2+scale/k*(((p.y-g.cam.y)*DEPTH-lift)*focus.zoom-focus.dy);
  const px=x(g.p),py=y(g.p,31),source=g.waves.fallAt||g.p;
  const ox=x(source),oy=y(source),top=h*.31+90,bottom=h*.85-56;
  let cx=clamp(ox,edge,w-edge),cy=clamp(oy-44,top,bottom);
  if(abs(cx-px)<span+92&&abs(cy-py)<126){
    if(py+134<=bottom)cy=py+134;
    else if(py-126>=top)cy=py-126;
    else if(Math.max(px,w-px)>edge+span+98)cx=px+(px<w/2?1:-1)*(span+98);
    else cy=py<(top+bottom)/2?bottom:top;
  }
  return {unit,px,py,ox,oy,cx,cy,span,step};
}
function nameSeal(c,name,{ink,pigment}){
  c.font='22px "Maple Ink",KaiTi,serif';c.textAlign='center';c.textBaseline='middle';
  c.lineJoin='round';c.lineWidth=4.1;c.strokeStyle='#fff8e8ee';
  c.strokeText(name,14,0);c.fillStyle='#192b29';c.fillText(name,14,0);
  c.translate(-c.measureText(name).width/2-3,0);
  const seal=[[-11,-11],[10,-10],[11,10],[-10,11]];
  poly(c,seal,ink);c.strokeStyle='#fff5dc';c.lineWidth=1.2;c.stroke();
  c.font='17px "Maple Ink",KaiTi,serif';c.fillStyle='#fffaec';c.fillText(pigment,0,0);
}
// Sample the same arc at earlier times. No stored trails, frame count or RNG.
function ribbon(c,point,u,ink,light){
  const path=Array.from({length:13},(_,i)=>point(u-(12-i)*.017));
  const opacity=ease(u,1,.93);
  c.save();
  for(let n=1;n<path.length;n++){
    const seg=[path[n-1],path[n]],f=n/12;
    c.globalAlpha=opacity*f*.5;line(c,seg,ink,f*10);
    c.globalAlpha=opacity*f;line(c,seg,light,f*6);
    if(n%3===2)oval(c,seg[1][0]+cos(n)*7,seg[1][1]-5,1.2,1.75,light,n);
  }
  c.restore();
}
// Settlement is already committed. This layer only draws on the frozen frame.
export function treasureFlight(view,items,u,reduced,atlas){
  const {c,art}=view,{unit,px,py,ox,oy,cx,cy,span,step}=landing(view,items.length);
  const rise=ease(u,0,.23),alpha=ease(u,0,.095)*ease(u,1,.938);
  const cellW=atlas.naturalWidth/3,cellH=atlas.naturalHeight/2;
  c.save();c.setTransform(unit,0,0,unit,0,0);c.imageSmoothingQuality='high';
  items.forEach(({i,q,series=0},j)=>{
    const shade=qualities[q],{ink,light}=shade,split=j*step-span;
    const x=cx+split,y=cy+split*.12,angle=u*TAU*2.2+j*2.1;
    const flight=t=>ease(t,.49+.038*j,1);
    const point=t=>{
      const f=flight(t),arc=reduced?0:sin(f*PI);
      const bob=reduced?0:sin(t*TAU*2.2+j*2.1)*4.2*rise;
      return [mix(mix(ox,x,rise),px,f)+split*.28*arc,
        mix(mix(oy,y,rise)+bob-(reduced?0:sin(rise*PI)*26),py,f)-arc*(58+j*16)];
    };
    const fly=flight(u),[ax,ay]=point(u);
    c.save();c.globalAlpha=alpha*rise*ease(u,.70,.46);
    c.translate(x,y+44);c.scale(1,.24);
    c.save();c.globalAlpha*=.64;sprite(c,art.bloom,101,90,'shade');c.restore();
    glow(c,0,0,59,ink,.5);glow(c,0,0,53,light,.94);
    c.lineCap='round';
    for(const [a,b,w,col] of [[.13,2.81,3.4,light],[3.22,6.09,2.5,ink]]){
      c.beginPath();c.ellipse(0,0,38,32,0,a,b);c.strokeStyle=col;c.lineWidth=w;c.stroke();
    }
    c.restore();
    if(fly>0&&!reduced)ribbon(c,point,u,ink,light);
    const size=(43+41*rise)*(1-.83*fly);
    c.save();c.translate(ax,ay);c.globalAlpha=alpha;
    glow(c,0,0,size*.79,light,.9);
    if(!reduced){
      for(let z=0;z<6+q*2;z++){
        const a=z*2.4+u*2.6,v=(u*1.8+z*.39)%1;
        const dx=cos(a)*size*.46,dy=size*(.45-v);
        oval(c,dx,dy,1.4,1+sin(PI*v)*2.2,z%3?light:ink,a*.4);
      }
    }
    if(!drawDrop(c,series,q,i,size))c.drawImage(atlas,i%3*cellW,Math.floor(i/3)*cellH,cellW,cellH,-size/2,-size/2,size,size);
    gleam(c,size*.32,-size*.24,10+(reduced?0:sin(angle)*3),u*2,light);
    c.restore();
    // Wait for the fan-out, then fade names in place before the objects converge.
    if(u>.19&&u<.53){
      c.save();c.translate(x,y-62);c.globalAlpha=ease(u,.19,.245)*ease(u,.53,.46);
      nameSeal(c,piece(series,q,i).name,shade);c.restore();
    }
  });
  c.restore();
}
