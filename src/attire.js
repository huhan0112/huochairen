// A piece owns its own cut and colour. Basic clothes are neutral, ordinary
// finds use bamboo, rare and better use maple. No colour choice is saved.
export const partFor=q=>q<0?0:q===0?1:2;
export function dressParts(p,gear){
  p.parts=gear.map(partFor);p.style=p.parts[1];
}
export const styles=[
  {name:'行旅',long:'原行旅装',names:['竹篾斗笠','素布短褐','缠麻护腕','束带布靴','素环玉佩','素铁剑']},
  {name:'青竹',long:'青竹行装',names:['青篾笠','竹影短褐','青绦缠腕','白绑行靴','空心竹玉','青穗素锋']},
  {name:'丹枫',long:'丹枫守印装',names:['烟棕笠','枫纹短袍','铜沿玄腕','赤绳乌靴','琥珀枫佩','朱穗守印剑']}
];
export const canWear=(book,style)=>style===0||style===1&&book.best.some(q=>q>=0)||style===2&&book.total>0;
export const styleName=(style,i)=>styles[style||0].names[i];
export const slotRect=(i,style=0)=>{
  const cell=style?(style-1)*6+i:i,cols=style?4:3,rows=style?3:2;
  return {x:cell%cols,y:Math.floor(cell/cols),cols,rows};
};
const bladeColors=[null,
  {tassel:'#238877',hilt:'#143c39',trim:'#d4b369',spine:'#417368',color:'#14756b',edge:'#b6eacc'},
  {tassel:'#cc3015',hilt:'#4a2019',trim:'#e8a851',spine:'#703f36',color:'#b22f16',edge:'#ffdd88'}
];
export const bladeLook=(w,s)=>w.id==='plain'&&s?{...w,...bladeColors[s]}:w;
