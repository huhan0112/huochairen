import alea from 'alea';
import {piece,byId} from '../catalogue.js';
import {rollSeries,unlocked,addPiece,qualities,HERB} from '../seal/loot.js';
import {TITLES,regionName} from './routes.js';

export const seals={field:'芦穗',hills:'叠峰',forest:'松枝',bamboo:'竹节',bowl:'夕照'};
const short=['','破旧','铁皮','青铜','紫金','鎏金'];
const origins={wild:'山野拾遗',guard:'据点清场',raid:'劫道风波',cache:'石下暗藏',cave:'幽穴藏珍'};
const supply=[null,[1,0],[1,1],[1,1],[1,2],[2,3]];
export const blankPage=()=>({rubbings:0,stamp:false});

// The fortune namespace predates equipment. Never advance a combat or
// shrine stream, even when a roll grants no gear or the page is complete.
export function fortune(seed,s){
  const reason=s.tier===5?'none':s.bonus?'given':alea(seed,s.id,'fortune')()<.09?'fortune':'none';
  const tier=s.tier+Number(reason!=='none');
  return {tier,reason,code:(reason==='none'?'loot':'bonus')+tier};
}
export function treasure(seed,s,wish,page=blankPage()){
  const {tier,reason}=fortune(seed,s),[herbs,crystals]=supply[tier];
  const draw=key=>alea(seed,'chest-v1',s.id,key)();
  let itemId=null,collect='none';
  if(tier>=3){
    const q=tier===3?Number(draw('quality')>=.8):tier===4?1+Number(draw('quality')>=.9):2;
    itemId=piece(rollSeries(wish,draw('series')),q,Math.floor(draw('slot')*6)).id;
    if(tier===5&&!page.stamp)collect='stamp';
    else if(tier>=4||draw('rubbing')<.2)collect=page.rubbings<3?'rubbing':'full';
  }
  return {version:1,source:s.kind,zone:s.zone,base:s.tier,tier,reason,wish,itemId,herbs,crystals,collect};
}
export function pageAfter(page=blankPage(),collect){
  return {rubbings:page.rubbings+Number(collect==='rubbing'),stamp:page.stamp||collect==='stamp'};
}
export function draftTreasure(seed,s,book,page,wish=book.wish){
  const row=treasure(seed,s,wish,page);
  return Object.freeze({...row,duplicate:!!row.itemId&&unlocked(book,byId(row.itemId))});
}
export function grantTreasure(book,row){
  if(row.itemId)addPiece(book,byId(row.itemId));
  book.crystals+=row.crystals;
  book.herbs+=row.herbs;
  book.foundHerbs=(book.foundHerbs||0)+row.herbs;
}
// Derive the illustrations from the settled receipt. Never roll again or
// persist display metadata in the journal.
export function describeTreasure(r,again=false){
  const x=byId(r.itemId),items=[];
  if(x)items.push({kind:'gear',id:x.id,name:x.name,count:1,quality:x.q,
    note:again?'':r.duplicate?'同款入囊':'新获'});
  if(r.crystals)items.push({kind:'crystal',id:'ink-crystal',name:'墨晶',count:r.crystals});
  if(r.herbs)items.push({kind:'herb',id:HERB.id,name:HERB.name,count:r.herbs});
  if(r.collect==='rubbing'||r.collect==='stamp')items.push({
    kind:r.collect,id:r.zone+'-'+r.collect,name:seals[r.zone]+(r.collect==='stamp'?'金印':'残拓'),count:1});
  const detail=items.map(v=>v.kind==='gear'?qualities[v.quality].pigment+' · '+v.name+(v.note?'（'+v.note+'）':''):
    v.name+' +'+v.count);
  if(r.collect==='full')detail.push('此地已收齐');
  const name=r.reason==='none'?TITLES[r.tier]:'一笔生花 · '+short[r.base]+'升'+short[r.tier];
  return {name,items,complete:r.collect==='full',detail:detail.join('　'),icon:'chest-'+r.tier+'-open',
    origin:regionName(r.zone)+' · '+origins[r.source]};
}
