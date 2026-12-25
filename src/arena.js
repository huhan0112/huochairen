import {DEPTH,STEP,clamp,decay,mix} from './math.js';

// Stage art is authored around a 336-unit circle. Scale scenery only. Feet,
// weapon reach, i-frames, speed and collisions all stay in simulation units.
export const STAGE_SCALE=2;
export const RADIUS=336*STAGE_SCALE;
const {abs,max,min,sign}=Math;
const outside=(x,d)=>sign(x)*max(0,abs(x)-d);

// Run after movement, including knockback. The overworld has a different camera
// and writes to cam each tick, so maintain the arena's damped state separately.
// Use the occupied bounds rather than the mean to avoid bias from a crowd.
export function followArena(g,snap=false){
  const {p,cam}=g,duo=g.book!=null;
  let x0=p.x,y0=p.y,x1=p.x,y1=p.y;
  for(const e of g.foes){
    if(e.dead||e.withdraw)continue;
    x0=min(x0,e.x);y0=min(y0,e.y);x1=max(x1,e.x);y1=max(y1,e.y);
  }
  const dx=x1-x0,dy=y1-y0;
  const zoom=duo?clamp(min(1190/(1.56*dx+190),535/(1.30*(dy*DEPTH+131))),.438,.79):
    min(1,748/(dx+90),570/(dy*DEPTH+140));
  const x=outside((x1+x0)*.5,clamp(46-dx*.055,0,46));
  const y=outside((y1+y0)*.5,clamp(39-dy*.060,0,39));
  const v=g.framing??={x,y,zoom};
  const k=snap?1:decay(g.fx.reduced?7.5:10.5,STEP);
  v.x=mix(v.x,x,k);v.y=mix(v.y,y,k);
  v.zoom=mix(v.zoom,zoom,snap?1:decay(zoom<v.zoom?9:3.2,STEP));
  // Keep the player in frame even during a dash or the last enemy's death.
  const mx=(duo?356:310)/v.zoom,my=(duo?197:230)/v.zoom/DEPTH;
  cam.x=v.x=clamp(v.x,p.x-mx,p.x+mx);
  cam.y=(v.y=clamp(v.y,p.y-my,p.y+my))-(duo?0:53/DEPTH);
  cam.arenaZoom=v.zoom;
}
