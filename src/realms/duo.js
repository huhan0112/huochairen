import {STAGE_SCALE,followArena} from '../arena.js';
import {resolveDrink} from '../medicine.js';
import {SealTrial,example,RADIUS} from '../seal/trial.js';
import {NEUTRAL} from '../game.js';
import {Journey} from '../growth.js';
import {CATALOGUE} from '../catalogue.js';
import {owned} from '../seal/loot.js';
import {STEP,DEPTH,dist,toward,clamp} from '../math.js';
import {spawn} from '../spirits.js';
import {books} from './scrolls.js';
import {mountFighter,animateFighter} from './enemy-rig.js';
import {clipFor} from './motion-library.js';
import {enterDrill,opening,mounted,changeGuard,advancePhrase,nextLink,recoil,sidestep} from './yan/encounter.js';
import {footwork,travelStep} from './footwork.js';
const {cos,sin,PI,max,min,hypot,abs}=Math;
export const point=(p,a,d)=>({x:p.x+cos(a)*d,y:p.y+sin(a)*d});
const origin={x:0,y:0};
export function project(p,q,a){
  const x=p.x-q.x,y=p.y-q.y;
  return [x*cos(a)+y*sin(a),y*cos(a)-x*sin(a)];
}
export function inLine(p,q,a,len,r){
  const [along,side]=project(p,q,a);
  return hypot(along-clamp(along,0,len),side)<=r;
}
const rim=(p,r=0)=>{
  const d=hypot(p.x,p.y),k=(RADIUS-r)/(d||1);
  if(k<1){p.x*=k;p.y*=k}return p;
};
const pair=(x,y)=>[{x:-x,y:-y},{x,y}];
export const rocks=pair(261*STAGE_SCALE,68*STAGE_SCALE);
export const springs=pair(239*STAGE_SCALE,0);
export const anvils=pair(92*STAGE_SCALE,68*STAGE_SCALE);
export const waterEnd=270*STAGE_SCALE,channelEnd=RADIUS-18;
export const windEdge=RADIUS+16;
export const onWater=(p,i,r=0)=>abs(p.y)<29+r&&p.x*(i?1:-1)>=-r&&abs(p.x)<=waterEnd+r;
export const names={bow:'逐风弓手',guard:'横关校尉',saber:'掠影刀客',pike:'追枪客',wind:'燕回',coal:'投炭手',hook:'锁炉使',shield:'镇砧卫',forge:'铸阙'};
const waves=[
  [['guard',0,-34,63,1],['bow',-200,-148,31,1.4],['bow',200,-148,31,2.5]],
  [['saber',-136,-68,72,.8],['pike',133,-157,87,1.45]],
  [['wind',151,-31,390,1]],
  [['coal',-196,-97,74,.62],['coal',0,-235,74,1.68],['coal',196,-97,74,2.74]],
  [['shield',-146,-74,118,1.1],['hook',149,-168,101,1.8]],
  [['forge',75,-131,708,1]]
];
// Simulation owns all attack geometry. Only the committed body motion,
// actually released weapons and active stage hazards are painted.
export class Duo extends SealTrial{
  constructor(book=0,room=0,options={}){
    super(0,options);
    this.doseLimit=room===2;
    this.book=book;this.room=room;this.rule=books[book];this.quiet=true;
    if(!options.travel){
      this.run=new Journey({history:example(1).history.slice(0,this.rule.level-1)});
      this.base=this.run.stats;this.refreshGear();
      this.gifts=options.gifts||[];
    }else if(this.gear[5]<0){
      // Recover the field's fourth shortcut without equipping it on entry.
      const kit=options.travel.kit;
      const blade=kit.blade||CATALOGUE.find(x=>x.i===5&&x.q===kit.book.best[5]&&owned(kit.book,x));
      if(blade){
        this.gear[5]=blade.q;this.series[5]=blade.series;
        this.steel={...this.steel,name:blade.name};
      }
    }
    Object.assign(this.p,{x:0,y:171,hp:this.p.maxHP,a:-PI/2});
    this.phase=0;this.flag=false;this.armored=true;this.cracks=0;
    this.burn=[];this.coals=[];this.water=[0,0];this.slots=[];this.gales=[];this.echo=[];
    this.land.near=()=>this.coals;
    this.waves={killed:(_,e)=>this.fallen(e),reset(){}};
    for(const [role,x,y,hp,next] of waves[book*3+room]){
      const boss=room===2,e=spawn(this,x,y,boss?2:0,true);
      Object.assign(e,{role,name:names[role],boss,hp,maxHp:hp,next,r:boss?31:21,
        resolve:.93,seq:0,turn:0,open:0,plan:null,queue:[]});
      if(boss){
        // Clamp the native hit before Game dispatches a death, so a critical
        // can never bypass the objective or create a second kill receipt.
        let life=hp;
        Object.defineProperty(e,'hp',{enumerable:true,get:()=>life,set:value=>{
          const floor=book?(this.armored?1:0):(this.phase===2?0:e.maxHp*.35);
          life=max(floor,value);
        }});
        this.boss=e;
        if(role==='wind')enterDrill(this,e,options.travel?0:options.drill);
      }
      mountFighter(e);
    }
    this.focusText='';this.lastBlow='';this.closing=null;
    followArena(this,true);
  }
  collect(){return null} // Never roll the unrelated shrine equipment table.
  note(s,t=1.3){this.focusText=s;this.until=this.time+t}
  glint(p,r,col='#fee59f'){this.fx.ring(p.x,p.y,3,r,col,.32)}
  fallen(e){
    e.plan=null;e.queue=[];e.casting=null;
    if(e.role==='wind'){
      this.gales=[];e.fallenAt=this.time;e.stroke=e.phrase=null;
      this.note('风歇 · 止马台',1.15);this.sound('stone',.74);
    }
    const live=this.foes.filter(v=>!v.dead);
    if(!live.length){this.closing=this.time;return}
    if(live.length===1&&this.room===1&&!this.book){
      live[0].inherit=true;
      this.note(live[0].role==='saber'?'遗招 · 追刺':'遗招 · 近身割');
    }
    if(live.length===1&&live[0].role==='guard'){
      live[0].enrage=true;this.note('横关校尉 · 连刺');
    }
  }
  interrupt(e,sec,text){
    e.open=this.time+sec;e.next=e.open;e.queue=[];e.plan=null;e.casting=null;e.stroke=null;
    if(e.role==='wind'){e.rebound=e.phrase=e.salute=null;e.rig.stagger={at:this.time};e.strike=null}
    else e.rig.stagger={at:this.time,pose:e.rig.controls.slice()};
    if(e.steps)e.steps.x=e.steps.y=0;
    this.glint(e,e.r+31,'#a5ffef');if(text)this.note(text);
  }
  breakFlag(e,method){
    if(!this.flag)return;
    this.breakMethod=e.tornBy=method;e.tornAt=this.time;e.salute=null;e.turn=0;
    e.rig.breakPose={x:e.x,y:e.y*DEPTH,s:e.rig.s,cloth:{...e.rig.actor,torn:false},a:e.rig.a};
    this.flag=false;this.phase=2;this.note('旗扣已断 · 迎风取隙',1.8);
    this.glint(e,105);this.sound('shatter');
  }
  hit(e,a,pt,ac){
    const t=this.time,behind=cos(toward(e,this.p)-e.a)<-.28;
    if(e.coal){
      if(!ac.cut.slot&&t>=e.land&&t<e.land+.6){
        const target=this.foes.filter(f=>!f.dead).sort((v,w)=>(w.plan?1:0)-(v.plan?1:0)||dist(e,v)-dist(e,w))[0];
        if(target){
          e.dead=true;
          this.echo.push({x:e.x,y:e.y,target});
          this.sound('clink');this.note('返炭');
        }
      }
      return;
    }
    if((e.role==='shield'||e.role==='guard')&&e.open<t&&!behind){
      if(this.p.weapon.twoHanded&&ac.cut.charged!==1||ac.counter)this.interrupt(e,1.4,'破架');
      else {e.rig.block=this.time;this.sound('clink');this.glint(e,26);this.note('正面架挡 · 绕背或换重剑',.85);return}
    }
    if(e.role==='wind'&&this.flag){
      if(behind){this.breakFlag(e,'绕背斩扣');this.interrupt(e,1.2)}
      else {e.rig.block=this.time;this.glint(e,35);this.sound('clink');return}
    }
    if(e.role==='forge'&&this.armored&&e.core>t&&!e.scored){
      e.scored=true;this.cracks+=e.cold?2:1;this.armored=this.cracks<2;
      if(!this.armored)e.shatteredAt=t;
      this.note(this.armored?'炉甲有隙 · 再中一次':'炉甲已碎',1.5);
      this.sound(this.armored?'clink':'shatter');this.glint(e,91,'#a5fff6');
    }
    super.hit(e,a,pt,ac);
    if(e.boss&&!e.dead){
      e.kx=e.ky=0;
      if(this.phase===0&&e.hp<=e.maxHp*.7){
        this.phase=1;e.seq=0;this.note(this.book?'开炉 · 引锤入泉':'回马枪 · 看背旗');
        if(this.book)this.ignite(1);else changeGuard(this,e);
      }
      if(e.hp<=e.maxHp*.35&&this.phase===1&&!this.flag){
        e.seq=0;
        if(this.book){this.phase=2;this.note('三锻 · 末锤后击炉心',2)}
        else {this.flag=true;changeGuard(this,e);this.note('护旗 · 斩背扣、撞石或弹末击',2.4)}
      }
    }
  }
  harm(e,name,magnitude,parry=false,ground=false,finisher=false){
    if(this.closing!==null||this.p.down)return;
    const {hurt,parries}=this.stats;
    super.wound({x:e.x,y:e.y,cause:parry?'sweep':'quake',ground},magnitude);
    if(this.stats.hurt>hurt)this.lastBlow=name;
    if(this.stats.parries>parries){
      if(e.role&&e.role!=='bow'){
        // A parry buys tempo, but only a final blow ends the whole sequence.
        const follow=e.boss&&!finisher?e.queue:[];
        this.interrupt(e,e.boss?(finisher?1.15:.82):1.4,'完美弹反');
        e.queue=follow;
        if(finisher&&e.role==='wind')this.breakFlag(e,'弹开末击');
      }else this.note('完美弹反');
    }
    return this.stats.hurt>hurt;
  }
  // Wind-up, tracking duration, lock duration, contact shape, damage, recovery.
  plan(e,kind,name,track,lock,len,r,damage,recover,extra={}){
    const at=this.time;
    e.kx=e.ky=0;
    if(e.steps)e.steps.observe=0;
    const m=e.plan={kind,name,at,lock:at+track,hit:at+track+lock,len,r,damage,recover,...extra};
    m.clip=clipFor(e,m);this.aimPlan(e,m);e.strike=null;e.casting=null;
    if(e.boss)this.sound('cloth',kind==='hammer'?.68:1.1);
  }
  aimPlan(e,m){
    const p=this.p,l=m.lead||0;
    const q=rim({x:p.x+p.vx*l,y:p.y+p.vy*l},12);
    m.a=e.a=toward(e,q);m.q=q;
    if(m.kind==='rush'&&e.role==='wind'&&this.phase!==0){
      // End a passing charge near enough for the returning sweep. Keep
      // running to a stopping stone if it lies on the committed line.
      m.len=min(630,dist(e,q)+113);
      if(rocks.some(s=>dist(e,s)>=54&&inLine(s,e,m.a,630,54)))m.len=630;
    }
    if(m.kind==='hammer'){
      // The heavy lunges toward his hammer, never teleports to the target.
      m.to=point(q,m.a+PI,min(62,dist(e,q)));rim(m.to,e.r);
    }
  }
  begin(e){
    const d=dist(e,this.p),plan=(...args)=>this.plan(e,...args);
    if(e.queue.length){e.queue.shift()();return}
    const turn=e.seq++;
    const stab=(name='截路刺',len=164,wait=.38,end=.83,clip='pierce')=>
      plan('line',name,clip==='vault'?.34:.18,wait,len,25,1.44,end,{parry:true,clip});
    const cut=()=>plan('sweep','近身割',.18,.36,106,0,1.4,1.02,{parry:true});
    const dash=(name,len,r,damage,recover,lead=0,clip)=>plan('rush',name,.29,.45,len,r,damage,recover,{lead,clip});
    switch(e.role){
      case 'bow':{
        const retreat=d<171||turn%3===2;
        plan('line',retreat?'退步射':'逐风箭',.55,.35,720,12,1.12,1.77,{parry:true,clip:retreat?'slipShot':'draw'});
        break;
      }
      case 'guard':
        if(d<106&&turn%2)plan('sweep','踏盾击',.18,.42,91,0,1.32,e.enrage?.21:1.27,{clip:'bash',parry:true});
        else stab('横关刺',184,.43,e.enrage?.21:1.4);
        if(e.enrage)e.queue.push(()=>stab('挑喉刺',165,.43,.92,'lift'));break;
      case 'saber':
        if(e.inherit&&turn%2)dash('追刺',357,28,1.67,1.1,.21,'drive');
        else if(d>117&&turn%3!==1)dash('掠影',271,23,1.28,.87);
        else if(d>120)plan('sweep','飞身劈',.33,.53,98,0,1.6,1.04,{parry:true,clip:'fleche'});
        else if(turn%2)plan('sweep','反手撩割',.22,.41,109,0,1.42,.97,{parry:true,clip:'reverse'});
        else plan('sweep','近身割',.21,.38,106,0,1.4,.89,{parry:true,clip:'slice'});
        break;
      case 'pike':
        if(e.inherit&&turn%2)cut();
        else if(d<181&&turn%2)stab('沉肩挑枪',184,.45,1.19,'lift');
        else dash('追身枪',415,29,1.62,1.34,.23);break;
      case 'coal':{
        const low=(turn+e.id)%2===0;
        plan('lob',low?'低抛封路':'掷炭',.44,.48,0,67,1,2.16,
          {lead:e.id%3===0?-.32:low?.19:.04,clip:low?'underarm':'toss'});break;
      }
      case 'hook':
        if(d<128&&turn%2)plan('sweep','旋链扫',.22,.48,119,0,1.29,1.39,{parry:true,clip:'wheel'});
        else plan('line','锁炉钩',.39,.47,493,17,1.15,1.65);break;
      case 'shield':
        if(d<114&&turn%2)plan('sweep','贴盾撩锤',.19,.49,112,0,1.5,1.45,{clip:'upper',parry:true});
        else dash('赤盾冲',393,36,1.85,1.6);break;
      case 'wind':
        if(this.phase===0)opening(this,e,turn);else mounted(this,e);
        break;
      case 'forge':{
        const slam=(n,track,rest)=>plan('hammer',['落砧','初锻','截路','悬锤'][n],track,.65,0,108,n===3?2.45:1.9,rest,{n,lead:n===2?.18:0});
        if(this.phase===2){
          slam(1,.36,0);
          e.queue.push(()=>slam(2,.25,0),()=>slam(3,.77,1.2));
        }else{
          if(turn%2)plan('sweep','踏步撩锤',.3,.48,139,0,1.65,.27,{parry:true,clip:'upper'});
          else plan('sweep','横柄',.24,.43,151,0,1.57,.22,{parry:true});
          e.queue.push(()=>slam(0,.46,1.29));
        }break;
      }
    }
  }
  release(e,m){
    const p=this.p,t=this.time;
    e.plan=null;e.next=t+m.recover;e.strike={...m,origin:{x:e.x,y:e.y},at:t};e.stroke=e.strike;
    this.sound(m.kind==='hammer'?'stone':'cloth',e.boss?.78:1.09);
    if(m.kind==='rush'){
      e.plan=m;m.distance=0;m.start={x:e.x,y:e.y};m.spent=false;
      if(e.role==='wind')m.departing=rocks.find(s=>dist(e,s)<54);
      return;
    }
    if(m.kind==='lob'){
      this.coals.push({...m.q,land:t,r:23,mat:'leaf',coal:true});
      this.sound('stone',1.42);return;
    }
    if(m.kind==='hammer'){
      this.slam(e,m);
      if(dist(p,m.q)<=120)this.harm(e,m.name,m.damage,false,true);
      return;
    }
    if(m.kind==='sweep'){
      if(dist(p,e)<=m.len+12)this.harm(e,m.name,m.damage,true,false,m.finisher);
      return;
    }
    const hits=q=>inLine(q,e,m.a,m.len,m.r+(q.r||12));
    const [ahead]=project(p,e,m.a);
    if(e.role==='bow'){
      const guard=this.foes.find(q=>q.role==='guard'&&!q.dead);
      if(guard&&hits(guard)&&(!hits(p)||project(guard,e,m.a)[0]<ahead)){
        e.strike.len=dist(e,guard);this.interrupt(guard,1.4,'借箭破架');return;
      }
    }
    if(e.role==='hook'){
      const anvil=anvils.find(q=>hits({...q,r:28})&&(!hits(p)||project(q,e,m.a)[0]<ahead));
      if(anvil){e.strike.len=dist(e,anvil);this.interrupt(e,1.7,'铁砧缠钩');return}
    }
    if(hits(p)&&this.harm(e,m.name,m.damage,m.parry,false,m.finisher)&&e.role==='hook'&&!p.down){
      p.kx=-cos(m.a)*min(1840,dist(e,p)*9);p.ky=-sin(m.a)*min(1840,dist(e,p)*9);
      this.note('锁链收紧 · 侧闪脱身');
    }
  }
  charge(e,m){
    const advance=min(m.len-m.distance,(e.boss?1150:853)*STEP);
    const q=point(e,m.a,advance);rim(q,e.r*.68);
    const end=dist(e,q)<advance*.65||m.distance+advance>=m.len-.01;
    m.distance+=advance;
    if(e.role==='shield'&&((abs(q.y)<30&&abs(e.y)>=30)||q.y*e.y<0)){
      Object.assign(e,q);this.interrupt(e,1.8,'过水碎盾');return;
    }
    Object.assign(e,q);
    const stone=e.role==='wind'&&rocks.find(s=>s!==m.departing&&dist(e,s)<54);
    if(stone){
      this.interrupt(e,1.6,'撞石 · 失衡');this.breakFlag(e,'诱撞止马石');
      recoil(e,stone);this.sound('stone');return;
    }
    if(this.room===1&&!this.book){
      const other=this.foes.find(v=>v!==e&&!v.dead&&dist(v,e)<43);
      if(other){this.interrupt(other,1.34);this.interrupt(e,1.34,'双锋相撞');return}
    }
    if(!m.spent&&dist(e,this.p)<=m.r+12){m.spent=true;this.harm(e,m.name,m.damage)}
    if(end){e.plan=null;e.next=this.time+m.recover;e.stroke={clip:m.clip,at:this.time,sweep:m.sweep}}
  }
  gale(e){
    const side=e.turn%2?1:-1;
    // Both fronts share a corridor. Adjacent gaps overlap and stay in bounds.
    const gap=clamp(this.p.y,105-RADIUS,RADIUS-105);
    for(let i=0;i<2;i++)this.gales.push({x:-side*windEdge,dir:side,at:this.time+.62+i*.57,gap:gap+(i?29:-6),spent:false});
    this.note('双刃 · 入白隙',1.2);
  }
  ignite(k){
    for(let j=0;j<2;j++){
      const index=(k+j+8)%8;
      if((index===4&&this.water[0]>this.time)||(index===0&&this.water[1]>this.time))continue;
      this.slots=this.slots.filter(s=>s.index!==index);
      if(this.slots.length===2)this.slots.shift();
      this.slots.push({index,a:index*PI/4,at:this.time+.58,end:this.time+3.8});
    }
  }
  slam(e,m){
    const q=m.q,t=this.time;
    this.fx.shakeAt(m.a,5);
    const i=springs.findIndex(s=>dist(s,q)<=108);
    const wet=this.phase>0&&(i>=0||this.water.some((v,j)=>v>t&&onWater(q,j)));
    const k=Math.round(toward(origin,q)/(PI/4)),a=k*PI/4;
    const channel=inLine(q,point(origin,a,40),a,channelEnd-40,24);
    if(i>=0&&this.phase>0){
      this.water[i]=t+6;this.slots=this.slots.filter(s=>s.index!==(i?0:4));
      this.glint(springs[i],84,'#8dfdf2');this.sound('ring');this.note('青泉开 · 退火');
      if(!m.n)this.interrupt(e,1.8);
    }else if(channel&&!wet)this.ignite(k);
    if(m.n===3&&this.armored){
      e.scored=false;e.cold=wet;e.core=t+(wet?2.2:1.2);e.next=e.core;e.open=e.core;
      this.note(wet?'冷锻 · 炉心全开':'炉心显露 · 击出裂痕',wet?2.2:1.2);
    }
  }
  hazards(){
    const t=this.time,p=this.p;
    for(const q of this.coals)if(!q.dead&&t>=q.land+.6){
      q.dead=true;
      if(this.burn.length>=2)this.burn.shift();
      this.burn.push({...q,end:t+3.5});
    }
    this.coals=this.coals.filter(q=>!q.dead);
    this.burn=this.burn.filter(q=>t<q.end);this.slots=this.slots.filter(s=>s.end>t);
    for(const q of this.burn)if(dist(q,p)<79)this.harm(q,'余火',1.14,false,true);
    for(const s of this.slots)if(t>=s.at&&inLine(p,point(origin,s.a,40),s.a,channelEnd-40,28))this.harm(origin,'铜槽地火',1.2,false,true);
    this.echo=this.echo.filter(q=>{
      const e=q.target;if(e.dead)return false;
      if(dist(e,q)<31){
        this.interrupt(e,1.55,'返炭 · 断招');e.hp=max(1,e.hp-23);return false;
      }
      Object.assign(q,point(q,toward(q,e),STEP*708));return true;
    });
    this.gales=this.gales.filter(g=>{
      if(t<g.at)return true;
      g.x+=g.dir*STEP*448;
      if(!g.spent&&abs(g.x-p.x)<20&&abs(g.gap-p.y)>54){
        g.spent=true;this.harm({x:g.x-g.dir*24,y:p.y},'断旗风刃',1.53,false,true);
      }
      return abs(g.x)<=windEdge;
    });
  }
  enemy(e){
    const t=this.time,p=this.p,m=e.plan;
    if(e.casting&&t>=e.casting.hit){e.stroke={clip:'gust',at:t};e.casting=null}
    if(e.dead)return;
    if(m){
      e.kx=e.ky=0; // Never bank an old hit impulse through a committed attack.
      if(m.distance!=null){this.charge(e,m);return}
      if(t<m.lock){footwork(this,e,'track');this.aimPlan(e,m)}
      else if(m.link!=null)advancePhrase(this,e,m);
      else travelStep(this,e,m);
      if(!m.launch&&m.base&&(m.kind==='lob'||m.kind==='line'&&['bow','hook'].includes(e.role))){
        const lob=m.kind==='lob',hook=e.role==='hook';
        const span=lob?.205:hook?.19:.126;
        if(m.hit-t<=span){
          let d=min(m.len,dist(e,m.q));
          if(hook||e.role==='bow'){
            const objects=hook?anvils:this.foes.filter(v=>v.role==='guard'&&!v.dead);
            for(const q of objects)if(inLine(q,e,m.a,d,m.r+(hook?28:q.r)))d=min(d,dist(q,e));
          }
          const goal=lob?m.q:point(e,m.a,d);
          m.launch={start:t,from:e.rig.pose.grip.slice(),to:[goal.x,goal.y,lob?0:24],peak:lob?(m.clip==='toss'?49:22):0};
        }
      }
      if(t+1e-6>=m.hit){
        this.release(e,m);
        if(m.link!=null)nextLink(this,e,m);
        if(m.kind==='hammer'&&m.recover===0&&!p.down&&e.queue.length)this.begin(e);
      }
      return;
    }
    e.x+=e.kx*STEP;e.y+=e.ky*STEP;e.kx*=.88;e.ky*=.88;rim(e,e.r);
    if(e.open>t)return;
    if(e.rebound){sidestep(this,e);return}
    if(e.phrase){advancePhrase(this,e,null);if(e.phrase)return}
    if(e.salute!=null){
      if(t<e.salute+.81)return;
      e.salute=null;
    }
    if(e.next>t){
      if(!e.queue.length||e.casting)footwork(this,e,e.casting?'cast':'recover');
      return;
    }
    if(e.queue.length){this.begin(e);return}
    const d=dist(e,p);e.a=toward(e,p);
    const range={guard:153,wind:177,forge:138,hook:410}[e.role]||Infinity;
    // In the outer half of the enlarged ring, close the gap instead of
    // throwing an unreachable combo or leaping across the whole arena.
    const chase={guard:208,wind:this.phase?535:284,forge:214,hook:477,
      saber:237,pike:370,shield:347,coal:515,bow:640}[e.role];
    if(d>chase||(d>range&&t-e.next<(e.boss?1.04:1.58))){
      footwork(this,e,'close');return;
    }
    this.begin(e);
  }
  step(input=NEUTRAL){
    if(this.status!=='fighting'||this.dosePending)return;
    const p=this.p;
    p.heal=0;
    if(input.sword===3&&this.gear[5]>=0)p.swap=this.steel;
    super.tick(STEP,this.closing===null?input:NEUTRAL);
    if(!p.down&&this.equipped!==(p.weapon===this.steel))this.refreshGear();
    if(this.closing!==null){
      const wind=this.boss?.role==='wind';
      if(wind)animateFighter(this.boss,this.time);
      followArena(this);
      if(this.time-this.closing>(wind?1.36:.55))this.status='won';
      return;
    }
    for(const e of this.foes){
      this.enemy(e);
      if(!e.dead)animateFighter(e,this.time);
      if(p.down)break;
      if(!e.dead&&e.plan?.distance==null&&(e.boss||this.tailwind<=this.time)&&p.action?.kind!=='dash'){
        const d=dist(e,p);
        if(d<e.r+10)Object.assign(p,point(e,toward(e,p),e.r+10));
      }
    }
    rim(p,9);if(!p.down)this.hazards();
    if(!p.down&&this.closing===null)resolveDrink(this);
    followArena(this);
    if(p.down)this.status='lost';
  }
}
