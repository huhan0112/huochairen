import {SealTrial} from './seal/trial.js';
import {prepareMask} from './duel.js';
import {clamp,STEP} from './math.js';
import {GOODS} from './passage.js';
import {NEUTRAL} from './game.js';
import {foeVisible} from './encounter.js';

const {atan2,cos,sin,hypot}=Math;
// The inlays and the two anchored enemies share these world coordinates.
export const TIDE_EYES=[[-288,-36],[288,-36]];
class TideWaves{
  constructor(index){
    this.index=index;this.phase=1;this.spawned=false;this.boss=null;
    this.nextTell=this.nextBow=this.nextHeavy=this.nextFox=this.moveIndex=0;
    this.nextLeaf=Infinity;this.step=0;this.eyes=[];this.defeated=false;
    this.remaining=[3,2,1][index];this.swells=[];
  }
  reset(){}
  impact(){}
  killed(g,e){
    if(this.defeated||this.index===1&&!e.eye)return;
    if(--this.remaining)return;
    this.defeated=true;this.phase=5;g.closing=g.time;
    this.swells=[];
    for(const f of g.foes)if(!f.dead){f.move=null;f.state='recover';f.withdraw=.55}
    g.fx.ring(e.x,e.y,16,210,'#ffe5a1',.52);
  }
  update(g,dt,spawn){
    if(this.defeated||g.time<.36)return;
    if(!this.spawned){
      this.spawned=true;this.nextTell=g.time+.56;
      if(this.index===0){
        for(const [x,y] of [[-254,8],[259,7],[0,-303]]){
          const e=spawn(g,x,y,4);e.hp=e.maxHp=e.hp*1.54;
          e.a=atan2(g.p.y-y,g.p.x-x);
        }
      }else if(this.index===1){
        for(const [x,y] of TIDE_EYES){
          const e=spawn(g,x,y,0,true);
          e.eye=e.dummy=true;e.vx=e.vy=0;e.r=30;e.hp=e.maxHp=32;
          e.anchor=[x,y];e.pulse=g.time+(x<0?1.65:3.35);this.eyes.push(e);
        }
        spawn(g,0,-317,3);
        spawn(g,-122,-228,0);spawn(g,134,-213,0);
      }else{
        const e=this.boss=spawn(g,0,-226,2);
        e.boss=true;e.resolve=.88;e.hp=e.maxHp=156;e.r=41;e.speed=132;
        e.timer=.56;e.side=1;this.phase=3;this.nextTell=g.time+.87;
        g.onKeeperSpawn?.(e);
      }
    }
    if(this.index===1){
      for(const e of this.eyes)if(!e.dead){
        [e.x,e.y]=e.anchor;e.kx=e.ky=0;
        if(g.time>=e.pulse){
          this.swells.push({e,at:g.time});e.pulse+=3.65;
        }
      }
      for(const s of this.swells){
        if(s.done||s.e.dead||g.time-s.at<1.03)continue;
        s.done=true;const e=s.e;
        g.fx.flash(e.x,e.y,43,29,0,'#63ece7',.19);
        if(hypot(g.p.x-e.x,g.p.y-e.y)<=136)g.wound({...e,cause:'潮眼',strength:1.33},.96);
      }
      this.swells=this.swells.filter(s=>!s.e.dead&&!s.done);
    }
  }
  direct(g,e,distance){
    if(g.time<this.nextTell||g.time<(e.restUntil||0)||distance>219||!foeVisible(g,e))return false;
    const late=e.hp<=e.maxHp*.5;
    const types=late?['sweep','sweep','quake']:['sweep','quake'];
    const kind=types[this.step%types.length],swing=kind==='sweep';
    if(!swing&&distance>171)return false;
    const a=atan2(g.p.y-e.y,g.p.x-e.x);
    const m={kind,x:e.x,y:e.y,a,cos:cos(a),sin:sin(a),line:false,side:e.side,half:swing?1.57:Math.PI,
      wind:(swing?.94:1.22)-(late?.1:0),active:swing?.235:.22,rest:late&&swing?.62:1.06,
      branch:swing,power:swing?1.08:1.21,radius:swing?232:184,spent:false,length:0};
    prepareMask(g,e,m);this.step++;e.side*=-1;g.attacks[kind]=(g.attacks[kind]||0)+1;
    return true;
  }
}
// Three independent battle rooms. Only the owner of the overworld scroll
// can issue the corresponding fixed reward, exactly once after victory.
export class TideTrial extends SealTrial{
  constructor(index,field,sound=()=>{}){
    if(!Number.isInteger(index)||!GOODS[index])throw Error('关次无效');
    const kit=field.travel;
    super(0,{gear:kit.gear,series:kit.series,sword:kit.sword,sound,reduced:field.fx.reduced,
      travel:{field,passage:field.passage,run:field.run.snapshot(),look:field.p.look,sword:kit.sword,kit}});
    this.doseLimit=index===2;
    this.origin=field;this.index=index;this.rule={level:10,boss:156,name:GOODS[index].phase};
    this.waves=new TideWaves(index);
    this.fx.shakeScale=field.fx.shakeScale;this.feedback.visible=field.feedback.visible;
    this.p.x=0;this.p.y=139;this.p.a=-Math.PI/2;this.p.immune=.5;
    this.cam.x=0;this.cam.y=-42;
    this.p.silk=null;this.p.feet=null;
    this.step(NEUTRAL);
  }
  step(input=NEUTRAL){
    const b=this.waves.boss,m=b?.move;
    super.step(input);
    if(m&&!b.move){
      b.finish={kind:m.kind,a:m.a,side:m.side,half:m.half,progress:m.progress??1,
        at:this.time,span:b.timer};
    }
    for(const e of this.waves.eyes)if(!e.dead){[e.x,e.y]=e.anchor;e.kx=e.ky=0}
  }
  collect(){return null}
}
export function challenge(field,sound){
  if(!field.passage.canEnter(field))return null;
  return new TideTrial(field.passage.stage,field,sound);
}
export function completeRoom(field,game,save=()=>true){
  if(!(game instanceof TideTrial)||game.origin!==field||game.status!=='won'||!game.waves.defeated)return false;
  const p=field.passage,epoch=p.epoch;
  if(!p.settle(game.index))return false;
  try{if(save('tide/'+game.index))return true}catch{}
  p.stage=game.index;p.epoch=epoch;return false;
}
export const swellProgress=(s,g)=>clamp((g.time-s.at+STEP)/1.03);
