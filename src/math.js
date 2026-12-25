// Coordinates on the scroll are (x, y). z is height above it. Only the last step
// projects the 3D pose, so turning through vertical never mirrors a limb.
import {vec3} from 'gl-matrix';
import {TORSO_RISE} from './proportions.js';
export const PI = Math.PI, TAU = 2*PI, RAD = PI/180;
// The actor's ground footprint stays fixed. Lift aim, camera and status
// text with its torso, accounting for the projected height of the new rig.
export const WIDE_ZOOM=.73/1.10,HERO_SCALE=.75;
export const AIM_LIFT=(37+TORSO_RISE*.57)*HERO_SCALE;
export const CAMERA_LIFT=(39+TORSO_RISE*.57)*HERO_SCALE;
export const CAPTION_LIFT=79+TORSO_RISE*.86*HERO_SCALE;
export const DEPTH = .74, HEIGHT = .86, STEP = 1/120;
export const {cos, sin, hypot, sqrt, atan2, abs, max, min, exp} = Math;
export const clamp = (v, a=0, b=1) => max(a,min(b,v));
export const mix = (a,b,t) => a+(b-a)*t;
export const norm = (v,a=0,b=1)=>clamp((v-a)/(b-a));
export const smooth = t => t*t*(3-2*t);
export const ease = (v,a=0,b=1)=>smooth(norm(v,a,b));
export const decay = (rate,dt)=>1-exp(-rate*dt);
export const wrap = r => atan2(sin(r),cos(r));
export const angleMix = (a,b,t)=>a+wrap(b-a)*t;
export const sq = a=>a*a;
export const dist = (a,b)=>hypot(a.x-b.x,a.y-b.y);
export const toward = (a,b)=>atan2(b.y-a.y,b.x-a.x);
export const rand = (a,b)=>mix(a,b,Math.random());
export const pick = a=>a[(a.length*Math.random())|0];
export const frac = t=>t-Math.floor(t);
export const v3 = (x=0,y=0,z=0)=>[x,y,z];
export const add = (a,b)=>vec3.add([],a,b);
export const sub = (a,b)=>vec3.sub([],a,b);
export const mul = (a,d)=>vec3.scale([],a,d);
export const unit = a=>vec3.normalize([],a);
export const offset = (a,b,d)=>vec3.scaleAndAdd([],a,b,d);
export const blend = (a,b,t)=>vec3.lerp([],a,b,t);
export const local = (a,f,s=0,h=0)=>[cos(a)*f-sin(a)*s,sin(a)*f+cos(a)*s,h];
export const proj = a=>[a[0],a[1]*DEPTH-a[2]*HEIGHT];
export const lift = (a,h)=>[a[0],a[1],a[2]+h];
export const aim3 = (a,p)=>local(a,cos(p),0,sin(p));
export const norm2 = (x,y)=>{const l=hypot(x,y)||1;return [x/l,y/l]};
export function segmentT(x,y,ax,ay,bx,by) {
  const dx=bx-ax, dy=by-ay;
  return clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1));
}
// Non-uniform Hermite keys. Stop at extrema, match velocity at interior keys.
// A linear search is quicker for these five-to-eight key animation curves.
export function keyframe(keys,t){
  const last=keys.length-1;
  if(t<=keys[0][0]) return keys[0].slice(1);
  if(t>=keys[last][0]) return keys[last].slice(1);
  let i=0;
  while(i+1<last && keys[i+1][0]<t)i++;
  const a=keys[i], b=keys[i+1], d=b[0]-a[0], u=(t-a[0])/d;
  const velocity=(j,k)=>{
    if(j===0||j===last)return 0;
    const p=keys[j-1],q=keys[j],r=keys[j+1];
    const l=(q[k]-p[k])/(q[0]-p[0]),h=(r[k]-q[k])/(r[0]-q[0]);
    return l*h>0?2*l*h/(l+h):0;
  };
  const result=[];
  for(let k=1;k<a.length;k++)result.push(mix(a[k],b[k],smooth(u))+
      d*u*(1-u)*((1-u)*velocity(i,k)-u*velocity(i+1,k)));
  return result;
}
// The pole determines the plane of the joint (not a fixed screen-side bend).
// Projecting both lengths into this plane makes reach limits explicit.
export function twoBone(root,goal,pole,upper,lower){
  const raw=sub(goal,root), n=vec3.length(raw);
  const dir=n>1e-6?unit(raw):[0,0,-1];
  const d=clamp(n,abs(upper-lower)+.001,upper+lower-.04);
  const along=(upper*upper-lower*lower+d*d)/(2*d);
  const perp=offset(pole,dir,-vec3.dot(pole,dir));
  if(vec3.squaredLength(perp)<.0001)vec3.cross(perp,dir,abs(dir[0])<.9?[1,0,0]:[0,1,0]);
  const joint=offset(offset(root,dir,along),unit(perp),sqrt(max(0,upper*upper-along*along)));
  return [root,joint,offset(root,dir,d)];
}
