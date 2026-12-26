import {area} from './ecology.js';
import {sin,cos,TAU,min,max,abs,clamp,hypot} from './math.js';
import alea from 'alea';
export const phases=[
  ['接敌',10,14,.57],['交锋',22,28,.92],['聚集',10,14,1.15],['合击',10,14,1.52],['喘息',4.85,5.45,0]
];
const cell=(x,y)=>Math.floor(x/760)+','+Math.floor(y/760);
const REINFORCE_UNTIL=16, BREAK_OFF_AT=22;
export const breath=count=>clamp(2.5+.15*(count-5),2.5,7);
export class Waves{
  constructor(seed){
    this.seed=seed;this.rest=new Map();this.visited=new Map();this.sequence=0;
    this.reset();
  }
  reset(){
    this.phase=-1;this.left=0;this.cycle=0;this.travel=0;this.campIn=4;this.volley=0;this.lull=0;this.resting=0;
    this.turn=0;this.facing=null;this.zone='field';this.lookup=0;this.told=false;
    this.resetPack();this.nextBow=0;this.nextTell=this.nextHeavy=this.nextFox=0;this.moveIndex=0;
    this.rest.clear();this.visited.clear();this.sequence=0;
  }
  resetPack(){
    this.engaged=false;this.arrivals=0;this.packAge=0;this.recalling=false;
  }
  get breakOff(){
    return this.recalling?max(.001,this.packAge-BREAK_OFF_AT):max(0,this.packAge-BREAK_OFF_AT);
  }
  update(g,dt,spawn){
    const p=g.p,c=g.cam,level=g.run.level,age=g.age,d=g.difficulty;
    this.left-=dt;this.campIn-=dt;this.lookup-=dt;
    g.spawnIn-=dt;
    this.lull=max(0,this.lull-dt);
    if(this.left<=0){
      this.phase=(this.phase+1)%5;
      if(this.phase===0){
        if(this.resting>0){
          this.lull=max(this.lull,.35);g.spawnIn=max(g.spawnIn,this.lull);
        }
        this.cycle++;
      }
      const phase=phases[this.phase],r=alea(this.seed,this.cycle,this.phase);
      this.left=phase[1]+r()*(phase[2]-phase[1]);this.told=false;
      this.volley=0;this.resting=0;
      if(this.phase===0)this.campIn=max(4,this.campIn);
      for(const map of [this.rest,this.visited])for(const [id,end] of map)if(end<age)map.delete(id);
    }
    if(this.lookup<=0){
      this.lookup=.25;this.place=area(g.land,p.x,p.y);this.zone=this.place.type;
    }
    this.travel+=dt*(g.flow-this.travel)*2;
    const moving=this.travel>.34,z=this.place;
    // Front packs project the recent travel arc instead of spawning behind
    // a sprint. Bound the turn lead so a reversed step can still break away.
    if(this.facing!=null&&moving){
      const change=p.moveA-this.facing;
      this.turn+=(clamp(Math.atan2(sin(change),cos(change))/dt,-1.2,1.2)-this.turn)*dt*3;
    }else this.turn=0;
    this.facing=p.moveA;
    // A wounded elite walking out can still be hit, but has surrendered
    // its attack slot. Its two seconds overlap the earned respite.
    const current=g.foes.filter(e=>!e.dead&&!e.withdraw&&!e.lastChance);
    this.limit=d.cap;
    // A pack spans director phases. Count the opening swordsman as well as
    // successful placements, never a requested slot blocked by terrain.
    if(!this.engaged&&current.length){
      this.engaged=true;this.arrivals=current.length;
    }
    if(this.engaged)this.packAge+=dt;
    if(this.engaged&&(this.phase===4||this.packAge>=BREAK_OFF_AT))this.recalling=true;
    const airborne=g.arrows?.some(e=>e.move&&!e.move.spent);
    if(airborne&&!current.length)return;
    if(!current.length&&this.engaged){
      this.lull=breath(this.arrivals);
      g.spawnIn=max(g.spawnIn,this.lull);g.supportHint=null;
      this.resetPack();
      // Start a nearby scheduled respite now so the two clocks overlap.
      if(this.phase===3&&this.left<=this.lull+1)this.left=0;
    }
    if(this.phase===4){
      this.resting+=dt;this.campIn=max(this.campIn,1);
      return;
    }
    if(this.lull>0||p.down||this.recalling)return;
    // Do not bank a missed reinforcement for an instant post-elite spawn.
    if(current.some(e=>e.elite)){
      g.spawnIn=max(g.spawnIn,moving?1.57:2.15);return;
    }
    const remaining=Math.ceil(this.limit*2.25)-this.arrivals;
    if(remaining<=0||this.packAge>=REINFORCE_UNTIL||
      (this.arrivals>=d.floor&&current.length<=2))return;
    if(this.phase===2&&this.left<2.4&&!this.told){g.sound('tide');this.told=true}
    if(g.spawnIn>0)return;
    const capacity=this.limit-current.length;
    const target=moving?this.limit:Math.min(this.limit,d.floor+4);
    if(current.length>=target||capacity<2){g.spawnIn=.18;return}
    const r=alea(this.seed,'front',++this.sequence);
    const regular=d.floor+Math.floor(r()*4);
    const count=min(remaining,capacity,target-current.length,current.length?
      Math.max(4,Math.ceil(regular*.64)):regular);
    const type=level>=16&&(this.phase===3||this.sequence%4===0)?'guard':
      level>=10&&this.sequence%3===1?'squad':r()<.47?'rush':'scatter';
    let n=0;
    // A nearby camp may use the current muster instead of the travelling pack.
    if(this.campIn<=0&&this.phase!==0&&r()<.55){
      this.campIn=moving?4.2:7.8;
      const cx=Math.floor(p.x/760),cy=Math.floor(p.y/760);
      outer:for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
        const key=(cx+i)+','+(cy+j);
        if(this.visited.get(key)>age||this.rest.get(key)>age)continue;
        const local=alea(this.seed,key,'camp'),x=(cx+i+.18+local()*.64)*760,y=(cy+j+.18+local()*.64)*760;
        if(abs(x-c.x)<c.halfW+126&&abs(y-c.y)<c.halfH+172||abs(x-c.x)>c.halfW+235||abs(y-c.y)>c.halfH+260)continue;
        n=this.group(g,spawn,local,area(g.land,x,y),'camp',count,x,y);
        if(n){this.visited.set(key,age+68+local()*24);break outer}
      }
    }
    if(!n)n=this.group(g,spawn,r,z,type,count);
    this.arrivals+=n;
    this.lastType=type;this.engaged=!!(current.length||n);g.spawnIn=n?(moving?1.57:2.15):.24;
    if(n&&current.length&&this.phase===3)g.supportHint=g.time;
  }
  group(g,spawn,r,z,type,count,x0,y0){
    const c=g.cam,p=g.p;
    const live=g.foes.filter(e=>!e.dead);
    count=min(count,g.difficulty.cap-live.length);
    let total=0,shields=live.filter(e=>e.kind===4).length,archers=live.filter(e=>e.kind===3).length;
    const l=g.run.level;
    const roster=l<10?[r()<z.fox+.13?1:0,0,0,1,0]:
      type==='guard'?[2,0,1,3,0]:type==='squad'?[4,3,0,1,0]:
      type==='rush'?[1,0,3,4,1]:type==='wing'?[1]:[r()<.45?4:3,0,1,0,3];
    const front=this.travel>.34&&r()<.91;
    const base=front?p.moveA+this.turn*.86+(r()-.5)*.44:r()*TAU;
    const f=type==='scatter'?2.8:type==='tide'?1.5:1.13;
    for(let i=0;i<count;i++){
      let kind=type==='guard'&&i===0?2:roster[i%roster.length];
      if(kind===2&&i>0)kind=0;
      if(kind===4&&shields||kind===3&&archers>=(l>=60?2:1))kind=0;
      const radius=[20,24,36,23,30][kind];
      for(let retry=0;retry<11;retry++){
        const a=base+(r()-.5)*f+retry*.55+(type==='surround'?(i%3)*TAU/3:0);
        const dist=min((c.halfW+65)/abs(cos(a)),(c.halfH+133)/abs(sin(a)))+r()*115;
        const x=type==='camp'?x0+(r()-.5)*118:c.x+cos(a)*dist;
        const y=type==='camp'?y0+(r()-.5)*118:c.y+sin(a)*dist;
        if(abs(x-c.x)<c.halfW+56&&abs(y-c.y)<c.halfH+124)continue;
        if(g.land.near(x,y,radius).some(e=>e.solid&&!e.dead&&hypot(x-e.x,y-e.y)<radius+e.r+2))continue;
        if(g.foes.some(e=>!e.dead&&(e.x-x)**2+(e.y-y)**2<(.94*(e.r+radius))**2))continue;
        const mob=spawn(g,x,y,kind);
        if(kind===4)shields++;
        if(kind===3)archers++;
        mob.region=type==='camp'?cell(x0,y0):null;
        mob.formation=type;
        total++;break;
      }
    }
    return total;
  }
  killed(g,e){
    if(e.region)this.rest.set(e.region,g.age+75);
  }
  snapshot(){
    return {phase:this.phase,left:this.left,cycle:this.cycle,sequence:this.sequence,told:this.told,
      volley:this.volley,lull:this.lull,resting:this.resting,rest:[...this.rest],visited:[...this.visited]};
  }
  resume(state){
    if(!state)return;
    // Live enemies are not archived. Only a pause already earned carries over.
    this.resetPack();
    this.phase=state.phase;this.left=state.left;this.cycle=state.cycle;this.sequence=state.sequence;
    this.told=!!state.told;
    this.lull=state.lull??0;this.volley=state.volley??0;this.resting=state.resting??0;
    this.rest=new Map(state.rest);this.visited=new Map(state.visited);
  }
}
