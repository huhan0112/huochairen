import {piece} from '../catalogue.js';
import {dressAppearance} from '../glamour.js';
import {mountIdle} from '../rig.js';
// A single-room, opt-in encounter. Reuses the live combat step, poses, sword
// curves, enemy behaviour, hit stop, warning footprints and camera effects.
import {Game,NEUTRAL} from '../game.js';
import {DEPTH,STEP,TAU} from '../math.js';
import {Journey} from '../growth.js';
import {SWORDS} from '../weapons.js';
import {setLook} from '../drape.js';
import {advanceFootfalls} from './footfalls.js';
import {player} from '../equipment.js';
import {plainSeries,schoolOf,dressed,empty,trials,settle} from './loot.js';

import {SealWaves,tickHazards,RADIUS,PRACTICE_RADIUS} from './duel.js';
export {RADIUS};
const {cos,sin,hypot}=Math;
const tierHistory=[1,0,2,1,4,3,1,0,4,2,3,0,1,4,3,2,0,1,2,3];
export function example(d){
  return new Journey({history:Array.from({length:trials[d].level-1},(_,i)=>
    [tierHistory[i%tierHistory.length],i%17===14?2:i%5===3?1:0])});
}
const noTargets=[];
class Clearing{
  seed='red-maple';props=[];animals=[];
  constructor(radius){
    this.radius=radius;
    this.limitSight=radius>PRACTICE_RADIUS;
  }
  // The circle, not the rectangular illustration, defines playable space.
  // Far landmarks are outside it and are never selected by auto-aim.
  stream(){}renew(){}wildlife(){}near(){return noTargets}
  river(){return -1}
  separate(e,r){
    const limit=this.radius-r*.68,dist=hypot(e.x,e.y);
    if(dist>limit){e.x*=limit/dist;e.y*=limit/dist}
  }
}
export class SealTrial extends Game{
  constructor(d=0,{gear=empty(),series=null,sound=()=>{},reduced=false,travel=null,style=0,sword=0,glamour=travel?.kit?.book?.glamour,radius=RADIUS}={}){
    super({seed:'red-maple',quiet:true,sound});
    this.tier=d;this.rule=trials[d];this.quiet=false;this.started=true;
    this.land=new Clearing(radius);this.waves=new SealWaves(d);this.ring=radius;
    this.series=(series??travel?.kit?.series??plainSeries()).slice();
    this.crack=null;this.attacks={};
    let visualMask=gear.slice(0,5).reduce((bits,q,i)=>q<0?bits:bits|(1<<i),0);
    if(style&&!travel)this.p.style=style;
    else visualMask=dressAppearance(this.p,gear,this.series,glamour);
    // A challenge owns a detached Journey. A defeat can only reset this copy.
    this.run=travel?new Journey(travel.run):example(d);this.base=this.run.stats;this.gear=gear.slice();
    this.p.weapon=SWORDS[travel?.sword??sword]||SWORDS[0];
    this.steel=player([false,false,false,false,false,true],0).weapon;
    if(gear[5]>=0){
      this.steel={...this.steel,name:piece(this.series[5],gear[5],5).name};this.p.weapon=this.steel;
    }
    this.refreshGear();this.p.hp=this.p.maxHP;
    this.fx.reduced=reduced;
    // The first five slots drive the costume. The sword has its own socket.
    setLook(this.p,travel?.look??visualMask);
    this.status='fighting';this.reward=null;this.pulseIndex=0;this.mark=null;this.missed=0;
    this.cam.x=0;this.cam.y=0;this.cam.halfW=552;this.cam.halfH=490;
    this.p.a=.9;mountIdle(this.p);
  }
  refreshGear(){
    this.equipped=this.p.weapon===this.steel;
    const layout=this.gear.slice();if(!this.equipped)layout[5]=-1;
    this.p.school=schoolOf(layout,this.series);
    this.run.stats=dressed(this.base,layout);this.p.maxHP=this.run.stats.life;
    this.p.hp=Math.min(this.p.hp,this.p.maxHP);
  }
  startAttack(...params){
    if(this.equipped!==(this.p.weapon===this.steel))this.refreshGear();
    return super.startAttack(...params);
  }
  // A temporary trial has no XP, level-up choices or wild reward rolls.
  grant(){}
  // A full XP bar belongs to the overworld. Trials never present level-up cards.
  advanceLevel(){return false}
  followArena(){
    // Preserve the old screen offset at the rim. The extra ground becomes
    // camera travel, leaving the projected size of every fighter unchanged.
    const k=PRACTICE_RADIUS/this.ring;
    this.cam.x=this.p.x*(1-.905*k);
    this.cam.y=this.p.y*(1-.903*k)-39/DEPTH;
    // Keep the maple shrine in the opening shot. Release the offset towards
    // either rim, leaving the same escape space for north and south dodges.
    if(this.waves instanceof SealWaves){
      this.cam.y-=(this.ring-PRACTICE_RADIUS)*.56*(1-(this.p.y/this.ring)**2);
    }
  }
  step(input=NEUTRAL){
    if(this.status!=='fighting')return;
    if(input.sword===3&&this.gear[5]>=0)this.p.swap=this.steel;
    // Once the seal is quiet, let the finishing cut recover without the
    // auto-targeter swinging at empty air as the seal closes.
    if(this.waves.defeated)input=NEUTRAL;
    super.tick(STEP,input);
    advanceFootfalls(this);
    if(!this.p.down){
      if(this.equipped!==(this.p.weapon===this.steel))this.refreshGear();
      if(this.waves.defeated)this.mark=null;
      tickHazards(this);
    }
    this.followArena();
    // A rush originating near the rim may end just outside the ward.
    for(const e of this.foes)if(!e.dead&&!e.move&&!e.withdraw)this.land.separate(e,e.r);
    if(this.p.down||this.stats.downs){this.status='lost';return}
    if(this.waves.defeated&&this.time-this.closing>=(this.fx.reduced?.86:.52)){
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
