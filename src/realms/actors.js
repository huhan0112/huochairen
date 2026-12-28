import {drawYan} from './yan/draw.js';
import {drawSoldier} from './soldier-costume.js';
import {drawForge} from './forge-costume.js';
import {figureScale} from './ink-figure.js';
import {DEPTH,HEIGHT,clamp,mix} from '../math.js';
import style from '../../art/portable/style.json' with {type:'json'};
const {sin,cos,PI}=Math,{ink,cloth,paper:pale,jade,dark,fold,silk}=style.palette;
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
function section(c,a,b,fn){
  const x=b[0]-a[0],y=b[1]-a[1];
  c.save();c.translate(...a);c.rotate(Math.atan2(y,x));fn(Math.hypot(x,y));c.restore();
}
function projectile(m,t,project){
  const {from,to,start,peak}=m.launch,v=clamp((t-start)/(m.hit-start));
  return project([mix(from[0],to[0],v),mix(from[1],to[1],v),mix(from[2],to[2],v)+sin(v*PI)*peak]);
}
function missiles(c,e,t,project){
  const m=e.plan;if(!m?.launch||e.role==='hook')return;
  const q=projectile(m,t,project);
  if(m.kind==='lob'){
    disc(c,...q,7.8,fold);disc(c,...q,5,silk);disc(c,...q,2.5,pale);
  }else{
    // The shaft has a physical length independent of distance travelled.
    const from=project(m.launch.from),end=project(m.launch.to);
    const a=Math.atan2(end[1]-from[1],end[0]-from[0]);
    const p=[q[0]-31*cos(a),q[1]-31*sin(a)];
    line(c,pale+'bd',4,p,q);line(c,dark,1.9,p,q);
    section(c,p,q,d=>poly(c,ink,[d+5,0],[d-3,-3],[d-3,3]));
  }
}
function rigOverlay(c,p,P){
  const chains=[...p.arms,...p.legs,[p.pelvis,p.chest,p.head],[p.arms[0][0],p.arms[1][0]],
    [p.legs[0][0],p.legs[1][0]],[p.butt,p.grip,p.tip]];
  for(const chain of chains){
    line(c,ink+'ba',2.8,...chain.map(P));line(c,jade,1.2,...chain.map(P));
    for(const v of chain){disc(c,...P(v),2.35,dark);disc(c,...P(v),1.45,cloth)}
  }
}
export function actor(c,g,e,showRig=false){
  if(e.role==='wind')return drawYan(c,g,e,showRig);
  const t=g.time,r=e.rig,p=r.pose,s=r.s,k=e.role;
  const P=v=>[(v[0]-e.x)/s,((v[1]-e.y)*DEPTH-v[2]*HEIGHT)/s];
  const side=cos(r.lag)>=0?1:-1;
  c.save();c.translate(e.x,e.y*DEPTH);c.scale(s,s);
  if(e.dead){const v=e.fall/e.deathTime;c.globalAlpha=v;c.rotate((1-v)*1.39*side)}
  const scale=figureScale(k);
  c.save();c.scale(scale,scale);
  if(k==='forge'){
    drawForge(c,g,e,P);
  }else drawSoldier(c,g,e,P);
  if(showRig)rigOverlay(c,p,P);
  c.restore();
  if(k!=='forge')missiles(c,e,t,P);
  c.restore();
}
