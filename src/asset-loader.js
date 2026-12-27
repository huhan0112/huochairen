// A group becomes usable only when all its decoders have finished. Retry
// failed entries in place, keeping decoded art and the current slot lock.
export async function loadGroup(label,entries){
  const root=document.getElementById('inkbound-loading');
  const bar=root?.querySelector('progress'),status=root?.querySelector('.loading-status'),retry=root?.querySelector('button');
  const results=[],pending=new Set(entries.keys());
  if(root){root.hidden=false;bar.max=entries.length;bar.value=0;retry.hidden=true}
  while(pending.size){
    if(status)status.textContent=label+' · '+bar.value+' / '+entries.length;
    const batch=[...pending];
    const done=await Promise.allSettled(batch.map(async i=>{
      const [name,load]=entries[i];results[i]=await load();pending.delete(i);
      if(status){bar.value=entries.length-pending.size;status.textContent=name+' · '+bar.value+' / '+entries.length}
    }));
    if(!pending.size)break;
    const error=done.find(r=>r.status==='rejected').reason;
    if(!retry)throw error;
    console.warn(label,error);
    status.textContent=[...pending].map(i=>entries[i][0]).join('、')+'未能载入，请重试';
    retry.hidden=false;retry.textContent='重新载入';
    await new Promise(resolve=>{retry.onclick=resolve});retry.onclick=null;retry.hidden=true;
  }
  if(root)root.hidden=true;
  return results;
}
export async function decode(url){const image=new Image();image.src=url;await image.decode();return image}
