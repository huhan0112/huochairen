import {area} from './ecology.js';
import {sin,cos,TAU,min,max,abs,clamp,hypot} from './math.js';
import alea from 'alea';
export const phases=[
  ['接敌',15,25,.7],['交锋',35,60,1],['聚集',15,25,1.3],['潮涌',10,20,1.68],['喘息',8,15,.48]
];
const cell=(x,y)=>Math.floor(x/760)+','+Math.floor(y/760);
export class Waves{
  constructor(seed){
    this.seed=seed;this.rest=new Map();this.visited=new Map();this.sequence=0;
    this.reset();
  }
  reset(){
    this.phase=-1;this.left=0;this.cycle=0;this.travel=0;this.campIn=1;
    this.turn=0;this.facing=null;this.zone='field';this.lookup=0;this.told=false;
    this.nextTell=this.nextHeavy=this.nextFox=0;this.moveIndex=0;
    this.rest.clear();this.visited.clear();this.sequence=0;
  }
  update(g,dt,spawn){
    const p=g.p,c=g.cam,level=g.run.level,age=g.age,d=g.difficulty;
    this.left-=dt;this.campIn-=dt;this.lookup-=dt;
    g.spawnIn-=dt;
    if(this.left<=0){
      this.phase=(this.phase+1)%5;
      if(this.phase===0)this.cycle++;
      const phase=phases[this.phase],r=alea(this.seed,this.cycle,this.phase);
      this.left=phase[1]+r()*(phase[2]-phase[1]);this.told=false;
      for(const map of [this.rest,this.visited])for(const [id,end] of map)if(end<age)map.delete(id);
    }
    if(this.phase===2&&this.left<2.4&&!this.told){g.sound('tide');this.told=true}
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
    const mult=phases[this.phase][3]*z.density;
    this.limit=Math.round(min(d.cap,24+age*2.2,d.floor+(d.cap-d.floor)*clamp((mult-.47)/1.15)));
    // A fixed territorial pack is led from each nearby unvisited cell.
    // Its point of origin has a real cooldown independent of pursuit waves.
    if(this.campIn<=0&&g.spawnIn<10){
      this.campIn=moving?.7:2.3;
      const cx=Math.floor(p.x/760),cy=Math.floor(p.y/760);
      outer:for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
        const key=(cx+i)+','+(cy+j);
        if(this.visited.get(key)>age||this.rest.get(key)>age)continue;
        const r=alea(this.seed,key,'camp'),x=(cx+i+.18+r()*.64)*760,y=(cy+j+.18+r()*.64)*760;
        if(abs(x-c.x)<c.halfW+126&&abs(y-c.y)<c.halfH+172||abs(x-c.x)>c.halfW+235||abs(y-c.y)>c.halfH+260)continue;
        const pack=area(g.land,x,y);
        if(this.group(g,spawn,r,pack,'camp',min(5,this.limit-g.foes.length),x,y)){
          this.visited.set(key,age+46+r()*24);break outer;
        }
      }
    }
    if(g.spawnIn>0||g.foes.length>=this.limit)return;
    const r=alea(this.seed,'front',++this.sequence);
    const roll=r(),type=this.phase===3&&roll<.57?'tide':roll<.18?'scatter':roll<.41?'squad':roll<.63?'surround':roll<.78?'rush':roll<.87&&age>18?'guard':'squad';
    const count={scatter:3,squad:6+Math.floor(r()*3),surround:8,rush:5,guard:7,tide:13}[type];
    const n=this.group(g,spawn,r,z,type,min(count,this.limit-g.foes.length));
    this.lastType=type;
    const target=(moving?16.8:7.05)*d.tempo*mult;
    g.spawnIn=max(.145,n/target*(.9+.2*r()));
  }
  group(g,spawn,r,z,type,count,x0,y0){
    const c=g.cam,p=g.p;
    let total=0;
    const front=this.travel>.34&&r()<.91;
    const base=front?p.moveA+this.turn*.69+(r()-.5)*.55:r()*TAU;
    const f=type==='scatter'?2.6:type==='tide'?.84:.62;
    for(let i=0;i<count;i++){
      let kind=type==='guard'&&i===0?2:g.age>15&&r()<z.elite/g.difficulty.big?2:
        r()<(type==='rush'?.71:type==='tide'?.08:z.fox)?1:0;
      if(type==='camp'&&g.age<12)kind=0;
      const radius=[18,21,36][kind];
      for(let retry=0;retry<7;retry++){
        const a=base+(r()-.5)*f+retry*.55+(type==='surround'?(i%3)*TAU/3:0);
        const dist=min((c.halfW+65)/abs(cos(a)),(c.halfH+133)/abs(sin(a)))+r()*77;
        const x=type==='camp'?x0+(r()-.5)*118:c.x+cos(a)*dist;
        const y=type==='camp'?y0+(r()-.5)*118:c.y+sin(a)*dist;
        if(abs(x-c.x)<c.halfW+56&&abs(y-c.y)<c.halfH+124)continue;
        if(g.land.near(x,y,radius).some(e=>e.solid&&!e.dead&&hypot(x-e.x,y-e.y)<radius+e.r+2))continue;
        if(g.foes.some(e=>!e.dead&&(e.x-x)**2+(e.y-y)**2<(.65*(e.r+radius))**2))continue;
        const mob=spawn(g,x,y,kind);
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
    return {phase:this.phase,left:this.left,cycle:this.cycle,sequence:this.sequence,told:this.told,rest:[...this.rest],visited:[...this.visited]};
  }
  resume(state){
    if(!state)return;
    this.phase=state.phase;this.left=state.left;this.cycle=state.cycle;this.sequence=state.sequence;
    this.told=!!state.told;
    this.rest=new Map(state.rest);this.visited=new Map(state.visited);
  }
}
