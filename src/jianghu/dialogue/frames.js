// Screen close-ups use native frame dimensions, including transparent margins.
export const roadFrames={
  standing:'merchant-idle',searching:'merchant-1',receive:'merchant-2',bow:'merchant-3',
  accuse:'folk-2',pouch:'item-5',paper:'paper',red:'red',jade:'jade',
  cart_broken:'cart_broken',cart_wheel:'cart_wheel',cargo_bags:'cargo_bags'
};
export const reeds={grass:['garden',0,430,407,355],plume:['garden',410,422,429,368]};
export function encounterFrames(script){
  const ids=new Set(['paper','jade','red',script.prop]);
  for(const [id] of Object.values(script.poses))ids.add(id);
  for(const row of [...script.intro,...Object.values(script.choices).flatMap(o=>o.lines),
    ...Object.values(script.revisit).flat()])if(row.prop)ids.add(row.prop);
  if(script.kind==='injured')ids.add('trail_blade');
  if(script.kind==='doctor')ids.add('camp_pot');
  return Object.fromEntries([...ids].map(id=>[id,id]));
}
