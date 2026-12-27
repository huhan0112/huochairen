// A recorded design remains usable even after its last copy is dismantled.
// A colour on a sword must never substitute the weapon or its collision rig.
import {byId,piece} from './catalogue.js';
import {unlocked} from './seal/loot.js';
import {dressParts} from './attire.js';

const check=ok=>{if(!ok)throw Error('幻化记录与已收藏的行装不符')};
export const unpainted=()=>Array(6).fill(null);
export function applyGlamour(book,ids){
  check(Array.isArray(ids)&&ids.length===6);
  for(let i=0;i<6;i++){
    const id=ids[i];
    if(id===null)continue;
    const x=byId(id);
    check(x&&x.i===i&&unlocked(book,x));
  }
  if(ids.some(Boolean))book.glamour=ids.slice();
  else delete book.glamour;
}
export function appearance(gear,series,ids){
  const visible=gear.slice(),styles=series.slice();
  ids?.forEach((id,i)=>{
    const x=byId(id);
    if(x){visible[i]=x.q;styles[i]=x.series}
  });
  return {visible,styles};
}
export const rowIds=x=>Array.from({length:6},(_,i)=>piece(x.series,x.q,i).id);
// Compare the public silhouette, not the stat sheet. Equipping a piece under
// the same cosmetic skin is deliberately silent. The weapon hotkeys have
// their own notice and do not count as a change of clothes.
export function outfitIds(kit){
  const {visible,styles}=appearance(kit.gear,kit.series,kit.book.glamour);
  return visible.map((q,i)=>q<0?null:piece(styles[i],q,i).id);
}
export function outfitChange(before,kit){
  const after=outfitIds(kit),slots=after.flatMap((id,i)=>before[i]===id?[]:[i]);
  if(!slots.length)return null;
  const newIds=slots.map(i=>after[i]).filter(Boolean);
  const label=newIds.length?byId(newIds[0]).name+(newIds.length>1?' 等'+newIds.length+'件':''):
    slots.length===1?'卸下'+byId(before[slots[0]]).name:'卸下行装';
  return {label,ids:after,glamour:slots.some(i=>!!kit.book.glamour?.[i])};
}
export function dressAppearance(p,gear,series,ids){
  const {visible,styles}=appearance(gear,series,ids);
  dressParts(p,visible,styles);
  p.glamourBlade=!!ids?.[5];
  return visible.slice(0,5).reduce((m,q,i)=>q<0?m:m|(1<<i),0);
}
