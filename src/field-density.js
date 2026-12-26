import alea from 'alea';
import {clamp,sin} from './math.js';

// Keep the original buried-v1 roll and its second draw for the chest tier.
// This is also used before thinning so a cache never loses its host rock.
const hosts=new Set(['rock','rocks','peak','ridge','pit']);
export function buriedTier(seed,e){
  if(!hosts.has(e.kind)||!e.id)return 0;
  const roll=alea(seed,'buried-v1',e.id);
  return roll()<(e.kind==='pit'?.035:.012)?3+Math.floor(roll()*2):0;
}

const thin={peak:.35,ridge:.35,rocks:.45,rock:.50,bamboo:.15,lamp:.20,pit:.20};
// Apply a second, independent pass AFTER all original placements and spacing
// checks. Changing this pass cannot re-roll a neighbour, an animal or an ID.
export function openGround(land,items,opening,tile,serial,reserve=null){
  const noise=land.noise;
  // Reserve one roll per original serial, including rejected candidates.
  // Skipping an edited rock never shifts the rolls of later neighbours.
  const draw=alea(land.seed,'open-ground-v1',tile),rolls=new Float64Array(serial);
  for(let i=0;i<serial;i++)rolls[i]=draw();
  const groups=new Map();
  for(let i=items.length-1;i>=0;i--){
    const e=items[i],{x,y,kind}=e;
    if(e.animal||land.edits.has(e.id)&&!(i>=opening&&reserve&&e.solid&&land.layout===2))continue;
    if(i<opening){
      // Keep the framed hillside and the tutorial props at the central fork.
      if(!land.atlas.wide||!(kind==='rocks'&&(x===129||x===446)))continue;
      if(!buriedTier(land.seed,e)&&alea(land.seed,'fork-rock-v1',e.id)()>=.45)items.splice(i,1);
      continue;
    }
    const rate=thin[kind]??(e.mat==='leaf'?.25:.20);
    const {zone,rim}=land.atlas.sample(x,y);
    // Nearby props share a bias. Leave gaps in the ridge, alternating
    // bamboo lanes, groves in the woods and an open centre in the basin.
    const patch=noise(x/465+74,y/420-19);
    let gap=patch*.18;
    switch(zone.type){
      case 'hills':gap=patch*.41;break;
      case 'bamboo':gap=.19*sin(x/86+y/213+patch*1.4)+patch*.08;break;
      case 'forest':gap=patch*.29;break;
      case 'field':gap=.10+patch*.16;break;
      case 'maple':gap=(kind==='maple'?-.09:e.mat==='rock'?.12:0)+patch*.18;break;
      case 'bowl':gap=.16-.25*rim+patch*.16;break;
    }
    const roll=rolls[Number(e.id.slice(tile.length+1))];
    const margin=roll-clamp(rate+gap,.02,.93);
    if(e.solid&&reserve){
      if(buriedTier(land.seed,e))continue;
      const place=reserve(e);
      if(land.layout===2){
        // Spend the existing thinning budget once. A rock that would
        // block the road gives its place to a candidate on the bank.
        const group=groups.get(e.mat)??{keep:0,list:[]};
        if(margin>=0)group.keep++;
        group.list.push({e,place,margin});groups.set(e.mat,group);
        continue;
      }
      if(place<0){items.splice(i,1);continue}
    }
    if(margin<0&&!buriedTier(land.seed,e))items.splice(i,1);
  }
  if(groups.size){
    const drop=new Set();
    for(const {keep,list} of groups.values()){
      list.sort((a,b)=>b.place-a.place||b.margin-a.margin);
      for(const [i,q] of list.entries())if(i>=keep||q.place<0)drop.add(q.e);
    }
    for(let i=items.length-1;i>=0;i--)if(drop.has(items[i])&&!land.edits.has(items[i].id))items.splice(i,1);
  }
}
