import {clamp,cos,sin,abs,hypot,ease,decay,mix,wrap} from './math.js';
import {brakeFeet} from './gait.js';

// One sample per unfrozen player tick. These timers never own player input,
// collision history, equipment, or the attack clock.
export function advanceMotion(g,dt,input){
  const p=g.p,ac=p.action,walking=!!(input.mx||input.my);
  const m=p.motion??={weapon:p.knotBlade||p.weapon,a:p.a,walk:false,turn:0,
    launch:1,stop:1,swap:2,finish:2,hit:1,injury:0,hurt:0,idle:0,attack:false,release:0};
  // Release a gesture over the first frames of a new action. Snapshot
  // offsets just once so haste substeps cannot accumulate the previous pose.
  if(ac!==m.action){
    const q=p.pose;
    m.exit=null;
    if(ac&&q?.display){
      m.exit={};
      for(const k of offsets)m.exit[k]=(q.display.c[k]||0)-(q.c[k]||0);
    }
    m.action=ac;
  }
  const speed=hypot(p.vx,p.vy);
  m.amount=g.fx.reduced?.46:1;
  m.launch+=dt;m.stop+=dt;m.hit+=dt;
  if(m.release>0){
    m.release=Math.max(0,m.release-dt);
    if(!m.release)m.finish=m.swap=2;
  }else{m.swap+=dt;m.finish+=dt}
  const angle=wrap(p.a-m.a);
  m.turn=mix(m.turn,!ac?clamp(angle/(15*dt),-1,1):0,decay(23,dt));
  m.a=p.a;
  if(walking||ac||m.stop>=.31)m.brake=null;
  if(walking&&!m.walk){m.launch=0;m.stop=1}
  if(!walking&&!ac&&m.walk&&m.speed>48){
    brakeFeet(p,m,dt);
    m.stop=0;m.stopA=m.moveA;m.stopPower=clamp(m.speed/280);m.launch=1;
  }
  m.walk=walking;m.speed=speed;m.moveA=p.moveA;
  m.carry=mix(m.carry||0,ease(p.run,.02,.32),decay(walking?13:11,dt));
  if(m.weapon!==p.weapon){
    m.weapon=p.weapon;m.swap=m.release=0;m.pending=false;m.finish=2;
  }
  if(g.stats.hurt!==m.hurt){
    m.hurt=g.stats.hurt;
    if(p.wound>0){m.hit=0;m.hitA=p.recoilA;m.pending=false}
  }
  if(m.attack&&!ac&&m.swap>.02)m.pending=true;
  m.attack=ac?.kind==='attack';
  const free=!ac&&!walking&&m.hit>.47&&m.swap>.55;
  m.idle=free?m.idle+dt:0;
  const wounded=ease(p.hp/p.maxHP,.38,.16);
  m.injury=mix(m.injury,free?wounded:0,decay(free?5:25,dt));
  if(ac){
    m.launch=m.stop=1;m.turn=m.release=0;
    m.finish=m.swap=2;m.pending=false;
    return;
  }
  // Ignore practice targets. Once danger returns, blend only the outgoing
  // gesture away, leaving the new run, recoil or action free to start now.
  const alert=(m.pending||m.finish<1.44)&&g.foes.some(e=>!e.dead&&!e.withdraw&&!e.dummy&&
    (e.x-p.x)**2+(e.y-p.y)**2<(e.move?440:255)**2);
  if(walking||m.hit<.47||alert||wounded>.45&&m.pending){
    m.pending=false;
    if(!m.release&&(m.finish<1.44||m.swap<.82))m.release=.12;
  }else if(m.pending&&m.idle>(g.waves.defeated?.06:.29)){
    m.pending=false;m.finish=0;
  }
}

const offsets=['hip','chest','face','arm','sword','pitch','handZ','reach','off',
  'shiftX','shiftY','leanX','leanY','drop','collar','clutch','nod','fan','curl'];
const beat=(t,a,b,c,d)=>ease(t,a,b)*ease(t,d,c);
function lean(c,a,n){
  c.leanX+=cos(a)*n;c.leanY+=sin(a)*n;
}
function shift(c,a,n){
  c.shiftX+=cos(a)*n;c.shiftY+=sin(a)*n;
}

// A visual layer over the solved stance. Never write these values back to
// the controls consumed by chooseCut, changePose or swept contact.
export function actingControls(p,base){
  const m=p.motion,ac=p.action,w=p.weapon;
  if(!m||p.down||m.weapon!==w)return;
  const heavy=w.twoHanded,dual=w.dual,k=m.amount;
  if(ac){
    const t=clamp(ac.t/ac.dur),start=ac.cut?ac.cut.active[0]-.035:.2;
    const exit=m.exit?ease(t,start,0):0;
    const load=ac.cut?beat(t,0,start*.54,start*.6,start)*k:0;
    if(!exit&&!load)return;
    const c={...base};
    if(exit)for(const key of offsets)c[key]=(c[key]||0)+m.exit[key]*exit;
    if(load){
      // A long blade sits back into both knees. A light point lifts first.
      // Converge before the earliest possible trail or collision sample.
      const brace=heavy?1:dual?.18:.35;
      shift(c,ac.dir,-3.1*brace*load);lean(c,ac.dir,-3.4*brace*load);
      c.drop+=4.9*brace*load;c.handZ+=(heavy?-3.4:2.5)*load;
      c.pitch+=(heavy?-.088:.093)*load;
    }
    return c;
  }
  const turn=m.turn*k,launch=beat(m.launch,0,.055,.081,.24)*k*ease(m.speed,2,95);
  const stop=beat(m.stop,0,.066,.09,.3)*(m.stopPower||0)*k;
  const hit=beat(m.hit,0,.054,.092,.33)*k;
  const recover=beat(m.hit,.13,.26,.29,.48)*k;
  const injury=m.injury*(1-p.run)*k;
  const swap=m.swap,finish=m.finish;
  const gesture=m.release?k*ease(m.release,0,.12):k;
  if(abs(turn)<.001&&!launch&&!stop&&!hit&&!recover&&injury<.001&&swap>=.82&&finish>=1.44)return;
  const c={...base},a=c.face;
  c.hip+=.115*turn;c.chest-=.27*turn;c.arm-=.36*turn;
  c.sword-=(heavy?.56:dual?.34:.43)*turn;
  c.face+=.16*turn;c.drop+=abs(turn)*2.7;
  lean(c,a+Math.PI/2,-4.3*turn*p.run);
  if(launch){
    lean(c,p.moveA,6*launch);shift(c,p.moveA,3*launch);
    c.drop+=3.25*launch;c.pitch-=.127*launch;c.off+=7*launch;
  }
  if(stop){
    // Hips run past the heels, shoulders check backwards, tip follows.
    shift(c,m.stopA,5.5*stop);lean(c,m.stopA,-10.5*stop);
    c.drop+=4.65*stop;c.handZ+=5*stop;c.off-=8*stop;
    c.pitch+=(heavy?.13:.23)*stop;c.arm+=.28*stop;
  }
  if(hit||recover){
    const across=sin(m.hitA-a),along=cos(m.hitA-a);
    // Existing recoil supplies the initial displacement. Catch it on the
    // near knee, twist the far shoulder, then rise past neutral just once.
    const stagger=(hit-.32*recover)*(1-.59*p.run);
    lean(c,m.hitA,6.1*stagger);shift(c,m.hitA,5.8*stagger);
    c.chest+=.57*across*stagger;c.hip-=.17*across*stagger;
    c.face-=.34*across*stagger;c.nod=(.4+.6*along)*stagger;
    c.drop+=(8.4*hit+3.7*recover)*(1-.57*p.run);
    c.arm-=(.44*across+.23*along)*stagger;c.handZ-=8*stagger;
    c.pitch-=(.21+.18*along)*stagger;c.off+=15*stagger;
  }
  if(injury){
    const breath=.62+.24*sin(p.clock*5.6)+.14*sin(p.clock*11.2-.56);
    const fold=injury*(.7+.55*breath);
    c.clutch=clamp(injury*1.24);c.nod=fold;c.drop+=6.3*fold;
    lean(c,a,10.3*fold);c.chest-=.19*fold;
    c.handZ-=6.3*fold;c.pitch-=(heavy?.15:.49)*fold;c.off+=12*fold;
    if(dual)c.curl=-.43*fold;
  }
  if(swap<.82){
    const draw=beat(swap,0,.092,.121,.31)*gesture;
    c.reach-=10*draw;c.handZ+=8*draw;c.arm+=.54*draw;
    c.chest+=.27*draw;c.drop+=4.8*draw;
    if(heavy){
      const lift=beat(swap,.075,.32,.48,.82)*gesture;
      c.arm+=.39*lift;c.sword+=2.32*lift;c.pitch+=.74*lift;
      c.reach-=9.4*lift;c.handZ+=18*lift;c.chest-=.33*lift;
      c.drop+=3.3*lift;lean(c,a,3.8*lift);
    }else{
      const open=beat(swap,.08,.22,.24,.49)*gesture;
      c.sword+=1.19*draw-.62*open;c.pitch+=.65*open-.32*draw;
      c.handZ+=6*open;c.arm-=.37*open;
      if(dual)c.fan=beat(swap,.165,.32,.38,.61)*gesture;
    }
  }
  if(finish<1.44){
    const wind=beat(finish,0,.135,.15,.293)*gesture;
    const flick=beat(finish,.14,.305,.34,heavy?.87:.69)*gesture;
    c.chest+=.26*wind-.29*flick;c.arm-=.36*wind;
    c.handZ+=9*wind-4.5*flick;c.drop+=3.4*flick;
    c.arm+=(heavy?.37:.81)*flick;c.reach+=4*flick;
    c.sword+=-(heavy?.24:.53)*wind+(heavy?.66:1.33)*flick;
    c.pitch+=.35*wind-(heavy?.15:.68)*flick;
    if(dual)c.fan=beat(finish,.31,.47,.53,.91)*gesture;
    else if(!heavy){
      c.collar=beat(finish,.52,.82,1.03,1.44)*gesture;
      c.nod=.65*c.collar;c.chest-=.22*c.collar;
      c.pitch-=.48*c.collar;c.arm+=.48*c.collar;
    }
  }
  return c;
}
