import {STEP,PI} from '../../math.js';
import {bambooPose} from '../../jianghu/bamboo/pose.js';

// A complete demonstration at native speed. The four releases use a
// representative travelling time, while the game clips each to its room.
export const phrases=[
  ['straight','wind',79,'收肩沉髋'],['straight','rush',24,'踏步送剑'],['straight','rest',98,'弓步收剑'],
  ['first','wind',76,'拧腰引剑'],['first','rush',24,'首刺'],['first','rest',53,'收肘留锋'],
  ['reply','wind',76,'撑住前脚'],['reply','rush',24,'回刺'],['reply','parried',92,'弹开撤步'],
  ['feint','fake',36,'抬腕试探'],['feint','wind',73,'沉髋发力'],['feint','rush',24,'实刺'],['feint','rest',89,'垂剑收势']
];
export const frames=phrases.reduce((sum,p)=>sum+p[2],0);
export const chapters=[
  [0,'直刺','侧身让过，趁弓步未收出剑。'],
  [3,'回刺','剑尖未落，等第二刺送出再弹反。'],
  [9,'虚实','抬腕先不动，看到后脚蹬地再应招。']
].map(([i,...rest])=>[phrases.slice(0,i).reduce((sum,p)=>sum+p[2],0),...rest]);
export function sample(k,a=PI){
  let index=0,j=k;
  while(index<phrases.length-1&&j>=phrases[index][2])j-=phrases[index++][2];
  const [move,stage,n,label]=phrases[index];
  const q=bambooPose({move,stage,u:j/n,a,clock:k*STEP});
  return {q,label,chapter:k>=chapters[2][0]?2:k>=chapters[1][0]?1:0};
}
