import {Atlas,terrain,counts,duration} from './ecology.js';
import {openGround,buriedTier} from './field-density.js';
import {reserveGround} from './field-paths.js';
import alea from 'alea';
import {createNoise2D} from 'simplex-noise';
import RBush from 'rbush';
import {TAU, sin, cos, hypot, atan2, clamp, mix, abs, min, max, decay, angleMix} from './math.js';

import {TILE} from './world-scale.js';
import {site} from './maple-shrine.js';
import {localFerry,localRealms} from './passage.js';
export {TILE};
// width and height are the visible image, radius is the footprint.
export const TYPES={
  pine:   {w:215,h:198,r:23,hp:4.4,mat:'tree',solid:true},
  maple:  {w:218,h:200,r:24,hp:4.0,mat:'tree',solid:true},
  bamboo: {w:132,h:184,r:18,hp:2.2,mat:'tree',solid:true},
  gold:   {w:196,h:181,r:23,hp:3.8,mat:'tree',solid:true},
  peak:   {w:242,h:269,r:76,hp:9,mat:'rock',solid:true},
  ridge:  {w:296,h:253,r:91,hp:10,mat:'rock',solid:true},
  rock:   {w:70,h:52,r:26,hp:2.8,mat:'rock',solid:true},
  rocks:  {w:98,h:66,r:37,hp:3.6,mat:'rock',solid:true},
  pit:    {w:126,h:78,r:48,hp:3.2,mat:'earth',solid:true},
  lamp:   {w:49,h:67,r:15,hp:2.15,mat:'rock',solid:true},
  grass:  {w:46,h:32,r:14,hp:.52,mat:'leaf'},
  plume:  {w:62,h:39,r:19,hp:.55,mat:'leaf'},
  lily:   {w:45,h:39,r:14,hp:.56,mat:'leaf'},
  fern:   {w:52,h:35,r:16,hp:.6,mat:'leaf'},
  lotus:  {w:76,h:46,r:21,hp:.6,mat:'leaf'},
  hare:   {w:34,h:35,r:13,hp:1,mat:'animal',animal:true},
  deer:   {w:71,h:73,r:23,hp:2.15,mat:'animal',animal:true}
};
// One composed clearing keeps the first view legible. The paths that lead out
// of the frame, watercourse, nearby undergrowth and wildlife are seed-driven.
const OPEN=[
  ['ridge',-553,-138,1.05],['pine',-355,-127,1.02],['maple',397,-108,1.12],
  ['bamboo',601,-198,1.08],['gold',-352,387,1.07],['bamboo',-487,405,1.12],
  ['peak',558,379,1.14],['pine',366,489,1.12],['maple',-693,166,.95],
  ['lamp',-267,-100,1],['rock',-361,-57,.82],['rocks',129,-301,1.02],
  ['rock',245,189,.95],['pit',-179,239,.98],['rocks',446,-72,.87],
  ['plume',65,56,.93],['grass',90,58,.81],['lily',102,43,.76],
  ['plume',-92,-20,.82],['lily',-226,-77,.76],['lily',286,207,.88],
  ['hare',-139,-151,1.02],['deer',216,-158,.99],['hare',278,261,.96]
];
export class Land {
  constructor(seed,wide=false,layout=wide?2:1){
    this.seed=seed;this.layout=layout;
    this.noise=createNoise2D(alea(seed,'valley'));
    this.atlas=new Atlas(seed,this.noise,wide);
    const channel=alea(seed,'river-course');
    this.pitch=wide?2810+channel()*1120:2240;
    this.drift=wide?(channel()-.5)*1.46:0;
    this.bank=wide?(channel()<.5?1:-1)*(607+channel()*468):507;
    this.phase=channel()*6.2831853;
    this.growing=new Set();this.legacy=new Set();this.due=new Map();this.sleepers=new Map();this.time=0;this.nextWake=0;this.nextPurge=0;
    this.chunks=new Map();this.edits=new Map();this.tree=new RBush();
    this.props=[];this.animals=[];this.revision=0;
  }
  // Signed distance to a shallow brushstroke of water. Positive = water.
  bend(x,y){
    const n=this.noise;
    return 155*sin(y*.0038)+96*n(x/1030,y/833)+27*n(x/289,y/284);
  }
  riverShift(y){
    if(!this.atlas.wide)return 507;
    return this.bank+this.drift*y+335*(sin(y/1350+this.phase)-sin(this.phase));
  }
  river(x,y){
    const n=this.noise,bend=this.bend(x,y);
    const band=x+this.riverShift(y)+bend+this.pitch/2;
    const d=abs(band-this.pitch*Math.floor(band/this.pitch)-this.pitch/2);
    return 89+63*n(x/626+48,y/420)+13*n(x/129-27,y/169)-d;
  }
  biome(x,y){return this.noise(x/1260+31.1,y/932-9.45)}
  chunk(i,j,candidatesOnly=false){
    const id=i+','+j, rng=alea(this.seed,id), ox=i*TILE,oy=j*TILE;
    const random=(a,b)=>mix(a,b,rng());
    const choose=a=>a[Math.floor(rng()*a.length)];
    const items=[];
    let serial=0;
    const add=(kind,x,y,s,forced=false)=>{
      const spec=TYPES[kind], r=spec.r*s,uid=id+'#'+serial++;
      if(!forced){
        if(hypot(x,y)<(spec.solid?208:83)+r)return;
        if(spec.mat!=='leaf' && abs(x)<677 && abs(y)<467)return;
        if(kind!=='lotus'&&this.river(x,y)>6)return;
        if(items.some(v=>hypot(x-v.x,y-v.y)<r+v.r+(spec.solid?47:3)))return;
        if(OPEN.some(o=>hypot(x-o[1],y-o[2])<r+TYPES[o[0]].r*o[3]+13))return;
      }
      const hp=spec.hp*Math.sqrt(s);
      const e={...spec,id:uid,kind,x,y,r,w:spec.w*s,h:spec.h*s,scale:s,
        phase:random(0,TAU),flip:rng()<.5?-1:1,hp,maxHp:hp,
        minX:x-r,minY:y-r,maxX:x+r,maxY:y+r,
        flash:0,stun:0,tilt:0,hitA:0,fall:0,dead:false};
      if(e.animal)Object.assign(e,{homeX:x,homeY:y,timer:random(.8,4),a:random(-.42,.42)+(e.flip>0?0:Math.PI),speed:0,anim:rng()*5,kx:0,ky:0});
      items.push(e);
      return e;
    };
    for(const o of OPEN)if(Math.round(o[1]/TILE)===i && Math.round(o[2]/TILE)===j){
      if(this.atlas.wide&&TYPES[o[0]].mat==='tree'){
        const trees=this.atlas.cell(0,0).trees;
        add(trees[Math.abs(Math.trunc(o[1]))%trees.length],o[1],o[2],o[3],true);
      }else add(...o,true);
    }
    const opening=items.length,nearOrigin=abs(i)<2 && abs(j)<2;
    const grove=this.biome(ox,oy);
    const legacy=nearOrigin&&!this.atlas.wide||this.legacy.has(id);
    const {zone,rim}=this.atlas.sample(ox,oy);
    const [blocks,wild,plants]=counts(zone.type,rim);
    for(let k=0;k<(legacy?14:blocks);k++){
      const x=ox+random(-222,222),y=oy+random(-222,222);
      const roll=rng(),b=this.biome(x,y);
      let kind;
      if(!legacy){
        const spot=this.atlas.sample(x,y);
        kind=terrain(spot.zone.type,spot.rim,roll,choose,spot.zone.trees);
      }
      else if(k===0&&roll<.74)kind=choose(['peak','ridge']);
      else if(roll<.46)kind=choose(b>.19?['gold','maple','maple','pine']:b<-.18?['bamboo','bamboo','pine','pine']:['pine','maple','gold','bamboo']);
      else if(roll<.565)kind='pit';
      else if(roll<.63)kind='lamp';
      else kind=choose(['rocks','rock','rock']);
      const s=random(.69,1.18);
      const radius=TYPES[kind].r*s;
      const a=clamp(x,ox-292+radius,ox+292-radius),d=clamp(y,oy-292+radius,oy+292-radius);
      const prop=add(kind,a,d,s);
      if(legacy && prop && k>7 && rng()>.37)break;
    }
    for(let k=0;k<(legacy?3:wild);k++)add(rng()<(legacy?.68:zone.type==='forest'?.33:.66)?'hare':'deer',ox+random(-273,273),oy+random(-268,268),random(.75,1.07));
    for(let k=0;k< (legacy?(nearOrigin?16:19):plants);k++){
      const x=ox+random(-306,306),y=oy+random(-306,306);
      const wet=this.river(x,y)>18;
      const choice=choose(!legacy?zone.leaves:grove>.25?['plume','lily','plume','grass']:['fern','grass','plume','grass','lily']);
      const n=wet?2:Math.ceil(random(1,4));
      for(let l=0;l<n;l++){
        const px=x+random(-45,45),py=y+random(-33,33);
        if(wet&&this.river(px,py)<10)continue;
        add(wet?'lotus':(rng()<.57?choice:choose(['grass','fern','plume'])),px,py,random(.46,1.13));
      }
    }
    // Reserve a walkable clearing without shifting any random rolls, edit
    // IDs or existing damaged/sleeping scenery from a legacy scroll.
    if(!nearOrigin&&!this.legacy.has(id)){
      const sites=[],gates=candidatesOnly?[]:Object.values(localRealms(this,ox,oy));
      if(this.atlas.wide)sites.push(localFerry(this,ox,oy));
      for(const sx of [-1,1])for(const sy of [-1,1]){
        const cell=this.atlas.sample(ox+sx*TILE*.5,oy+sy*TILE*.5).zone;
        if(cell.type!=='maple'||sites.some(s=>s.kind!=='bell'&&s.id===cell.key))continue;
        const shrine=site(this,cell);
        if(shrine)sites.push(shrine);
      }
      for(let n=items.length-1;n>=0;n--){
        const e=items[n];
        if(!e.solid||this.edits.has(e.id))continue;
        // The original shrine and ferry clearings predate treasure. Never
        // introduce a lone rock there solely because it rolled a cache.
        if(sites.some(s=>((e.x-s.x)/444)**2+((e.y-s.y-57)/410)**2<1)||
          gates.some(s=>hypot(e.x-s.x,e.y-s.y)<188+e.r)&&!buriedTier(this.seed,e))items.splice(n,1);
      }
    }
    // A journal replay needs the original legal hosts before thinning,
    // without instantiating a live tile or mutating respawn clocks.
    if(candidatesOnly)return {id,i,j,items};
    if(!legacy)openGround(this,items,opening,id,serial,reserveGround(this,ox,oy));
    // Apply changes AFTER generation: destroying a tree must not change the
    // sequence of RNG calls or move its neighbours when the chunk returns.
    for(const e of items){
      if(!this.edits.has(e.id))continue;
      if(!this.due.has(e.id))this.due.set(e.id,this.time+duration(this.seed,e,this.time));
      e.hp=this.edits.get(e.id);
      if(e.hp<=0){e.dead=true;this.sleepers.set(e.id,e)}
    }
    return {id,i,j,items};
  }
  mark(e){
    // Striking a half-formed rock must not instantly make it solid under
    // the attacker. Keep the wound and wait for the footprint to clear.
    if(e.dead||!this.growing.has(e)){this.growing.delete(e);e.germ=null}
    this.edits.set(e.id,e.hp);
    this.due.set(e.id,this.time+duration(this.seed,e,this.time));
    if(e.dead)this.sleepers.set(e.id,e);
  }
  renew(g){
    this.time=g.time;
    for(const item of this.growing){
      if(this.time-item.germ<item.span)continue;
      if(hypot(item.x-g.p.x,item.y-g.p.y)<item.r+26||
        g.foes.some(e=>!e.dead&&hypot(item.x-e.x,item.y-e.y)<item.r+e.r)||
        this.animals.some(e=>!e.dead&&hypot(item.x-e.x,item.y-e.y)<item.r+e.r)){
        item.germ=this.time-item.span+.12;continue;
      }
      item.germ=null;this.growing.delete(item);
      if(item.hp===item.maxHp){
        this.due.delete(item.id);this.edits.delete(item.id);
      }
      g.editRev++;
    }
    if(this.time<this.nextWake)return;
    this.nextWake=this.time+.2;
    const {p,cam}=g;
    for(const [id,e] of this.sleepers){
      if(this.time<this.due.get(id))continue;
      if(g.jianghu?.unclaimedHost?.(id))continue;
      const x=e.homeX??e.x,y=e.homeY??e.y;
      if(e.solid||e.animal){
        const r=e.r+55;
        if(hypot(x-p.x,y-p.y)<r+95||g.foes.some(o=>!o.dead&&hypot(x-o.x,y-o.y)<r+o.r))continue;
        if(e.solid&&this.animals.some(o=>!o.dead&&hypot(x-o.x,y-o.y)<r+o.r))continue;
        if(e.animal&&abs(x-cam.x)<cam.halfW+55&&abs(y-cam.y)<cam.halfH+65)continue;
        if(e.solid&&g.time-g.lastCombat<2.6&&hypot(x-p.x,y-p.y)<430+e.r)continue;
      }
      Object.assign(e,{x,y,dead:false,hp:e.maxHp,fall:0,tilt:0,flash:0,stun:0,kx:0,ky:0,
        speed:0,goal:0,flee:0,timer:1,germ:this.time,span:e.animal?.67:e.solid?2.14:1.16});
      if(!e.loaded){
        if(this.towns?.paved(e)){e.loaded=false;this.sleepers.delete(id);continue}
        if(e.animal)this.animals.push(e);
        else {this.props.push(e);this.tree.insert(e)}
        e.loaded=true;
      }
      this.sleepers.delete(id);
      if(e.solid)this.growing.add(e);
      else{this.edits.delete(id);this.due.delete(id);g.editRev++}
    }
    if(this.time<this.nextPurge)return;
    this.nextPurge=this.time+6;
    for(const [id,until] of this.due){
      if(until>this.time||this.sleepers.has(id)||g.jianghu?.unclaimedHost?.(id))continue;
      const block=this.chunks.get(id.split('#')[0]);
      const item=block?.items.find(e=>e.id===id);
      if(item&&this.growing.has(item))continue;
      if(item)item.hp=item.maxHp;
      this.due.delete(id);this.edits.delete(id);g.editRev++;
    }
  }
  stream(x,y,halfW=720,halfH=595){
    const a=Math.floor((x-halfW-310)/TILE+.5),b=Math.floor((x+halfW+310)/TILE+.5);
    const c=Math.floor((y-halfH-270)/TILE+.5),d=Math.floor((y+halfH+430)/TILE+.5);
    const key=[a,b,c,d].join('/');
    if(this.key===key)return;
    this.key=key;
    for(const [id,v] of this.chunks)if(v.i<a||v.i>b||v.j<c||v.j>d){
      for(const e of v.items){this.sleepers.delete(e.id);this.growing.delete(e)}
      this.chunks.delete(id);
    }
    for(let i=a;i<=b;i++)for(let j=c;j<=d;j++){
      const id=i+','+j;
      if(!this.chunks.has(id))this.chunks.set(id,this.chunk(i,j));
    }
    this.props=[];this.animals=[];
    for(const chunk of this.chunks.values())for(const e of chunk.items){
      e.loaded=(!e.dead||e.fall>0)&&!this.towns?.paved(e);
      if(e.loaded)(e.animal?this.animals:this.props).push(e);
    }
    this.tree.clear().load(this.props);
    this.revision++;
  }
  near(x,y,r) {
    return this.tree.search({minX:x-r,minY:y-r,maxX:x+r,maxY:y+r});
  }
  separate(obj,r,amount=1,list=null) {
    this.towns?.separate(obj,r);
    list??=this.near(obj.x,obj.y,r+1);
    for(const e of list)if(e.solid&&!e.dead&&e.germ==null){
      const dx=obj.x-e.x,dy=obj.y-e.y,rr=r+e.r;
      if(dx*dx+dy*dy>=rr*rr)continue;
      const l=hypot(dx,dy);
      if(l<.001){obj.x+=rr;continue}
      const k=(rr/l-1)*amount;
      obj.x+=dx*k;obj.y+=dy*k;
    }
  }
  wildlife(p,dt) {
    for(const e of this.animals) {
      if(e.dead)continue;
      const dx=e.x-p.x,dy=e.y-p.y,d=hypot(dx,dy);
      if(d>1430)continue;
      if(e.stun>0)continue;
      e.timer-=dt;
      const hare=e.kind==='hare';
      const shy=d<(hare?114:158) && (p.run>.15 || !!p.action || d<60);
      if(shy || e.flee>0){
        e.a=angleMix(e.a,atan2(dy,dx)+sin(e.phase+p.clock*2)*.63,decay(11,dt));
        e.flee=max(0,(e.flee||0)-dt);
        e.timer=.52;
        e.goal=hare?238:265;
      }else if(e.timer<=0){
        const l=hypot(e.homeX-e.x,e.homeY-e.y);
        e.timer=1.1+Math.random()*3;
        e.targetA=l>255?atan2(e.homeY-e.y,e.homeX-e.x):e.a+(Math.random()-.5)*3.8;
        e.goal=l>255?65:(Math.random()>.56?0:28);
      }else if(e.targetA!=null && e.goal<90)e.a=angleMix(e.a,e.targetA,decay(5,dt));
      e.speed=mix(e.speed,e.goal||0,decay(5,dt));
      const hop=hare?max(0,sin(e.anim))+.35:1;
      e.x+=dt*(cos(e.a)*e.speed*hop+e.kx);
      e.y+=dt*(sin(e.a)*e.speed*hop+e.ky);
      e.anim+=dt*e.speed*(hare?.097:.062);
      e.kx*=Math.exp(-9*dt);e.ky*=Math.exp(-9*dt);
      this.separate(e,e.r*.75);
    }
  }
}
