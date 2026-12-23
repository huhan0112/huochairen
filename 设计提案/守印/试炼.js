// A single-room, opt-in encounter. Reuses the live combat step, poses, sword
// curves, enemy behaviour, hit stop, warning footprints and camera effects.
import {Game,NEUTRAL} from '../../src/game.js';
import {DEPTH,STEP,TAU} from '../../src/math.js';
import {Journey} from '../../src/growth.js';
import {SWORDS} from '../../src/weapons.js';
import {setLook} from '../../src/drape.js';
import {advanceFootfalls} from './步痕.js';
import {player} from '../试装.js';
import {dressed,empty,trials,settle} from './掉落.js';

export const RADIUS=336, HOLD=30;
export const beats=[
  {at:0,name:'溪畔初战',hint:'清理墨灵，走出落枫红圈',intensity:.32},
  {at:9,name:'狐影渡溪',hint:'看到红线，从侧面闪开',intensity:.66},
  {at:18.4,name:'风息',hint:'墨灵将散，留一次闪避',intensity:.1},
  {at:20.8,name:'朱枫山魈',hint:'斩退山魈，守满三十秒',intensity:.94}
];
export const beatAt=t=>{
  for(let i=beats.length-1;i>0;i--)if(beats[i].at<=t+1e-7)return i;
  return 0;
};
const {cos,sin,hypot}=Math;
const tierHistory=[1,0,2,1,4,3,1,0,4,2,3,0,1,4,3,2,0,1,2,3];
export function example(d){
  return new Journey({history:Array.from({length:trials[d].level-1},(_,i)=>
    [tierHistory[i%tierHistory.length],i%17===14?2:i%5===3?1:0])});
}
const noTargets=[];
class Clearing{
  seed='red-maple';props=[];animals=[];
  // The circle, not the rectangular illustration, defines playable space.
  // Far landmarks are outside it and are never selected by auto-aim.
  stream(){}renew(){}wildlife(){}near(){return noTargets}
  river(){return -1}
  separate(e,r){
    const limit=RADIUS-r*.68,dist=hypot(e.x,e.y);
    if(dist>limit){e.x*=limit/dist;e.y*=limit/dist}
  }
}
class SealWaves{
  constructor(d){
    this.d=d;this.phase=1;this.moveIndex=d===0?0:1;
    this.nextTell=this.nextFox=this.nextHeavy=0;
    this.nextSpawn=.55;this.index=0;this.boss=null;this.defeated=false;
  }
  killed(g,e){
    if(e===this.boss){this.defeated=true;this.fallAt={x:e.x,y:e.y}}
  }
  reset(){}
  spawn(g,spawn,kind,a){
    const d=this.d;
    // Lock the telegraph to the far half of the rim, never on the player's feet.
    let x=cos(a)*309,y=sin(a)*309;
    if(hypot(x-g.p.x,y-g.p.y)<178){x*=-1;y*=-1}
    const e=spawn(g,x,y,kind);
    if(kind===2){
      e.hp=e.maxHp=trials[d].boss;
      e.resolve=[.54,.81,.96][d];e.r=[41,44,48][d];e.speed=[86,97,109][d];
      e.strength=[1.05,1.45,1.78][d]*g.difficulty.damage;
      e.timer=.5;e.side=1;this.boss=e;g.sound('tide');
    }else{
      e.hp=e.maxHp=(kind?[2.1,3.45,5.8]:[.92,1.5,2.55])[d];
      e.strength*=[.78,1.04,1.45][d];
      if(kind===1)e.windup=d===0?.7:.54;
    }
  }
  update(g,dt,spawn){
    const t=g.time,k=beatAt(t),d=this.d;
    // The normal game's disengagement rule is for an open world. In a
    // bounded duelling ring a dash must never despawn a living boss.
    for(const e of g.foes)if(!e.dead){
      e.lag=0;
      if(!e.elite&&(k===2||t>=HOLD||this.defeated)){
        if(!e.withdraw){e.move=null;e.state='chase';e.withdraw=dt;e.stun=0}
      }
    }
    if(k===2){this.phase=2;return}
    if(k===3&&!this.boss){
      this.phase=3;this.spawn(g,spawn,2,-.74);this.nextSpawn=t+2.55;
      this.nextTell=this.nextHeavy=t+.51;return;
    }
    if(t<this.nextSpawn||t>=HOLD||this.defeated)return;
    if(k===3&&(t>27.4||d===0))return;
    const cap=trials[d].caps[k?1:0],n=g.foes.filter(f=>!f.dead&&!f.withdraw).length;
    const group=Math.min(cap-n,k===3?2+d:k===1?4+2*d:3+2*d);
    const a=this.index*2.39996+Math.PI*(k===0?1:.24);
    for(let i=0;i<group;i++){
      const fox=k===1&&(i===0||d>0&&i===2||d===2&&i===5)||k===3&&d===2&&i===0;
      this.spawn(g,spawn,fox?1:0,a+(i%2?-1:1)*Math.ceil(i/2)*.415+(i%4===3?Math.PI*.6:0));
    }
    this.index++;this.nextSpawn=t+(k===3?2.55:k===1?2.03:2.23)-d*.175;
  }
}
export class SealTrial extends Game{
  constructor(d=0,{gear=empty(),sound=()=>{},reduced=false,travel=null}={}){
    super({seed:'red-maple',quiet:true,sound});
    this.tier=d;this.rule=trials[d];this.quiet=false;this.started=true;
    this.land=new Clearing();this.waves=new SealWaves(d);
    // A challenge owns a detached Journey. A defeat can only reset this copy.
    this.run=travel?new Journey(travel.run):example(d);this.base=this.run.stats;this.gear=gear.slice();
    if(travel)this.p.weapon=SWORDS[travel.sword];
    this.steel=player([false,false,false,false,false,true],0).weapon;
    if(gear[5]>=0)this.p.weapon=this.steel;
    this.refreshGear();this.p.hp=this.p.maxHP;
    this.fx.reduced=reduced;
    // The first five slots drive the costume. The sword has its own socket.
    setLook(this.p,travel?.look??this.gear.slice(0,5).reduce((bits,q,i)=>q<0?bits:bits|(1<<i),0));
    this.status='fighting';this.reward=null;this.pulseIndex=0;this.mark=null;this.missed=0;
    this.cam.x=0;this.cam.y=0;this.cam.halfW=552;this.cam.halfH=490;
    this.p.a=.9;
  }
  refreshGear(){
    this.equipped=this.p.weapon===this.steel;
    const layout=this.gear.slice();if(!this.equipped)layout[5]=-1;
    this.run.stats=dressed(this.base,layout);this.p.maxHP=this.run.stats.life;
    this.p.hp=Math.min(this.p.hp,this.p.maxHP);
  }
  startAttack(...params){
    if(this.equipped!==(this.p.weapon===this.steel))this.refreshGear();
    return super.startAttack(...params);
  }
  // A temporary trial has no XP, level-up choices or wild reward rolls.
  grant(){}
  updateMark(){
    const t=this.time,at=this.rule.pulse[this.pulseIndex],d=this.tier;
    if(at==null||this.waves.defeated)return;
    if(!this.mark&&t>=at){
      this.mark={x:this.p.x,y:this.p.y,r:[78,93,104][d],at,hit:at+[1.08,.94,.86][d]};
      this.sound('warn',1.27);
    }
    const m=this.mark;
    if(!m||t<m.hit)return;
    this.fx.ring(m.x,m.y,3,m.r,'#b22512',.32);
    this.fx.ring(m.x,m.y,8,m.r*.84,'#ffcc68',.25);
    this.sound('heavy',.85);
    for(let i=0;i<(this.fx.reduced?4:15);i++){
      const a=i*TAU/15;
      this.fx.particle('leaf',m.x,m.y,4,cos(a)*175,sin(a)*175,146,360,i%2?'#bc3012':'#e88829',4,.58);
    }
    if(hypot(this.p.x-m.x,this.p.y-m.y)<=m.r){
      const before=this.stats.hurt;
      const strength=this.p.maxHP*[.16,.247,.315][d]*(100+this.base.armor)/2000;
      this.wound({...m,strength});if(this.stats.hurt>before)this.missed++;
    }
    this.pulseIndex++;this.mark=null;
  }
  step(input=NEUTRAL){
    if(this.status!=='fighting')return;
    if(input.sword===3&&this.gear[5]>=0)this.p.swap=this.steel;
    // Once the seal is quiet, let the finishing cut recover without the
    // auto-targeter swinging at empty air during the last few seconds.
    if(this.waves.defeated&&input.auto)input={...input,auto:false};
    super.tick(STEP,input);
    advanceFootfalls(this);
    if(!this.p.down){
      if(this.equipped!==(this.p.weapon===this.steel))this.refreshGear();
      if(this.waves.defeated)this.mark=null;
      this.updateMark();
    }
    this.cam.x=.095*this.p.x;this.cam.y=.097*this.p.y-39/DEPTH;
    // A rush originating near the rim may end just outside the ward.
    for(const e of this.foes)if(!e.dead&&!e.move&&!e.withdraw)this.land.separate(e,e.r);
    if(this.p.down||this.stats.downs){this.status='lost';return}
    if(this.time+1e-7>=HOLD&&this.waves.defeated){
      this.status='won';this.mark=null;this.sound('rise');
    }
  }
  collect(book,rng=Math.random){
    // A completed instance owns exactly one settlement. Closing, revisiting
    // the result or pressing the button twice can never roll another item.
    if(this.status!=='won')return null;
    if(!this.reward)this.reward=settle(book,this.tier,rng);
    return this.reward;
  }
}
