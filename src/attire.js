import {LOOKS} from './catalogue.js';
export const styles=[
  {name:'行旅',long:'原行旅装',names:['竹篾斗笠','素布短褐','缠麻护腕','束带布靴','素环玉佩','素铁剑']},
  ...LOOKS.map(([name,words])=>({name,long:name+'行装',names:words.split(' ')}))
];
export const styleName=(style,i)=>(styles[style]??styles[0]).names[i];
// Zero means unequipped. The first two looks retain their original IDs.
export const partFor=(q,series=0)=>q<0?0:1+4*series+q;
export function dressParts(p,gear,series=[]){
  p.parts=gear.map((q,i)=>partFor(q,series[i]??0));
  p.style=p.parts[1];
}
// These are the historical unlock checks for archives through 0.9.0 only.
export const canWear=(book,style)=>style===0||style===1&&book.best.some(q=>q>=0)||style===2&&book.total>0;
// A legacy page may still pass a new style to the 4 x 3 atlas.
export const slotRect=(i,style=0)=>{
  const cell=style?((style-1)%2)*6+i:i,cols=style?4:3,rows=style?3:2;
  return {x:cell%cols,y:Math.floor(cell/cols),cols,rows};
};
// Cloth, fold shadow, piping, embroidery and silk. These dyes are also used
// by the small field painter, which omits threads too fine for the camera.
export const dyes=[
  ['#f3ecd6','#b9b49f','#32463e','#738670','#bc3220'],
  ['#fff3d9','#cdbb9e','#425647','#627e62','#41756e'],
  ['#344653','#192531','#c08a59','#e64e26','#d3331b'],
  ['#513760','#271b35','#f1dbe7','#e5c6ee','#85488e'],
  ['#ffedcc','#c89d68','#282124','#e6a23c','#edaa35'],
  ['#fff2dc','#cbb59b','#a42918','#cc3c22','#ca351f'],
  ['#283f61','#131e33','#977354','#83acd4','#385991'],
  ['#764677','#402541','#ffe2de','#edaece','#9c55a0'],
  ['#b6321e','#532019','#342521','#ffc262','#d42f15'],
  ['#fff4dd','#ceb799','#935627','#d89b4b','#c7331d'],
  ['#233858','#101d36','#b07b41','#46cedc','#167c99'],
  ['#763e65','#3e213d','#f3b978','#f6c4db','#8e489a'],
  ['#302725','#171416','#e2a34e','#ffcf67','#cf351c']
].map(([base,shadow,rim,detail,silk])=>({base,shadow,rim,detail,silk}));
const blades=dyes.map(({silk,shadow,detail},i)=>{
  const q=(i-1)%4;
  return {tassel:silk,hilt:shadow,trim:q===0&&i<9?'#cec4b2':q===2?'#efd1e4':'#f5b953',
    spine:['#b6a899',i===10?'#119aa9':'#5194b4','#895097','#c97b1b'][q],
    steel:['#fff8e9','#e5ffff','#ffe4ff','#ffdd7c'][q],color:detail,
    edge:['#fffdf8','#acffff','#f4c6ff','#fff3a5'][q],attire:i};
});
export const bladeLook=(w,s,paint=false)=>(w.id==='plain'||paint)&&s&&blades[s]?{...w,...blades[s]}:w;
