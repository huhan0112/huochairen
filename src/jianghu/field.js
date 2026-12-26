import alea from 'alea';
import {bearing} from '../passage.js';
import {dist} from '../math.js';
import {STORIES,REGIONS,SMALL,GUARDS,arrival,routes,firstMeeting,isGuard,isTreasure,title,symbol,rankName,canSee,regionName} from './routes.js';
import {receipt} from './receipts.js';
import {patrolPose} from '../locomotion.js';
import {buriedTier} from '../field-density.js';

const clocks={small:[120,60],large:[1200,600],rare:[1800,1800]};
const zoneOf=(g,x,y)=>{
  const type=g.land.atlas.sample(x,y).zone.type;
  return REGIONS.includes(type)?type:'forest';
};
const keyOf=(x,y)=>Math.floor(x/1024)+','+Math.floor(y/1024);
const valid=(s,p)=>Math.abs(s.x-p.x)<3400&&Math.abs(s.y-p.y)<3100;
const put=(grid,s)=>{
  const key=keyOf(s.x,s.y);
  if(!grid.has(key))grid.set(key,[]);
  grid.get(key).push(s);
};
function active(grid,p){
  const list=[],i=Math.floor(p.x/1024),j=Math.floor(p.y/1024);
  for(let x=i-3;x<=i+3;x++)for(let y=j-3;y<=j+3;y++){
    const a=grid.get(x+','+y);
    if(a)list.push(...a);
  }
  return list;
}
export function secret(land,e){
  const tier=e.dead?buriedTier(land.seed,e):0;
  if(!tier)return null;
  const kind=e.kind==='pit'?'cave':'cache';
  return {id:kind+':'+e.id,kind,x:e.x,y:e.y,zone:zoneOf({land},e.x,e.y),tier};
}
function snapshotPoint(s){return [s.id,s.x,s.y,s.zone,s.tier]}
function restorePoint([id,x,y,zone,tier]){return {id,kind:id.split(':')[0],x,y,zone,tier}}
function interval(seed,k,n){
  const [a,b]=clocks[k];
  const r=alea(seed,'clock-v1',k,n)();
  // A first rare meeting can occur before the first half hour. Later ones
  // are separated by at least 1,800 seconds of active field time.
  return k==='rare'&&!n?600+2700*r:a+b*r;
}
function landmark(s,meta,dx=0,dy=0){
  const [part,name,icon]=meta;
  return {id:s.id,part,name,icon,site:s,x:s.x+dx,y:s.y+dy};
}
function npc(s,actor,x,y,a,role,route){
  const n={s,actor,x,y,a,role,route};
  return samplePatrol(n,route?.at||0);
}
// Use the same route for the witness snapshot and the painted feet.
// The visual sample can be newer than the last proximity scan.
export function samplePatrol(n,time){
  if(!n.route)return {...n,moving:false};
  const {origin,frequency,offset,radius,vertical}=n.route;
  const angle=time*frequency+offset,position=origin+Math.cos(angle)*radius;
  const travelPose=patrolPose(angle,radius,vertical);
  return {...n,[vertical?'y':'x']:position,moving:true,travelPose};
}
export class Wanderings{
  constructor(g,v=null,{demo=false}={}){
    this.seed=g.land.seed;this.clock=v?.clock||0;this.demo=demo;
    this.schedule=Object.fromEntries(Object.keys(clocks).map(k=>[k,v?[...v.schedule[k]]:[interval(this.seed,k,0),0]]));
    this.notes=new Map((v?.notes||[]).map(([id,kind,code])=>[id,{kind,code}]));
    this.clears=new Map((v?.clears||[]).map(([id,zone,rank])=>[id,{zone,rank}]));
    this.progress=new Map(v?.progress);this.hidden=(v?.hidden||[]).map(restorePoint);
    this.events=(v?.events||[]).map(([id,kind,x,y,zone])=>({id,kind,x,y,zone,...(kind==='raid'?{variant:'b',tier:4}:{})}));
    this.grid=new Map();for(const s of this.hidden)put(this.grid,s);
    this.letter=[...this.notes.values()].some(v=>v.code==='letter');
    this.rankByZone=new Map();for(const [id,{zone,rank}] of this.clears)if(!id.startsWith('large:'))this.promote(zone,rank);
    this.areaCache=new Map();this.locals=[];this.points=[];this.people=[];
    this.watchTime=0;this.dialog=null;this.message='';this.focus=null;this.tracked=null;this.bloom=null;this.activity=null;
    this.revision=0;this.lastCell='';this.dirty=true;this.home=firstMeeting(g.land);
    this.collect(g);this.refresh(g);
  }
  snapshot(){
    return {version:1,clock:this.clock,schedule:Object.fromEntries(Object.entries(this.schedule).map(([k,v])=>[k,[...v]])),
      notes:[...this.notes].map(([key,r])=>[key,r.kind,r.code]),
      clears:[...this.clears].map(([key,c])=>[key,c.zone,c.rank]),
      progress:[...this.progress],hidden:this.hidden.map(snapshotPoint),
      events:this.events.map(s=>[s.id,s.kind,s.x,s.y,s.zone])};
  }
  promote(zone,rank){this.rankByZone.set(zone,Math.min(4,Math.max(rank+1,this.rankByZone.get(zone)||1)))}
  rank(s){return s.kind==='raid'?1:this.clears.get(s.id)?.rank??s.fixedRank??this.rankByZone.get(s.zone)??1}
  done(s){return this.notes.has(s.id)}
  hasLetter(){return this.letter&&!this.notes.has('letter:reply')}
  stage(s){return this.progress.get(s.id)||0}
  completedRegions(){
    return new Set([...this.notes.values()].map(v=>v.kind).filter(k=>REGIONS.includes(k)));
  }
  change(){this.dirty=true;this.revision++}
  getArea(land,i,j){
    const key=i+','+j;
    if(!this.areaCache.has(key)){
      if(this.areaCache.size>=32)this.areaCache.delete(this.areaCache.keys().next().value);
      this.areaCache.set(key,routes(land,land.atlas.cell(i,j)));
    }
    return this.areaCache.get(key);
  }
  collect(g){
    const {p,land}=g,span=land.atlas.span,i=Math.round(p.x/span),j=Math.round(p.y/span);
    const grid=keyOf(p.x,p.y)+'/'+i+','+j;
    if(grid===this.lastCell&&!this.dirty)return;
    this.lastCell=grid;this.dirty=false;
    const points=[];
    if(!this.demo){
      points.push(this.home,...this.events,...active(this.grid,p));
      for(let x=i-1;x<=i+1;x++)for(let y=j-1;y<=j+1;y++)points.push(...this.getArea(land,x,y));
    }else if(this.visit)points.push(this.visit);
    else points.push(this.home);
    this.locals=points.filter(s=>valid(s,p));
    this.localRoutes=points;
    this.points=[];
    for(const s of this.locals){
      if(isGuard(s))s.rank=this.rank(s);
      this.points.push(...this.parts(g,s));
    }
    this.nextRefresh=0;
  }
  parts(g,s){
    const done=this.done(s),n=this.stage(s);
    const site=(part,label,icon,dx=0,dy=0)=>landmark(s,[part,label,icon],dx,dy);
    if(done){
      if(s.kind==='forest'&&this.hasLetter())return [site('deliver','交付家书','item-3')];
      return [site('remember',title(s),symbol(s))];
    }
    const base=site('begin',title(s),symbol(s));
    switch(s.kind){
      case 'field':return !n?[base]:[site('herb','取药离开','item-1',-135,0),site('letter',this.letter?'放飞纸鸢':'替人收信','item-10',540,0)];
      case 'hills':return n===3?[site('rub','缺口题名','item-11',0,185)]:
        [!(n&1)&&site('left','拓西碑','item-11',-160),!(n&2)&&site('right','拓东碑','item-11',160)].filter(Boolean);
      case 'forest':return n===1?[site('wood','拾取干枝','camp_wood',0,258)]:
        [n===2?site('fire','添一把火','fire_lit'):base];
      case 'bowl':return !n?[base]:[!(n&2)&&!this.inCombat(s,2)&&site('lamp2','扶起西灯','item-12',-225),
        !(n&4)&&!this.inCombat(s,4)&&site('lamp4','扶起东灯','item-12',225),
        n===7&&site('lamps','收下谢礼','item-12')].filter(Boolean);
      case 'bamboo':return [site('listen','再听一次','guide',0,160),...[1,2,3].map(i=>site('reed'+i,i+' 节空竹','item-4',(i-2)*172))];
      default:return [base];
    }
  }
  refresh(g){
    this.collect(g);
    let best=null,d=Infinity;
    for(const p of this.points){
      const r=dist(p,g.p),reach=p.part==='remember'?79:isGuard(p.site)?148:113;
      if(r<=reach&&r<d){best=p;d=r}
    }
    if(best&&best.id!==this.focus?.id)this.attentionAt=this.clock+this.watchTime;
    this.focus=best;
    this.nextRefresh=g.time+.065;
    this.people=this.npcs();
  }
  npcs(){
    const out=[],t=this.clock+this.watchTime;
    for(const s of this.locals){
      const detail=STORIES[s.kind];
      if(!detail)continue;
      const finished=this.done(s);
      if(s.kind==='raid'&&((finished&&this.activity?.id!==s.id)||this.clears.has(s.id)))continue;
      const interaction=this.dialog?.id===s.id||this.activity?.id===s.id;
      const still=interaction||s.kind==='injured'||s.kind==='rare';
      const pace=still?0:Math.cos(t*.72+s.x)*17;
      const route=(origin,vertical=false)=>still?null:{origin,frequency:.72,offset:s.x,radius:17,vertical,at:t};
      const dir=pace>.5?Math.PI:0;
      if(s.kind==='road'){
        // The owner is searching the other side of the cart. A passer-by
        // alternates between studying the road and glancing back at the bag.
        const x=s.x-103,y=s.y-2,a=Math.PI;
        out.push(npc(s,'merchant',x,y,a,'owner',route(y,true)));
        const off=s.id==='road:home'?822:320,angle=Math.floor(t/6)%2===0?Math.PI:0;
        out.push(npc(s,'villager',s.x+off,s.y+10,angle,'passer',
          {origin:s.y+10,frequency:.55,offset:0,radius:21,vertical:true,at:t}));
      }else{
        out.push(npc(s,detail[1],s.x-63,s.y-18,dir,'speaker',route(s.x-63)));
      }
    }
    return out;
  }
  witnessed(g){
    // Rebuild from the simulation at the very instant of confirmation.
    // Neither camera culling nor a stale portrait can change the verdict.
    this.people=this.npcs();
    return this.people.some(n=>canSee(n,g.p,g.land))?'watched':'unseen';
  }
  update(g,dt){
    if(!g.p.down&&g.started&&!this.demo){
      this.clock+=dt;
      for(const k of Object.keys(clocks)){
        const row=this.schedule[k];
        if(this.clock+1e-7<row[0])continue;
        const id=k+':'+(row[1]+1),pos=arrival(g,this.locals,id);
        if(!pos){row[0]=this.clock+2;continue}
        const kind=k==='rare'?'rare':k==='large'?'raid':SMALL[Math.floor(alea(this.seed,'story',id)()*SMALL.length)];
        const site={id,...pos,kind,zone:zoneOf(g,pos.x,pos.y)};
        if(kind==='raid')Object.assign(site,{variant:'b',tier:4});
        this.events.push(site);
        // Only the latest encounters remain in the landscape. The receipts
        // outlive them. Never reclaim a cleared but unopened guarded chest.
        if(this.events.length>36){
          const old=this.events.findIndex(s=>this.done(s)||(!this.clears.has(s.id)&&s.id!==this.tracked?.id&&s.kind!=='rare'));
          if(old>=0)this.events.splice(old,1);
          else this.events.shift();
        }
        row[0]=this.clock+interval(this.seed,k,++row[1]);
        this.message=title(site)+' · '+bearing(g.p,site)+'方有动静，按 L 查看';
        this.change();
      }
    }
    if(this.demo&&g.started)this.watchTime+=dt;
    if(this.activity&&g.time-this.activity.at>3.2)this.activity=null;
    if(this.bloom&&g.time-this.bloom.at>1.6)this.bloom=null;
    if(this.lamps)this.lampTick(g);
    if(this.dirty||g.time>=this.nextRefresh)this.refresh(g);
  }
  broken(g,e){
    const s=secret(g.land,e);
    if(!s||this.demo||this.hidden.some(v=>v.id===s.id))return false;
    s.revealedAt=g.time;this.hidden.push(s);put(this.grid,s);this.change();this.refresh(g);
    this.message=title(s)+' · 裂痕里透出一线微光';
    return true;
  }
  inCombat(s,bit){return this.lamps?.site.id===s.id&&this.lamps.targets.has(bit)}
  markLamps(g,s){
    const targets=new Map(),possible=g.foes.filter(e=>!e.dead&&!e.withdraw&&!e.elite&&dist(e,s)<440&&
      canSee({...s,a:Math.atan2(e.y-s.y,e.x-s.x)},e,g.land)).sort((a,b)=>dist(s,a)-dist(s,b));
    for(const bit of [2,4])if(possible.length)targets.set(bit,possible.shift());
    if(targets.size)this.lamps={site:s,targets};
    this.dirty=true;
  }
  lampTick(g){
    const {site,targets}=this.lamps;
    for(const [bit,e] of targets){
      if(e.dead)this.progress.set(site.id,this.stage(site)|bit);
      else if(g.foes.includes(e)&&!e.withdraw&&!g.p.down&&dist(e,site)<625&&dist(g.p,site)<870)continue;
      targets.delete(bit);this.change();
    }
    if(!targets.size)this.lamps=null;
  }
  // A failed quota write or a conflict with another tab must not mint
  // another reward. Roll back both the receipt and its effects together.
  transact(g,save,fn){
    const book=g.travel.book,hp=g.p.hp,herbs=book.herbs,found=book.foundHerbs||0;
    const state={notes:this.notes,progress:this.progress,clears:this.clears,letter:this.letter,rankByZone:this.rankByZone};
    for(const k of ['notes','progress','clears','rankByZone'])this[k]=new Map(this[k]);
    let ok=false;
    try{fn();ok=save()!==false}
    finally{
      if(!ok){Object.assign(this,state);book.herbs=herbs;book.foundHerbs=found;g.p.hp=hp}
    }
    if(ok){this.change();this.refresh(g)}
    return ok;
  }
  advance(g,s,n,save){
    return this.transact(g,save,()=>{if(n)this.progress.set(s.id,n);else this.progress.delete(s.id)});
  }
  clear(g,s,save){
    if(!isGuard(s)||this.done(s)||this.clears.has(s.id))return false;
    const rank=this.rank(s);
    return this.transact(g,save,()=>{this.clears.set(s.id,{rank,zone:s.zone});if(s.kind!=='raid')this.promote(s.zone,rank)});
  }
  loot(s){
    const rare=!!s.bonus||s.tier<5&&alea(this.seed,s.id,'fortune')()<.09;
    return (rare?'bonus':'loot')+Math.min(5,s.tier+Number(rare));
  }
  settle(g,s,code,save){
    const result=receipt(code),key=code==='reply'?'letter:reply':s.id;
    if(!result||this.notes.has(key)||g.p.down||result.cost>g.travel.book.herbs)return false;
    if(code==='reply'&&(!this.hasLetter()||!this.done(s)||s.kind!=='forest'))return false;
    if(code==='letter'&&this.letter)return false;
    if(isGuard(s)&&code!=='passage'&&!this.clears.has(s.id))return false;
    if(isTreasure(s)&&code!=='passage'&&code!==this.loot(s))return false;
    const ok=this.transact(g,save,()=>{
      const b=g.travel.book;
      b.herbs+=result.herbs-result.cost;b.foundHerbs=(b.foundHerbs||0)+result.herbs;
      g.p.hp=Math.min(g.p.maxHP,g.p.hp+result.heal);
      this.notes.set(key,{kind:s.kind,code});
      this.progress.delete(s.id);
      if(code==='letter')this.letter=true;
    });
    if(!ok)return false;
    if(this.tracked?.id===s.id)this.tracked=null;
    this.activity={id:s.id,at:g.time,code,watchAt:this.clock+this.watchTime};
    if(isTreasure(s)&&code!=='passage')this.bloom={id:s.id,at:g.time,bonus:code.startsWith('bonus')};
    return true;
  }
  guide(s){
    const parts=this.points.filter(p=>p.site.id===s.id);
    const point=parts.find(p=>p.part!=='remember'&&p.part!=='listen')||parts[0];
    return point||s;
  }
  track(id){
    const s=this.localRoutes.find(v=>v.id===id);
    this.tracked=this.tracked?.id===id?null:s||null;
    return this.tracked;
  }
  ledger(g){
    const sorted=[...this.localRoutes].sort((a,b)=>dist(g.p,a)-dist(g.p,b));
    const near=sorted.filter(s=>dist(g.p,s)<=g.land.atlas.span*.92||s===this.tracked);
    if(this.tracked&&!near.some(s=>s.id===this.tracked.id))near.unshift(this.tracked);
    const rows=near.slice(0,16).map(s=>{
      const guide=this.guide(s),r=dist(g.p,guide),selected=this.tracked?.id===s.id;
      const done=this.done(s)&&!(s.kind==='forest'&&this.hasLetter());
      const state=done?'已记下':this.clears.has(s.id)?'待开箱':isGuard(s)?rankName(this.rank(s))+'驻守':
        guide.name&&guide.name!==title(s)?guide.name:regionName(s.zone);
      return {id:s.id,name:title(s),icon:symbol({...s,rank:this.rank(s)}),done,selected,
        detail:(r<107?'近在身旁':bearing(g.p,guide)+' · '+Math.ceil(r/10)+' 步')+' · '+state};
    });
    const history=[...this.notes].slice(-80).reverse().map(([id,v])=>{
      const {name,detail,icon}=receipt(v.code);
      return {id,name:(STORIES[v.kind]?.[0]||'山野拾遗')+' · '+name,detail,icon};
    });
    return {near:rows,history,demo:null};
  }
}
