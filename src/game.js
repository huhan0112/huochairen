import {switchLabel} from './seal/loot.js';
import {covered,defend,ROLES} from './encounter.js';
import {cancelMove} from './duel.js';
import {advanceSkill,skillFor,spreadShock,requestSkill,expireSkill,cancelSkill,clearCombatInput} from './skills.js';
import {advanceMotion} from './motion.js';
import {guard,slip,deflect,press,specialHit} from './riposte.js';
import {Land} from './world.js';
import {nearbyShrines} from './maple-shrine.js';
import {Waves} from './waves.js';
import {Passage} from './passage.js';
import {questBarrier,patrolDefeat} from './chronicle/state.js';
import {advanceOnce} from './settlement.js';
import {barrier} from './realms/journey.js';
import {massOf,resist,impactTime} from './inertia.js';
import {poseAt,changePose,cloth} from './rig.js';
import {strideSpan} from './gait.js';
import {advanceDrape} from './drape.js';
import {Effects} from './effects.js';
import {Feedback} from './feedback.js';
import {SWORDS} from './weapons.js';
import {chooseCut,passBounds,passAt,defencePoint} from './technique.js';
import {PI,TAU,STEP,DEPTH,HERO_SCALE,CAMERA_LIFT,wrap,mix,clamp,cos,sin,hypot,angleMix,decay,exp,atan2,dist,toward,segmentT,max,min,abs,ease,blend,rand} from './math.js';
import {spawn,swarm} from './spirits.js';
import {healInterval,primed} from './threats.js';
import {inField,basicCut,fieldBlock,contactResponse,resisting,openingBlow,
  BASIC_DAMAGE,CRITICAL_DAMAGE,WOUND_GUARD,HEAL_AMOUNT,REGEN_DELAY} from './field-balance.js';

import {Journey,killXP,pressure,MAX_LEVEL} from './growth.js';
import {resetArt,updateArt,startCharge,releaseCharge,interruptCharge,extendChain} from './weapon-art.js';
import {cancelDrink,startDrink,resolveDrink,elapseMedicine,doseProblem,tell} from './medicine.js';

// Speed changes warp recovery most and the active span least. Time is always
// absolute within a stroke, so a level-up cannot retime a blade in flight.
function nextTime(ac,dt){
  if(!ac.rate||ac.rate===1)return ac.t+dt;
  ac.elapsed+=dt;
  const u=clamp(ac.elapsed*ac.rate/ac.dur);
  const [a,b]=ac.cut.active,boost=(ac.rate-1)/1.5;
  const start=a*(1-.15*boost),end=b+Math.min(.084,(ac.cut.chain-b)*.42)*boost;
  const f=u<start?u*a/start:u<end?a+(u-start)*(b-a)/(end-start):
    u<ac.cut.chain?b+(u-end)*(ac.cut.chain-b)/(ac.cut.chain-end):u;
  return ac.dur*f;
}
export const NEUTRAL=Object.freeze({mx:0,my:0,aim:null,fire:false,click:false,auto:false,skill:null,evade:null,guard:false,sword:null,charge:false,drink:false});
export function fighter(){
  const p={x:0,y:0,a:.23,vx:0,vy:0,kx:0,ky:0,moveA:0,run:0,phase:0,clock:0,
    action:null,formHistory:[],formIndex:0,lastForm:-10,wait:0,queued:0,evade:null,dodgeBuffer:0,rollCD:0,dashCD:0,
    cooldown:{q:0,e:0},recharge:{q:0,e:0},pendingSkill:null,skillNotice:{q:null,e:null},
    weapon:SWORDS[0],swap:null,special:0,transition:1,blendTime:.07,guardBuffer:0,guardCD:0,counterUntil:0,
    freeze:0,recoil:0,recoilA:0,immune:0,wound:0,hp:100,maxHP:100,heal:0,down:0,ghost:0,stepIndex:0,
    chargeRest:0,doseRest:0,chargeHeld:false,drinkHeld:false};
  resetArt(p);
  p.pose=poseAt(p);cloth(p,STEP);
  return p;
}
export class Game{
  constructor({seed='paint',sound=()=>{},quiet=false,wide=false,layout=wide?2:1}={}){
    this.p=fighter();
    this.run=new Journey();
    this.waves=new Waves(seed);this.lastCombat=-10;this.flow=0;
    this.difficulty=pressure(0,1);
    this.lights=[];this.lastChime=-1;this.lastEarn=-1;
    this.chime=0;this.deathNotice=0;this.editRev=0;
    this.land=new Land(seed,wide,layout);this.land.stream(0,0);
    this.cam={x:0,y:-CAMERA_LIFT,halfW:710,halfH:562};
    this.fx=new Effects();this.feedback=new Feedback();this.sound=sound;
    this.time=0;this.age=0;this.started=false;this.quiet=quiet;
    this.tailwind=this.windCD=this.ward=this.wardCD=0;
    this.foes=[];this.arrows=[];this.changed=new Set();
    this.hurtFlash=0;this.spawnIn=.28;this.seq=0;this.killsToHeal=0;
    this.stats={killed:0,broken:0,cut:0,strikes:0,hits:0,dashes:0,rolls:0,downs:0,hurt:0,blocked:0,
      perfect:0,parries:0,counters:0,breaks:0,executions:0};
    if(wide)this.passage=new Passage(this);
    if(!quiet){
      spawn(this,315,38,0,true);
    }
  }
  take(index){
    if(!this.run.choices?.[index])return false;
    const old=this.run.stats;
    this.run.take(index);
    if(this.travel?.fitted)this.run.stats=this.travel.attributes(this.run);
    this.p.maxHP=this.run.stats.life;
    this.p.hp+=this.p.maxHP-old.life;
    this.advanceLevel();
    return true;
  }
  advanceLevel(transaction=false){
    // A milestone holds surplus XP until the player confirms the ritual.
    if(barrier(this.passage,this.run.level)||questBarrier(this.saga,this.run.level))return false;
    return transaction?advanceOnce(this.run):this.run.advance();
  }
  grant(e){
    // At the level cap loot still applies. Trials override grant.
    this.travel?.kill(this,e);
    const missionXP=this.jianghu?.towns?.defeat(this,e)||0;
    if(this.run.level>=MAX_LEVEL)return;
    const value=e.xp??killXP(this.run.level,e.kind);
    // Walking stores up to four normal foes' worth of travel credit. It
    // requires an actual kill to cash out. Lunges and holding against a wall
    // cannot farm it. Not a multiplier on elites, equipment or healing.
    const bonus=Math.floor(this.roadCredit||0);
    if(bonus){this.roadCredit-=bonus;this.survey={xp:bonus,road:true,at:this.time}}
    this.run.earn(value+bonus+missionXP+patrolDefeat(this,e));
    this.lastEarn=this.time;
    // Light trails are purely visual. Save/reload and merging particles
    // cannot drop or duplicate any of the experience credited on a kill.
    if(this.lights.length<46||e.elite){
      if(this.lights.length>=46)this.lights.shift();
      this.lights.push({x:e.x,y:e.y,at:this.time,size:1+e.kind*.68,angle:e.phase});
    }
  }
  tick(dt,input=NEUTRAL){
    if(this.run.choices||this.ended||this.dosePending)return;
    const p=this.p,cam=this.cam;
    if(input.mx||input.my||input.fire||input.click||input.evade||input.guard||input.auto||input.skill||input.drink||input.charge)this.started=true;
    this.time+=dt;
    if(this.started)this.age+=dt;
    this.difficulty=pressure(this.age,this.run.level);
    this.deathNotice=max(0,this.deathNotice-dt);
    this.fx.update(dt);this.feedback.tick(this,dt);
    if(this.lights.length&&this.time-this.lights[0].at>.42){
      while(this.lights.length&&this.time-this.lights[0].at>.42)this.lights.shift();
      if(this.time-this.lastChime>.17){
        this.chime=this.time-this.lastChime>.85?0:(this.chime+1)%5;
        this.sound('mote',[1,1.125,1.25,1.5,1.667][this.chime]);
        this.lastChime=this.time;
      }
    }
    this.hurtFlash=max(0,this.hurtFlash-dt);
    this.land.stream(p.x,p.y,cam.halfW,cam.halfH);
    this.land.renew(this);
    this.timers(dt);
    if(this.travel&&!p.down&&this.started){
      // Actual engagement only, with a brief grace between blows.
      if(this.time-this.lastCombat<1.5||this.foes.some(e=>!e.dead&&!e.withdraw&&
        (e.move||e.state==='wind')&&dist(p,e)<470))this.travel.combat(dt);
    }
    if(p.down>0)this.rebirth(dt);
    else this.player(dt,input);
    this.land.wildlife(p,dt);
    if(this.started&&!this.quiet&&!p.down)swarm(this,dt);
    if(this.ended)return;
    if(!p.down){
      if(this.passage){
        if(this.started)this.passage.advance(dt);
        this.passage.observe(this,this.started);
      }
      this.advanceLevel();
      // A last hit and a swallow can share the same simulation step. Prepare
      // the offer first so the medicine receipt never serializes excess XP.
      if(inField(this))resolveDrink(this);
      if(this.dosePending)return;
    }
    this.jianghu?.update(this,dt);
    if(!this.started)for(const e of this.foes)e.anim+=dt*2.6;
    const speed=hypot(p.vx,p.vy);
    const follow=decay(speed>410?14:9,dt);
    const look=p.action?.kind==='attack'?0.6:1;
    const tx=p.x+clamp(p.vx*.099,-38,38)*look+cos(p.a)*9;
    let ty=p.y-CAMERA_LIFT+clamp(p.vy*.082,-33,33)*look+sin(p.a)*7;
    if(this.travel&&!this.fx.reduced){
      const tree=nearbyShrines(this.land,p.x,p.y)[0];
      const bias=ease(dist(p,tree),640,225)*ease(p.y-tree.y,-190,120);
      ty-=bias*min(cam.halfH*.29,157);
    }
    cam.x=mix(cam.x,tx,follow);cam.y=mix(cam.y,ty,follow);
  }
  heal(amount){
    const p=this.p,change=min(amount,p.maxHP-p.hp);
    if(p.down||change<=0)return;
    p.hp+=change;p.healthAt=this.time;this.feedback.hero(this,'heal',change);
    this.fx.ring(p.x,p.y,4,55,'#9eeab7',.42);
  }
  timers(dt){
    const p=this.p;
    updateArt(p,this.time);
    if(this.started&&!p.down)elapseMedicine(this,dt);
    p.chargeRest=max(0,p.chargeRest-dt);p.doseRest=max(0,p.doseRest-dt);
    for(const k of ['recoil','immune','wound','rollCD','dashCD','guardCD','guardBuffer','wait','queued','dodgeBuffer','special','ghost'])p[k]=max(0,p[k]-dt*(k==='recoil'?6.1:1));
    for(const key of ['q','e'])if(p.cooldown[key]>0)p.cooldown[key]=max(0,p.cooldown[key]-dt);
    if(p.pendingSkill)expireSkill(p,this.time);
    p.heal+=dt;
    if(p.heal>REGEN_DELAY&&p.hp<p.maxHP&&p.down<=0){this.heal(HEAL_AMOUNT);p.heal=REGEN_DELAY-4}
    for(const e of this.changed){
      e.flash=max(0,e.flash-dt);
      e.stun=max(0,e.stun-dt);
      e.tilt*=exp(-10*dt);
      if(e.dead)e.fall=max(0,e.fall-dt);
      if(!e.flash&&!e.stun&&e.tilt<.002&&e.fall<=0)this.changed.delete(e);
    }
  }
  aim(input,preferMove=false){
    const p=this.p;
    if(preferMove&&(input.mx||input.my))return atan2(input.my,input.mx);
    if(!input.auto&&input.aim!=null)return input.aim;
    if(input.auto){
      let target=null,best=665;
      for(const e of this.foes){
        if(e.dead||e.withdraw)continue;
        const d=dist(p,e)-e.r;
        const cost=covered(e,toward(p,e))&&p.weapon.art!=='weight'?52:0;
        const score=d+cost+8*(1-cos(toward(p,e)-p.a))-(p.focus===e&&d<132?29:0)
          -(d<132&&e.move&&e.state==='wind'?31:0);
        if(score<best){best=score;target=e}
      }
      p.focus=target;
      if(target)return toward(p,target);
      const nearby=this.land.near(p.x,p.y,168);
      best=173;
      for(const e of nearby)if(!e.dead){
        const score=dist(p,e)-e.r+15*(1-cos(toward(p,e)-p.a));
        if(score<best){best=score;target=e}
      }
      if(target)return toward(p,target);
    }
    return input.mx||input.my?atan2(input.my,input.mx):p.a;
  }
  startEvade(kind,dir){
    extendChain(this);
    const p=this.p,roll=kind==='roll';
    changePose(p,roll?.07:.058);
    p.a=p.moveA=dir;
    p.action={kind,t:0,dur:roll?.398:.211,dir,inherited:p.immune>0};
    p.guardBuffer=0;
    p.freeze=0;p.evade=null;p.dodgeBuffer=0;p.special=0;p.wait=0;
    p.immune=max(p.immune,roll?.33:.165);
    if(roll){p.rollCD=.6;this.stats.rolls++}else{p.dashCD=.448;this.stats.dashes++}
    this.fx.kick(p.x,p.y,dir,true,this.land.river(p.x,p.y)>0);
    if(!roll)this.fx.ring(p.x,p.y,15,49,'#fbf5cb',.163,dir);
    this.sound(kind);this.sound('cloth',roll?.95:1.15);
  }
  startAttack(a,input=NEUTRAL){
    const skill=input.skill&&skillFor(this.p.weapon,input.skill);
    this.beginCut(skill||chooseCut(this.p,this.foes,a,input,this.time),a);
  }
  beginCut(cut,a){
    const p=this.p,w=p.weapon;
    if(p.clock-p.lastForm>2.4)p.formHistory.length=0;
    p.formHistory.unshift(cut.id);
    if(p.formHistory.length>15)p.formHistory.pop();
    p.lastForm=p.clock;p.formIndex++;
    const rate=cut.charged?1:cut.slot?min(1.32,1+(this.run.stats.speed-100)*.0025):this.run.stats.speed/100;
    if(cut.slot){
      p.cooldown[cut.slot]=p.recharge[cut.slot]=cut.cool;
      this.lastSkill={cut,at:this.time};
    }
    changePose(p,(cut.dash?.038:cut.turn||cut.brace?.085:cut.low?.057:.067)/w.speed/Math.pow(rate,.86));
    if(cut.slot)p.blendTime=min(.085,cut.dur*(cut.active[0]-.03))/rate;
    p.a=a;
    // An outfit changed between frames cannot change a blade already in motion.
    p.action={kind:'attack',cut,rootX:p.x,rootY:p.y,sample:this.practice?.group||0,power:this.run.stats.power,crit:this.run.stats.crit,t:0,dur:cut.slot||cut.charged?cut.dur:cut.dur/w.speed,rate,elapsed:0,dir:a,entry:a,pass:0,window:passBounds(cut,0),hit:new Set(),
      confirmed:false,swung:false,prev:null,trail:null,school:p.school,counter:!cut.charged&&p.counterUntil>this.time};
    p.counterUntil=0;
    p.queued=0;p.special=0;p.wait=0;
    this.stats.strikes++;
  }
  endAction(){
    const p=this.p,ac=p.action;
    if(ac.kind==='attack'||ac.kind==='guard'||ac.kind==='herb'||ac.kind==='lower')p.wait=.31;
    else {p.special=.22;p.specialKind=ac.kind}
    changePose(p,ac.kind==='roll'?.094:ac.kind==='attack'?.112*massOf(p.weapon).carry:.112);
    p.action=null;
  }
  player(dt,input){
    const p=this.p,old=p.action;
    const charge=input.charge&&!p.chargeHeld,drink=input.drink&&!p.drinkHeld;
    p.chargeHeld=!!input.charge;p.drinkHeld=!!input.drink;
    const held=old?.kind==='charge',herb=old?.kind==='herb';
    const committed=held||herb||old?.kind==='lower'||old?.cut?.charged;
    const moving=!!(input.mx||input.my);
    const fire=input.fire||input.auto&&(!this.ring||this.foes.some(e=>!e.dead&&!e.withdraw&&dist(e,p)-e.r<201));
    const moveDir=moving?atan2(input.my,input.mx):p.a;
    // Buffer one edge, including through local hit-stop. Aim belongs to the
    // press; the blade and stats belong to the eventual release after a swap.
    if(input.skill&&!committed)requestSkill(p,input.skill,input.aim??(moving?moveDir:p.a),this.time);
    if(input.click&&!committed)p.queued=old?max(.19,old.dur-old.t+.09):.19;
    if(input.evade){p.evade=input.evade;p.dodgeBuffer=.235}
    if(input.guard&&p.guardCD<.105)p.guardBuffer=.115;
    if(committed)p.swap=p.wearSwap??null;
    else if(input.sword!=null&&SWORDS[input.sword])p.swap=SWORDS[input.sword];
    else if(input.sword===3&&this.travel?.quickSword())p.swap=this.travel.quickSword();
    const evade=p.dodgeBuffer>0?p.evade:null;
    const progress=old?old.t/old.dur:0;
    const ready=!old||held||herb&&(old.t<.30-1e-7||old.t>=.85-1e-7)||
      old.kind==='attack'&&!old.cut.charged&&(progress<.17||progress>=defencePoint(p.weapon,old.cut))||
      old.kind==='dash'&&progress>.74||old.kind==='roll'&&progress>.86||
      old.kind==='guard'&&(old.used||progress>=.79);
    if(evade&&ready&&p[evade+'CD']<=0)this.startEvade(evade,this.aim(input,true));
    else if(p.guardBuffer>0&&ready&&!p.guardCD)guard(this,this.aim(input));
    if(held&&p.action!==old)p.chargeRest=.35;
    if(held&&p.action===old&&(!input.charge||old.t>=1.4-1e-7))releaseCharge(this);
    if(drink&&p.action&&(committed||old?.kind!=='attack'||progress<old.cut.chain))tell(this,'收招后再取药');
    if(p.action!==old&&p.pendingSkill)cancelSkill(p,this.time);
    // Local hit-stop only; input and environment keep clocking.
    if(p.freeze>0){p.freeze=max(0,p.freeze-dt);return}
    p.clock+=dt;
    const want=p.pendingSkill;
    const cast=want&&p.cooldown[want.slot]<=0;
    const chain=fire||p.queued>0||cast||old?.kind==='attack'&&
      (drink&&!doseProblem(this)||charge&&p.weapon.art==='weight'&&!p.chargeRest&&!p.wound);
    if(p.action===old&&old){
      const stop=committed?1:chain?(old.kind==='attack'?cast&&!old.cut.slot?Math.min(old.cut.chain,old.cut.active[1]+.025):old.cut.chain:old.kind==='dash'?.65:
        old.kind==='guard'?old.deflected!=null?(old.deflected+.066)/old.dur:.92:.855):1;
      if(progress>=stop||old.hold){
        // Extra recovery is an opt-in practice control. An evade above can
        // always cancel on the normal frame, including during this hold.
        const heavy=p.weapon.art==='weight'&&old.cut?.drop;
        const extra=heavy&&old.sample===1&&old.shield ? .06 : heavy&&old.sample===2&&!old.confirmed ? .07 : 0;
        if(extra&&(old.hold=(old.hold||0)+dt)<extra){old.t=Math.min(old.t,old.dur)}
        else this.endAction();
      }
    }
    if(!p.action){
      p.swap??=p.wearSwap;
      const switching=p.swap&&p.swap!==p.weapon;
      if(p.swap&&!cast){
        if(p.swap!==p.weapon){
          const message=switchLabel(p.weapon,p.swap,this.travel?.gear||this.gear,
            this.travel?.blade?.q??this.travel?.book.best[5],this.travel?.blade?.name??this.steel?.name);
          p.weapon=p.swap;updateArt(p,this.time);this.travel?.swapped(this);this.sound('swap');
          this.swapNotice={at:this.time,text:message};
          this.fx.flash(p.x+p.pose.blade.guard[0]*HERO_SCALE,p.y+p.pose.blade.guard[1]*HERO_SCALE,p.pose.blade.guard[2]*HERO_SCALE,45,p.a,p.weapon.edge,.18);
        }
        p.swap=p.wearSwap=null;
      }
      if(cast){
        p.pendingSkill=null;
        this.startAttack(want.dir,{...input,skill:want.slot});
      }else if(!want&&!switching&&drink&&startDrink(this)){}
      else if(!want&&!switching&&charge&&startCharge(this,this.aim(input))){}
      else if(!want&&!switching&&(fire||p.queued>0))this.startAttack(this.aim(input),input.skill?{...input,skill:null}:input);
    }
    const ac=p.action;
    const next=ac?.hold?ac.t:ac?nextTime(ac,dt):0;
    const t=ac?clamp(ac.t/ac.dur):0,nt=ac?clamp(next/ac.dur):0;
    let forward=0,control=1,normal=true;
    if(ac){
      ac.t=next;
      if(ac.kind==='attack'){
        const cut=ac.cut;
        const extraAim=ac.sample===1&&cut.id==='skim'?.06*ac.rate/ac.dur:0;
        const redirect=ac.school===0&&p.weapon.art==='flow'&&cut.id==='cut';
        // At high attack speeds the clock is warped. Count the additional
        // 60 ms in real time and lock the direction on the first contact.
        if(redirect&&t>=cut.active[0]*.88&&ac.turnUntil==null)ac.turnUntil=this.time+.06;
        if((t<cut.active[0]*.88+extraAim||redirect&&!ac.confirmed&&this.time<ac.turnUntil)&&fire&&!cut.slot&&!cut.charged){
          // Don't chase a second target behind the hand during a windup.
          // A deliberate reversal will start with the next strike.
          const delta=wrap(this.aim(input)-ac.entry);
          const limit=input.auto?.55:1.12;
          if(abs(delta)<1.92)ac.dir=angleMix(ac.dir,ac.entry+clamp(delta,-limit,limit),decay(20,dt));
        }
        p.a=ac.dir;
        const heft=massOf(p.weapon).load;
        const a=cut.dash?.03:cut.brace?.346:cut.thrust?.235:.17+heft*.054,b=cut.thrust?.54:cut.brace?.627:.555;
        forward=(ease(nt,a,b)-ease(t,a,b))*cut.advance/dt/Math.pow(ac.rate,.53);
        // Short check-step in place. Avoid sliding across an entire field on hold.
        if(!moving&&!cut.dash&&!cut.slot){
          const target=this.foes.some(e=>!e.dead&&dist(e,p)<226&&cos(toward(p,e)-p.a)>.45);
          forward*=target?.72:.26;
        }
        // A lunge cannot reverse a retreat or pull a strafing character
        // off line. The upper body and blade still extend toward the target.
        const dot=input.mx*cos(p.a)+input.my*sin(p.a);
        if(moving&&!cut.slot)forward*=ease(dot,.06,.96);
        control=mix(cut.thrust?.64:cut.turn?.82:.88,.9,moving?ease(dot,.84,-.2):0);
        if(cut.slot){
          forward=(advanceSkill(cut,nt)-advanceSkill(cut,t))*cut.advance/dt;
          control=cut.shock?.14:cut.turn?.54:cut.breach?.26:.32;
          if(cut.breach&&forward>0){
            // Stop the check-step in front of a close guard. Otherwise the
            // raised edge would sail over its head before descending.
            const x=cos(p.a),y=sin(p.a);
            for(const e of this.foes){
              if(e.dead||e.withdraw)continue;
              const dx=e.x-p.x,dy=e.y-p.y,along=dx*x+dy*y;
              if(along>0&&along<132&&abs(dx*y-dy*x)<e.r+12){
                const space=max(0,along-e.r-46);
                forward=min(forward,space/dt);
                if(dot>0)control*=ease(space,0,48);
              }
            }
          }
          if(cut.slot==='q'&&!cut.breach&&nt>.185&&nt<.69&&p.ghost<=0){
            this.fx.ghost(p,.106);p.ghost=.048;
          }
        }
        if(!ac.swung&&nt>=cut.active[0]-.043){
          this.sound(cut.turn||cut.strong?'heavy':cut.thrust?'thrust':'swish',p.weapon.speed*(cut.tone||1));
          ac.swung=true;
        }
      }else if(ac.kind==='charge'){
        ac.dir=p.a=angleMix(p.a,this.aim(input),decay(14,dt));control=.38;
        if(!ac.full&&ac.t>=.8-1e-7){ac.full=true;this.sound('clink',.82)}
      }else if(ac.kind==='herb'){control=ac.t<.3?.45:.30}
      else if(ac.kind==='lower'){control=.52}
      else if(ac.kind==='guard'){
        control=.44;
      }else {
        normal=false;
        const roll=ac.kind==='roll';
        const curve=u=>roll?u+.46*sin(PI*u)/PI:1-(1-u)**2.32;
        forward=(curve(nt)-curve(t))*(roll?161:192)/dt;
        if(p.ghost<=0){this.fx.ghost(p,roll?.098:.159);p.ghost=roll?.043:.022}
        control=0;
      }
    }else{
      const free=moving?moveDir:input.aim??p.a;
      const aim=angleMix(free,input.aim??p.a,ease(p.wait,0,.23));
      p.a=angleMix(p.a,aim,decay(18,dt));
    }
    const vel=329*control*(this.tailwind>this.time&&!p.action?1.18:1);
    const targetX=vel*input.mx,targetY=vel*input.my;
    p.vx=normal?mix(p.vx,targetX,decay(moving?24:31,dt)):0;
    p.vy=normal?mix(p.vy,targetY,decay(moving?24:31,dt)):0;
    const px=p.x,py=p.y;
    p.x+=(p.vx+forward*cos(p.a)+p.kx)*dt;p.y+=(p.vy+forward*sin(p.a)+p.ky)*dt;
    p.kx*=exp(-13*dt);p.ky*=exp(-13*dt);
    this.land.separate(p,16*HERO_SCALE);
    if(ac?.kind==='attack')ac.travel=(ac.travel||0)+forward*dt;
    const vx=(p.x-px)/dt,vy=(p.y-py)/dt;
    const distance=hypot(vx,vy),stride=min(hypot(p.vx,p.vy),distance);
    p.travel=distance*dt;
    if(this.passage&&this.travel&&moving&&normal&&stride>20&&this.run.level<MAX_LEVEL){
      const unit=killXP(this.run.level,0);
      this.roadCredit=min(unit*4,(this.roadCredit||0)+dt*min(329,stride)*unit/315);
    }
    if(normal&&stride>9)p.moveA=angleMix(p.moveA,atan2(p.vy,p.vx),decay(32,dt));
    p.run=mix(p.run,normal?clamp((moving?distance:stride)/267):0,decay(20,dt));
    const alignment=cos(p.moveA-p.a);
    const combat=ac?.kind==='attack'?1:ease(p.wait,0,.23);
    const length=mix(strideSpan(stride),98+46*max(0,alignment)+18*max(0,-alignment),combat);
    p.strideLength=mix(p.strideLength||length,length,decay(26,dt));
    // A running lunge also covers ground. Counting only the input speed
    // would leave the rear foot anchored well beyond its physical reach.
    const push=normal&&moving&&ac?.kind==='attack'?(distance-stride)*ease(p.run,.28,.81):0;
    const cycle=dt*(stride+push)/p.strideLength;
    advanceMotion(this,dt,input);
    // Resample the actual rig inside fast strokes. Both wind ribbons and
    // contact footprints consume these poses, including the edge of a turn.
    // Footfalls, scarf physics and sound continue to run once per world tick.
    const count=ac?.kind==='attack'?Math.max(1,Math.ceil(ac.rate*p.weapon.speed/1.18)):1;
    if(count>1){
      const endX=p.x,endY=p.y,phase=p.phase,transition=p.transition;
      p.substeps=count;
      for(let n=1;n<=count;n++){
        const u=n/count;
        p.x=mix(px,endX,u);p.y=mix(py,endY,u);
        ac.t=mix(t*ac.dur,next,u);
        p.phase=phase+cycle*u;p.transition=transition+dt*u;
        p.pose=poseAt(p);
        this.sweep(ac,clamp(ac.t/ac.dur),dt*(1-u));
      }
      p.substeps=1;
    }else{
      p.phase+=cycle;p.transition+=dt;
      p.pose=poseAt(p);
    }
    cloth(p,dt);
    if(p.look)advanceDrape(p,dt);
    if(Math.floor(p.phase*2)!==p.stepIndex){
      p.stepIndex=Math.floor(p.phase*2);
      const foot=(p.stepIndex%2?p.pose.L:p.pose.R)[2];
      const x=p.x+foot[0]*HERO_SCALE,y=p.y+foot[1]*HERO_SCALE,wet=this.land.river(x,y)>0;
      this.fx.kick(x,y,p.moveA,false,wet);
      if(!ac||wet)this.sound(wet?'water':'step');
    }
    if(count===1&&ac?.kind==='attack')this.sweep(ac,nt);
    if(ac?.cut?.shock)spreadShock(this,ac,nt);
  }
  sweep(ac,t,offset=0){
    const p=this.p,blade=p.pose.edge,cut=ac.cut;
    // The smaller hand, hilt and steel share the exact transform used for drawing.
    // The wind carries the stroke to its old footprint, preserving combo reach.
    const at=v=>[p.x+v[0]*HERO_SCALE,p.y+v[1]*HERO_SCALE,v[2]*HERO_SCALE];
    const tip=at(blade.tip),guard=at(blade.guard),from=[p.x,p.y,blade.hand[2]*HERO_SCALE];
    const outer=[p.x+blade.tipWind[0],p.y+blade.tipWind[1],blade.tipWind[2]*HERO_SCALE];
    if(cut.wind){
      const extension=cut.wind*ease(t,cut.active[0]-.08,cut.active[0]+.055)*ease(t,cut.active[1]+.09,cut.active[1]-.03);
      outer[0]+=blade.dir[0]*extension;outer[1]+=blade.dir[1]*extension;
    }
    if(!ac.pass&&passAt(cut,t)){
      ac.pass=1;ac.window=passBounds(cut,1);
      ac.hit.clear();ac.trail=null;ac.prev=null;ac.confirmed=false;ac.contact=null;
      ac.bodies=ac.crits=0;ac.best=null;ac.gold=false;ac.stop=ac.extra=ac.peak=0;
      this.sound('swish',p.weapon.speed*.94);
    }
    const [start,end]=ac.window;
    // A 180° pivot can bring the blade into the nominal time window
    // while it is still travelling round the old shoulder. Do not sweep
    // through a target behind that shoulder. The full spin is intentional.
    if(!cut.turn&&!ac.open){
      const x=outer[0]-p.x,y=outer[1]-p.y;
      if(t<start-.032||cos(ac.dir)*x+sin(ac.dir)*y<-.445*hypot(x,y)){
        ac.prev=null;return;
      }
      ac.open=true;
    }
    const sample={guard,tip,outer,from};
    if(cut.brace&&!ac.land&&t>.549&&t<.71&&tip[2]<12){
      ac.land=true;
      if(cut.shock)ac.groundMark={x:tip[0],y:tip[1],at:t};
      this.fx.landing(tip[0],tip[1],ac.dir,p.weapon,this.land.river(tip[0],tip[1])>0);
      this.sound('cloth',.74);
    }
    if(t>=start-.032&&t<end+(cut.twin?.028:.088)){
      if(!ac.trail){
        ac.trail={path:[],age:0,life:(cut.turn?.186:cut.twin?.203:cut.brace?.179:cut.low?.111:cut.thrust?.146:.135)/Math.pow(ac.rate,.65),
          w:p.weapon,cut,pass:ac.pass,window:ac.window,left:blade===p.pose.offBlade};
        ac.trail.life*=massOf(p.weapon).carry;
        if(p.weapon.dual&&ac.trail.left){
          // A cool jade inner stroke identifies the off hand even when
          // both sabre ribbons briefly overlap at the crossover.
          ac.trail.w={...p.weapon,color:'#216b86',edge:'#a4fff0'};
        }
        this.fx.trails.push(ac.trail);
      }
      if(cut.twin&&!ac.trail.notch&&t>(ac.pass?.655:.25)){
        // Both diagonal dry-brush strokes are centred on the two actual
        // passes through the target, not on a static screen position.
        const point=blend(guard,outer,.58);
        ac.trail.notch={point,at:ac.trail.age,a:ac.dir};
        if(ac.pass)ac.trail.first=ac.firstMark;
        else ac.firstMark=ac.trail.notch;
      }
      const path=ac.trail.path;
      path.push({...sample,time:ac.trail.age-offset,t});
      if(offset===0 && t>start && t<end && this.fx.particles.length<375 && Math.random()<.62){
        const j=blend(tip,outer,Math.random());
        this.fx.particle('spark',...j,blade.dir[0]*148,blade.dir[1]*148,rand(-21,58),46,
          Math.random()<.5?p.weapon.edge:'#fffcdb',rand(.65,1.65),rand(.098,.2));
      }
    }
    if(t>=start&&t<=end){
      const prev=ac.prev||sample;
      const slices=Math.ceil(hypot(outer[0]-prev.outer[0],outer[1]-prev.outer[1])/12)||1;
      const range=p.weapon.length+165+(cut.wind||0);
      const foes=p.intent||p.weapon.dual?[...this.foes].sort((a,b)=>
        Number(b===p.focus)-Number(a===p.focus)||dist(a,p)-dist(b,p)||a.id-b.id):this.foes;
      const candidates=[...foes,...this.land.animals,...this.land.near(p.x,p.y,range)];
      for(const e of candidates){
        if(e.dead||ac.hit.has(e)||abs(e.x-p.x)>range+e.r||abs(e.y-p.y)>range+e.r)continue;
        for(let j=1;j<=slices;j++){
          const u=j/slices,ax=mix(prev.from[0],from[0],u),ay=mix(prev.from[1],from[1],u);
          // A slower retreat may move the root over a foe behind the back.
          // The round cap at the hilt must never turn that step into a hit.
          if(cut.counter&&((e.x-ax)*cos(ac.dir)+(e.y-ay)*sin(ac.dir)<0||
              (e.x-ac.rootX)*cos(ac.entry)+(e.y-ac.rootY)*sin(ac.entry)<-e.r))continue;
          const bx=mix(prev.outer[0],outer[0],u),by=mix(prev.outer[1],outer[1],u);
          const s=segmentT(e.x,e.y,ax,ay,bx,by),tx=mix(ax,bx,s),ty=mix(ay,by,s);
          const tolerance=e.r+(cut.thrust?19:cut.turn?16:11);
          if((e.x-tx)**2+(e.y-ty)**2>tolerance*tolerance)continue;
          if(cut.drop){
            // A raised sword has an early footprint on the ground. Wait for
            // the descending edge to enter this target's vertical silhouette.
            // Sample both ends at the current sweep slice so haste cannot
            // turn a high wind-up into a body hit or skip a small target.
            const guardZ=mix(prev.guard[2],guard[2],u);
            const edgeZ=mix(prev.outer[2],outer[2],u);
            const ceiling=e.mat==='shade'?max(46,e.r*(e.elite?2.45:2.81)):
              e.animal?max(35,e.w*.72):max(20,min(132,e.h||45));
            if(mix(guardZ,edgeZ,s)>ceiling+4)continue;
          }
          ac.hit.add(e);
          const a=toward(p,e);
          // A strike is attributed to the nearest point on the target's footprint,
          // with projected height clamped to its material, not the whole sprite.
          const z=e.kind==='pit'?4:e.mat==='leaf'?min(15,e.h*.52):
            e.mat==='shade'?e.r+9:clamp(mix(guard[2],tip[2],s),7,min(71,e.h*.7));
          const hit=[e.x-cos(a)*e.r*.56,e.y-sin(a)*e.r*.56,z];
          this.hit(e,a,hit,ac);
          break;
        }
      }
    }
    ac.prev=sample;
  }
  hit(e,a,pt,ac){
    if(e.dead)return;
    const p=this.p,c=ac.cut;
    const strong=!!(c.thrust||c.turn||c.strong),leaf=e.mat==='leaf';
    const growth=this.run.stats;
    const critical=e.mat==='shade'&&Math.random()*100<(ac.crit??growth.crit);
    const blocked=e.mat==='shade'&&(defend(this,e,a,c)||fieldBlock(this,e,a,ac));
    if(blocked)ac.shield=true;
    const extra=e.mat==='shade'?specialHit(this,e,ac,blocked):0;
    const base=c.damage*(e.mat==='shade'&&basicCut(ac)?BASIC_DAMAGE:1);
    const dmg=p.weapon.power*(base+extra)*(ac.power??growth.power)/100*(critical?CRITICAL_DAMAGE:1)*(blocked?.3:1);
    const stone=e.mat==='rock'||e.mat==='earth',wood=e.mat==='tree';
    const oldHP=e.hp;
    e.hp=max(0,e.hp-dmg);e.dead=e.hp<=0;ac.noPressure=e.hp>=oldHP;
    e.hitA=a;e.flash=leaf?.074:.109;
    const previousStun=e.stun||0;
    e.stun=leaf?.015:c.hitstop+.037;
    if(e.mat==='shade'&&inField(this)&&!e.dead&&!blocked&&basicCut(ac)&&
      (e.state==='recover'||e.restUntil>this.time))e.stun=max(e.stun,previousStun);
    e.tilt=strong?1.32:1;
    if(e.dead){
      e.fall=e.deathTime=e.mat==='tree'?.435:e.mat==='rock'?.60:leaf?.133:.222;
    }
    if(e.mat==='shade'||e.animal){
      const mass=massOf(p.weapon);
      const response=e.animal?1:contactResponse(this,e,ac,blocked);
      const force=c.kick*response*(e.elite?.52-.39*e.resolve:1)*(e.animal?1:mass.push)*(blocked?.07:e.mat==='shade'?.74:1);
      e.stun*=response;
      if(e.elite&&!e.dead)e.stun*=1-.89*e.resolve;
      // Project the deflection partly along the live edge velocity.
      const prev=ac.prev?.tip,tip=p.pose.edge.tip;
      let impulse=a;
      if(prev&&!c.thrust&&!c.brace&&!e.animal){
        const vx=p.x+tip[0]*HERO_SCALE-prev[0],vy=p.y+tip[1]*HERO_SCALE-prev[1];
        impulse+=clamp((-sin(a)*vx+cos(a)*vy)/(hypot(vx,vy)||1),-1,1)*(.16+.145*mass.load);
        e.hitA=impulse;
      }
      e.kx=cos(impulse)*force;e.ky=sin(impulse)*force;
      if(e.animal)e.flee=.81;
      else {
        e.hurt=.12;this.lastCombat=this.time;
        e.hitAt=this.time;e.crush=(e.elite?.168:.265)*(strong?1.12:1)*(critical?1.24:1)*mass.push*max(.28,response);
        e.elastic=e.elite?.241:.196;
        e.finish=c.turn?'turn':c.thrust?'pierce':c.lift?'lift':'split';
        if(e.dead){
          e.deathTime=e.fall=e.finish==='lift'?.339:e.finish==='turn'?.302:.261;
          if(e.finish==='turn'){
            e.kx=cos(a-.91)*force*.82;e.ky=sin(a-.91)*force*.82;
          }
        }
        // Wind-ups are commitments. Light taps cannot lock an entire pack
        // in permanent hit stun. Interrupt once, then let the next tell play.
        if(e.dead){
          // Death cancels the attack and its pose atomically. A renderer can
          // observe the corpse on this tick, before the next AI update.
          if(inField(this)&&e.state==='rush'&&e.move?.kind==='arrow'&&!e.move.spent){
            const {x,y,kind,mat,strength,timer,move}=e;
            this.arrows.push({x,y,kind,mat,strength,timer,move,state:'rush',anim:0,mission:e.mission});
          }
          e.move=null;e.state='fallen';e.timer=0;
        }
        else if(e.move){
          const canStagger=!e.elite&&!blocked&&e.state==='wind'&&this.time>=(e.poiseUntil||0)
            &&!resisting(e,this.time)&&(e.kind===3?strong||inField(this)&&openingBlow(this,ac):
              e.kind!==4&&e.timer>e.move.wind*.39);
          if(canStagger){cancelMove(e,.31);e.poiseUntil=this.time+2.35}
          else e.stun=e.kx=e.ky=0;
        }else if(blocked){e.stun=0;e.kx=e.ky=0}
        else if(!e.elite&&e.state!=='recover'&&!(resisting(e,this.time)&&e.state==='wind'))e.state='chase';
        press(this,e,ac,blocked);
        if(e.dead){
          if(p.focus===e)p.focus=null;
          this.stats.killed++;this.waves.killed(this,e);
          this.grant(e);
          if(!this.ring){
            const interval=healInterval(this.run.level,this.age);
            this.killsToHeal+=Math.min(interval,e.credit??1);
            if(this.killsToHeal>=interval){
              this.killsToHeal-=interval;this.heal(HEAL_AMOUNT);
            }
          }
        }
      }
    }
    if(e.mat!=='shade'){
      this.land.mark(e);this.editRev++;
      if(e.dead){
        if(leaf)this.stats.cut++;else this.stats.broken++;
        this.jianghu?.broken(this,e);
      }
    }
    this.changed.add(e);
    this.stats.hits++;
    this.fx.impact(e,p,pt,a,strong,e.dead);
    if(!leaf){
      const pause=min(.101,(e.mat==='shade'?impactTime(p.weapon,c):c.hitstop*massOf(p.weapon).stop)*(stone?1.28:wood?1.12:blocked?1.17:e.elite?1.16:1)*
        (critical?1.08:1)*(this.fx.reduced?.7:1)/Math.pow(ac.rate||1,.46));
      // Do not add another freeze for each target. Later contacts may
      // top up the strongest event of this pass, never sum their pauses.
      if(!ac.confirmed){
        ac.stop=pause;p.freeze=pause;
        if(ac.rate>1)this.fx.shake/=Math.sqrt(ac.rate);
      }else if(pause>(ac.stop||0)){
        p.freeze+=pause-(ac.stop||0);ac.stop=pause;
      }
      if(!ac.confirmed){
        ac.confirmed=true;
        if(!ac.accent&&!blocked&&e.blockAt!==this.time&&!(e.dead&&e.elite))
          this.sound(stone?'stone':wood?e.dead?'crack':'wood':e.dead?'shatter':'hit',strong?.88:1);
      }
    }else if(leaf&&!ac.rustle){this.sound('grass');ac.rustle=true}
    if((stone||wood)&&!ac.contact){
      resist(p,ac,stone?1:.62,a,this.fx.reduced);
    }
    if(e.mat==='shade'){
      resist(p,ac,blocked?1.15:e.elite?.84:e.dead?.31:.53,a,this.fx.reduced);
      this.feedback.strike(this,e,pt,a,ac,dmg,critical);
    }
    if(e.dead&&e.elite)this.sound('gong');
  }
  wound(e,multiple=1){
    const p=this.p;if(p.down>0)return;
    if(p.immune>0){
      if(p.action?.kind==='roll'||p.action?.kind==='dash'){
        this.stats.blocked++;
        if(!p.action.parried){
          slip(this,e);
          p.action.parried=true;
          this.fx.flash(p.x,p.y,51*HERO_SCALE,43,p.a,'#ffc561',.14);
          this.fx.ring(p.x,p.y,2,72,'#fffad9',.27);
          this.sound('swap',1.18);
        }
      }
      return;
    }
    const guardScale=deflect(this,e);
    if(!guardScale)return;
    multiple*=guardScale;
    const protectedHit=this.ward>this.time&&!e.ground&&e.move?.kind!=='quake'&&
      !['fissure','maple','潮眼'].includes(e.cause);
    if(protectedHit){
      this.ward=0;
      if(this.note)this.note('护劲卸力');
      else p.answer={label:'护劲卸力',until:this.time+.55};
    }
    this.lastInjury=e.cause||e.move?.kind||ROLES[e.kind]||'墨灵';
    const a=toward(e,p);
    const shove=inField(this)&&e.elite&&e.move?.kind==='quake'?328:243;
    p.kx=cos(a)*shove;p.ky=sin(a)*shove;
    p.recoilA=a;p.recoil=1;p.immune=WOUND_GUARD;p.wound=.215;p.heal=0;
    const direct=min(20*(e.strength||1)*multiple*100/(100+this.run.stats.armor),p.maxHP*.48);
    const damage=min(p.hp,direct*(protectedHit?.7:1));
    if(damage>0){
      if(p.action?.kind==='herb'&&!p.action.swallowed){cancelDrink(p,true);tell(this,'取药被打断 · 未消耗')}
      interruptCharge(p);p.links=max(0,(p.links||0)-3);
    }
    p.hp=max(0,p.hp-damage);p.healthAt=this.time;this.feedback.hero(this,'pain',damage);
    this.stats.hurt++;this.lastCombat=this.time;
    this.fx.shakeAt(a,4.9);
    this.fx.flash(p.x,p.y,65*HERO_SCALE,61,a,'#ff4230',.15);
    this.hurtFlash=.33;this.sound('hurt');
    if(p.hp<=0){
      p.down=1.18;p.action=null;p.focus=null;this.swapNotice=null;p.formHistory.length=0;p.formIndex=0;p.freeze=0;p.vx=p.vy=0;
      this.stats.downs++;
      resetArt(p);
      if(inField(this)&&this.scroll?.mode==='permadeath'){
        this.ended=true;clearCombatInput(p);return;
      }
      this.tailwind=this.windCD=this.ward=this.wardCD=0;
      this.run=new Journey();this.age=0;this.killsToHeal=0;this.seq=0;this.lights=[];
      this.deathNotice=3.2;this.feedback.focus=null;this.survey=null;this.roadCredit=0;this.lastSkill=null;
      clearCombatInput(p);p.cooldown.q=p.cooldown.e=0;
      p.maxHP=100;p.queued=p.special=p.wait=p.dodgeBuffer=0;p.swap=p.wearSwap=null;
      p.guardCD=p.guardBuffer=p.counterUntil=0;p.answer=null;
      if(this.travel?.fitted)this.travel.equip(this,this.travel.gear);
      this.foes.length=this.arrows.length=0;this.spawnIn=.35;this.supportHint=null;this.waves.reset();
      for(let i=0;i<48;i++){
        const a=rand(0,TAU),v=rand(64,242);
        this.fx.particle(i%2?'leaf':'ink',p.x,p.y,36,v*cos(a),v*sin(a),rand(88,290),609,
          i%4?'#0d2021':'#d32617',rand(2,7),rand(.42,1.02));
      }
      this.fx.stain(p.x,p.y,49,'#152527',1.25);
    }
  }
  rebirth(dt){
    const p=this.p;
    p.down=max(0,p.down-dt);
    if(!p.down){
      p.hp=p.maxHP;p.immune=2.4;p.kx=p.ky=0;p.silk=null;p.run=0;
      p.pose=poseAt(p);cloth(p,STEP);
      if(p.look)advanceDrape(p,0);
      this.fx.ring(p.x,p.y,2,292,'#fffbe6',.48);this.sound('gong');
      this.started=false;this.spawnIn=.25;
    }
  }
}
