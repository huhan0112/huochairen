import {openAttack,reserve,prepareMask,cancelMove,finishMove,flight,returningSweep,pathOpen,laneLimit} from './duel.js';
import {foeVisible} from './encounter.js';
import {inField,resisting} from './field-balance.js';
// Attack geometry belongs to simulation and dodge checks. The renderer
// only needs the action and its timing, never the predicted footprint.
import {PI,TAU,abs,atan2,clamp,cos,sin,ease,hypot,min,max,mix,rand,wrap} from './math.js';

const breakable=o=>o.mat==='tree'||o.kind==='rock'||o.kind==='rocks';
export const committed=e=>!!e.move&&!e.dead&&(e.state==='wind'||e.state==='rush');
export const primed=e=>committed(e)&&e.elite;
export function contains(m,x,y){
  const dx=x-m.x,dy=y-m.y,f=dx*m.cos+dy*m.sin,s=dy*m.cos-dx*m.sin;
  if(m.line)return (f-clamp(f,0,m.length))**2+s*s<=m.radius*m.radius;
  return dx*dx+dy*dy<=m.radius*m.radius&&(m.kind==='quake'||abs(atan2(s,f))<=m.half);
}
// Credit is also used for loot. Raise the healing threshold independently.
export function healInterval(level,age){
  const old=8+Math.floor(level*.52)+min(6,Math.floor(age/600));
  return max(4*Math.round(14+.04*(level-1)),old+Math.round(51*ease(level,30,85)));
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
function proposal(g,e,d){
  if(inField(g)&&(e.stepUntil>g.time||e.retryThreat>g.time||
    e.yieldUntil>g.time||e.feintUntil>g.time||e.kind===3&&e.retreatUntil>g.time))return null;
  if(!e.kind||e.kind>=3||e.kind===1&&(g.ring||g.run.level<23||e.returnUntil>g.time)){
    const m=openAttack(g,e,d);
    return m?{e,m,ordinary:true}:null;
  }
  const l=g.run.level,fox=e.kind===1;
  if((fox?l<23:l<16)||!e.kind||g.p.down||d<1||d>(fox?239:365))return false;
  const w=g.waves,t=g.time,c=g.cam;
  if(t<w.nextTell||t<(fox?w.nextFox:w.nextHeavy)||t<(e.restUntil||0))return false;
  if(abs(e.x-c.x)>c.halfW-e.r-9||e.y-c.y < -c.halfH+e.r*2.45+10||e.y-c.y>c.halfH-e.r)return false;
  const q=ease(l,16,100);
  const brace=inField(g)&&!fox&&d<132&&resisting(e,t);
  const kind=fox?'pounce':brace?'quake':e.turnBack&&d<=228+27*q?'sweep':l>=27&&(w.moveIndex%3===1||w.moveIndex%8===6)&&d<338+24*q?'charge':
    l>=21&&w.moveIndex%3===2?'sweep':'quake';
  if(kind==='quake'&&d>195+29*q||kind==='sweep'&&d>228+27*q||fox&&d>198+38*q)return false;
  const m=plan(g,e,kind);
  if(e.turnBack&&m?.kind==='sweep')returningSweep(m);
  return m?{e,m,ordinary:false}:null;
}
function commit(g,{e,m,ordinary}){
  const t=g.time,w=g.waves,l=g.run.level,fox=e.kind===1,q=ease(l,16,100);
  if(!reserve(g,e,m,contains)){
    if(inField(g)){
      e.retryThreat=t+.075;
      if(m.follow)e.returnUntil=0;
    }
    return false;
  }
  e.waitingSince=null;
  if(ordinary){prepareMask(g,e,m);return true}
  start(g,e,m);
  const gap=w.phase===3?.83:w.phase===4?1.39:1;
  w.nextTell=t+(1.03-.47*q)*gap;
  if(fox)w.nextFox=t+(4.95-3.04*q)*gap;
  else{
    w.moveIndex++;
    w.nextHeavy=t+(6.45-3.71*ease(l,16,58)-1.46*ease(l,56,100))*gap;
  }
  return true;
}
export function tryThreat(g,e,d){
  if(e.boss)return g.waves.direct(g,e,d);
  const row=proposal(g,e,d);
  return !!row&&commit(g,row);
}

// Field actors finish all movement before competing for a new tell. A
// failed reservation never blocks a different candidate in this same tick.
export function chooseThreat(g){
  const t=g.time,p=g.p,queue=[];
  if(p.down)return null;
  for(const e of g.foes){
    if(e.dead||e.withdraw||e.lastChance||e.dummy||e.state!=='chase'||e.open>0||e.brokenUntil>t||!foeVisible(g,e)){
      e.waitingSince=null;continue;
    }
    const d=hypot(p.x-e.x,p.y-e.y);
    if(d>(e.kind===3?485:e.kind===2?365:e.kind===4?192:e.kind===1?250:116)){
      e.waitingSince=null;continue;
    }
    if(e.kind===1&&e.returnUntil>t&&!pathOpen(g,e,p)){e.returnUntil=0;e.waitingSince=null;continue}
    if(t<g.waves.nextTell||e.stun>0||e.move||e.pendingStand)continue;
    const row=proposal(g,e,d);
    if(!row)continue;
    if(!row.m.line&&!pathOpen(g,e,p)){e.waitingSince=null;continue}
    if(e.kind===0&&g.run.level>=10&&!e.feinted&&!row.m.counter&&e.id%3===1&&d>79){
      e.feinted=true;e.feintUntil=t+.19;continue;
    }
    const priority=row.m.counter||row.m.follow||resisting(e,t)?0:e.elite?1:e.paired?2:3;
    row.since=e.waitingSince??=t;
    row.priority=max(0,priority-Math.floor((t-row.since)/.8));
    queue.push(row);
  }
  queue.sort((a,b)=>a.priority-b.priority||a.since-b.since||a.e.id-b.e.id);
  for(const row of queue)if(commit(g,row))return row.e;
  return null;
}
export function planRetreat(g,e,d,direct){
  if(d>=203||g.time<(e.nextRetreat||0)||e.retreatUntil>g.time)return;
  e.nextRetreat=g.time+2.8;
  for(const turn of [PI+.4*e.side,PI-.4*e.side,1.46*e.side,-1.46*e.side]){
    const a=direct+turn,side=abs(turn)<2,length=side?49:96;
    const test={x:e.x,y:e.y,length,cos:cos(a),sin:sin(a)};
    if(laneLimit(g,test,e.r)<length-1)continue;
    if(g.foes.some(f=>f!==e&&!f.dead&&hypot(f.x-e.x-test.cos*length,f.y-e.y-test.sin*length)<f.r+e.r))continue;
    e.retreatA=a;e.retreatUntil=g.time+(side?.21:.43);
    return;
  }
  e.retreatUntil=0;
}
export function formTeams(g){
  const ready=e=>!e.withdraw&&!e.lastChance&&!e.dead&&e.state!=='born'&&!(e.brokenUntil>g.time);
  const team=g.foes.filter(ready).sort((a,b)=>a.id-b.id);
  for(const e of g.foes){e.paired=false;e.coverTarget=null;e.coverPoint=null}
  const archers=team.filter(e=>e.kind===3),foxes=team.filter(e=>e.kind===1);
  for(const group of [archers,foxes])for(let i=0;i<group.length;i++){
    const e=group[i];
    if(group.length>1&&e.state==='chase'&&!(e.returnUntil>g.time))e.side=i%2?1:-1;
  }
  const knife=team.find(e=>e.kind===0&&hypot(e.x-g.p.x,e.y-g.p.y)<164);
  if(knife)for(const fox of foxes){
    const dx=fox.x-g.p.x,dy=fox.y-g.p.y;
    if(hypot(dx,dy)<255&&abs((knife.x-g.p.x)*dy-(knife.y-g.p.y)*dx)>5200)fox.paired=knife.paired=true;
  }
  for(const shield of team){
    if(shield.kind!==4||shield.state!=='chase'||shield.open>0)continue;
    const distance=e=>hypot(e.x-g.p.x,e.y-g.p.y);
    const ally=archers.filter(e=>distance(e)<410&&hypot(e.x-shield.x,e.y-shield.y)<236)
      .sort((a,b)=>distance(a)-distance(b)||a.id-b.id)[0];
    if(!ally)continue;
    const range=distance(ally)||1,reach=Math.min(74,range*.46);
    const x=ally.x+(g.p.x-ally.x)*reach/range,y=ally.y+(g.p.y-ally.y)*reach/range;
    shield.coverTarget=ally.id;shield.coverPoint={x,y};
    if(hypot(shield.x-x,shield.y-y)<28)shield.paired=ally.paired=true;
  }
}
function smash(g,e){
  const m=e.move;
  for(const o of g.land.near(e.x,e.y,e.r+4)){
    if(!o.solid||o.dead||o.germ!=null||!breakable(o)||hypot(e.x-o.x,e.y-o.y)>e.r+o.r)continue;
    o.hp=0;o.dead=true;o.stun=0;o.hitA=m.a;o.tilt=1.2;o.flash=.085;
    o.fall=o.deathTime=o.mat==='tree'?.435:.60;
    g.land.mark(o);g.editRev++;g.changed.add(o);
    if(o.kind==='rock'||o.kind==='rocks')g.jianghu?.broken(g,o);
    // No player XP, damage text, healing or kill credit for a terrain impact.
    const wood=o.mat==='tree';
    for(let i=0;i<(g.fx.reduced?3:wood?10:7);i++){
      const a=m.a+rand(-1.4,1.4),v=rand(85,280);
      g.fx.particle(wood?'leaf':'grit',o.x,o.y,15,v*cos(a),v*sin(a),rand(52,250),540,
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
    fx.stain(e.x,e.y,78,'#501820',1.15);
  }
  fx.flash(e.x,e.y,15,quake?90:67,m.a,'#ffac60',.165);
  if(contains(m,g.p.x,g.p.y))fx.shakeAt(m.a,quake?2.85:1.68);
  const n=fx.reduced?7:24;
  for(let i=0;i<n;i++){
    const a=m.a+i*2.4,v=rand(84,227),r=e.r*rand(.14,.64);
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
    // A thrust can send the tip ahead of the body. Sweep only the distance
    // travelled by the tip since the last tick, never the trailing blade.
    const to=m.length*clamp(1-e.timer/m.active);
    const from=m.bodyTravel?m.progress||0:(e.x-m.x)*m.cos+(e.y-m.y)*m.sin;
    const body=m.bodyTravel?m.bodyTravel(to,m.length):to;
    if(m.bodyTravel)m.progress=to;
    e.x=m.x+m.cos*body;e.y=m.y+m.sin*body;
    if(e.elite)smash(g,e);
    if(!m.spent){
      const h=clamp((p.x-m.x)*m.cos+(p.y-m.y)*m.sin,from,to);
      if(hypot(p.x-m.x-h*m.cos,p.y-m.y-h*m.sin)<=m.radius){
        const before=g.stats.hurt;
        m.spent=true;g.wound(e,m.power);m.struck=g.stats.hurt>before;
      }
    }
  }
  if(e.move===m&&e.timer<=0){
    finishMove(g,e,m);
  }
}

// Gold means the impact is close. This is a visual signal, not the
// beginning of invulnerability. Keep it independent of the attack wind-up.
export const warnAt=move=>move?.kind==='quake' ? .375 : .33;
