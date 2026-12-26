import {STEP,TAU,DEPTH,decay,ease,frac,mix} from './math.js';
import {strideSample} from './gait.js';

// Sample only after separation and recall. Drawing the same frame twice
// must not advance a gait, and knockback must not start a new run.
export function advanceTravel(e,height,enabled=true,dt=STEP){
  const r=e.travelPose??={x:e.x,y:e.y,phase:0,cycles:0,amount:0,fast:0,span:.46,
    dx:Math.cos(e.a),dy:Math.sin(e.a)};
  const x=e.x-r.x,y=e.y-r.y,d=Math.hypot(x,y);
  r.x=e.x;r.y=e.y;
  const moving=enabled&&d<height*.16&&d>dt*1.5;
  if(moving){
    const speed=d/(dt*height);
    const k=decay(20,dt);
    r.fast=mix(r.fast,ease(speed,1.08,2.44),k);
    r.span=mix(r.span,.45+.36*ease(speed,0,1.38)+.59*r.fast,k);
    r.cycles+=d/(height*r.span);
    r.phase=frac(r.cycles);
    r.dx=x/d;r.dy=y/d;
  }
  r.amount=mix(r.amount,moving?1:0,decay(moving?24:19,dt));
  if(r.amount<.001)r.amount=0;
  return r;
}

// Signed progress along a sinusoidal route. Each half-turn covers exactly
// three steps. This also works while a conversation advances watchTime.
export function patrolPose(angle,radius,vertical=false){
  const pass=Math.floor(angle/Math.PI),u=angle-pass*Math.PI;
  const dir=pass%2===0?-1:1;
  return {phase:frac(pass*1.5+.75*(1-Math.cos(u))),fast:0,
    amount:ease(Math.sin(u),.015,.28),span:2*radius/(1.5*74),
    dx:vertical?0:dir,dy:vertical?dir:0};
}

// Return a foot relative to the moving root, in units of body height.
// Contact travel cancels the root translation on a straight path.
export function footTrack(r,side){
  const t=frac(r.phase+(side<0?.5:0)),contact=mix(.535,.32,r.fast);
  const q=strideSample(t,r.fast,contact);
  // Continue the sole's backward velocity through heel strike. Blending
  // into a stationary key at contact makes every foot visibly hesitate.
  if(t>=contact){
    const u=(t-contact)/(1-contact),v=1-u;
    const slow=.48-v*v*(1+2*u)-u*v*(1-2*u)*(1-contact)/contact;
    const old=strideSample(t,0,contact);
    q.x+=(slow-old.x)*(1-r.fast);
    q.lift+=(5.8*v*v*(1+2*u)+28*u*v*v+5*u*u*v-old.lift)*(1-r.fast);
  }else q.lift-=.7*(1-r.fast)*ease(t/contact,.72,1);
  const roll=mix(.5,.9,ease(r.span,.29,.67))+.1*r.fast;
  return {along:q.x*r.span*contact,lift:roll*q.lift/132,pitch:roll*q.pitch,
    support:t<contact,t};
}

// The painting faces left by default. Preserve the depth component when
// crossing the screen vertically or retreating with a raised weapon.
export function paperFoot(r,side,facing,height,spread){
  const f=footTrack(r,side),k=r.amount,d=f.along*height*k;
  const depth=d*r.dy*DEPTH-side*height*.021;
  return {x:d*r.dx*facing+side*spread*(1-.79*k*Math.abs(r.dx)),
    y:depth-f.lift*height*k,depth,
    pitch:f.pitch*k*(.4+.6*Math.abs(r.dx))};
}

export function rhythm(r){
  const a=TAU*r.phase;
  return {swing:Math.cos(a+.29+.3*r.fast)*r.amount,
    sink:Math.cos(2*(a-.14-.48*r.fast))*(.006+.013*r.fast)*r.amount};
}

// Both arena rigs keep planted contacts in world space. Retain separate
// tracks on a sidestep and release the anchor on a sharp reversal.
export function travelContact(e,side,foot,scale,height,yaw){
  const r=e.travelPose,f=footTrack(r,side),a=r.amount;
  const cross=r.dy*Math.cos(yaw)-r.dx*Math.sin(yaw);
  const lateral=side*scale*mix(10,6,a);
  const forward=side*scale*mix(9,6*Math.abs(cross),a);
  const x=e.x+forward*Math.cos(yaw)-lateral*Math.sin(yaw)+r.dx*f.along*height*a;
  const y=e.y+forward*Math.sin(yaw)+lateral*Math.cos(yaw)+r.dy*f.along*height*a;
  const z=f.lift*height*a;
  if(f.support){
    if(!foot.anchor||foot.phase>f.t)foot.anchor=[x,y];
    foot.phase=f.t;
    const [ax,ay]=foot.anchor;
    if(Math.hypot(ax-x,ay-y)<scale*16)return [ax,ay,z];
    foot.anchor=[x,y];
    return [x,y,Math.max(z,4*scale)];
  }
  foot.anchor=null;
  return [x,y,z];
}
