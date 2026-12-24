// Inventory-sized silhouettes. Both curved blades belong to one weapon slot.
// These are drawn on transparent paper, so quality washes stay behind the metal.
import {SWORDS} from '../weapons.js';
const path=(d,fill,stroke='#322c26',w=1.5)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
function blade(w){
  const heavy=w.twoHanded,dual=w.dual;
  const iron=heavy?'#c78447':dual?'#adbfe7':'#a7e5dc';
  const edge=heavy?'#ffdda1':'#fffef3',ridge=heavy?'#61332f':dual?'#496898':'#377573';
  const point=heavy?55:dual?51:56,base=heavy?-21:dual?-24:-30,pommel=heavy?-57:-54;
  let glyph=dual?
    path('M-24 -5 Q23 1 54 -14 Q42 2 21 4 Q-2 6 -24 4Z',iron)+
    path('M-24 2 Q26 6 50 -10 Q40 1 20 3 L-24 4Z',edge,'none')+
    path('M-22 -3 Q17 1 44 -8 Q17 2 -22 1Z',ridge,'none'):
    path(`M${base} -${heavy?9:4.5} L${heavy?35:42} -${heavy?8:3.4} L${point} 0 L${heavy?35:42} ${heavy?8:3.4} L${base} ${heavy?9:4.5} Z`,iron)+
    path(`M${base} 0 L${point-2} 0 L${heavy?35:42} ${heavy?7:2.8} L${base} ${heavy?8:3.8}Z`,ridge,'none')+
    path(`M${base} -${heavy?7.5:3.2} L${heavy?35:41} -${heavy?6.7:2.7} L${point-3} 0`,'none',edge,1.65);
  if(heavy)glyph+=path('M-17 0L-10 -4L-3 0L-10 4Z M-2 0L2 -2L6 0L2 2Z M9 0L12 -1.7L15 0L12 1.7Z','#ffcf76','#652e1a',.8);
  glyph+=path(`M${pommel} -3 L${base} -3 L${base} 3 L${pommel} 3Z`,w.hilt);
  for(let x=base-5;x>pommel+2;x-=4)glyph+=path(`M${x} -2.5l-2 5`,'none',heavy?'#bb7144':dual?'#aaa5d1':'#70ada3',1.4);
  glyph+=path(`M${pommel} -4 l5 1v6l-5 1 -2 -4Z`,'#c8914e');
  glyph+=`<g transform="translate(${base} 0)">`+
    path(heavy?'M-6 -11L2 -15L5 -10L1 -7L4 -2L4 2L1 7L5 10L2 15L-6 11L-3 5L-3 -5Z':'M-4 -8L2 -11L4 -8L1 -5L3 0L1 5L4 8L2 11L-4 8L-2 3L-2 -3Z','#d39a49')+
    path('M-4 0L0 -4L4 0L0 4Z',heavy?'#ad3322':dual?'#34699a':'#147d75','#ffe09e',1)+
    path('M-1 -8L2 -9M-1 8L2 9','none','#fff0b5',1.45)+'</g>';
  return glyph;
}
export function weaponIcon(s){
  const w=SWORDS[s],art=blade(w);
  const inside=w.dual?`<g transform="translate(42 40) rotate(133) scale(.87)">${art}</g><g transform="translate(59 59) rotate(133) scale(.87)">${art}</g>`:
    `<g transform="translate(50 50) rotate(134) scale(1.02)">${art}</g>`+
    path(`M${w.twoHanded?74:78} 34Q80 42 78 48Q79 57 75 65 M78 48Q77 58 71 64 M78 48Q81 57 79 65`,'none',w.twoHanded?'#be3f1f':'#156e6a',1.9)+
    '<circle cx="78" cy="47" r="2.5" fill="#efbc65" stroke="#5a331c" stroke-width="1.2"/>';
  return `<span class="medal forged" style="--tint:${w.color};--glint:${w.edge}"><svg aria-hidden="true" viewBox="0 0 100 100">${inside}</svg></span>`;
}
