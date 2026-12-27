import alea from 'alea';
import {advanceOnce} from './settlement.js';
import {site,nearbyShrines} from './maple-shrine.js';
import {TILE} from './world-scale.js';
import {need,killXP,MAX_LEVEL} from './growth.js';
import {books} from './realms/scrolls.js';
import {records,validRecords,volumeFor,volumeAt,complete,tickWindows} from './realms/journey.js';

// Positions are pegged to the four-way lanes shared by chunk corners.
// Every macro-region has its own ferry. Its river bank is chosen independently
// of discovery order, loaded chunks, and the encounter random stream.
const cells=new WeakMap(), SECTOR=64*TILE;
// An explored block is a fixed 16 by 16 bitset. Only reveal() mutates it.
// Keep immutable encoded strings, never share a mutable snapshot with a save.
const encodedPages=new WeakMap();
function encodePage(rows){
  let hex=encodedPages.get(rows);
  if(hex===undefined){
    hex=Array.from(rows,n=>n.toString(16).padStart(4,'0')).join('');
    encodedPages.set(rows,hex);
  }
  return hex;
}
const D=Math.hypot;
export const distance=(a,b)=>D(a.x-b.x,a.y-b.y);
// Bearings always start at the hero, independent of view centre, zoom,
// camera projection or facing. Screen Y increases southward.
const winds=['东','东南','南','西南','西','西北','北','东北'];
export function bearing(p,s,last=''){
  if(s.x===p.x&&s.y===p.y)return '此处';
  const a=Math.atan2(s.y-p.y,s.x-p.x)*4/Math.PI,i=winds.indexOf(last);
  // Hold the current word for an extra 4.5 degrees either side of a
  // boundary. Unknown sites share this coarse heading with the arrow.
  if(i>=0&&Math.abs((a-i+20)%8-4)<=.6)return last;
  return winds[(Math.round(a)+8)%8];
}
// Unseen sites get one of the eight public compass headings only.
export function compassAngle(word){
  const i=winds.indexOf(word);
  return i<0?null:i*Math.PI/4;
}
export function direction(p,s,last=''){
  return distance(p,s)<=(s.kind==='bell'||volumeFor(s.kind)?150:135)?'已抵达':bearing(p,s,last)+'方';
}
// Keep the displayed destination across a bisector. Discovery and entry
// still use the real nearest site, including after a large movement or load.
export function steadySite(p,previous,next){
  if(!previous||previous.id===next.id||previous.kind!==next.kind)return next;
  const d=distance(p,next);
  return d>525&&distance(p,previous)<=d+160?previous:next;
}
export const cellKey=(x,y)=>x+','+y;
export const REVEAL=720, GRID=160, OPEN=300, CYCLE=900;
export const GOODS=[
  {name:'潮纹铜片',n:3,phase:'断桥取铜',source:'断桥渡卫',role:'接回断桥',note:'绕到盾后，或用重剑破盾。三名渡卫各守一片。',
    purpose:'取回散落在渡卫手中的铜片，拼出断桥缺失的桥纹。',clue:'渡卫盾上的缺口，恰好拼成一张渡牌。',after:'铜片一合，断桥向江心伸出一截。水下还有两股逆流，正把桥板往回推。'},
  {name:'凝潮珠',n:2,phase:'逆流定潮',source:'江心潮眼',role:'定住潮眼',note:'弓手满弦时横移，击破两处潮眼。潮眼发亮时先退开。',
    purpose:'击破两处潮眼，借凝潮珠稳住通往旧码头的水路。',clue:'浪底露出一排小脚印，终点在钟腹。',after:'水面平了。旧码头下面，守钟人还在一遍遍数当夜没上岸的名字。'},
  {name:'回音钟舌',n:1,phase:'钟腹问心',source:'守钟人',role:'唤醒守钟人',note:'横锤临身时右键弹反。震地不可弹反，重锤落地前按 Shift 闪避。',
    purpose:'让钟舌再响一回，唤醒困在沉船那一夜的守钟人。',clue:'守钟人喊的最后一个名字，是他自己。',after:'另一半钟声从江底升起。守钟人终于踏上旧码头，空船里留着半截白缨。'}
];
const checked=ok=>{if(!ok)throw Error('山河图或开脉记录损坏')};
const coords=k=>typeof k==='string'&&/^-?\d{1,8},-?\d{1,8}$/.test(k);
export function ferry(land,i=0,j=0){
  let cache=cells.get(land);
  if(!cache)cells.set(land,cache=new Map());
  const id=cellKey(i,j);
  if(cache.has(id))return cache.get(id);
  const rng=alea(land.seed,'tide-banks',i,j);
  const dir=rng()*Math.PI*2,origin={x:i*SECTOR,y:j*SECTOR};
  let best=null,score=Infinity;
  // Sweep the annulus at river intersections. The minimum separation is in
  // world units, not screen pixels, and includes adjacent maple clearings.
  for(let k=0;k<64;k++){
    const a=dir+k*2.39996323,l=7350+rng()*3820;
    const x0=origin.x+l*Math.cos(a),y0=origin.y+l*Math.sin(a);
    const y=(Math.floor(y0/TILE)+.5)*TILE;
    for(let h=-2;h<=2;h++){
      const x=(Math.floor(x0/TILE)+.5+h)*TILE;
      const d=D(x-origin.x,y-origin.y);
      if(d<6620||d>11850)continue;
      const bank=land.river(x,y-115),water=land.river(x,y);
      const cost=Math.abs(bank-21)+Math.abs(water+8)*.35+Math.max(water,0)*.38+k*.57;
      if(cost>=score)continue;
      const zone=land.atlas.sample(x,y).zone;
      if(zone.type==='maple')continue;
      const close=nearbyShrines(land,x,y)[0];
      if(distance(close,{x,y})<(land.atlas.wide?4940:2100))continue;
      best={x,y,id,kind:'bell',zone:zone.key};score=cost;
      if(score<9)break;
    }
    if(score<9)break;
  }
  if(!best){
    // Even an unusually dry seed still receives an accessible, separated gate.
    let far=-1;
    for(let u=-16;u<=16;u+=2)for(let v=-16;v<=16;v+=2){
      const x=origin.x+(u+.5)*TILE,y=origin.y+(v+.5)*TILE;
      if(D(x-origin.x,y-origin.y)<7100||D(x-origin.x,y-origin.y)>12000)continue;
      const score=distance(nearbyShrines(land,x,y)[0],{x,y})-Math.abs(land.river(x,y))*.33;
      if(score>far){best={x,y,id,kind:'bell',zone:land.atlas.sample(x,y).zone.key};far=score}
    }
  }
  if(cache.size>=36)cache.delete(cache.keys().next().value);
  cache.set(id,best);return best;
}
export function localFerry(land,x,y){
  return ferry(land,Math.round(x/SECTOR),Math.round(y/SECTOR));
}
// A macro-region boundary is not necessarily a watershed. Only evaluate a
// neighbour if its maximum placement radius could beat the current ferry.
export function nearestFerry(land,x,y){
  const a=Math.round(x/SECTOR),b=Math.round(y/SECTOR);
  let best=ferry(land,a,b),d=D(best.x-x,best.y-y);
  if(d+12000<SECTOR-Math.max(Math.abs(x-a*SECTOR),Math.abs(y-b*SECTOR)))return best;
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
    if(i===a&&j===b||D(x-i*SECTOR,y-j*SECTOR)>d+12000)continue;
    const other=ferry(land,i,j),r=D(other.x-x,other.y-y);
    if(r<d||r===d&&other.id<best.id){best=other;d=r}
  }
  return best;
}
// The two new gates use different lanes from the existing crossroads.
// Their RNG never advances the generator for scenery, encounters or loot.
const gateCache=new WeakMap();
export function realmGates(land,i,j){
  let cache=gateCache.get(land);
  if(!cache)gateCache.set(land,cache=new Map());
  const id=cellKey(i,j);
  if(cache.has(id))return cache.get(id);
  const gates={},bell=ferry(land,i,j),ox=i*SECTOR,oy=j*SECTOR;
  for(const {id:kind} of books){
    const rng=alea(land.seed,'realm-gate-v1',kind,i,j),heading=rng()*Math.PI*2;
    let best,score=-Infinity;
    for(let n=0;n<42;n++){
      const angle=heading+n*2.39996323,r=(kind==='wind'?11600:15100)+rng()*2450;
      const x=ox+(Math.floor(Math.cos(angle)*r/TILE)+.5)*TILE;
      const y=oy+Math.round(Math.sin(angle)*r/TILE)*TILE;
      const point={x,y},zone=land.atlas.sample(x,y).zone;
      const gap=Math.min(distance(point,bell),gates.wind?distance(point,gates.wind):Infinity,
        distance(point,nearbyShrines(land,x,y)[0]));
      const value=Math.min(gap,3900)-Math.max(0,land.river(x,y)+65)*9-
        (zone.type==='maple'?1600:0)-n*4;
      if(value>score){score=value;best={x,y,id,kind,zone:zone.key}}
      if(score>3650)break;
    }
    gates[kind]=best;
  }
  if(cache.size>=36)cache.delete(cache.keys().next().value);
  cache.set(id,gates);return gates;
}
export const localRealms=(land,x,y)=>realmGates(land,Math.round(x/SECTOR),Math.round(y/SECTOR));
function nearestRealms(land,x,y){
  const u=Math.round(x/SECTOR),v=Math.round(y/SECTOR),p={x,y};
  const result={...realmGates(land,u,v)};
  for(let i=u-1;i<=u+1;i++)for(let j=v-1;j<=v+1;j++){
    if(i===u&&j===v)continue;
    const lower=D(x-i*SECTOR,y-j*SECTOR)-18100;
    if(lower>Math.max(distance(p,result.wind),distance(p,result.forge)))continue;
    const other=realmGates(land,i,j);
    for(const {id} of books)if(distance(p,other[id])<distance(p,result[id]))result[id]=other[id];
  }
  return result;
}
export function readSite(land,key){
  const [kind,id]=key.split(':'),[i,j]=id.split(',').map(Number);
  if(kind==='bell')return ferry(land,i,j);
  if(volumeFor(kind))return realmGates(land,i,j)[kind];
  const cell=land.atlas.cell(i,j);
  if(cell.type!=='maple')return null;
  const tree=site(land,cell);
  return tree?{...tree,kind:'maple'}:null;
}
export const landmarkKey=s=>s.kind+':'+s.id;
export const fmtTime=n=>Math.floor(Math.ceil(n)/60)+':'+String(Math.ceil(n)%60).padStart(2,'0');
export const titleOf=s=>volumeFor(s.kind)?.name??(s.kind==='bell'?'沉钟渡':'丹枫谷');
export const rankOf=s=>volumeFor(s.kind)?.level??(s.kind==='bell'?10:5);
export function checkPassage(v){
  checked(v&&[1,2].includes(v.layout)&&Number.isInteger(v.stage)&&v.stage>=0&&v.stage<=4);
  checked(v.tide===-1||Number.isFinite(v.tide)&&v.tide>=0&&v.tide<CYCLE);
  checked(Array.isArray(v.pages)&&v.pages.length>0&&v.pages.length<=40000);
  const blocks=new Set();
  for(const row of v.pages){
    checked(Array.isArray(row)&&row.length===2&&coords(row[0])&&!blocks.has(row[0]));
    checked(typeof row[1]==='string'&&/^[a-f0-9]{64}$/.test(row[1])&&!/^0+$/.test(row[1]));
    blocks.add(row[0]);
  }
  checked(Array.isArray(v.known)&&v.known.length<=12000&&new Set(v.known).size===v.known.length);
  for(const k of v.known)checked(typeof k==='string'&&/^(bell|maple|wind|forge):-?\d{1,8},-?\d{1,8}$/.test(k));
  checked(validRecords(v));
  checked(typeof v.focus==='string'&&(v.focus===''||v.known.includes(v.focus)));
  checked(v.tide===-1||v.known.some(k=>k.startsWith('bell:')));
  checked(v.tide!==-1||v.stage===0||v.stage===4);
}
// A block holds 16x16 explored cells. No path coordinates, timestamps or
// monsters are saved. Backtracking over old ground allocates nothing.
export class Passage{
  constructor(g,data){
    this.layout=g.land.atlas.wide?2:1;
    this.pages=new Map();this.known=new Map();this.focus='';this.epoch=0;
    this.signs={};this.headings={};this.shelved='';this.muted='';this.hidden=false;
    this.tide=-1;this.stage=g.run.level>10?4:0;this.hasFerry=false;
    this.discovered=new Set();
    this.volumes=records(g.run.level,data?.volumes);
    if(data){
      checkPassage(data);
      this.stage=data.stage;this.tide=data.tide;this.focus=data.focus||'';
      for(const [k,s] of data.pages){
        const rows=new Uint16Array(16);
        for(let i=0;i<16;i++)rows[i]=parseInt(s.slice(i*4,i*4+4),16);
        this.pages.set(k,rows);encodedPages.set(rows,s);
      }
      for(const key of data.known){
        const s=readSite(g.land,key);
        checked(s&&this.seen(s.x,s.y)&&landmarkKey(s)===key);this.known.set(key,s);
        if(s.kind==='bell')this.hasFerry=true;
        this.discovered.add(s.kind);
      }
    }
    this.observe(g);
  }
  snapshot(){
    // G changes visibility for this excursion. Only the pin itself belongs
    // to the archive, including when an autosave lands while it is hidden.
    return {layout:this.layout,stage:this.stage,tide:this.tide,volumes:records(0,this.volumes),focus:this.focus||this.shelved,known:[...this.known.keys()],
      pages:Array.from(this.pages,([k,v])=>[k,encodePage(v)])};
  }
  seen(x,y){
    const i=Math.floor(x/GRID),j=Math.floor(y/GRID);
    return !!(this.pages.get(cellKey(Math.floor(i/16),Math.floor(j/16)))?.[j&15]&(1<<(i&15)));
  }
  reveal(x,y){
    const u=Math.floor(x/GRID),v=Math.floor(y/GRID);
    let marks=0;
    for(let i=u-5;i<=u+5;i++)for(let j=v-5;j<=v+5;j++){
      if(((i+.5)*GRID-x)**2+((j+.5)*GRID-y)**2>REVEAL**2)continue;
      const key=cellKey(Math.floor(i/16),Math.floor(j/16));
      let rows=this.pages.get(key);
      if(!rows)this.pages.set(key,rows=new Uint16Array(16));
      const bit=1<<(i&15);
      // One survey point per 4x4 area. The fog bit is the receipt. Crossing
      // a chunk seam, reloading, or doubling back can never pay it twice.
      if(rows[j&15]&bit)continue;
      if((i&3)===1&&(j&3)===1)marks++;
      rows[j&15]|=bit;encodedPages.delete(rows);
    }
    return marks;
  }
  observe(g,travelling=false){
    const {x,y}=g.p,u=Math.round(x/65),v=Math.round(y/65);
    if(this.u!==u||this.v!==v){
      this.u=u;this.v=v;
      // Reveal from the centre of the observation step. Stopping a few
      // units inside that step and reloading must not grant extra cells.
      const marks=this.reveal(u*65,v*65);
      let sites=0;
      this.gate=nearestFerry(g.land,x,y);
      this.gates=nearestRealms(g.land,x,y);
      const tree=nearbyShrines(g.land,x,y)[0];
      for(const s of [this.gate,{...tree,kind:'maple'},...Object.values(this.gates)]){
        const target=steadySite(g.p,this.signs[s.kind],s);
        this.signs[s.kind]=target;
        this.headings[s.kind]={word:this.bearing(g.p,target),id:target.id};
        const key=landmarkKey(s);
        if(!this.known.has(key)&&distance(s,g.p)<525){
          this.known.set(key,s);this.epoch++;sites++;
          if(s.kind==='bell')this.hasFerry=true;
          this.discovered.add(s.kind);
          this.message='发现'+titleOf(s)+' · T 查看山河图';
        }
      }
      const pinned=this.focusSite();
      if(pinned)this.pinHeading=this.bearing(g.p,pinned);
      // No XP when constructing a scroll, looking at the map, or importing.
      if(travelling&&(marks||sites)&&g.run.level<MAX_LEVEL){
        const unit=killXP(g.run.level,0);
        const xp=marks*Math.max(1,Math.round(unit*.64))+sites*unit*6;
        g.run.earn(xp);g.lastEarn=g.time;
        g.survey={xp,site:!!sites,at:g.time};
      }
    }
    if(this.tide<0&&this.stage<3&&g.run.level>=10&&this.hasFerry){
      this.tide=0;this.epoch++;this.message='沉钟渡已退潮 · 入口开放五分钟';
    }
    const b=volumeAt(g.run.level),record=b&&this.volumes[b.id];
    if(b&&!g.run.choices&&!complete(record)&&record.elapsed<0&&this.discovered.has(b.id)){
      record.elapsed=0;this.epoch++;this.message=b.name+'已开 · 入口开放五分钟';
    }
  }
  advance(dt){
    tickWindows(this,dt);
    if(this.tide<0||this.stage>=3)return;
    const t=this.tide,total=t+dt;
    let now=total%CYCLE;
    if(now>CYCLE-1e-7)now=0;
    if(Math.abs(now-OPEN)<1e-7)now=OPEN;
    this.tide=now;
    if(now<t||dt>=CYCLE)this.message='江潮已退 · 沉钟渡开放五分钟';
    else if(t<CYCLE-60&&now>=CYCLE-60)this.message='沉钟渡将在一分钟后开渡';
  }
  get open(){return this.tide>=0&&this.tide<OPEN-1e-7}
  get remaining(){return this.tide<0?0:(this.open?OPEN:CYCLE)-this.tide}
  get done(){return this.stage===4}
  materials(){return GOODS.map((m,i)=>this.stage<4&&this.stage>i?m.n:0)}
  settle(index){
    if(index!==this.stage||index<0||index>2||this.tide<0)return false;
    this.stage++;this.epoch++;return true;
  }
  ready(run){return this.stage===3&&run.level===10&&!run.choices&&run.xp>=need(10)}
  ascend(g){
    if(!this.ready(g.run))return false;
    if(!advanceOnce(g.run))return false;
    this.stage=4;this.epoch++;return true;
  }
  focusSite(){return this.known.get(this.focus)}
  previousHeading(s){
    // A distant manual pin can point somewhere other than the local sign.
    if(this.pinHeading&&s===this.focusSite())return this.pinHeading;
    const prev=this.headings[s.kind||'maple'];
    return prev?.id===s.id?prev.word:'';
  }
  bearing(p,s){return bearing(p,s,this.previousHeading(s))}
  direction(p,s){return direction(p,s,this.previousHeading(s))}
  // Hints do not create a waypoint or a save record. A manually selected
  // site stays pinned even after crossing into a different region.
  guideKind(g){
    const b=volumeAt(g.run.level);
    if(b&&!complete(this.volumes[b.id]))return b.id;
    return g.run.level>=10&&this.stage<3?'bell':g.run.level>=5&&g.run.level<10?'maple':'';
  }
  guide(g){
    const kind=this.guideKind(g);
    return kind&&kind!==this.muted?this.signs[kind]:null;
  }
  guideBearing(g){
    const site=this.guide(g);
    return site?this.bearing(g.p,site):'';
  }
  // Hiding a pin with G is reversible for the current excursion. A new map
  // selection supersedes it. No hidden site is ever placed in the pin list.
  pin(key){
    if(key&&!this.known.has(key))return false;
    this.shelved='';this.focus=key;this.pinHeading='';this.hidden=false;this.muted='';this.requestedGuide='';
    return true;
  }
  toggleGuide(g){
    const kind=this.guideKind(g);
    if(g.saga&&kind&&!this.focus&&!this.shelved&&!this.requestedGuide&&
      this.guide(g)&&g.jianghu?.towns?.main!==kind){
      this.requestedGuide=kind;this.hidden=false;return true;
    }
    this.requestedGuide='';
    if(this.focus||this.guide(g)){
      this.shelved=this.focus||this.shelved;this.focus='';this.pinHeading='';this.muted=kind;this.hidden=true;return false;
    }
    this.muted='';this.hidden=false;
    if(this.shelved&&this.pin(this.shelved))return true;
    if(this.guide(g)){this.requestedGuide=kind;return true}
    return this.toggle(g);
  }
  // A request for a rumour gives one bearing in words. It never registers a
  // waypoint, opens an unexplored page or enables precise tracking through fog.
  rumour(g){
    const b=volumeFor(this.guideKind(g));
    if(b)return this.discovered.has(b.id)?'':b.name+'在'+this.bearing(g.p,this.signs[b.id])+'方。';
    const bell=g.run.level>=10&&this.stage<3;
    if(g.run.level<5||[...this.known.values()].some(s=>s.kind===(bell?'bell':'maple')))return '';
    const s=this.signs[bell?'bell':'maple'];
    const dir=this.bearing(g.p,s);
    return bell?'水面传来钟声，听着像在'+dir+'边。':'一片红枫从'+dir+'边飘来，叶上有一道旧印。';
  }
  atGate(g){return distance(g.p,this.gate)<=150}
  nearbyRealm(g,radius=150){return Object.values(this.gates).find(s=>distance(g.p,s)<=radius)}
  canEnter(g){return this.open&&g.run.level>=10&&this.stage<3&&this.atGate(g)}
  toggle(g){
    if(this.focus){this.pin('');return false}
    const targets=Array.from(this.known.values()).sort((a,b)=>distance(a,g.p)-distance(b,g.p));
    const selected=targets.find(s=>s.kind===this.guideKind(g))||targets[0];
    if(selected)this.pin(landmarkKey(selected));
    return !!selected;
  }
}
