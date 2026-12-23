import {PI,TAU,cos,sin,clamp,dist,angleMix,atan2,hypot,rand,exp,min,max,mix,ease,decay} from './math.js';

import {advanceThreat,committed,tryThreat} from './threats.js';
const DEF=[
  {r:16,hp:1.0,speed:103,reach:49,windup:.44,dur:.16,power:266},
  {r:19,hp:1.93,speed:148,reach:133,windup:.56,dur:.212,power:792},
  {r:33,hp:6.35,speed:85,reach:95,windup:.79,dur:.24,power:384}
];
export function spawn(g,x,y,kind,instant=false){
  const def=DEF[kind],spread=rand(.92,1.08);
  const hp=def.hp*g.difficulty.hp[kind];
  const e={...def,hp,strength:g.difficulty.damage,resolve:g.difficulty.resolve,kind,id:++g.seq,mat:'shade',elite:kind===2,x,y,r:def.r*spread,
    maxHp:hp,dead:false,vx:0,vy:0,kx:0,ky:0,a:atan2(g.p.y-y,g.p.x-x),
    state:instant?'chase':'born',timer:instant?0:.32,phase:rand(0,TAU),
    speed:def.speed*spread,anim:rand(0,TAU),side:Math.random()<.5?-1:1,
    flash:0,stun:0,fall:0,tilt:0,hurt:0,hitA:0,smear:0};
  g.land.separate(e,e.r);
  g.foes.push(e);return e;
}
// Steer around the near side of a blocker. Keep the chosen side per enemy so
// head-on approaches do not oscillate when two masks separate.
function steer(g,e,a){
  const dx=cos(a),dy=sin(a);
  const near=g.land.near(e.x,e.y,e.r+51);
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
  g.waves.update(g,dt,spawn);
  for(let j=foes.length-1;j>=0;j--){
    const e=foes[j];
    const dx=p.x-e.x,dy=p.y-e.y,d=hypot(dx,dy);
    const behind=g.flow>.4 && dx*cos(p.moveA)+dy*sin(p.moveA)>120;
    const passed=behind && (Math.abs(e.x-g.cam.x)>g.cam.halfW+112||Math.abs(e.y-g.cam.y)>g.cam.halfH+139);
    if(e.dead&&e.fall<=0 || passed || d>max(1420,hypot(g.cam.halfW,g.cam.halfH)+378)){
      foes.splice(j,1);continue;
    }
    if(e.stun>0)continue;
    e.hurt=max(0,e.hurt-dt);e.smear-=dt;
    e.timer-=dt;
    if(committed(e)){
      advanceThreat(g,e,dt);
      if(p.down)return;
      continue;
    }
    let speed=0;
    if(e.dead){e.vx=e.vy=0}
    else if(e.state==='born'){if(e.timer<0)e.state='chase'}
    else if(e.state==='chase'){
      const direct=atan2(dy,dx);
      if(e.kind>0&&tryThreat(g,e,d))continue;
      if(d<e.reach && !p.down && d>1&&(e.hurt<=0||e.elite&&e.resolve>.18)){
        e.state='wind';e.timer=e.windup;
        e.a=direct;e.vx=e.vy=0;e.fired=false;
        if(e.kind>0)g.sound('warn',e.elite?.73:1);
      }else{
        // Running enemies cut toward the path ahead. Their wind-up always
        // remains visible and locks the heading before the actual rush.
        const lead=g.flow*ease(d,140,510)*(e.elite?.67:.39);
        const path=lead>.015?atan2(dy+p.vy*lead,dx+p.vx*lead):direct;
        // Split only on approach. Within sword reach commit to either flank.
        const flank=e.kind===1?e.side*ease(g.run.level,16,58)*ease(d,158,327)*.64:0;
        const angle=steer(g,e,path+flank+sin(g.time*2+e.phase)*.12);
        e.a=angleMix(e.a,angle,decay(11,dt));
        speed=e.speed*(1+e.resolve*.28+e.resolve*(e.elite?.48:.13))*(e.hurt>0?.15:1);
        speed*=1.05+(.46+(e.elite?.91:.26)*g.flow)*ease(d,270,650);
      }
    }else if(e.state==='wind'){
      if(e.timer>.22)e.a=angleMix(e.a,atan2(dy,dx),decay(7,dt));
      speed=-21;
      if(e.timer<=0){e.state='rush';e.timer=e.dur}
    }else if(e.state==='rush'){
      speed=e.power;
      if(!e.fired&&d<e.r+(e.elite?43:20)){
        e.fired=true;
        g.wound(e);
        if(p.down)return;
        if(e.elite)g.fx.ring(e.x,e.y,4,93,'#bf3019',.28);
      }
      if(e.timer<0){e.state='recover';e.timer=e.elite?.68:.48}
    }else if(e.state==='recover'){
      speed=-23;
      if(e.timer<0)e.state='chase';
    }
    const rate=decay(e.state==='rush'?61:17,dt);
    e.vx=mix(e.vx,speed*cos(e.a),rate);
    e.vy=mix(e.vy,speed*sin(e.a),rate);
    e.x+=dt*(e.vx+e.kx);e.y+=dt*(e.vy+e.ky);
    e.kx*=exp(-8.7*dt);e.ky*=exp(-8.7*dt);
    e.anim+=dt*(3.3+Math.abs(speed)*.047);
    if(e.dead)continue;
    if(e.smear<=0&&d<845&&Math.abs(speed)>48){
      e.smear=e.state==='rush'?.037:rand(.14,.26);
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
    if(d<e.r+14&&!p.down&&d>0&&!(p.action?.kind==='dash'||p.action?.kind==='roll')){
      const push=(e.r+14-d)*.4;
      e.x-=push*dx/d;e.y-=push*dy/d;
    }
    land.separate(e,e.r*.89);
  }
}
