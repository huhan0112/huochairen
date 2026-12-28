import {copyBook} from '../seal/loot.js';
import alea from 'alea';
import {bearing} from '../passage.js';
import {need} from '../growth.js';
import {dist} from '../math.js';
import {STORIES,REGIONS,SMALL,GUARDS,arrival,routes,firstMeeting,isGuard,isTreasure,title,symbol,rankName,canSee,regionName,interactionPoint} from './routes.js';
import {receipt,validOutcome} from './receipts.js';
import {fortune,draftTreasure,grantTreasure,pageAfter,blankPage,describeTreasure,seals} from './treasure.js';
import {attitude,deed,isDeed,describeDeed,clueText,merchant} from './reputation.js';
import {patrolPose} from '../locomotion.js';
import {buriedTier} from '../field-density.js';
import {nextGoals} from '../mainline.js';
import {Towns,settlementLedger} from './settlements.js';

const clocks={small:[120,60],large:[1200,600],rare:[1800,1800]};
const kiteOffset=540;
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
  for(let x=i-4;x<=i+4;x++)for(let y=j-4;y<=j+4;y++){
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
  return {...n,[vertical?'y':'x']:position,a:vertical?n.a:travelPose.dx>0?0:Math.PI,moving:true,travelPose};
}
export class Wanderings{
  constructor(g,v=null,{demo=false}={}){
    this.seed=g.land.seed;this.clock=v?.clock||0;this.demo=demo;
    this.schedule=Object.fromEntries(Object.keys(clocks).map(k=>[k,v?[...v.schedule[k]]:[interval(this.seed,k,0),0]]));
    this.notes=new Map((v?.notes||[]).map(([id,kind,code])=>[id,{kind,code}]));
    this.legacyCount=v?.legacyCount??this.notes.size;
    this.chests=new Map(v?.chests);this.social=new Map(v?.social);
    this.pages=new Map();this.standing=new Map();this.pendingWishes=new Map();
    this.clues=new Map((v?.clues||[]).map(([zone,word,kind])=>[zone,{word,kind}]));
    for(const id of this.notes.keys()){
      const row=this.chests.get(id),d=this.social.get(id);
      if(row)this.pages.set(row.zone,pageAfter(this.pages.get(row.zone),row.collect));
      if(d)this.standing.set(d.zone,d.after);
    }
    this.clears=new Map((v?.clears||[]).map(([id,zone,rank])=>[id,{zone,rank}]));
    this.progress=new Map(v?.progress);this.hidden=(v?.hidden||[]).map(restorePoint);
    this.events=(v?.events||[]).map(([id,kind,x,y,zone])=>({id,kind,x,y,zone,...(kind==='raid'?{variant:'b',tier:4}:{})}));
    this.grid=new Map();for(const s of this.hidden)put(this.grid,s);
    this.hosts=new Map(this.hidden.map(s=>[s.id.slice(s.id.indexOf(':')+1),s]));
    this.letter=[...this.notes.values()].some(v=>v.code==='letter');
    this.rankByZone=new Map();for(const [id,{zone,rank}] of this.clears)if(!id.startsWith('large:'))this.promote(zone,rank);
    this.areaCache=new Map();this.locals=[];this.points=[];this.people=[];
    this.watchTime=0;this.dialog=null;this.message='';this.focus=null;this.tracked=null;this.bloom=null;this.activity=null;
    this.revision=0;this.lastCell='';this.dirty=true;this.home=firstMeeting(g.land);
    this.collect(g);this.refresh(g);
  }
  bindTowns(g){
    if(this.demo||!g.saga)return;
    if(this.towns?.world!==g.saga.visit){
      this.towns=g.land.towns=new Towns(g);g.land.key=null;
      g.land.stream(g.p.x,g.p.y,g.cam.halfW,g.cam.halfH);
    }
    this.change();this.refresh(g);
  }
  snapshot(accounted=true){
    if(!accounted&&(this.chests.size||this.social.size||this.clues.size))throw Error('新见闻需要第八版画卷');
    return {version:accounted?2:1,clock:this.clock,schedule:Object.fromEntries(Object.entries(this.schedule).map(([k,v])=>[k,[...v]])),
      notes:[...this.notes].map(([key,r])=>[key,r.kind,r.code]),
      ...(accounted?{legacyCount:this.legacyCount,
        chests:Array.from(this.chests,([id,r])=>[id,{...r}]),social:Array.from(this.social,([id,d])=>[id,{...d}]),
        clues:Array.from(this.clues,([zone,c])=>[zone,c.word,c.kind])}:{}),
      clears:[...this.clears].map(([key,c])=>[key,c.zone,c.rank]),
      progress:[...this.progress],hidden:this.hidden.map(snapshotPoint),
      events:this.events.map(s=>[s.id,s.kind,s.x,s.y,s.zone])};
  }
  promote(zone,rank){this.rankByZone.set(zone,Math.min(4,Math.max(rank+1,this.rankByZone.get(zone)||1)))}
  rank(s){return s.kind==='raid'?1:this.clears.get(s.id)?.rank??s.fixedRank??this.rankByZone.get(s.zone)??1}
  done(s){return this.notes.has(s.id)}
  hasLetter(){return this.letter&&!this.notes.has('letter:reply')}
  returnReady(s){
    return s?.kind==='field'&&this.notes.get(s.id)?.code==='letter'&&
      this.notes.has('letter:reply')&&!this.notes.has('letter:return');
  }
  tourLocation(g,entry){
    const cell=[...g.land.atlas.opening].find(([,zone])=>zone===entry.zone);
    if(!cell)return null;
    const [i,j]=cell[0].split(',').map(Number);
    const site=this.getArea(g.land,i,j).find(s=>s.kind===entry.kind&&s.variant===entry.variant);
    return site?{...entry,x:site.x,y:site.y}:null;
  }
  // Only the original receipt identifies the right meadow, even after its
  // map cell has left both the nearby routes and the terrain cache.
  letterOrigin(g){
    for(const [id,note] of this.notes){
      if(note.code!=='letter'||note.kind!=='field')continue;
      if(this.demo)return id==='story_field'?this.tourLocation(g,{id,kind:'field',zone:'field'}):null;
      const match=/^story:(-?\d+),(-?\d+)$/.exec(id);
      if(!match)return null;
      return this.getArea(g.land,+match[1],+match[2]).find(s=>s.id===id&&s.kind==='field')??null;
    }
    return null;
  }
  // Use only local story sites already generated by collect(). No new map
  // tiles, marker coordinates or travel progress are written to the scroll.
  letterHearth(g){
    if(!this.hasLetter())return null;
    return this.localRoutes.filter(s=>s.kind==='forest')
      .sort((a,b)=>dist(g.p,a)-dist(g.p,b))[0]??null;
  }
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
    const rank=this.towns?'/'+g.run.level+'/'+Number(g.run.xp>=need(g.run.level)):'';
    const grid=keyOf(p.x,p.y)+'/'+i+','+j+'/'+land.revision+rank;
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
    if(!this.notes.has('letter:reply')||this.notes.has('letter:return'))this.returnSite=null;
    else if(!this.returnSite)this.returnSite=this.letterOrigin(g);
    this.points=[];this.shifts=new Map();
    for(const s of this.locals){
      if(isGuard(s))s.rank=this.rank(s);
      let memory;
      for(const part of this.parts(g,s)){
        let place=interactionPoint(land,part);
        if(part.part==='remember')memory=place;
        // Obstacles can shift both prompts towards each other by up to 216.
        if(part.part==='return'&&memory&&dist(memory,place)<=79+113){
          place=interactionPoint(land,{...part,x:part.x+100,shifted:true});
        }
        this.points.push(place);
        if(place.shifted){
          if(!this.shifts.has(s))this.shifts.set(s,new Map());
          this.shifts.get(s).set(part.part,place);
        }
      }
    }
    this.towns?.collect(g,this);
    this.nextRefresh=0;
  }
  parts(g,s){
    const done=this.done(s),n=this.stage(s);
    const site=(part,label,icon,dx=0,dy=0)=>landmark(s,[part,label,icon],dx,dy);
    if(done){
      if(s.kind==='forest'&&this.hasLetter())return [site('deliver','交付家书','item-3')];
      if(this.returnReady(s)){
        return [site('remember','读纸鸢上的回音','item-10'),site('return','与寻鸢人说话','item-10',kiteOffset)];
      }
      if(this.notes.get(s.id)?.code==='letter'&&this.notes.has('letter:reply'))return [site('remember','重读回音','item-10')];
      const r=this.chests.get(s.id);
      return [site('remember',r?title({...s,tier:r.tier})+' · 已取':title(s),r?'chest-'+r.tier+'-open':symbol(s))];
    }
    const base=site('begin',title(s),symbol(s));
    switch(s.kind){
      case 'field':return !n?[base]:[site('herb','取药离开','item-1',-135,0),site('letter',this.letter?'放飞纸鸢':'替人收信','item-10',kiteOffset,0)];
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
      const main=this.isStoryPoint(p);
      const priority=r-(main?160:0);
      if(r<=reach&&priority<d){best=p;d=priority}
    }
    if(best&&best.id!==this.focus?.id)this.attentionAt=this.clock+this.watchTime;
    this.focus=best;
    this.nextRefresh=g.time+.065;
    this.people=this.npcs();
  }
  isStoryPoint(p){
    const t=this.towns;
    if(!p||!t)return false;
    if(p.task&&(p.task===t.main||p.task===t.active))return true;
    return t.main==='letter'&&p.site.kind==='field'&&p.part!=='remember'||
      t.main==='fire'&&p.site.kind==='forest';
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
      const route=(origin,vertical=false)=>still?null:{origin,frequency:.72,offset:s.x,radius:17,vertical,at:t};
      if(s.kind==='road'){
        // The owner is searching the other side of the cart. A passer-by
        // alternates between studying the road and glancing back at the bag.
        const x=s.x-103,y=s.y-2,a=Math.PI;
        out.push(npc(s,'merchant',x,y,a,'owner',route(y,true)));
        const off=s.id==='road:home'?822:320,angle=Math.floor(t/6)%2===0?Math.PI:0;
        out.push(npc(s,'villager',s.x+off,s.y+10,angle,'passer',
          {origin:s.y+10,frequency:.55,offset:0,radius:21,vertical:true,at:t}));
      }else{
        const spot=this.returnReady(s)?this.points.find(p=>p.site===s&&p.part==='return')??s:s;
        out.push(npc(s,detail[1],spot.x-63,spot.y-18,0,'speaker',route(spot.x-63)));
      }
    }
    if(this.towns)out.push(...this.towns.people(this));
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
          const old=this.events.findIndex(s=>s!==site&&(this.done(s)||(!this.clears.has(s.id)&&s.id!==this.tracked?.id&&s.kind!=='rare')));
          if(old>=0)this.events.splice(old,1);
          else{this.events.pop();row[0]=this.clock+10;continue}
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
    this.towns?.update(g,dt);
    if(this.dirty||g.time>=this.nextRefresh)this.refresh(g);
  }
  unclaimedHost(id){const s=this.hosts.get(id);return !!s&&!this.done(s)}
  broken(g,e){
    const s=secret(g.land,e);
    if(!s||this.demo||this.hosts.has(e.id))return false;
    this.hosts.set(e.id,s);this.unwritten=s.id;
    s.revealedAt=g.time;this.hidden.push(s);put(this.grid,s);this.change();this.refresh(g);
    if(dist(g.p,s)<360)this.message='裂痕里透出一线微光';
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
    const book=g.travel.book,hp=g.p.hp,draft=copyBook(book),state={letter:this.letter};
    for(const k of ['notes','progress','clears','rankByZone','chests','pages','social','standing','clues']){
      state[k]=this[k];this[k]=new Map(this[k]);
    }
    g.travel.book=draft;
    let ok=false;
    try{fn();ok=save()===true}catch{ok=false}
    finally{
      g.travel.book=book;
      if(ok)Object.assign(book,draft);
      else{Object.assign(this,state);g.p.hp=hp}
    }
    if(ok){this.change();this.refresh(g)}
    return ok;
  }
  advance(g,s,n,save){
    return this.transact(g,()=>save('story/'+s.id+'/'+n),()=>{if(n)this.progress.set(s.id,n);else this.progress.delete(s.id)});
  }
  clear(g,s,save){
    if(!isGuard(s)||this.done(s)||this.clears.has(s.id)||!this.origin(g,s))return false;
    const rank=this.rank(s);
    return this.transact(g,()=>save('guard/'+s.id),()=>{this.clears.set(s.id,{rank,zone:s.zone});if(s.kind!=='raid')this.promote(s.zone,rank)});
  }
  loot(s){return fortune(this.seed,s).code}
  origin(g,s){
    if(this.demo)return this.visit?.id===s.id||s.id===this.home.id;
    let site;
    if(s.kind==='cache'||s.kind==='cave')site=this.hosts.get(s.id.split(':')[1]);
    else if(s.kind==='raid')site=this.events.find(v=>v.id===s.id);
    else{
      const [i,j]=s.id.split(':')[1]?.split(',').map(Number)??[];
      if(!Number.isSafeInteger(i)||!Number.isSafeInteger(j))return false;
      site=this.getArea(g.land,i,j).find(t=>t.id===s.id);
    }
    return !!site&&['id','kind','zone','tier','x','y'].every(k=>site[k]===s[k])&&!s.bonus;
  }
  hear(g,s,clue,save){
    if(!merchant(s)||!(this.standing.get(s.zone)>0)||g.p.down)return false;
    const old=this.clues.get(s.zone);
    if(old?.kind===clue.kind&&old.word===clue.word)return true;
    return this.transact(g,()=>save('clue/'+s.id+'/'+clue.word+'/'+clue.kind),()=>this.clues.set(s.zone,clue));
  }
  settle(g,s,code,save){
    const result=receipt(code),returnCode=['return_aid','return_knot'].includes(code),
      key=code==='reply'?'letter:reply':returnCode?'letter:return':s.id;
    if(!result||this.notes.has(key)||g.p.down||g.ended||result.cost>g.travel.book.herbs)return false;
    if(!isTreasure(s)&&!validOutcome(s.kind,code))return false;
    if(code==='reply'&&(!this.hasLetter()||!this.done(s)||s.kind!=='forest'))return false;
    if(returnCode&&(!this.returnReady(s)||s.kind!=='field'))return false;
    if(code==='letter'&&this.letter)return false;
    if(code==='passage'&&(s.kind!=='raid'||this.clears.has(s.id)))return false;
    if(isGuard(s)&&code!=='passage'&&this.clears.get(s.id)?.zone!==s.zone)return false;
    if(isTreasure(s)&&!this.origin(g,s))return false;
    if(isTreasure(s)&&code!=='passage'&&code!==this.loot(s))return false;
    let row;
    if(isTreasure(s)&&code!=='passage'){
      const book=g.travel.book;
      if(!this.pendingWishes.has(key))this.pendingWishes.set(key,book.wish);
      row=draftTreasure(this.seed,s,book,this.pages.get(s.zone),this.pendingWishes.get(key));
    }
    const ok=this.transact(g,()=>save('event/'+key+'/'+code),()=>{
      const b=g.travel.book;
      if(row){
        grantTreasure(b,row);
        this.chests.set(key,row);this.pages.set(s.zone,pageAfter(this.pages.get(s.zone),row.collect));
      }else{
        b.herbs+=result.herbs-result.cost;b.foundHerbs=(b.foundHerbs||0)+result.herbs;
        if(result.cost)b.spentHerbs=(b.spentHerbs||0)+result.cost;
      }
      if(isDeed(code)){
        const d=deed(s,code,this.standing.get(s.zone));
        this.social.set(key,d);this.standing.set(s.zone,d.after);
      }
      g.p.hp=Math.min(g.p.maxHP,g.p.hp+result.heal);
      this.notes.set(key,{kind:s.kind,code});
      this.progress.delete(s.id);
      if(code==='letter')this.letter=true;
    });
    if(!ok)return false;
    this.pendingWishes.delete(key);
    if(this.tracked?.id===s.id)this.tracked=null;
    this.activity={id:s.id,at:g.time,code,watchAt:this.clock+this.watchTime};
    if(row&&!g.fx.reduced)this.bloom={id:s.id,at:g.time,bonus:row.reason!=='none'};
    return true;
  }
  describe(id,code,again=false){
    const r=this.chests.get(id);
    if(r)return describeTreasure(r,again);
    const result=receipt(code),d=this.social.get(id);
    if(d)result.detail+=' '+describeDeed(d,code);
    if(code==='letter'&&this.notes.has('letter:reply')){
      const end=this.notes.get('letter:return')?.code;
      result.detail='芦花原的纸鸢带着一封家书。你已把它交给松风林里的行脚人。'+
        (end==='return_aid'?'你回芦花原送了枫露草，寻鸢人手上的勒痕已淡。':
          end==='return_knot'?'你回芦花原系好了活扣，纸鸢又飞起来了。':'回到拾信的芦花原，寻鸢人还在等你的口信。');
    }
    return result;
  }
  guide(s){
    const parts=this.points.filter(p=>p.site.id===s.id);
    if(s.kind==='field'&&!this.letter){
      const letter=parts.find(p=>p.part==='letter');
      if(letter)return letter;
    }
    const point=parts.find(p=>p.part!=='remember'&&p.part!=='listen')||parts[0];
    return point||s;
  }
  nextGoals(g){return this.demo?[]:nextGoals(g)}
  track(id){
    if(id.startsWith('town:')&&this.towns){
      const t=this.towns.towns.find(s=>s.id===id.slice(5));
      this.tracked=null;this.towns.pinned=this.towns.pinned===t?null:t;
      return this.towns.pinned;
    }
    if(this.towns)this.towns.pinned=null;
    const s=this.returnSite?.id===id?this.returnSite:this.localRoutes.find(v=>v.id===id);
    this.tracked=this.tracked?.id===id?null:s||null;
    return this.tracked;
  }
  settlements(g){return settlementLedger(g)}
  ledger(g){
    const sorted=[...this.localRoutes].sort((a,b)=>dist(g.p,a)-dist(g.p,b));
    const hearth=this.letterHearth(g);
    const near=sorted.filter(s=>(dist(g.p,s)<=g.land.atlas.span*.92||s===this.tracked||s===hearth)&&
      (this.demo||!['cave','cache'].includes(s.kind)||g.passage?.seen(s.x,s.y)));
    for(const pin of [hearth,this.tracked,this.returnSite])if(pin){
      const at=near.findIndex(s=>s.id===pin.id);
      if(at>=0)near.splice(at,1);
      near.unshift(pin);
    }
    const rows=near.slice(0,16).map(s=>{
      const guide=this.guide(s),r=dist(g.p,guide),selected=this.tracked?.id===s.id;
      const pending=this.returnReady(s),end=this.notes.get(s.id)?.code==='letter'&&this.notes.get('letter:return')?.code;
      const done=this.done(s)&&!pending&&!(s.kind==='forest'&&this.hasLetter());
      const state=pending?'回芦花原 · 找寻鸢人':end==='return_aid'?'已赠药 · 重读回音':end==='return_knot'?'已系线 · 重读回音':
        hearth?.id===s.id?(this.done(s)?'交付家书':'家书 · 先帮他生火'):
        done?'已记下':this.clears.has(s.id)?'待开箱':isGuard(s)?rankName(this.rank(s))+'驻守':
        guide.part==='letter'&&!this.letter?'收信 · 与西侧药包二选一':
        guide.name&&guide.name!==title(s)?guide.name:regionName(s.zone);
      const seen=this.demo||g.passage?.seen(guide.x,guide.y);
      const row=this.chests.get(s.id);
      return {id:s.id,name:row?title({...s,tier:row.tier}):title(s),icon:row?'chest-'+row.tier+'-open':symbol({...s,rank:this.rank(s)}),done,selected,
        detail:(r<107?'近在身旁':bearing(g.p,guide)+(seen?' · '+Math.ceil(r/10)+' 步':'方'))+' · '+state};
    });
    const history=[...this.notes].slice(-80).reverse().map(([id,v])=>{
      const {name,detail,icon,origin}=this.describe(id,v.code,true);
      return {id,name:(origin||STORIES[v.kind]?.[0]||'山野拾遗')+' · '+name,detail,icon};
    });
    const pages=REGIONS.map(zone=>{
      const page=this.pages.get(zone)??blankPage(),clue=this.clues.get(zone);
      const progress=page.rubbings===3?'小景已拼成':'残拓 '+page.rubbings+' / 3';
      return {id:zone,...page,name:regionName(zone)+' · '+seals[zone],
        detail:progress+'　'+(page.stamp?'金印已落':'金印未得')+'　乡评 · '+attitude(this.standing.get(zone)||0)+
          (clue?'　问路时听说'+clueText(clue):'')};
    });
    return {near:rows,history,pages,demo:null};
  }
}
