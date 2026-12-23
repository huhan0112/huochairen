import {blend,offset} from './math.js';

// One grip contract for battle and the full-height portrait. Portrait artwork
// has a different unit scale, but the hilt, guard and blade proportions travel
// with the weapon, including its silhouette and reach.
export function mountSword(hand,dir,w,wind=1,scale=1){
  const guard=offset(hand,dir,6.9*scale),tip=offset(guard,dir,w.length*scale);
  const pommel=offset(guard,dir,-w.grip*scale),tipWind=offset(tip,dir,w.wind*wind*scale);
  tipWind[2]=Math.max(.8,tipWind[2]);
  return {hand,dir,guard,tip,pommel,tipWind};
}
// Bindings are pairs of actual joints. There is no inventory, dummy stat
// bonus or saved item here. Future appearance layers receive the same pair
// on both rigs, with a separate pair per boot and bracer.
export const SLOTS=[
  {key:'head',label:'斗笠',bones:q=>[[q.neck,q.head]]},
  {key:'body',label:'衣袍',bones:q=>[[q.hip,q.neck]]},
  {key:'arms',label:'护腕',bones:q=>[q.left.slice(1),q.right.slice(1)]},
  {key:'feet',label:'战靴',bones:q=>[q.L.slice(1),q.R.slice(1)]},
  {key:'charm',label:'玉佩',bones:q=>[[blend(q.hip,q.neck,.16),q.hip]]},
  {key:'weapon',label:'佩剑',bones:q=>[[q.blade.hand,q.blade.tip]]}
];
export function equipped(p,slot){
  return slot.key==='weapon'?p.weapon:p.outfit?.[slot.key]||null;
}
export function eachAttachment(p,q,draw){
  if(!p.outfit)return;
  for(const slot of SLOTS){
    if(slot.key==='weapon')continue;
    const item=equipped(p,slot);
    if(item?.draw)slot.bones(q).forEach(([root,end],side)=>draw(item,root,end,side,slot));
  }
}
export function drawOutfit(c,p,q,project,time){
  eachAttachment(p,q,(item,a,b,side,slot)=>{
    c.save();item.draw(c,project(a),project(b),side,time,slot.key);c.restore();
  });
}
