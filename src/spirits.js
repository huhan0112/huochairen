import {enemyProfile,foeVisible} from './encounter.js';
import {pathOpen} from './duel.js';
import {inField,resisting,advanceResponse,clearResponse} from './field-balance.js';
import {PI,TAU,HERO_SCALE,cos,sin,clamp,dist,angleMix,atan2,hypot,rand,exp,min,max,mix,ease,decay} from './math.js';

import {advanceThreat,committed,tryThreat,chooseThreat,planRetreat,formTeams} from './threats.js';
const DEF=[
  {r:20,hp:1.0,speed:166,reach:49,windup:.44,dur:.16,power:266},
  {r:22,hp:1.93,speed:189,reach:133,windup:.56,dur:.212,power:792},
  {r:33,hp:6.35,speed:119,reach:95,windup:.79,dur:.24,power:384},
  {r:22,speed:157,reach:474,windup:1.05,dur:.3,power:0},
  {r:28,speed:132,reach:185,windup:.82,dur:.35,power:0}
];
export function spawn(g,x,y,kind,instant=false){
  const def=DEF[kind],spread=rand(.92,1.08);
  const profile=enemyProfile(g,kind),hp=profile.hp;
  const e={...def,...profile,kind,id:++g.seq,mat:'shade',elite:kind===2,x,y,r:def.r*spread,
    maxHp:hp,dead:false,vx:0,vy:0,kx:0,ky:0,a:atan2(g.p.y-y,g.p.x-x),
    state:instant?'chase':'born',timer:instant?0:.32,phase:rand(0,TAU),
    speed:def.speed*spread,anim:rand(0,TAU),side:Math.random()<.5?-1:1,
    flash:0,stun:0,fall:0,tilt:0,hurt:0,hitA:0,smear:0};
  g.land.separate(e,e.r);
  g.foes.push(e);return e;
}
// Steer around the near side of a blocker. Keep the chosen side per enemy so
// head-on approaches do not oscillate when two masks separate.
function steer(e,a,near){
  const dx=cos(a),dy=sin(a);
  let turn=0;
  for(const o of near){
    if(!o.solid||o.dead)continue;
    const x=o.x-e.x,y=o.y-e.y,d=hypot(x,y),r=o.r+e.r*.91;
    if(d>r+50||x*dx+y*dy<=-.01)continue;
    const lateral=x*dy-y*dx;
    if(Math.abs(lateral)>r+2)continue;
    const factor=1-ease(Math.abs(lateral)/r,.72,1);
    const t=(Math.abs(lateral)<.8?e.side:Math.sign(lateral))*factor*1.36;
    if(Math.abs(t)>Math.abs(turn))turn=t;
  }
  return a+turn;
}
export function swarm(g,dt){
  const p=g.p,land=g.land,foes=g.foes;
  g.flow=mix(g.flow||0,(p.action?.kind==='dash'||p.action?.kind==='roll')?1:p.run,decay(4,dt));
  const refuge=g.jianghu?.towns?.safe(g);
  if(!refuge)g.waves.update(g,dt,spawn);
  else if(g.arrows?.length)g.arrows=g.arrows.filter(e=>e.mission&&g.saga?.battle?.id===e.mission);
  const retreatTime=Math.max(g.waves.phase===4?g.waves.resting:0,g.waves.breakOff||0);
  const resting=g.waves.phase===4||retreatTime>0;
  const wild=inField(g);
  if(wild){
    if(!resting)formTeams(g);
    for(const arrow of g.arrows||[]){
      arrow.timer-=dt;advanceThreat(g,arrow,dt);
      if(p.down)return;
    }
    if(g.arrows?.length)g.arrows=g.arrows.filter(e=>e.move);
  }
  for(let j=foes.length-1;j>=0;j--){
    const e=foes[j];
    if(refuge&&!e.mission&&!e.dead&&!e.withdraw){e.move=null;e.state='chase';e.withdraw=dt}
    const dx=p.x-e.x,dy=p.y-e.y,d=hypot(dx,dy);
    const behind=g.flow>.4 && dx*cos(p.moveA)+dy*sin(p.moveA)>120;
    const passed=behind && (Math.abs(e.x-g.cam.x)>g.cam.halfW+112||Math.abs(e.y-g.cam.y)>g.cam.halfH+139);
    if(e.dead&&e.fall<=0 || !g.ring&&!committed(e)&&(passed || d>max(1420,hypot(g.cam.halfW,g.cam.halfH)+378))){
      foes.splice(j,1);continue;
    }
    // A wider camera used to keep a moving tail of dozens of distant
    // pursuers forever. Drop pursuit after sustained separation, even if
    // the player is zoomed far out. Brief rolls and reversals do not count.
    if(!g.ring&&e.state==='chase'&&!e.dead&&!e.withdraw){
      const far=behind&&d>(e.elite?595:445)&&dx*cos(p.moveA)+dy*sin(p.moveA)>d*.61;
      e.lag=far?(e.lag||0)+dt:max(0,(e.lag||0)-dt*3);
      // A runner should be able to leave an encounter. Don't let a harmless
      // tail occupy the whole muster after it has lost the player.
      e.separation=d>294&&g.time-g.lastCombat>2.8?(e.separation||0)+dt:0;
      if((e.separation>5.3&&behind)||e.separation>12)e.withdraw=dt;
      if(e.lag>(e.elite?1.95:1.12))e.withdraw=dt;
    }
    if(e.open>0)e.open=max(0,e.open-dt);
    if(e.dummy&&!e.dead){
      e.anim+=dt*2.5;e.kx=e.ky=e.vx=e.vy=0;
      if(e.state==='recover'&&(e.timer-=dt)<=0)e.state='chase';
      continue;
    }
    if(wild){
      advanceResponse(e,g.time);
      if((resting||e.lastChance)&&!e.mission&&!committed(e)){
        clearResponse(e);
        if(!e.withdraw&&!e.dead&&e.elite&&e.hp<=e.maxHp*.25&&d<370&&foeVisible(g,e)){
          e.lastChance??=g.time+2;
          if(g.time>=e.lastChance)e.withdraw=dt;
        }else if(!e.withdraw&&!e.dead)e.withdraw=dt;
      }
    }
    if(e.stun>0){
      // Only the original hit stop pauses recovery. Subsequent taps still
      // show impact without restarting or shortening the punish window.
      if(e.pendingStand&&e.state==='recover'&&g.time>=e.pendingStand.resumeAt)e.timer=max(0,e.timer-dt);
      continue;
    }
    e.hurt=max(0,e.hurt-dt);e.smear-=dt;
    e.timer-=dt;
    if(committed(e)){
      advanceThreat(g,e,dt);
      if(p.down)return;
      continue;
    }
    let speed=0,obstacles=null;
    if(e.dead){e.vx=e.vy=0}
    else if((e.withdraw||!wild&&retreatTime>(d<245?2.3:.65)+.13*e.phase)
        &&e.state!=='wind'&&e.state!=='rush'){
      // A departing shade remains strikeable until the ink fades. No kill,
      // XP or on-kill healing is awarded for simply waiting it out.
      e.withdraw=(e.withdraw||0)+dt;
      if(e.withdraw>=1.22){foes.splice(j,1);continue}
      e.a=angleMix(e.a,atan2(-dy,-dx),decay(12,dt));
      speed=e.speed*1.45;
    }
    else if(e.state==='born'){if(e.timer<0)e.state='chase'}
    else if(e.state==='chase'){
      const direct=atan2(dy,dx);
      if(!wild&&!resting&&tryThreat(g,e,d))continue;
      if(!wild&&!g.ring&&e.elite&&g.run.level<16&&!resting&&d<e.reach&&
         !p.down&&d>1&&e.hurt<=0&&foeVisible(g,e)&&g.time>=g.waves.nextTell&&
         !foes.some(b=>!b.dead&&b!==e&&(b.state==='wind'||b.state==='rush'))&&pathOpen(g,e,p)){
        g.waves.nextTell=g.time+.6;
        e.state='wind';e.timer=e.windup;
        e.a=direct;e.vx=e.vy=0;e.fired=false;
        if(e.kind>0)g.sound('warn',e.elite?.73:1);
      }else{
        // Running enemies cut toward the path ahead. Their wind-up always
        // remains visible and locks the heading before the actual rush.
        const lead=g.flow*ease(d,140,510)*((e.elite?.67:.39)+.33*ease(d,310,845));
        const path=lead>.015?atan2(dy+p.vy*lead,dx+p.vx*lead):direct;
        // Split only on approach. Within sword reach commit to either flank.
        const flank=e.kind===1?e.side*(wild?.33+.31*ease(g.run.level,5,58):ease(g.run.level,16,58)*.64)*ease(d,115,300):0;
        // One broad phase covers steering and the small movement of this
        // tick. Do not retain scenery references across streaming or regrowth.
        obstacles=land.near(e.x,e.y,e.r+51);
        let steering=path+flank+sin(g.time*2+e.phase)*.12;
        let backstep=false;
        const stepping=wild&&!resting&&e.stepUntil>g.time&&resisting(e,g.time);
        if(stepping)steering=direct+e.side*(e.kind===1?2.44:1.42);
        if(e.kind===3&&d<438&&!(e.yieldUntil>g.time)){
          if(g.time>=(e.senseAt||0)){
            e.senseAt=g.time+.12;e.lineOfSight=pathOpen(g,e,p);
          }
          if(wild)planRetreat(g,e,d,direct);
          else if(d<163&&g.time>=(e.nextRetreat||0)){
            e.nextRetreat=g.time+4;e.retreatUntil=g.time+.43;
          }
          backstep=(e.retreatUntil||0)>g.time;
          steering=backstep?(wild&&Number.isFinite(e.retreatA)?e.retreatA:direct+PI):direct+(e.lineOfSight?1.54*e.side:.96*e.side);
        }
        if(e.kind===4&&d<218)steering=direct;
        const cover=wild&&!resting&&e.coverPoint;
        if(cover)steering=atan2(cover.y-e.y,cover.x-e.x);
        const yielding=wild&&(e.yieldUntil>g.time||e.lastChance>g.time);
        if(yielding)steering=direct+PI+.4*e.side;
        const angle=steer(e,steering,obstacles);
        e.a=angleMix(e.a,stepping||yielding||cover||e.kind===3&&d<438?direct:angle,decay(e.kind===4?2.9:11,dt));
        speed=e.speed*(1+e.resolve*.28+e.resolve*(e.elite?.48:.13))*(e.hurt>0?(wild?.55:.15):1);
        speed*=1.05+(.46+(e.elite?.91:.26)*g.flow)*ease(d,270,650);
        // Crossing the new, wider outskirts should not consume the whole
        // skirmish. Decelerate to the old run speed before reaching the player.
        speed*=1+.53*ease(d,315,770);
        if(yielding){e.walkA=angle;speed=e.speed*(e.lastChance>g.time?.39:1.1)}
        else if(cover){e.walkA=angle;speed*=ease(hypot(cover.x-e.x,cover.y-e.y),9,67)}
        else if(e.feintUntil>g.time){e.walkA=direct;speed=27}
        else if(stepping){
          e.walkA=angle;speed=e.speed*(e.kind===1?1.52:1.33);
        }else if(e.kind===3&&d<438){
          speed*=backstep?1.65:e.lineOfSight?.33:.91;
          e.walkA=angle;
        }else e.walkA=null;
        if(e.kind===4&&d<100)speed*=wild&&d>59?.68:.35;
        if(e.boss&&d<112)speed*=.25;
        if(!g.ring&&d>270&&!yielding&&!cover)speed=max(speed,(g.flow>.45?390:260)*ease(d,260,485));
        // If terrain blocks our line for a full second, deliberately take
        // a lateral step. The next sample can choose a fresh approach.
        if(Math.abs(e.x-(e.sampleX??e.x))+Math.abs(e.y-(e.sampleY??e.y))>27||d<135||e.sampleAt==null){
          e.sampleX=e.x;e.sampleY=e.y;e.sampleAt=g.time;
        }else if(g.time-e.sampleAt>1.05){
          e.detourUntil=g.time+.52;e.sampleAt=g.time;e.side*=-1;
        }
        if(!stepping&&!backstep&&!cover&&!yielding&&g.time<e.detourUntil)e.walkA=direct+e.side*1.42;
      }
    }else if(e.state==='wind'){
      if(e.timer>.22)e.a=angleMix(e.a,atan2(dy,dx),decay(7,dt));
      speed=-21;
      if(e.timer<=0){e.state='rush';e.timer=e.dur}
    }else if(e.state==='rush'){
      speed=e.power;
      if(!e.fired&&d<e.r+(e.elite?39:16)){
        e.fired=true;
        g.wound(e);
        if(p.down)return;
      }
      if(e.timer<0){e.state='recover';e.timer=e.elite?.68:.48}
    }else if(e.state==='recover'){
      speed=wild&&e.kind===1&&e.returnUntil>g.time?-124:-23;
      if(e.timer<0)e.state='chase';
    }
    const rate=decay(e.state==='rush'?61:17,dt);
    const walk=e.state==='chase'&&!e.withdraw?(e.walkA??e.a):e.a;
    e.vx=mix(e.vx,speed*cos(walk),rate);
    e.vy=mix(e.vy,speed*sin(walk),rate);
    e.x+=dt*(e.vx+e.kx);e.y+=dt*(e.vy+e.ky);
    e.kx*=exp(-8.7*dt);e.ky*=exp(-8.7*dt);
    e.anim+=dt*(3.3+Math.abs(speed)*.047);
    if(e.dead)continue;
    if(e.state!=='rush'&&e.smear<=0&&d<845&&Math.abs(speed)>48){
      e.smear=rand(.14,.26);
      g.fx.stain(e.x,e.y,e.r*rand(.12,.4),'#243c43',.45);
    }
    for(let i=j+1;i<foes.length;i++){
      const b=foes[i];if(b.dead)continue;
      const rx=e.x-b.x,ry=e.y-b.y,r=(e.r+b.r)*1.09;
      const sq=rx*rx+ry*ry;
      if(sq>=r*r||sq<.00001)continue;
      const h=(r/Math.sqrt(sq)-1)*.27;
      if(committed(b)){e.x+=rx*h*2;e.y+=ry*h*2}
      else {e.x+=rx*h;e.y+=ry*h;b.x-=rx*h;b.y-=ry*h}
    }
    if(d<e.r+14*HERO_SCALE&&!p.down&&d>0&&(e.boss||e.elite||!(g.tailwind>g.time))&&!(p.action?.kind==='dash'||p.action?.kind==='roll')){
      const push=(e.r+14*HERO_SCALE-d)*.4;
      e.x-=push*dx/d;e.y-=push*dy/d;
    }
    land.separate(e,e.r*.89,1,obstacles);
  }
  if(wild&&!resting)chooseThreat(g);
}
