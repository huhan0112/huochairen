import {clamp,cos,sin,hypot,atan2,PI,TAU} from '../math.js';
import {prepareMask,laneLimit,returningSweep} from '../duel.js';
import {contains} from '../threats.js';
import {foeVisible} from '../encounter.js';

export const PRACTICE_RADIUS=336,RADIUS=536;
const CHARGE_RANGE=695;
export const order=[[0,1],[4,3],[4,0,3]];
export const advice={
  knife:'圆面短刀抬肘时，斜退让过刀锋，再贴身追击。',
  arrow:'鹤面弓手先锁定虚线。横穿箭道，趁它收弓时近身。',
  pounce:'双尾合拢后，横移离开扑击的窄道。看准它滑停再出剑。',
  shield:'盾撞一旦起势就无法转身。绕到侧后方，等它露出破绽。',
  charge:'山魈俯身时别沿直线后退。横穿宽道，等它撞到台边再追。',
  sweep:'枫枝只扫正面。抢到山魈身后，或退到扇形范围外。',
  quake:'双拳抬起就往圈外走。来不及跑时，在金线闭合前按 Shift 闪避。',
  fissure:'砸地之后石台还会裂开。站在两道裂纹之间，再回身接剑。',
  maple:'红圈锁定脚下后立即横移。烬印还有第二次落枫，别急着折返。'
};
export const title={knife:'短刀',arrow:'穿林箭',pounce:'狐影突进',shield:'盾撞',charge:'奔山撞',sweep:'折枝横扫',quake:'裂地震岳',fissure:'分叉地裂',maple:'万枫落'};
const {max,min}=Math;
export class SealWaves{
  constructor(d){
    this.d=d;this.phase=1;this.nextTell=this.nextFox=this.nextHeavy=this.moveIndex=0;
    this.boss=null;this.defeated=false;this.startAt=null;this.readyAt=null;
    this.guards=order[d].length;this.spawned=false;this.nextLeaf=Infinity;
    this.phaseAt=0;this.salvo=0;this.step=0;this.phaseTwo=false;
  }
  reset(){}
  killed(g,e){
    if(e===this.boss){
      this.defeated=true;this.fallAt={x:e.x,y:e.y};g.mark=g.crack=null;
      this.phaseAt=g.time;this.phase=5;g.closing=g.time;
    }else{
      this.guards=max(0,this.guards-1);
      if(!this.guards)this.arrival=hypot(g.p.x,g.p.y)>80?atan2(-g.p.y,-g.p.x):-.8;
      if(!this.guards){this.phase=2;this.phaseAt=g.time;this.readyAt=g.time+1.34}
    }
  }
  spawn(g,spawn,kind,a,r){
    const d=this.d;
    let x=cos(a)*r,y=sin(a)*r;
    if(kind!==2&&hypot(x-g.p.x,y-g.p.y)<151){x*=-1;y*=-1}
    const e=spawn(g,x,y,kind);
    if(kind===2){
      this.boss=e;e.boss=true;e.hp=e.maxHp=g.rule.boss;
      e.resolve=.96;e.r=[43,46,49][d];e.speed=[113,132,151][d];
      e.strength*=[1.13,1.26,1.43][d];e.timer=.59;e.side=1;
      this.phase=3;this.phaseAt=this.startAt=g.time;this.nextTell=g.time+.83;g.sound('tide');
      if(d===2)this.nextLeaf=g.time+5;
    }else{
      e.hp=e.maxHp=e.maxHp*[1.47,1.75,1.85][d];
      e.strength*=[1.08,1.18,1.28][d];
    }
  }
  update(g,dt,spawn){
    if(this.defeated)return;
    if(!this.spawned&&g.time>=.42){
      this.spawned=true;
      const dirs=[[-2.92,-.5],[.25,-2.15],[.33,2.88,-1.45]][this.d];
      order[this.d].forEach((k,i)=>this.spawn(g,spawn,k,dirs[i],k===3?273:k===1?212:242));
      return;
    }
    if(!this.boss&&this.readyAt!=null&&g.time>=this.readyAt){
      const a=this.arrival;
      this.spawn(g,spawn,2,a,232);return;
    }
    const b=this.boss;
    if(!b)return;
    if(this.d&&!this.phaseTwo&&b.hp<=b.maxHp*.60&&!b.move){
      this.phaseTwo=true;this.phaseAt=g.time;this.step=0;
      this.nextTell=max(this.nextTell,g.time+.6);
      if(this.d===2)this.nextLeaf=min(this.nextLeaf,g.time+3.2);
    }
  }
  direct(g,e,distance){
    const d=this.d,t=g.time;
    if(t<this.nextTell||t<(e.restUntil||0)||g.crack||g.mark)return false;
    // On opposite rims the player can now be farther away than a full rush.
    // Keep closing in until the tell is visible and its lane can reach them.
    if(distance>CHARGE_RANGE||!foeVisible(g,e))return false;
    const late=this.phaseTwo;
    const desperate=d===2&&late&&e.hp<e.maxHp*.25;
    const sequence=desperate?['quake','charge','sweep','charge','sweep','quake']:
      late?['sweep','charge','sweep','quake','charge','quake']:
      d===0?['quake','charge','quake','charge']:['charge','quake','charge','quake'];
    let kind=sequence[this.step%sequence.length];
    if(distance>276&&kind!=='charge'){
      if(distance>370)kind='charge';else return false;
    }
    if(kind==='quake'&&distance>195+d*17)return false;
    if(kind==='sweep'&&distance>236+d*12)return false;
    // At the rim a charge shorter than a body length would be invisible.
    if(kind==='charge'&&distance<86&&hypot(e.x,e.y)>g.ring-108)kind=late?'sweep':'quake';
    const charge=kind==='charge',slam=kind==='quake',p=g.p;
    const dir=atan2(p.y-e.y,p.x-e.x);
    const lead=charge?clamp(Math.sin(atan2(p.vy,p.vx)-dir)*hypot(p.vx,p.vy)*.0013,-.37,.37):0;
    const a=dir+lead;
    const m={kind,x:e.x,y:e.y,a,side:e.side,cos:cos(a),sin:sin(a),line:charge,half:slam?PI:1.527,
      wind:(charge?.93:slam?1.14:1.01)-d*.075-(late?.055:0),rest:charge?1.03:slam?1.10:1.20,
      power:charge?1.18:slam?1.31:1.12,active:.235,radius:charge?55:slam?196+d*15:246+d*10,
      branch:kind==='sweep',length:charge?CHARGE_RANGE:0,spent:false,split:d===2&&late&&slam};
    if(charge){
      m.length=laneLimit(g,m,e.r*.68);
      if(m.length<32)return false;
      m.active=m.length/(788+d*85);
      if(late)m.rest=.53;
    }
    if(e.turnBack&&m.branch)returningSweep(m);
    e.side*=-1;this.step++;prepareMask(g,e,m);
    g.attacks[kind]=(g.attacks[kind]||0)+1;
    return true;
  }
  impact(g,e,m){
    if(!m.split||g.p.down)return;
    const arms=[-.67,0,.67].map(turn=>{
      const a=m.a+turn;
      const ray={kind:'fissure',line:true,x:m.x,y:m.y,a,cos:cos(a),sin:sin(a),length:491,radius:24};
      ray.length=laneLimit(g,ray,15);return ray;
    });
    g.crack={arms,at:g.time,hit:g.time+.55,spent:m.struck};
    this.nextLeaf=max(this.nextLeaf,g.time+1.3);
  }
}
export function tickHazards(g){
  const t=g.time,d=g.tier,w=g.waves,p=g.p;
  if(!w.boss||w.defeated||p.down)return;
  if(g.crack&&t>=g.crack.hit){
    const f=g.crack;g.crack=null;
    if(!f.spent&&f.arms.some(m=>contains(m,p.x,p.y)))g.wound({...w.boss,cause:'fissure'},.88);
    for(const m of f.arms)for(let i=1;i<=7;i++)g.fx.flash(m.x+m.cos*m.length*i/7,m.y+m.sin*m.length*i/7,4,25,m.a,'#cf6236',.15);
    if(p.down)return;
  }
  if(!g.mark&&t>=w.nextLeaf&&!g.crack&&!w.boss.move){
    g.mark={x:p.x,y:p.y,at:t,r:d===2?104:90,hit:t+(d===2?.84:1)};
    w.nextLeaf=Infinity;g.sound('warn',1.27);g.attacks.maple=(g.attacks.maple||0)+1;
  }
  const m=g.mark;
  if(!m||t<m.hit)return;
  g.mark=null;g.pulseIndex++;
  if(d===2&&w.salvo===0){w.salvo=1;w.nextLeaf=t+.26;w.nextTell=t+.37}
  else {w.salvo=0;w.nextLeaf=t+(d===2?6.3:8);w.nextTell=t+.32}
  g.fx.ring(m.x,m.y,3,m.r,'#b22512',.32);g.fx.ring(m.x,m.y,8,m.r*.84,'#ffcc68',.25);
  g.sound('heavy',.85);
  for(let i=0;i<(g.fx.reduced?4:15);i++){
    const a=i*TAU/15;
    g.fx.particle('leaf',m.x,m.y,4,cos(a)*175,sin(a)*175,146,360,i%2?'#bc3012':'#e88829',4,.58);
  }
  if(hypot(p.x-m.x,p.y-m.y)<=m.r){
    const before=g.stats.hurt;
    g.wound({...m,cause:'maple',strength:w.boss.strength},.91);
    if(g.stats.hurt>before)g.missed++;
  }
}
