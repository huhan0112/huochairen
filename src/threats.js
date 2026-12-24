import {openAttack,reserve,prepareMask,cancelMove,finishMove,flight,returningSweep} from './duel.js';
import {foeVisible} from './encounter.js';
// Attack geometry lives in world units. The renderer, hit test and dodging
// experiments read the same immutable footprint; a wind-up never chases a roll.
import {PI,TAU,abs,atan2,clamp,cos,sin,ease,hypot,min,max,mix,rand,wrap} from './math.js';

const breakable=o=>o.mat==='tree'||o.kind==='rock'||o.kind==='rocks';
export const committed=e=>!!e.move&&!e.dead&&(e.state==='wind'||e.state==='rush');
export const primed=e=>committed(e)&&e.elite;
export function contains(m,x,y){
  const dx=x-m.x,dy=y-m.y,f=dx*m.cos+dy*m.sin,s=dy*m.cos-dx*m.sin;
  if(m.line)return (f-clamp(f,0,m.length))**2+s*s<=m.radius*m.radius;
  return dx*dx+dy*dy<=m.radius*m.radius&&(m.kind==='quake'||abs(atan2(s,f))<=m.half);
}
// Dim the passive recovery advantage as the number of kills per second grows.
// The existing eight-second uninjured recovery, armor and vitality are intact.
export function healInterval(level,age){
  const old=8+Math.floor(level*.52)+min(6,Math.floor(age/600));
  return old+Math.round(51*ease(level,30,85));
}
function clearDistance(g,e,m){
  let distance=m.length;
  const radius=e.r*.89;
  for(const o of g.land.near(m.x,m.y,distance+radius)){
    if(!o.solid||o.dead||o.germ!=null||m.kind==='charge'&&breakable(o))continue;
    const dx=o.x-m.x,dy=o.y-m.y,r=radius+o.r;
    const s=dy*m.cos-dx*m.sin,f=dx*m.cos+dy*m.sin;
    if(abs(s)>r||f<=0)continue;
    distance=min(distance,max(0,f-Math.sqrt(r*r-s*s)-.5));
  }
  return distance;
}

export function plan(g,e,kind){
  const p=g.p,l=g.run.level,q=ease(l,16,100);
  const fox=kind==='pounce',charge=kind==='charge',quake=kind==='quake';
  const dx=p.x-e.x,dy=p.y-e.y,dist=hypot(dx,dy);
  // Lead is computed once. Turning back after seeing the lane is a counter.
  const lead=(fox?.26+.28*q:charge?.15+.23*q:quake?0:.08)*ease(dist,62,213);
  const aim=atan2(dy,dx),forecast=atan2(dy+p.vy*lead,dx+p.vx*lead);
  const a=aim+clamp(wrap(forecast-aim),-.66,.66);
  const m={
    kind,x:e.x,y:e.y,a,cos:cos(a),sin:sin(a),side:e.side,
    line:fox||charge,radius:fox?35:charge?54:quake?216+27*q:247+29*q,
    half:quake?PI:1.56+.24*q,
    wind:fox?.71-.12*q:charge?.96-.16*q:quake?.98-.11*q:.91-.16*q,
    active:quake?.24:.255,rest:fox?.49:charge?.9:.82,
    power:fox?1.02+.25*q:quake?1.42+1.25*q:charge?1.36+1.06*q:1.28+.96*q,
    length:0,spent:false
  };
  if(m.line){
    m.length=fox?clamp(dist+78,210,338):clamp(dist+91,308,478);
    m.length=clearDistance(g,e,m);
    if(m.length<dist-m.radius*.75)return null;
    m.active=m.length/(fox?991:1080+170*q);
  }
  return m;
}

function start(g,e,m){
  e.state='wind';e.timer=m.wind;e.move=m;e.a=m.a;
  e.vx=e.vy=e.kx=e.ky=0;
  g.sound('warn',m.kind==='pounce'?1.16:m.kind==='charge'?.75:m.kind==='sweep'?.88:.63);
}
// One shared schedule per pack prevents a cluster of identical enemies from
// stacking on a frame. Higher levels shorten the gaps, not the invulnerability.
export function tryThreat(g,e,d){
  if(e.boss)return g.waves.direct(g,e,d);
  if(!e.kind||e.kind>=3||e.kind===1&&(g.ring||g.run.level<23)){
    // A field fox below 23 only has a short, non-predictive lunge. In a
    // trial the tier owns the fox tell even if the hero is level twelve.
    if(e.kind===1&&!g.ring&&g.run.level<23)return false;
    const m=openAttack(g,e,d);
    if(!reserve(g,e,m,contains))return false;
    prepareMask(g,e,m);return true;
  }
  const l=g.run.level,fox=e.kind===1;
  if((fox?l<23:l<16)||!e.kind||g.p.down||d<1||d>(fox?239:365))return false;
  const w=g.waves,t=g.time,c=g.cam;
  if(t<w.nextTell||t<(fox?w.nextFox:w.nextHeavy)||t<(e.restUntil||0))return false;
  if(abs(e.x-c.x)>c.halfW-e.r-9||e.y-c.y < -c.halfH+e.r*2.45+10||e.y-c.y>c.halfH-e.r)return false;
  const surge=w.phase===3,amount=l>=30?2:1;
  let active=0,large=0;
  for(const other of g.foes)if(committed(other)){
    active++;if(other.elite)large++;
  }
  if(active>=amount||!fox&&large&&l<90&&!(surge&&l>=70))return false;
  const q=ease(l,16,100);
  const kind=fox?'pounce':e.turnBack&&d<=228+27*q?'sweep':l>=27&&(w.moveIndex%3===1||w.moveIndex%8===6)&&d<338+24*q?'charge':
    l>=21&&w.moveIndex%3===2?'sweep':'quake';
  if(kind==='quake'&&d>195+29*q||kind==='sweep'&&d>228+27*q||fox&&d>198+38*q)return false;
  const m=plan(g,e,kind);
  if(e.turnBack&&m?.kind==='sweep')returningSweep(m);
  if(!reserve(g,e,m,contains))return false;
  start(g,e,m);
  const gap=surge?.83:w.phase===4?1.39:1;
  w.nextTell=t+(1.03-.47*q)*gap;
  if(fox)w.nextFox=t+(4.95-3.04*q)*gap;
  else{
    w.moveIndex++;
    w.nextHeavy=t+(6.45-3.71*ease(l,16,58)-1.46*ease(l,56,100))*gap;
  }
  return true;
}
function smash(g,e){
  const m=e.move;
  for(const o of g.land.near(e.x,e.y,e.r+4)){
    if(!o.solid||o.dead||o.germ!=null||!breakable(o)||hypot(e.x-o.x,e.y-o.y)>e.r+o.r)continue;
    o.hp=0;o.dead=true;o.stun=0;o.hitA=m.a;o.tilt=1.2;o.flash=.085;
    o.fall=o.deathTime=o.mat==='tree'?.435:.309;
    g.land.mark(o);g.editRev++;g.changed.add(o);
    // No player XP, damage text, healing or kill credit for a terrain impact.
    const wood=o.mat==='tree';
    for(let i=0;i<(g.fx.reduced?4:13);i++){
      const a=m.a+rand(-1.4,1.4),v=rand(85,280);
      g.fx.particle(wood?'leaf':'ink',o.x,o.y,15,v*cos(a),v*sin(a),rand(52,250),540,
        wood?(i%2?'#894a25':'#c69845'):i%2?'#234346':'#61757a',rand(2,6),rand(.23,.54));
    }
    g.fx.flash(o.x,o.y,14,34,m.a,'#ffd190',.114);
    g.sound(wood?'crack':'stone',.82);
  }
}
function detonate(g,e){
  const m=e.move,fx=g.fx,quake=m.kind==='quake';
  if(m.line){g.sound(e.elite?'heavy':'swish',e.elite?.74:1.42);return}
  g.sound(quake?'stone':'heavy',quake?.66:.73);
  if(quake){
    fx.ring(e.x,e.y,3,m.radius,'#ce3c1e',.28);
    fx.ring(e.x,e.y,2,m.radius*.9,'#ffe2a4',.24);
    fx.stain(e.x,e.y,78,'#501820',1.15);
  }
  fx.flash(e.x,e.y,15,quake?90:67,m.a,'#ffac60',.165);
  if(contains(m,g.p.x,g.p.y))fx.shakeAt(m.a,quake?2.85:1.68);
  const n=fx.reduced?7:24;
  for(let i=0;i<n;i++){
    const a=m.a+m.half*(2*i/n-1),v=rand(148,428),r=m.radius*rand(.34,.88);
    fx.particle(i%4?'ink':'leaf',e.x+cos(a)*r,e.y+sin(a)*r,6,v*cos(a),v*sin(a),rand(43,171),498,
      i%4?'#4b1f1b':'#f35121',rand(2,6),rand(.15,.4));
  }
}
// A swing resolves once when the tell completes. A rushing body instead
// sweeps a capsule between successive fixed ticks and consumes one hit,
// including a successful roll through its path.
export function advanceThreat(g,e,dt){
  const m=e.move,p=g.p;
  e.anim+=dt*(e.state==='rush'?13:3.45);
  if(e.state==='wind'){
    if(!foeVisible(g,e)||e.withdraw){cancelMove(e);return}
    if(e.timer>0)return;
    e.state='rush';e.timer+=m.active;
    detonate(g,e);
    if(!m.line&&!m.branch){
      m.spent=true;
      if(contains(m,p.x,p.y)){
        const before=g.stats.hurt;g.wound(e,m.power);m.struck=g.stats.hurt>before;
      }
      if(e.boss&&!p.down)g.waves.impact(g,e,m);
    }
  }
  if(e.state!=='rush'||p.down)return;
  if(m.kind==='arrow'){flight(g,e,m);return}
  if(m.branch&&!m.spent){
    const to=clamp(1-e.timer/m.active),from=m.progress||0;
    const u=wrap(atan2(p.y-m.y,p.x-m.x)-m.a)*m.side/(2*m.half)+.5;
    if(u>=from-.033&&u<=to+.033&&contains(m,p.x,p.y)){
      m.spent=true;g.wound(e,m.power);
    }
    m.progress=to;
  }
  if(m.line){
    const to=m.length*clamp(1-e.timer/m.active),from=(e.x-m.x)*m.cos+(e.y-m.y)*m.sin;
    e.x=m.x+m.cos*to;e.y=m.y+m.sin*to;
    if(e.elite)smash(g,e);
    if(!m.spent){
      const h=clamp((p.x-m.x)*m.cos+(p.y-m.y)*m.sin,from,to);
      if(hypot(p.x-m.x-h*m.cos,p.y-m.y-h*m.sin)<=m.radius){
        const before=g.stats.hurt;
        m.spent=true;g.wound(e,m.power);m.struck=g.stats.hurt>before;
      }
    }
    if(e.smear<=0){
      e.smear=.031;g.fx.stain(e.x,e.y,e.r*.72,'#792720',.32);
    }
  }
  if(e.move===m&&e.timer<=0){
    finishMove(g,e,m);
  }
}

// Gold means the impact is close. This is a visual signal, not the
// beginning of invulnerability. Keep it independent of the attack wind-up.
export const warnAt=move=>move?.kind==='quake' ? .375 : .33;
