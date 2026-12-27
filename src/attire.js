import artifact from '../art/portable/artifact-palette.json' with {type:'json'};
const A=artifact.colors;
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
  [A.c30,A.c31,A.c32,A.c33,A.c34],
  [A.c35,A.c36,A.c37,A.c38,A.c39],
  [A.c40,A.c41,A.c42,A.c43,A.c44],
  [A.c45,A.c46,A.c47,A.c48,A.c49],
  [A.c50,A.c51,A.c52,A.c53,A.c54],
  [A.c55,A.c56,A.c57,A.c58,A.c59],
  [A.c60,A.c61,A.c62,A.c63,A.c64],
  [A.c65,A.c66,A.c67,A.c68,A.c69],
  [A.c70,A.c71,A.c72,A.c73,A.c74],
  [A.c75,A.c76,A.c77,A.c78,A.c79],
  [A.c80,A.c81,A.c82,A.c83,A.c84],
  [A.c85,A.c86,A.c87,A.c88,A.c89],
  [A.c90,A.c91,A.c92,A.c93,A.c94]
].map(([base,shadow,rim,detail,silk])=>({base,shadow,rim,detail,silk}));
const blades=dyes.map(({silk,shadow,detail},i)=>{
  const q=(i-1)%4;
  return {tassel:silk,hilt:shadow,trim:q===0&&i<9?A.c95:q===2?A.c96:A.c97,
    spine:[A.c98,i===10?A.c99:A.c100,A.c101,A.c102][q],
    steel:[A.c103,A.c104,A.c105,A.c106][q],color:detail,
    edge:[A.c107,A.c108,A.c109,A.c110][q],attire:i};
});
export const bladeLook=(w,s,paint=false)=>(w.id==='plain'||paint)&&s&&blades[s]?{...w,...blades[s]}:w;
