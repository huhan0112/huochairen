// All placements use the scroll seed, never the battle RNG. A four-way tile
// crossing stays passable after old scenery grows back. No chunk generation,
// sleeping scenery or save edits are touched when looking at a distant site.
import alea from 'alea';
import {TILE} from '../world-scale.js';
import {ZONES} from '../ecology.js';
import {dist,segmentT} from '../math.js';
import {localFerry,localRealms} from '../passage.js';
import {site as shrine} from '../maple-shrine.js';

export const REGIONS=['field','hills','forest','bowl','bamboo'];
export const GUARDS={
  field:['苇汀木栈','风旗浅滩','白鬃狼王','猎杀扑击'],
  hills:['断崖石台','铁索隘口','撼山石猿','沉拳震地'],
  forest:['松根旧垒','山寨木垒','披甲山匪','抢步盾撞'],
  bowl:['丹霞祭台','残烽风垒','赤焰巨蝎','钩尾穿刺'],
  bamboo:['雨竹小榭','竹阵泉台','青竹剑客','听雨一刺']
};
export const STORIES={
  road:['道旁遗囊','merchant','行脚商人','help',5],
  doctor:['草木回春','healer','采药游医','heal',2],
  injured:['折剑旧伤','wounded','负伤剑客','help',1],
  trade:['驿路小集','broker','神秘商人','trade',7],
  villager:['风里故乡','villager','避乱百姓','flee',9],
  challenge:['剑上旧痕','disciple','名门弟子','talk',4],
  raid:['劫道风波','outlaw','拦路山贼','hostile',6],
  rare:['山中一局','hermit','山中隐士','guide',8],
  field:['断鸢家书','villager','寻鸢人','help',10],
  hills:['半山残碑','wanderer','游侠','guide',11],
  forest:['借火人','wanderer','行脚人','talk',3],
  bowl:['护灯人','disciple','守灯人','alert',12],
  bamboo:['听雨成句','renegade','竹间客','guide',4]
};
export const SMALL=['road','injured','trade','doctor','villager','challenge'];
export const TITLES=['','破旧木箱','铁皮木箱','青铜宝箱','紫金宝箱','鎏金宝箱'];
export const regionName=zone=>ZONES[zone]?.name||'山野';
export const appearance=s=>'guard_'+s.zone+'_'+s.variant;
export const title=s=>s.kind==='guard'?GUARDS[s.zone][+(s.variant==='b')]:
  s.kind==='wild'?TITLES[s.tier]:s.kind==='cache'?'石下暗藏':s.kind==='cave'?'幽穴藏珍':STORIES[s.kind][0];
export const symbol=s=>s.kind==='guard'?'rank-'+(s.rank||1):STORIES[s.kind]?'item-'+STORIES[s.kind][4]:
  'chest-'+s.tier+'-closed';
export const isGuard=s=>s.kind==='guard'||s.kind==='raid';
export const isTreasure=s=>isGuard(s)||['wild','cache','cave'].includes(s.kind);
export const rankName=n=>['','初阶','二阶','三阶','四阶'][n];
const home={x:-214,y:38,id:'road:home',kind:'road'};
export const firstMeeting=land=>({...home,zone:land.atlas.cell(0,0).type});
const crossing=n=>(Math.floor(n/TILE)+.5)*TILE;
const safe=(p,land,tree,gate)=>dist(p,home)>430&&Math.hypot(p.x,p.y)>735&&
  (!tree||dist(p,tree)>560)&&dist(p,gate)>550;
function gateposts(land,cell){
  const [u,v]=cell.key.split(',').map(Number),trees=[];
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const c=land.atlas.cell(u+i,v+j);
    if(c.type==='maple'){const t=shrine(land,c);if(t)trees.push(t)}
  }
  return trees;
}
// Choose the best dry crossings inside the actual painted region. Spread
// them apart so a vignette can never be mistaken for a guard entrance.
const routeCache=new WeakMap();
export function routes(land,cell){
  let cache=routeCache.get(land);
  if(!cache)routeCache.set(land,cache=new Map());
  const key=land.layout+'/'+cell.key;
  if(!cache.has(key)){
    if(cache.size>=48)cache.delete(cache.keys().next().value);
    cache.set(key,placeRoutes(land,cell));
  }
  // Rank, reveal animation and completion belong to the live journal.
  return cache.get(key).map(s=>({...s}));
}
function placeRoutes(land,cell){
  const zone=cell.type;
  if(!REGIONS.includes(zone))return [];
  const seed=alea(land.seed,'roads-v1',cell.key),span=land.atlas.span;
  const all=[],trees=gateposts(land,cell),reach=span>3000?4:3;
  const gate=localFerry(land,cell.x,cell.y);
  for(let i=-reach;i<=reach;i++)for(let j=-reach;j<=reach;j++){
    const x=crossing(cell.x)+i*TILE,y=crossing(cell.y)+j*TILE,p={x,y};
    const d=dist(p,cell);
    if(d>span*.62||!safe(p,land,null,gate)||trees.some(t=>dist(t,p)<580))continue;
    if(land.layout===2&&Object.values(localRealms(land,x,y)).some(s=>dist(s,p)<550))continue;
    const spot=land.atlas.sample(x,y);
    if(spot.zone.key!==cell.key)continue;
    const dry=Math.max(0,land.river(x,y)+92);
    all.push({x,y,score:seed()*span*.29+d*.18+dry*22+spot.blend*span*.28});
  }
  all.sort((a,b)=>a.score-b.score);
  const result=[];
  for(const type of ['a','b','story','wild']){
    let best,score=Infinity;
    for(const p of all){
      const gap=Math.min(...result.map(s=>dist(s,p)));
      if(gap<400)continue;
      const n=p.score+Math.max(0,span*.285-gap)*1.2;
      if(n<score){best=p;score=n}
    }
    if(!best)continue;
    const {x,y}=best,kind=type==='wild'?'wild':type==='story'?zone:'guard';
    const s={id:type+':'+cell.key,kind,x,y,zone};
    if(type==='a'||type==='b'){s.variant=type;s.tier=type==='a'?3:4}
    if(type==='wild'){const roll=seed();s.tier=roll<.52?1:roll<.86?2:roll<.98?3:4}
    result.push(s);
  }
  return result;
}
// A timed encounter must be reachable from where the player actually is.
// Exclude live solids, not merely visible sprites. Fall back to a crossing
// if the scroll is narrow or all nearby banks are busy.
export function arrival(g,near,id){
  const {land,p}=g,rng=alea(land.seed,'passer',id);
  const [i,j]=land.atlas.sample(p.x,p.y).zone.key.split(',').map(Number);
  const trees=gateposts(land,land.atlas.cell(i,j)),gate=localFerry(land,p.x,p.y);
  let best,cost=Infinity;
  for(let k=0;k<48;k++){
    const a=p.a+(rng()-.5)*(k<14?2.7:6.28),r=255+rng()*280;
    let x=Math.round(p.x+Math.cos(a)*r),y=Math.round(p.y+Math.sin(a)*r);
    if(k>=24){x=crossing(x);y=crossing(y)}
    const pos={x,y},d=dist(p,pos);
    if(d<193||d>810||dist(pos,gate)<435||trees.some(t=>dist(t,pos)<475)||
      Object.values(localRealms(land,x,y)).some(s=>dist(s,pos)<435))continue;
    if(near.some(s=>dist(pos,s)<208))continue;
    const wet=Math.max(0,land.river(x,y)+46);
    if(!canApproach(land,pos,52))continue;
    const score=wet*12+Math.abs(348-d)+k*3;
    if(score<cost){best=pos;cost=score}
  }
  return best;
}

// Check a turning space plus at least one approach with a full-width
// footprint. Include sleepers since they may return during the conversation.
export function canApproach(land,pos,clear=26){
  const obstacles=land.near(pos.x,pos.y,245).filter(e=>e.solid&&(!e.dead||!pos.id?.endsWith(':'+e.id)));
  for(const e of land.sleepers?.values()??[]){
    if(!e.loaded&&e.solid&&!pos.id?.endsWith(':'+e.id)&&dist(e,pos)<=245+e.r)obstacles.push(e);
  }
  if(obstacles.some(e=>dist(e,pos)<e.r+clear))return false;
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,dx=Math.cos(a)*152,dy=Math.sin(a)*152;
    if(!obstacles.some(e=>{
      const t=segmentT(e.x,e.y,pos.x,pos.y,pos.x+dx,pos.y+dy);
      return Math.hypot(e.x-pos.x-t*dx,e.y-pos.y-t*dy)<e.r+clear;
    }))return true;
  }
  return false;
}
// Protected hosts and old edits are immutable. Move only the foot prompt,
// not the original treasure, its origin, receipt, or the NPC's identity.
export function interactionPoint(land,p){
  if(canApproach(land,p))return p;
  for(const r of [35,66,99,134,173,216])for(let i=0;i<12;i++){
    const a=(i+3)*Math.PI/6;
    const q={...p,x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r};
    if(canApproach(land,q))return {...q,shifted:true};
  }
  return p;
}
// Sight is independent of the camera, the viewport and the renderer. The
// actor has to face the deed and have a clear line to the player's hands.
export function canSee(observer,point,land){
  const dx=point.x-observer.x,dy=point.y-observer.y,d=Math.hypot(dx,dy);
  if(d>(observer.range??965))return false;
  if(d>36&&(dx*Math.cos(observer.a)+dy*Math.sin(observer.a))<d*.42)return false;
  for(const e of land.near((observer.x+point.x)/2,(observer.y+point.y)/2,d*.5+5)){
    if(!e.solid||e.dead||e.germ!=null||e.kind==='pit'||e.kind==='lamp')continue;
    const t=segmentT(e.x,e.y,observer.x,observer.y,point.x,point.y);
    if(t<=.001||t>=.999)continue;
    if(Math.hypot(e.x-observer.x-dx*t,e.y-observer.y-dy*t)<e.r*.92)return false;
  }
  return true;
}
