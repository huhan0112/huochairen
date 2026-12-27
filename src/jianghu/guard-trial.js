import {SealTrial} from '../seal/trial.js';
import {NEUTRAL} from '../game.js';
import {spawn} from '../spirits.js';
import {laneLimit,pathOpen,prepareMask,reserve} from '../duel.js';
import {contains} from '../threats.js';
import {clamp,CAMERA_LIFT,HERO_SCALE,STEP} from '../math.js';
import {GUARDS,STORIES} from './routes.js';
import {bambooPlan,bambooCommit,bambooRecover} from './bamboo-art.js';
import {advanceTravel} from '../locomotion.js';

const actorSize={wolf:98,ape:140,chief:116,scorpion:109,bamboo:99};
export const guardHeight=e=>actorSize[e.actor]||79;

const {atan2,cos,sin,hypot,abs,min,max,PI}=Math;
const HERO_RADIUS=16*HERO_SCALE;
const sites={
  field:{actor:'wolf',
    allies:['outlaw','wanderer'],kind:'pounce',reach:265,radius:36,extra:86,pace:970,wind:.78,rest:.89,power:1.04},
  hills:{actor:'ape',
    allies:['renegade','disciple'],kind:'quake',reach:178,radius:198,half:PI,wind:1.17,rest:1.18,power:1.36},
  forest:{actor:'chief',
    allies:['outlaw','renegade'],kind:'shield',reach:232,radius:48,extra:68,pace:685,wind:.94,rest:1.14,power:1.21},
  bowl:{actor:'scorpion',
    allies:['wanderer','outlaw'],kind:'knife',reach:218,radius:239,half:.34,wind:.87,rest:.94,power:1.16},
  bamboo:{actor:'bamboo',
    allies:['disciple','wanderer'],kind:'pounce',reach:224,radius:23,extra:52,pace:1130,wind:.68,rest:.85,power:1.09}
};

// The original 320-unit composition is the reference for usable width.
// Bounds describe the hero's centre, after collision, not the image extent.
function arenaFor(site){
  const wide=site.variant==='b',factor=wide?5:4,halfW=160*factor,halfH=wide?550:460;
  const obstacles=[],side=site.zone==='hills'||site.zone==='bowl'?-1:1;
  function post(x,y,r){
    obstacles.push({x:Math.round(x*halfW)*side,y:Math.round(y*halfH),r,h:r*2,
      mat:'post',solid:true,dead:false});
  }
  post(-.60,-.49,48);post(.59,.46,42);
  if(wide){post(-.54,.58,40);post(.63,-.55,52)}
  return {factor,width:halfW*2,height:halfH*2,halfW,halfH,obstacles,
    entry:{x:0,y:halfH-156},chest:{x:0,y:-halfH+119}};
}

class GuardGround{
  seed='guard';props=[];animals=[];limitSight=true;
  constructor(arena){this.arena=arena}
  stream(){} renew(){} wildlife(){}
  river(){return -1}
  // The same small set is used by collision, path steering and rush lanes.
  near(){return this.arena.obstacles}
  returnHome(e){
    const dx=e.home.x-e.x,dy=e.home.y-e.y,d=hypot(dx,dy);
    if(d<.1)return;
    let a=atan2(dy,dx),first=d;
    // Follow the nearer tangent, then resume the straight path as soon as
    // the post is behind us. A straight lerp would pin a retreating guard.
    for(const o of this.arena.obstacles){
      const x=o.x-e.x,y=o.y-e.y,along=(x*dx+y*dy)/d,cross=(x*dy-y*dx)/d,r=o.r+e.r+2;
      if(along<=0||along>first||abs(cross)>=r)continue;
      first=along;
      a=atan2(y,x)+(Math.sign(cross)||e.side)*(Math.asin(min(1,r/hypot(x,y)))+.01);
    }
    const pace=min(d,e.speed*STEP);
    e.a=a;e.x+=cos(a)*pace;e.y+=sin(a)*pace;
    this.separate(e,e.r);
  }
  separate(e,r){
    const {halfW,halfH,obstacles}=this.arena,inset=max(0,r-HERO_RADIUS);
    e.x=clamp(e.x,inset-halfW,halfW-inset);e.y=clamp(e.y,inset-halfH,halfH-inset);
    for(const o of obstacles){
      const x=e.x-o.x,y=e.y-o.y,d=hypot(x,y),limit=o.r+r;
      if(d>=limit)continue;
      e.x=o.x+(d?x/d:1)*limit;e.y=o.y+(d?y/d:0)*limit;
    }
  }
}

// Clip the locked path to both cover and the rectangular arena. The base
// engine's circular ring encloses the corners and never clips these lanes.
function roomFor(g,e,m){
  const inset=max(0,e.r-HERO_RADIUS),{halfW,halfH}=g.arena;
  let length=laneLimit(g,m,e.r);
  for(const [value,dir,edge] of [[m.x,m.cos,halfW],[m.y,m.sin,halfH]]){
    if(abs(dir)>1e-7)length=min(length,(edge-inset-Math.sign(dir)*value)/abs(dir));
  }
  return max(0,length);
}

class GuardWaves{
  phase=1;nextTell=0;nextLeaf=Infinity;defeated=false;alert=false;
  constructor(g,art){
    this.art=art;
    const {rank,variant,kind}=g.site,raid=kind==='raid',n=variant==='b'?2:1;
    this.remaining=n+1;
    const put=(kind,actor,x,y)=>{
      const e=spawn(g,x,y,kind,true);
      e.actor=actor;e.rank=rank;e.home={x,y};e.dummy=true;
      return e;
    };
    for(let i=0;i<n;i++){
      const guard=put(0,raid?'outlaw':art.allies[i],i?125:-112,i?-36:-22);
      guard.skillName='短刀';guard.boss=false;
    }
    if(raid){
      const leader=this.boss=put(0,'outlaw',0,-177);
      leader.leader=true;leader.boss=false;leader.name=STORIES.raid[2];leader.skillName='短刀';
      leader.hp=leader.maxHp=g.rule.boss;
      return;
    }
    const e=this.boss=put(art.actor==='chief'?4:2,art.actor,0,-177);
    e.boss=e.elite=true;[e.name,e.skillName]=GUARDS[g.site.zone].slice(2);
    e.r=art.actor==='ape'?42:art.actor==='bamboo'?26:35;
    e.speed=art.actor==='wolf'?164:art.actor==='ape'?119:142;
    e.resolve=.87;e.strength=[.82,.99,1.18,1.46][rank-1];
    e.hp=e.maxHp=g.rule.boss;
  }
  reset(){}
  impact(){}
  update(g){
    // Stay in the elbow reset until the reply is accepted or expires.
    // update runs before the actor timers: compensate for this very tick.
    const b=this.boss;
    if(b.replyUntil>g.time&&g.time>=b.restUntil&&b.state==='recover'&&
       !b.dead&&!b.stun&&!this.returning&&!(b.brokenUntil>g.time)){
      if(this.direct(g,b,hypot(g.p.x-b.x,g.p.y-b.y)))b.timer+=STEP;
      else b.timer=STEP;
    }
    if(this.defeated||this.alert||this.returning)return;
    if(!g.foes.some(e=>e.hp<e.maxHp||hypot(e.x-g.p.x,e.y-g.p.y)<295))return;
    this.alert=true;this.phase=3;this.nextTell=g.time+.38;
    for(const e of g.foes)e.dummy=false;
    g.sound('tide');
  }
  killed(g,e){
    if(this.defeated||--this.remaining>0)return;
    this.defeated=true;this.phase=5;g.closing=g.time;this.fallAt={x:e.x,y:e.y};
    g.fx.ring(e.x,e.y,12,164,'#ffe4a4',.45);
  }
  direct(g,e,d){
    const s=this.art;
    if(d>s.reach||g.time<this.nextTell||g.time<(e.restUntil||0)||e.open>0||!pathOpen(g,e,g.p))return false;
    const a=atan2(g.p.y-e.y,g.p.x-e.x),line=!!s.pace;
    const m={kind:s.kind,x:e.x,y:e.y,a,cos:cos(a),sin:sin(a),side:e.side,
      radius:s.radius,line,half:s.half??0,length:line?d+s.extra:0,active:.23,
      wind:s.wind-.025*(e.rank-1),rest:s.rest-.035*(e.rank-1),power:s.power,spent:false};
    if(line){
      m.length=roomFor(g,e,m);
      if(m.length<d-m.radius)return false;
      // A shield pinning the hero against a wall still has a contact frame.
      m.active=max(.12,m.length/s.pace);
    }
    if(!bambooPlan(g,e,m)||!reserve(g,e,m,contains))return false;
    // The scorpion's needle is aimed at the player position when the tell
    // starts. Its sparks stay there even if the player dodges at release.
    m.target=s.actor==='scorpion'?{x:g.p.x,y:g.p.y}:{x:m.x,y:m.y};
    e.landing=null;e.contact=null;
    prepareMask(g,e,m);g.attacks[s.kind]=(g.attacks[s.kind]||0)+1;
    if(m.bamboo){
      bambooCommit(e,m);
      // The boss steps before his escorts. Keep the slot through the last
      // sweep tick so a guard cannot pre-empt the first thrust's recovery.
      this.nextTell=g.time+m.wind+m.active+STEP;
    }
    return true;
  }
}

export class GuardTrial extends SealTrial{
  constructor(field,site,sound=()=>{}){
    if(site?.kind==='raid')site={...site,variant:'b',rank:1};
    if(!site||!Object.prototype.hasOwnProperty.call(sites,site.zone)||!['a','b'].includes(site.variant)||
       !Number.isInteger(site.rank)||site.rank<1||site.rank>4)throw Error('守护据点无效');
    const kit=field.travel;
    super(0,{gear:kit.gear,series:kit.series,sword:kit.sword,sound,reduced:field.fx.reduced,
      // Level-up cards belong to the field. A pending choice would otherwise
      // pause every combat tick in this detached encounter.
      travel:{field,passage:field.passage,run:{...field.run.snapshot(),choices:null},look:field.p.look,sword:kit.sword,kit}});
    this.doseLimit=site.kind!=='raid';
    this.origin=field;this.site={...site};
    const art=sites[site.zone],i=site.rank-1;
    this.rule=site.kind==='raid'?{level:1,boss:15,name:STORIES.raid[0]}:
      {level:[1,6,13,22][i],boss:[48,74,109,156][i],name:GUARDS[site.zone][site.variant==='b'?1:0]};
    this.arena=arenaFor(site);this.land=new GuardGround(this.arena);
    this.ring=hypot(this.arena.halfW,this.arena.halfH)+90;
    this.fx.shakeScale=field.fx.shakeScale;this.feedback.visible=field.feedback.visible;
    Object.assign(this.p,this.arena.entry,{a:-PI/2,immune:.5,silk:null,feet:null});
    this.waves=new GuardWaves(this,art);
    this.cam.x=this.p.x;this.cam.y=this.p.y-CAMERA_LIFT;
    this.step();
  }
  // The overworld owner settles the chest, reputation and promotion once.
  collect(){return null}
  hit(e,...args){if(e.mat!=='post')super.hit(e,...args)}
  wound(e,power){
    const m=e.move,parries=this.stats.parries;
    if(e.boss&&e.move){
      e.contact={x:this.p.x,y:this.p.y,a:e.move.a,at:this.time};
      if(e.actor==='scorpion')e.move.target=e.contact;
    }
    super.wound(e,power);
    if(m?.bamboo)m.parried=this.stats.parries>parries;
  }
  // A retreat inside the room never clears aggro. Only the room owner's
  // explicit departure recalls survivors. The field and its travel kit are
  // never mutated by this temporary encounter.
  recall(){
    if(this.status!=='fighting')return;
    this.waves.alert=false;this.waves.returning=true;
    for(const e of this.foes)if(!e.dead){
      e.move=e.landing=null;e.dummy=true;e.state='chase';e.timer=0;
      if(e.replyUntil)e.replyUntil=0;
      e.kx=e.ky=e.vx=e.vy=0;
    }
  }
  followArena(){
    // Game.tick already smooths the tracking and velocity lead. Clamp that
    // camera to the painted margins without changing its world scale.
    const {cam,arena}=this;
    const w=max(0,arena.halfW+125-cam.halfW),h=max(0,arena.halfH+153-cam.halfH);
    cam.x=clamp(cam.x,-w,w);cam.y=clamp(cam.y,-h,h);
  }
  step(input=NEUTRAL){
    if(this.status!=='fighting')return;
    const b=this.waves.boss,m=b.move,released=b.state==='rush';
    super.step(this.waves.returning?NEUTRAL:input);
    if(b.replyUntil&&(b.dead||b.brokenUntil>this.time||this.p.down||b.replyUntil<=this.time))b.replyUntil=0;
    if(this.waves.returning)for(const e of this.foes)if(!e.dead)this.land.returnHome(e);
    for(const e of this.foes)if(!e.dead){
      // A recalled guard moves via returnHome while the combat timers
      // are suspended. A leftover hit timer must not freeze its legs.
      advanceTravel(e,guardHeight(e),this.waves.returning||
        (e.state==='chase'&&!e.stun&&!e.hurt&&!e.move));
    }
    if(b.boss&&m&&!b.move&&!b.dead&&b.state==='recover'&&(m.spent||released)){
      const at=m.line?b:m.target;
      b.landing={x:at.x,y:at.y,a:m.a,span:b.timer};
      if(m.bamboo){
        bambooRecover(this,b,m,m.parried);
        Object.assign(b.landing,{bamboo:m.bamboo,parried:!!m.parried,span:b.timer});
      }
    }
  }
}

// Source art faces left. Values are in world units, before depth projection.
// fxFixed tells the renderer to use the ground anchor without a pose offset.
export function guardVisual(e){
  const m=e.move,actor=e.actor,fxId=actor==='chief'?'bandit':actor;
  let pose='ready',phase=e.dummy?'idle':'chase',fx=null,alpha=1,fxPhase=0,point=e;
  if(e.dead){
    phase='down';pose=e.boss?'recover':'down';alpha=clamp(e.fall/e.deathTime);
  }else if(m&&e.state==='wind'){
    phase='wind';fxPhase=clamp(1-e.timer/m.wind);
    // Dust and embers attach to the raised fist and stinger. Their first
    // pose is still crouching, well below the illustrated effect anchor.
    const raised=actor==='ape'||actor==='scorpion';
    pose=e.boss&&fxPhase>(raised?.28:.68)?'advance':'windup';
    if(e.boss&&(!raised||pose==='advance'))fx=fxId+'-wind';
  }else if(m&&e.state==='rush'){
    phase='hit';fxPhase=clamp(1-e.timer/m.active);
    pose=actor==='wolf'&&fxPhase<.48?'advance':'strike';
    if(e.boss){
      fx=fxId+'-hit';
      if(!m.line)point=m.target;
    }
  }else if(e.hurt>0&&!e.dummy){
    phase='hurt';pose=e.boss?'recover':'hurt';
  }else if(e.state==='recover'){
    phase='recover';
    if(e.boss){
      const land=e.landing;
      fxPhase=land?clamp(1-e.timer/land.span):1;
      pose=fxPhase<.68?'recover':'reset';
      if(land&&fxPhase<.68){fx=fxId+'-fade';point=land}
    }
  }
  const fxA=m?.a??point.a;
  return {actor,pose,phase,frame:actor+'_'+pose,alpha,flip:cos(fxA)>0,fx,
    fxX:point.x,fxY:point.y,fxA,fxPhase,fxFixed:point!==e};
}
