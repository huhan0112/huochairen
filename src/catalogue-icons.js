import journey from '../art/journey-kit.png';
import spirits from '../art/spirit-kit.png';
import engines from '../art/engine-kit.png';
import {piece} from './catalogue.js';
import {qualities} from './seal/loot.js';
import {paintFrame} from './icon-frames.js';

// Each atlas is decoded at most once per page. Resizing the folio scales the
// isolated miniature, never the 1536px plate and never a second data URL.
const plates=[];
const stamps=new Map();
// Share the same thumbnail across the bag, sockets and the reward animation.
function stamp(img,row,i){
  const key=row*6+i;
  if(!stamps.has(key)){
    const tile=document.createElement('canvas');tile.width=tile.height=192;
    const c=tile.getContext('2d',{willReadFrequently:true});
    // Bilinear bitmap sampling matches the original PNG crop. Higher levels
    // on ImageBitmap build mipmaps for the entire plate on its first use.
    if(img instanceof HTMLImageElement)c.imageSmoothingQuality='high';
    paintFrame(c,img,row,i,0,0,192);
    const pixels=c.getImageData(0,0,192,192),a=pixels.data;
    for(let j=0;j<a.length;j+=4){
      // Match the xuan paper white point to the pigment wash under each item.
      const paper=Math.min(a[j]/240,a[j+1]/224,a[j+2]/204);
      if(paper>.89)a[j+3]*=Math.max(0,(1-paper)/.11);
    }
    c.putImageData(pixels,0,0);stamps.set(key,tile);
  }
  return stamps.get(key);
}
// HTMLImageElement.decode() can leave CPU canvas reads waiting for a second
// decode. Decode the embedded bytes into a bitmap before the first drop.
async function decodePlate(src){
  const prefix='data:image/png;base64,';
  if(typeof createImageBitmap==='function'&&Uint8Array.fromBase64&&src.startsWith(prefix)){
    try{
      const bytes=Uint8Array.fromBase64(src.slice(prefix.length));
      return await createImageBitmap(new Blob([bytes],{type:'image/png'}));
    }catch{ /* Fall through to the browser's image loader. */ }
  }
  const img=new Image();img.src=src;
  await img.decode();return img;
}
function plate(series){
  if(!plates[series]){
    const entry=plates[series]={img:null};
    entry.ready=decodePlate([journey,spirits,engines][series]).then(img=>entry.img=img);
  }
  return plates[series];
}
export const crystalIcon='<svg width="20" height="24" viewBox="0 0 20 24" aria-hidden="true"><path fill="#38675e" d="M9 1 18 9 12 23 3 17 1 8Z"/><path fill="#94b5a8" d="M9 1 6 10 1 8Z"/><path fill="#163e39" d="M6 10 18 9 12 23Z"/><path d="m9 1-3 9 6 12m-11-14 5 2 12-1" fill="none" stroke="#faf0d9" stroke-width=".6"/></svg>';
export function gearIcon(series,q,i){
  const x=piece(series,q,i);
  if(!x)throw RangeError('装备图谱索引不正确');
  const rank=qualities[q];
  return '<span class="medal ink-medal" style="--tint:'+rank.ink+';--glint:'+rank.light+';--rank-paper:'+rank.paper+';"><ink-gear aria-hidden="true" data-row="'+(x.style-1)+'" data-part="'+i+'" style="display:block;width:91%;aspect-ratio:1"></ink-gear></span>';
}
if(!customElements.get('ink-gear'))customElements.define('ink-gear',class extends HTMLElement{
  connectedCallback(){
    if(this.firstChild)return;
    const row=+this.dataset.row,i=+this.dataset.part;
    const {ready}=plate(Math.floor(row/4));
    const el=document.createElement('canvas');
    el.width=el.height=192;
    el.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
    this.append(el);
    ready.then(img=>{
      if(!this.isConnected){el.remove();return}
      const c=el.getContext('2d');c.imageSmoothingQuality='high';
      c.drawImage(stamp(img,row,i),0,0);
    },()=>{
      // A damaged offline image must not leave an unlabeled, empty tile.
      const name=piece(Math.floor(row/4),row%4,i)?.name;
      if(name)this.textContent=name.slice(0,2);
    });
  }
});
// Decode the three source plates while the shrine gate is opening. The item
// rolls and thumbnail crops still happen only after a successful settlement.
export function preloadGearPlates(){
  for(let series=0;series<3;series++)plate(series).ready.catch(()=>{});
}
export function preloadDrops(items){
  for(const {series,q,i} of items){
    plate(series).ready.then(img=>stamp(img,series*4+q,i),()=>{});
  }
}
export function drawDrop(c,series,q,i,size){
  const {img}=plate(series);
  if(!img)return false;
  c.save();
  c.drawImage(stamp(img,series*4+q,i),-size*.5,-size*.5,size,size);
  c.restore();return true;
}
export function materialIcon(){
  return `<span class="medal forged herb" style="--tint:#537552;--glint:#bdd595"><svg aria-hidden="true" viewBox="0 0 100 100">
  <g fill="none" stroke="#493b28" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M31 86Q61 48 54 20 M33 80Q37 52 22 35 M36 82Q54 71 80 44" stroke="#775531" stroke-width="3.5"/>
    <path fill="#518369" d="M49 63Q35 34 67 9Q67 29 61 41L66 38Q60 53 49 63Z"/>
    <path fill="#83a374" d="M36 62Q12 51 14 22Q25 32 34 37L33 31Q46 46 36 62Z"/>
    <path fill="#315e50" d="M49 74Q54 47 88 40L79 56L84 55Q74 70 49 74Z"/>
    <path d="M51 57Q54 38 61 25M35 57L23 36M52 71L76 51" stroke="#eedca4" stroke-width="1.5"/>
    <path fill="#bb4325" d="M31 71Q18 59 14 69T32 76Q46 80 46 69T31 71M33 75Q47 84 44 91L37 88Q39 84 30 76Z"/>
    <path fill="#b4e6d8" d="M69 60Q57 77 69 80Q81 77 69 60Z"/><path d="M66 75L67 72" stroke="#fff"/>
  </g></svg></span>`;
}
