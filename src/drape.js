// Purely cosmetic. The travelling outfit never changes reach, armor, inputs,
// blade orientation, contact times, the random stream or the save format.
import {sin,cos,clamp,hypot,mix,wrap,DEPTH,HEIGHT,blend,unit,sub,offset,proj} from './math.js';
import {SLOTS} from './outfit.js';
import {styles} from './attire.js';

export const TRAVEL=['竹篾斗笠','素布短褐','缠麻护腕','束带布靴','素环玉佩'];
export const FULL_LOOK=(1<<TRAVEL.length)-1;
const parts=styles.map(({names})=>names.map(name=>Object.freeze({name,travel:true})));
export function setLook(p,bits){
  const mask=bits&FULL_LOOK;
  p.look=mask;p.outfit={};
  for(let i=0;i<TRAVEL.length;i++)if(mask&(1<<i))p.outfit[SLOTS[i].key]=(parts[p.parts?.[i]??p.style]??parts[0])[i];
  if(mask){
    if(!p.drape)advanceDrape(p,0);
  }else{p.drape=null;p.fabric=null}
}

// The roll is a rigid rotation around the character's lateral axis. Taking
// the same basis as roll() keeps the skirt, cords and brim on the body even
// in a head-first dive. Vectors are local to the actor, never damage poses.
export function dressAxes(c,yaw){
  const f=c.face,r=c.roll||0,s=sin(r),k=cos(r),x=cos(f),y=sin(f);
  const a=cos(yaw),b=sin(yaw),d=(x*a+y*b),e=(y*a-x*b);
  const front=[a+x*d*(k-1),b+y*d*(k-1),-s*d];
  const side=[-b+x*e*(k-1),a+y*e*(k-1),-s*e];
  const up=[x*s,y*s,k];
  const depth=v=>HEIGHT*v[1]+DEPTH*v[2];
  return {front,side,up,frontDepth:depth(front),sideDepth:depth(side),upDepth:depth(up)};
}
// A wheel is rigidly strapped to the spine. Reconstruct its plane from the
// posed spine and rolled shoulder axis, including the forward lean of a sprint.
export function wheelMount({hip,neck,c}){
  const axes=dressAxes(c,c.chest),up=unit(sub(neck,hip));
  const cross=([x,y,z],[a,b,d])=>[y*d-z*b,z*a-x*d,x*b-y*a];
  const back=unit(cross(up,axes.side)),side=cross(back,up);
  const tuck=1-.36*c.crouch,spine=blend(neck,hip,.43);
  const center=offset(spine,back,14*tuck),depth=back[1]*HEIGHT+back[2]*DEPTH;
  const anchors=[-1,1].map(j=>proj(offset(blend(neck,hip,.22),side,7*j)));
  return {spine,center,depth,anchors,side:proj(side),up:proj(up),axis:proj(back),tuck};
}
const spring=()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0});
function follow(a,x,y,z,h,drag,dt){
  // Semi-implicit Euler on the same fixed step as the pose, once per step.
  // Damping is independent for the two ends, the heavier fold and the tie.
  const k=h*h*dt,d=1/(1+2*drag*h*dt);
  a.vx=(a.vx+(x-a.x)*k)*d;a.vy=(a.vy+(y-a.y)*k)*d;a.vz=(a.vz+(z-a.z)*k)*d;
  a.x+=a.vx*dt;a.y+=a.vy*dt;a.z+=a.vz*dt;
}
function start(p){
  const q=p.pose;
  return {x:p.x,y:p.y,h:q.hip,c:q.c,wrists:[q.left[2],q.right[2]],
    panels:[spring(),spring(),spring()],cuffs:[spring(),spring()],sash:spring(),jade:spring(),tassel:spring()};
}
function point(a,scale=1){return [a.x*scale,a.y*scale,a.z*scale]}
const crossWind=[21.5,24.6,18.4];
export function advanceDrape(p,dt){
  if(!p.look)return;
  const q=p.pose,c=q.c,h=q.hip;
  if(!p.drape||!dt||Math.abs(p.x-p.drape.x)+Math.abs(p.y-p.drape.y)>90)p.drape=start(p);
  const s=p.drape,rate=dt?1/dt:0;
  const fx=(p.x-s.x+(h[0]-s.h[0])*.72)*rate,fy=(p.y-s.y+(h[1]-s.h[1])*.72)*rate;
  const speed=hypot(fx,fy),drag=Math.min(.033,28/(speed||1));
  const turn=clamp((wrap(c.hip-s.c.hip)*.68+wrap(c.chest-s.c.chest)*.32)*rate,-24,24);
  const lift=clamp((s.h[2]-h[2])*rate,-220,220);
  const t=p.clock,tuck=clamp(c.crouch),free=1-.84*tuck;
  const swing=clamp(wrap(c.arm-s.c.arm)*rate,-28,28);
  const wind=-1.7+.83*sin(t*2.8)+.51*sin(t*5.3);
  const wx=(-fx*drag+wind)*free,wy=(-fy*drag+sin(3*t+.15)*.91)*free;
  const co=cos(c.hip),si=sin(c.hip);
  const fan=Math.min(1,speed/390)+Math.abs(turn)*.023;
  // Only the valley supplies stepFlow. Ease the outer folds through a
  // brake or dodge, then damp the rebound as the stance settles.
  const loose=(p.stepFlow?.loose||0)*(1-tuck),brake=(p.stepFlow?.brake||0)*(1-tuck);
  const response=1-.21*loose-.12*brake;
  for(let j=0;j<3;j++){
    const a=j-1,eddy=sin(t*(3.3+fan*3.4)-a*1.6);
    // A change of heading pushes the two corners in opposite tangential
    // directions. The centre carries less slack; the far corner catches up last.
    const tangential=(turn*.42*a+swing*.082+eddy*.59)*free;
    const lateral=(-turn*.19+2.4*fan*a+.7*eddy)*free;
    const span=j===1?.68:1+.095*a;
    follow(s.panels[j],wx*span+co*tangential-si*lateral,
      wy*span+si*tangential+co*lateral,
      free*(Math.min(13,speed*.012)*span+Math.abs(turn)*.19+lift*.022+eddy*(.57+fan*1.32)),
      crossWind[j]*response+tuck*16,.7-.22*brake,dt);
  }
  for(let j=0;j<2;j++){
    const w=(j?q.right:q.left)[2],prev=s.wrists[j];
    const dx=(w[0]-prev[0])*rate+fx*.28,dy=(w[1]-prev[1])*rate+fy*.28;
    const dz=(w[2]-prev[2])*rate;
    const mul=-Math.min(.012,5.3/(hypot(dx,dy,dz)||1))*free;
    follow(s.cuffs[j],dx*mul,dy*mul,dz*mul-1.1*free,34,.65,dt);
    s.wrists[j]=w;
  }
  follow(s.sash,wx*1.12+co*turn*.47,wy*1.12+si*turn*.47,
    free*(Math.min(18,speed*.017)+Math.abs(turn)*.24+1.2*sin(t*6.7)),17.2*response,.59-.08*brake,dt);
  follow(s.jade,wx*.32-co*turn*.17,wy*.32-si*turn*.17,free*lift*.012,21.4,.54,dt);
  follow(s.tassel,s.jade.x+wx*.51,s.jade.y+wy*.51,free*fan*4.2,14.5,.56,dt);
  // Each after-image retains just these small offsets, not mutable integrators.
  p.fabric={panels:s.panels.map(a=>point(a,free)),cuffs:s.cuffs.map(a=>point(a,free)),
    sash:point(s.sash,free),jade:point(s.jade,free),tassel:point(s.tassel,free)};
  s.h=h;s.c=c;s.x=p.x;s.y=p.y;
}
