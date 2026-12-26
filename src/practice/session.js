// A separate, storage-free entry point. The regular game never imports this
// room, its dummy director, its gear or the three experimental comparisons.
import {SealTrial} from '../seal/trial.js';
import {SealWaves,PRACTICE_RADIUS} from '../seal/duel.js';
import {spawn} from '../spirits.js';
import {SWORDS} from '../weapons.js';
import {NEUTRAL} from '../game.js';
import {SERIES,SCHOOL} from '../catalogue.js';
import {PARRY} from '../riposte.js';
import {STEP} from '../math.js';
import {skillPhase} from '../skills.js';
export const subjects=['静止靶','举盾靶','移动靶','圆面短刀','双尾狐影','弓盾合击','山魈预警','弹剑拆招'];
export const experiments=['中性','青竹','丹枫',...SCHOOL.map((s,i)=>SERIES[i]+' · '+s.name)];
export const experimentNotes=[
  '不带专长。连击积满金条，破势后再出剑处决。',
  '掠影转向多 60 毫秒，落日劈盾收招多 60 毫秒。',
  '破岳劈中盾缘多开盾 0.20 秒，落日劈空多收招 70 毫秒。',
  ...SCHOOL.map(s=>s.desc)
];

// A cue is driven by the same knife timer that resolves the incoming hit.
// At quarter speed a 150 ms window stays on screen for about 600 ms.
export function lesson(g,touch=false){
  const {p,foes,time}=g,e=foes.find(f=>!f.dead);
  const parry=touch?'点「弹」':'按鼠标右键';
  if(p.counterUntil>time)return p.counterName+'成功，'+(touch?'点按对手':'左键或 J')+'出剑反击';
  if(e?.brokenUntil>time)return '破势！再出一剑，命中即可处决';
  if(p.answer?.until>time)return p.answer.label==='格挡'?'格挡减伤，下次稍晚一点':'已命中 · '+p.answer.label;
  if(p.action?.kind==='guard'&&!p.action.used)return '架剑中 · 等待刀锋相接';
  if(e?.state==='wind'&&e.move?.kind==='knife'){
    if(Math.ceil(e.timer/STEP)*STEP<=PARRY)return '现在'+parry+'！';
    return '短刀起势 · 等金线合拢再'+parry;
  }
  if(p.wound>0)return '受击 · 试试慢放，看准刀锋';
  return '近身等短刀，临击'+parry+'，再出剑反击';
}
class DrillWaves extends SealWaves{
  constructor(kind){
    super(kind===6?2:1);this.kind=kind;this.spawned=true;this.guards=kind===5?2:1;
    this.again=0;this.arrival=-.62;
  }
  killed(g,e){
    if(e.boss){this.boss=null;this.defeated=false;g.mark=g.crack=null}
    if(g.foes.every(f=>f.dead)){this.again=g.time+1.15;this.nextLeaf=Infinity}
  }
  update(g,dt,create){
    if(this.kind===6&&this.boss){super.update(g,dt,create);return}
    if(this.kind===2&&this.dummy&&!this.dummy.dead){
      const e=this.dummy;e.y=Math.sin(g.time*1.76)*137;e.x=86+36*Math.cos(g.time*2.1);
      e.a=Math.atan2(g.p.y-e.y,g.p.x-e.x);
    }
    if(g.foes.some(e=>!e.dead)||g.time<this.again)return;
    const kind=this.kind;
    if(kind===6){
      this.spawn(g,create,2,-.25,202);
      this.boss.hp=this.boss.maxHp*.58;this.phaseTwo=true;this.step=0;
    }else if(kind===5){
      this.spawn(g,create,4,.57,183);this.spawn(g,create,3,-1.05,255);
    }else{
      const e=create(g,kind===7?94:kind<3?106:215,0,kind===7?0:[0,4,0,0,1][kind],true);
      if(kind===7){
        // Keep a regular knife's range, lock, hit check and recovery. Give
        // the pupil a beat to read the instruction before the first tell.
        e.state='recover';e.timer=1.15;e.hp=e.maxHp=160;
      }
      if(kind<3){
        this.dummy=e;e.dummy=true;e.hp=e.maxHp=160;e.a=Math.PI;
      }
    }
  }
}
export class Practice extends SealTrial{
  constructor({kind=0,group=0,style=1,weapon=0,reduced=false,speed=0}={}){
    if(!subjects[kind]||!experiments[group])throw Error('无效的练习项目');
    const formal=group>=3;
    super(kind===6?2:1,{radius:PRACTICE_RADIUS,gear:[0,0,0,0,0,-1],style:formal?0:style,
      series:Array(6).fill(formal?group-3:0),reduced,sword:weapon});
    this.p.weapon=SWORDS[weapon];this.waves=new DrillWaves(kind);
    this.practice={kind,group,hits:0,damage:0,blocks:0,guards:0,stop:0,last:'等候出招'};
    this.practiceSpeed=speed;
    this.refreshGear();
    this.waves.update(this,0,spawn);
    this.p.a=0;
  }
  refreshGear(){
    super.refreshGear();
    // The original comparison groups all wear five cosmetic pieces. Never
    // lend them the live three-piece bonus, even when refreshing stats.
    if(!(this.practice?.group>=3))this.p.school=-1;
    if(this.practiceSpeed)this.run.stats.speed=this.practiceSpeed;
  }
  beginCut(cut,dir){
    super.beginCut(cut,dir);
    if(this.practice)this.practice.stroke=cut.slot?{
      name:cut.name,twin:!!cut.twin,start:this.time,frame:1,hits:[0,0],last:0,blocked:false,done:false
    }:null;
  }
  // The pause inspector only advances the ordinary fixed-step simulation.
  // Stop on an actual contact as well as on a change of motion or hand.
  reviewStep(next=false){
    if(this.status!=='fighting')return;
    const action=this.p.action,phase=skillPhase(action),hits=this.practice.hits;
    const limit=next&&phase?240:1;
    for(let i=0;i<limit&&this.status==='fighting';i++){
      this.step();
      if(this.p.action!==action||this.practice.hits!==hits||skillPhase(action)!==phase)break;
    }
  }
  player(dt,input){
    const old=this.p.action;
    super.player(dt,input);
    if(this.p.action!==old&&this.p.action?.kind==='guard')this.practice.guards++;
  }
  hit(e,a,pt,ac){
    const before=e.hp;
    super.hit(e,a,pt,ac);
    if(e.mat!=='shade')return;
    const m=this.practice;
    m.hits++;m.damage+=(before-e.hp)*100;
    if(ac.cut.slot&&m.stroke){
      m.stroke.hits[ac.pass]++;
      m.stroke.last=1+Math.round((this.time-m.stroke.start)/STEP);
      m.stroke.blocked=e.blockAt===this.time;
    }
    m.stop=Math.round((ac.stop||0)*1000);
    if(e.blockAt===this.time)m.blocks++;
    m.last=ac.cut.name+(ac.cut.twin?(ac.pass?' · 回锋':' · 起手'):'')+(e.blockAt===this.time?' · 盾挡':'');
  }
  step(input=NEUTRAL){
    super.step(input);
    const stroke=this.practice?.stroke;
    if(stroke&&!stroke.done){
      if(this.p.action?.cut?.slot)stroke.frame=1+Math.round((this.time-stroke.start)/STEP);
      else stroke.done=true;
    }
    // No loss, no prize, no wild progression. Damage and immunity are real.
    if(this.status==='fighting'&&this.time-(this.lastCombat??0)>2&&this.p.hp>0)this.p.hp=this.p.maxHP;
  }
  collect(){return null}
}
