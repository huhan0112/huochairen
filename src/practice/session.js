// A separate, storage-free entry point. The regular game never imports this
// room, its dummy director, its gear or the three experimental comparisons.
import {SealTrial} from '../seal/trial.js';
import {SealWaves} from '../seal/duel.js';
import {spawn} from '../spirits.js';
import {SWORDS} from '../weapons.js';
import {NEUTRAL} from '../game.js';
export const subjects=['静止靶','举盾靶','移动靶','圆面短刀','双尾狐影','弓盾合击','山魈预警'];
export const experiments=['中性','青竹','丹枫'];
export const experimentNotes=[
  '沿用山野规则。外观只改变穿搭。',
  '掠影转向多 60 毫秒，落日劈盾收招多 60 毫秒。',
  '破岳劈中盾缘多开盾 0.20 秒，落日劈空多收招 70 毫秒。'
];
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
      const e=create(g,kind<3?106:215,0,[0,4,0,0,1][kind],true);
      if(kind<3){
        this.dummy=e;e.dummy=true;e.hp=e.maxHp=160;e.a=Math.PI;
      }
    }
  }
}
export class Practice extends SealTrial{
  constructor({kind=0,group=0,style=1,weapon=0,reduced=false,speed=0}={}){
    if(!subjects[kind]||!experiments[group])throw Error('无效的练习项目');
    super(kind===6?2:1,{gear:[0,0,0,0,0,-1],style,reduced,sword:weapon});
    this.p.weapon=SWORDS[weapon];this.waves=new DrillWaves(kind);
    this.practice={kind,group,hits:0,damage:0,blocks:0,stop:0,last:'等候出招'};
    this.waves.update(this,0,spawn);
    if(speed)this.run.stats.speed=speed;
    this.p.a=0;
  }
  hit(e,a,pt,ac){
    const before=e.hp;
    super.hit(e,a,pt,ac);
    if(e.mat!=='shade')return;
    const m=this.practice;
    m.hits++;m.damage+=(before-e.hp)*100;
    m.stop=Math.round((ac.stop||0)*1000);
    if(e.blockAt===this.time)m.blocks++;
    m.last=ac.cut.name+(ac.cut.twin?(ac.pass?' · 回锋':' · 起手'):'')+(e.blockAt===this.time?' · 盾挡':'');
  }
  step(input=NEUTRAL){
    super.step(input);
    // No loss, no prize, no wild progression. Damage and immunity are real.
    if(this.status==='fighting'&&this.time-(this.lastCombat??0)>2&&this.p.hp>0)this.p.hp=this.p.maxHP;
  }
  collect(){return null}
}
