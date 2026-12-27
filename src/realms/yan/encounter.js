import {clamp,keyframe,STEP} from '../../math.js';
import {body,contacts,defaultRate,duration} from './score.js';
import {LEG} from './pose.js';

export const size=.91;
// At 120 Hz the approved contacts fall at ticks 54, 100, 186 and 236.
// Give the initial gather a whole number of ticks as well.
export const gather=15*STEP;
const {cos,sin,min}=Math;
export const chain=[
  ['问路枪','line',202,24,1.36],
  ['拨云挑','line',164,29,1.18],
  ['回风扫','sweep',167,0,1.56],
  ['伏龙刺','line',212,24,1.65]
];
export const drills=[
  ['完整对决','守崖将 · 燕回','看枪尖，青色可弹，朱色要避。引他冲向止马石，沉肩时侧闪。'],
  ['回马枪','七成血 · 回马枪','先侧闪过冲锋，再看背旗。绷旗快扫，垂旗慢刺。枪过身才出招。'],
  ['护旗','三成半 · 护旗','绕到金扣一侧出剑，或引他撞石。右键完美弹开回扫或返刺，也能断旗。'],
  ['断旗阵','断旗后 · 双风刃','两道风刃的白隙会错开半步。站进两隙重叠处，再侧避随后的贯崖冲。']
];
export function enterDrill(g,e,n){
  Object.assign(g.p,{x:-149,y:49});
  e.a=Math.atan2(g.p.y-e.y,g.p.x-e.x);g.p.a=e.a-Math.PI;
  if(!drills[n]||!n)return;
  g.phase=n===3?2:1;g.flag=n===2;
  e.hp=e.maxHp*(n===1?.7:.35);
}
export function changeGuard(g,e){
  e.plan=e.strike=e.stroke=e.casting=e.phrase=e.rebound=null;e.queue=[];
  e.open=0;e.next=g.time+.81;e.salute=g.time;
  if(e.steps)e.steps.x=e.steps.y=0;
  g.glint(e,75,g.flag?'#ffcc7b':'#fffde2');g.sound('gong',g.flag?.78:1.1);
}
export function mounted(g,e){
  const plan=(...args)=>g.plan(e,...args);
  const sweep=e.turn++%2===0;
  const ride=()=>plan('rush','贯崖冲',.29,.45,630,40,1.97,.1,{sweep,lead:.1});
  if(g.phase===2){
    cast(g,e);e.queue.push(ride);
  }else ride();
  e.queue.push(()=>plan(sweep?'sweep':'line',sweep?'绷旗 · 回扫':'垂旗 · 返刺',0,sweep?.48:.86,
    sweep?156:309,sweep?0:28,1.89,1.18,{parry:true,finisher:true,sweep}));
}
export function cast(g,e){
  g.gale(e);
  e.casting={clip:'gust',at:g.time,hit:g.time+.62};
  e.next=g.time+1.62;
}
export function opening(g,e,turn){
  if(turn%2===0)startPhrase(g,e);
  else {
    g.plan(e,'line','错步压枪',.34,.48,180,25,1.44,.21,{parry:true,clip:'vault'});
    e.queue.push(()=>g.plan(e,'line','迟来刺',.18,.57,216,25,1.58,.24,{parry:true,clip:'lift'}));
  }
  // Parrying a link stops the uninterrupted phrase. The committed charge
  // survives the stagger and has its own tracking window afterwards.
  e.queue.push(()=>g.plan(e,'rush','贯崖冲',.29,.45,630,40,1.97,1.1));
}
export function startPhrase(g,e){
  e.phrase={at:g.time+gather};
  link(g,e,0);
}
const clock=(f,t)=>clamp((t-f.at)*defaultRate,0,duration);
export const phraseClock=(e,t)=>clock(e.phrase,t);
const root=t=>keyframe(body,t).slice(0,2).map(n=>n*LEG*size);
function place(g,e,t){
  const f=e.phrase,[x,y]=root(t);
  const dx=x-f.x,dy=y-f.y,a=f.a;
  const q={x:f.base.x+dx*cos(a)-dy*sin(a),y:f.base.y+dx*sin(a)+dy*cos(a)};
  g.land.separate(q,e.r);
  return q;
}
function link(g,e,n){
  const f=e.phrase,[name,kind,len,r,damage]=chain[n],last=n===chain.length-1;
  g.plan(e,kind,name,n?0:.18,n?(contacts[n]-contacts[n-1])/defaultRate:.39,
    len,r,damage,last?(duration-contacts[n])/defaultRate:0,
    {parry:true,link:n,clip:'phrase'});
  const m=e.plan;
  m.hit=f.at+contacts[n]/defaultRate;
  if(n){m.a=e.a=f.a;m.origin=place(g,e,contacts[n])}
  else m.lock=m.hit-.39;
}
export function advancePhrase(g,e,m){
  const f=e.phrase;
  if(!f.base){
    f.base={x:e.x,y:e.y};f.a=m.a;
    [f.x,f.y]=root(clock(f,m.lock));
    m.origin=place(g,e,contacts[0]);
    if(e.steps)e.steps.x=e.steps.y=0;
  }
  const s=clock(f,g.time);
  Object.assign(e,place(g,e,m?min(s,contacts[m.link]):s));
  if(!m&&s>=duration-STEP*.01)e.phrase=null;
}
export function nextLink(g,e,m){
  if(e.phrase&&m.link<chain.length-1&&!g.p.down)link(g,e,m.link+1);
}
export function practiceSection(g){
  if(g.book!==0||g.room!==2)return 0;
  return g.flag?2:g.phase===2?3:g.phase===1?1:0;
}
export function breakdown(g){
  const m=g.lastBlow;
  if(m==='贯崖冲')return '冲锋不能弹反。看他沉肩提枪，横向 Shift 闪开。站在止马石前可以诱他撞石。';
  if(m==='断旗风刃')return '风刃无法格挡。看两条白隙，向第二道缺口多走半步。';
  if(m?.includes('回扫'))return '绷旗会快扫。穿身后只有 0.48 秒，立刻准备弹反，或迅速退开。';
  if(m?.includes('返刺'))return '垂旗会拖枪 0.86 秒。等枪尖下沉再弹，或横移躲过枪尖。';
  return g.flag?drills[2][2]:'四击之间不要贪刀。弹开一击就能截住连枪，留一次闪避给随后的贯崖冲。';
}

// After a real impact there is a full punish window. Only then does he
// plant the outside foot and spring diagonally away from the same stone.
export function recoil(e,stone){
  const n=Math.atan2(e.y-stone.y,e.x-stone.x);
  const side=cos(n)*e.y-sin(n)*e.x>0?-1:1;
  const a=n+side*.89;
  e.rebound={x:e.x,y:e.y,dx:cos(a)*98,dy:sin(a)*98,at:e.open};
  e.next=e.open+.44;
}
export function sidestep(g,e){
  const hop=e.rebound;
  const t=clamp((g.time-hop.at)/.44);
  const k=t*t*(3-2*t);
  e.x=hop.x+hop.dx*k;e.y=hop.y+hop.dy*k;
  g.land.separate(e,e.r);
  e.a=Math.atan2(g.p.y-e.y,g.p.x-e.x);
  if(t>=1){e.rebound=null;if(e.steps)e.steps.observe=0}
}
