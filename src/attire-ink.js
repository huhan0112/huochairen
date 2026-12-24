// Painted in garment coordinates. Cache only fixed cuts, never animated
// paths or gradients tied to a particular canvas transform.
import {line,oval,poly,spear} from './paint.js';
import {dyes} from './attire.js';
const {sin,cos,PI}=Math;
export const ink='#201818',gold='#f6b94e',paper='#fff6dc',red='#c7321d';
const outlines=new Map();
export function cut(c,d,fill,edge=ink,width=2.1){
  let p=outlines.get(d);
  if(!p){
    p=new Path2D(d);
    if(!d.includes('.')&&outlines.size<320)outlines.set(d,p);
  }
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke(p)}
  return p;
}
export const seam=(c,d,color,width=1.7)=>cut(c,d,null,color,width);
export function wash(c,x,y,X,Y,...colors){
  const g=c.createLinearGradient(x,y,X,Y);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
}
export function metal(c,r=15){
  return wash(c,-r,-r,r,r,'#77391a','#ffc05c','#fff0a2','#e89232','#915020');
}
export function bead(c,x,y,r,col=gold,edge=ink){
  oval(c,x,y,r+1.3,r+1.3,edge);oval(c,x,y,r,r,col);
  oval(c,x-r*.27,y-r*.35,r*.41,r*.26,'#fffad9d8',-.52);
}
export function ring(c,x,y,r,r2,w,color=gold,tilt=0){
  c.beginPath();c.ellipse(x,y,r,r2,tilt,0,PI*2);
  c.lineWidth=w+2.5;c.strokeStyle=ink;c.stroke();
  c.lineWidth=w;c.strokeStyle=color;c.stroke();
  c.beginPath();c.ellipse(x,y,r,r2,tilt,3.4,5.54);
  c.lineWidth=w*.33;c.strokeStyle=paper;c.stroke();
}
export function tassel(c,x,y,size,dye,tilt=0,bend=0){
  c.save();c.translate(x,y);c.rotate(tilt);c.scale(size,size);
  cut(c,`M-3 1 Q-4 17 ${bend-11} 38 Q${bend} 44 ${bend+10} 41 Q4 18 3 1Z`,dye,ink,1.7);
  for(let i=-2;i<=2;i++){
    const b=i*4+bend;
    seam(c,`M${i} 1 Q${i*1.8} 21 ${b} ${42+cos(i*2)*2}`,i%2?'#25132483':'#fff2c078',1.6);
  }
  bead(c,0,0,4.3,dye);line(c,[[-3.5,5],[3.5,5]],gold,2.3);
  c.restore();
}
export function mapleLeaf(c,x,y,r,a=0,col='#e84c26'){
  c.save();c.translate(x,y);c.rotate(a);c.scale(r/20,r/20);
  for(let i=-2;i<3;i++){
    c.save();c.rotate(i*.67);c.scale(1,1-Math.abs(i)*.09);
    cut(c,'M0 4 Q-9 -2 0 -20 Q8 -4 0 4Z',col,'#6c2816',1.3);
    seam(c,'M0 3 L0 -10','#ffb068',1.27);c.restore();
  }
  seam(c,'M0 1 L1 10','#843818',2.4);c.restore();
}
export function flower(c,x,y,r){
  for(let i=0;i<5;i++){
    const a=i*PI*.4;
    oval(c,x+sin(a)*r*.56,y+cos(a)*r*.56,r*.34,r*.56,'#ffe3e3',-a);
  }
  oval(c,x,y,r*.29,r*.29,gold);
}
export function sun(c,x,y,r){
  c.save();c.translate(x,y);c.scale(r/18,r/18);
  for(let j=0;j<12;j++){
    c.rotate(PI/6);
    cut(c,'M-3 -8 L0 -18 3 -8Z',gold,'#57321a',1.1);
  }
  bead(c,0,0,9,metal(c,8));ring(c,0,0,6.8,6.8,1.25,gold);c.restore();
}
// A small motif is also readable as a single shape at play scale.
export function stitch(c,s,x,y,k=1,angle=0){
  const {detail}=dyes[s];
  c.save();c.translate(x,y);c.rotate(angle);c.scale(k,k);
  if(s===1){
    seam(c,'M-11 20 Q-1 2 7 -20 M-2 2 L14 -10 M-4 5 L-14 0',detail,2);
    for(const [a,b,u,v] of [[4,-14,-14,-22],[3,-10,-8,-21],[4,-10,18,-16],[-6,3,-17,-10],[-4,4,-20,10],[0,2,15,14],[8,-5,21,-2]])
      spear(c,a,b,u,v,3.8,detail);
  }else if(s===2)mapleLeaf(c,0,4,22,-.18);
  else if(s===3){
    cut(c,'M-21 11 Q-3 6 2 -1 L-14 -12 Q1 -8 9 -3 L20 -7 11 2 Q-5 16 -21 11Z',paper,ink,1.15);
    seam(c,'M-9 9 Q5 6 11 -2','#9973af',1.45);
  }else if(s===7||s===11){
    seam(c,'M-17 12 Q1 0 11 -16 M-4 1 L-8 -10 M6 -8 L15 -7','#e9c9b5',1.65);
    for(const [x,y,r] of [[-7,-7,6],[2,2,7],[10,-12,6],[-12,9,4]])flower(c,x,y,r);
  }else if(s===12)sun(c,0,0,19);
  else{
    const d='M-19 8 Q-9 10 -5 1 C-1 -14 17 -14 16 -5 Q14 2 7 -2 Q13 -6 7 -7 Q3 -7 0 2 Q-3 10 -19 8Z M-4 11 Q5 11 10 6 Q14 2 19 6 Q14 6 10 11 Q4 15 -4 11Z';
    cut(c,d,s===6||s===10?'#cff4fa':detail,s===4||s===8?'#83441e':null,1.2);
  }
  c.restore();
}
export function pendant(c,s,t,tilt=0){
  const {silk,detail}=dyes[s];
  c.save();c.rotate(tilt);
  const tone=s===3||s===7?'#e9d9e4':s===5||s===6?'#ffecd2':metal(c);
  if(s===1||!s)ring(c,0,0,11,11,7,'#7daf9a');
  else if(s===2)mapleLeaf(c,0,6,18,0,'#ffab42');
  else if(s===3||s===5){
    cut(c,'M-11 -14 C19 -24 25 21 -8 19 L-15 15 C10 18 13 -15 -11 -14Z',tone);
    seam(c,'M2 -14 C17 -7 14 13 -1 16',paper,2);
  }else if(s===4){
    bead(c,0,0,16,ink);ring(c,0,0,14,14,3,gold);stitch(c,3,1,0,.58,-.4);
  }else if(s===6){
    cut(c,'M-10 -8 Q-4 5 -14 27 Q9 15 10 -8Z',tone);
    seam(c,'M-9 -7 H10 M-7 -3 H7','#987657',3);
  }else if(s===7||s===8){
    if(s===7)cut(c,'M-17 10 Q-13 7 -13 -4 C-13 -21 12 -21 13 -4 L17 10Z',tone);
    else bead(c,0,0,16,tone);
    seam(c,'M-15 6 Q-2 2 15 6 M-4 -5 Q-10 0 -9 -7 M4 -5 Q10 0 9 -7',ink,1.65);
    bead(c,0,11,3,ink);
  }else if(s===9){
    cut(c,'M0 -19 L18 0 0 22 -18 0Z','#fff8e6');
    seam(c,'M0 -19 V21 M-17 0 H17','#b28046',2.3);bead(c,0,0,2.1);
  }else if(s===10||s===12){
    if(s===10)oval(c,0,0,16,16,'#167991');
    ring(c,0,0,17,17,3.75,gold);
    c.save();c.rotate(t*.72);
    if(s===10)for(let k=0;k<8;k++){line(c,[[0,0],[0,-15]],gold,2.1);c.rotate(PI/4)}
    else{ring(c,0,0,7,16,2.1);ring(c,0,0,20,5,2.5)}
    c.restore();bead(c,0,0,3.6);
  }else{
    seam(c,'M0 -15 V17 M-15 0 H15',ink,9);seam(c,'M0 -15 V17 M-15 0 H15',gold,5);
    bead(c,0,0,5,detail);
  }
  c.restore();
}
