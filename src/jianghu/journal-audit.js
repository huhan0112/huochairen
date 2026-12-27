import alea from 'alea';
import {Land} from '../world.js';
import {buriedTier} from '../field-density.js';
import {REGIONS,SMALL,routes,firstMeeting} from './routes.js';
import {checkJournal} from './receipts.js';
import {isDeed,deed,clueOK} from './reputation.js';
import {fortune,treasure,pageAfter} from './treasure.js';

function check(ok){if(!ok)throw Error('江湖见闻与行囊来源不符')}
const match=(want,actual)=>Object.entries(want).every(([k,v])=>actual?.[k]===v);
const location=(land,x,y)=>{
  const type=land.atlas.sample(x,y).zone.type;
  return REGIONS.includes(type)?type:'forest';
};

// Source lookups are independent of the camera and the live chunk stream.
// Cache immutable placements, never a player's supplied receipt or balance.
const worlds=new Map();
function sourceLookup(data){
  const wide=data.passage.layout===2,layout=data.scroll?.layout??1;
  const key=JSON.stringify([data.seed,wide,layout]);
  if(!worlds.has(key)){
    if(worlds.size>=3)worlds.delete(worlds.keys().next().value);
    worlds.set(key,{land:new Land(data.seed,wide,layout),sites:new Map()});
  }
  const {land,sites}=worlds.get(key);
  let legacy;
  function lookup(id){
    const [type,ref]=id.split(':'),[tile]=ref.split('#'),[i,j]=tile.split(',').map(Number);
    const buried=type==='cache'||type==='cave';
    const old=buried&&(legacy??=new Set(data.legacy)).has(tile);
    const tag=(old?'old/':'')+id;
    if(sites.has(tag))return sites.get(tag);
    let s;
    if(buried){
      land.legacy.clear();if(old)land.legacy.add(tile);
      const host=land.chunk(i,j,true).items.find(e=>e.id===ref);
      check(host&&type===(host.kind==='pit'?'cave':'cache'));
      const tier=buriedTier(data.seed,host);
      check(tier);
      s={id,kind:type,x:host.x,y:host.y,zone:location(land,host.x,host.y),tier};
    }else s=routes(land,land.atlas.cell(i,j)).find(t=>t.id===id);
    check(s);
    if(sites.size>=4096)sites.delete(sites.keys().next().value);
    sites.set(tag,s);
    return s;
  }
  return {land,lookup};
}

// A v1 prefix is immutable history. Replay v2 rewards and decisions in note
// order so the cap on reputation, pieces and seals is applied after each one.
export function auditJournal(data){
  const v=data.jianghu,herbs=checkJournal(v);
  const audit={herbs,aid:0,crystals:0,gear:new Map(),pieces:0};
  if(v.version===1)return audit;
  check(data.schema===8);
  audit.accounted=true;
  const chests=new Map(v.chests),social=new Map(v.social),pages=new Map(),standing=new Map();
  const hidden=new Map(v.hidden.map(([id,x,y,zone,tier])=>[id,{x,y,zone,tier}]));
  const cleared=new Map(v.clears.map(([id,zone,rank])=>[id,{zone,rank}]));
  const events=new Map(v.events.map(([id,kind,x,y,zone])=>[id,{kind,x,y,zone}]));
  let world;
  const sources=()=>world??=sourceLookup(data);
  // Check revealed but unopened sites too. A bad location must be caught
  // before it can strand an interaction or poison the next successful save.
  for(const [id,point] of hidden)check(match(point,sources().lookup(id)));
  const ranks=new Map();
  for(const [id,{rank,zone}] of cleared){
    if(id.startsWith('large:')){
      check(rank===1&&+id.slice(6)<=v.schedule.large[1]);
      if(events.has(id))check(events.get(id).zone===zone);
    }else{
      const s=sources().lookup(id);
      check(s.kind==='guard'&&s.zone===zone&&rank===(ranks.get(zone)??1));
      ranks.set(zone,Math.min(4,rank+1));
    }
  }
  for(let i=v.legacyCount;i<v.notes.length;i++){
    const [id,kind,code]=v.notes[i],type=id.split(':')[0];
    if(code.startsWith('loot')||code.startsWith('bonus')){
      const r=chests.get(id),clear=cleared.get(id);
      check(r&&Number.isInteger(r.wish)&&r.wish>=-1&&r.wish<3&&typeof r.duplicate==='boolean');
      let site;
      if(type==='large'){
        check(clear?.rank===1&&+id.slice(6)<=v.schedule.large[1]);
        site={id,kind:'raid',zone:clear.zone,tier:4};
        if(events.has(id))check(events.get(id).zone===site.zone);
      }else{
        site=sources().lookup(id);
        if(kind==='guard')check(clear?.zone===site.zone);
        if(kind==='cache'||kind==='cave')check(hidden.has(id)&&match(hidden.get(id),site));
      }
      check(kind===site.kind&&code===fortune(data.seed,site).code);
      const page=pages.get(site.zone);
      check(match(treasure(data.seed,site,r.wish,page),r));
      pages.set(site.zone,pageAfter(page,r.collect));
      if(r.itemId){
        const n=audit.gear.get(r.itemId)||0;
        check(!n||r.duplicate);
        audit.gear.set(r.itemId,n+1);audit.pieces++;
      }
      audit.crystals+=r.crystals;chests.delete(id);
    }
    if(type==='story'){
      const site=sources().lookup(id);
      check(site.kind===kind);
    }else if(type==='small'||type==='large'||type==='rare'){
      check(+id.split(':')[1]<=v.schedule[type][1]);
      if(type==='small')check(kind===SMALL[Math.floor(alea(data.seed,'story',id)()*SMALL.length)]);
      if(code==='passage')check(!cleared.has(id));
    }
    if(isDeed(code)){
      const d=social.get(id),{land}=sources();
      check(d&&Number.isFinite(d.x)&&Number.isFinite(d.y)&&Math.max(Math.abs(d.x),Math.abs(d.y))<=1e10);
      if(id==='letter:return'){
        check(kind==='field');
        const origin=v.notes.find(([key,,outcome])=>outcome==='letter');
        check(origin);
        const site=sources().lookup(origin[0]);
        check(site.kind==='field'&&match({zone:site.zone,x:site.x,y:site.y},d));
      }else if(id==='road:home')check(match(firstMeeting(land),{id,kind,...d}));
      else{
        check(type==='small');
        check(location(land,d.x,d.y)===d.zone);
        if(events.has(id))check(match(events.get(id),{kind,...d}));
      }
      check(match(deed(d,code,standing.get(d.zone)),d));
      standing.set(d.zone,d.after);social.delete(id);
      if(code==='aid'||code==='return_aid')audit.aid++;
    }
  }
  check(!chests.size&&!social.size);
  const seen=new Set();
  for(const row of v.clues){
    check(Array.isArray(row)&&row.length===3&&clueOK(row)&&!seen.has(row[0]));
    seen.add(row[0]);
  }
  return audit;
}
