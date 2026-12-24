import journey from '../art/journey-kit.png';
import spirits from '../art/spirit-kit.png';
import engines from '../art/engine-kit.png';
import {piece} from './catalogue.js';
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
    c.imageSmoothingQuality='high';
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
function plate(series){
  if(!plates[series]){
    const img=new Image();
    img.src=[journey,spirits,engines][series];
    plates[series]={img,ready:img.decode()};
  }
  return plates[series];
}
const tint=['#736453','#206589','#7b4784','#ad5514'];
const light=['#fff7e3','#86dcff','#efacff','#ffcb70'];
export function gearIcon(series,q,i){
  const x=piece(series,q,i);
  if(!x)throw RangeError('装备图谱索引不正确');
  return '<span class="medal ink-medal" style="--tint:'+tint[q]+';--glint:'+light[q]+';"><ink-gear aria-hidden="true" data-row="'+(x.style-1)+'" data-part="'+i+'" style="display:block;width:91%;aspect-ratio:1"></ink-gear></span>';
}
if(!customElements.get('ink-gear'))customElements.define('ink-gear',class extends HTMLElement{
  connectedCallback(){
    if(this.firstChild)return;
    const row=+this.dataset.row,i=+this.dataset.part;
    const {img,ready}=plate(Math.floor(row/4));
    const el=document.createElement('canvas');
    el.width=el.height=192;
    el.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
    this.append(el);
    ready.then(()=>{
      if(!this.isConnected)return;
      const c=el.getContext('2d');c.imageSmoothingQuality='high';
      c.drawImage(stamp(img,row,i),0,0);
    },()=>{
      // A damaged offline image must not leave an unlabeled, empty tile.
      const name=piece(Math.floor(row/4),row%4,i)?.name;
      if(this.isConnected&&name)this.textContent=name.slice(0,2);
    });
  }
});
export function preloadDrops(items){
  for(const {series,q,i} of items){
    const {img,ready}=plate(series);
    ready.then(()=>stamp(img,series*4+q,i),()=>{});
  }
}
export function drawDrop(c,series,q,i,size){
  const {img}=plate(series);
  if(!img.complete||!img.naturalWidth)return false;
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
