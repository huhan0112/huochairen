import {dyes} from './attire.js';
import {line,oval,spear} from './paint.js';
import {cut,seam,wash,bead,metal,tassel,stitch,ring,mapleLeaf,flower,ink,paper,red,gold} from './attire-ink.js';
const {cos,sin}=Math;
function tie(c,x,y,col,t,size=.72){
  c.save();c.translate(x,y);c.rotate(-.29+.13*sin(t*2.5));c.scale(size,size);
  for(const j of [-1,1]){
    c.save();c.scale(j,1);
    const bow='M0 0 C19 -34 29 -1 0 0';
    seam(c,bow,ink,8.4);seam(c,bow,col,5);
    line(c,[[1,0],[11,24]],ink,4);line(c,[[1,0],[11,24]],col,2.2);
    tassel(c,11,24,.78,col,.14*sin(t*2.3+j)-.24,4);c.restore();
  }
  bead(c,0,0,6,col);c.restore();
}
function hat(c,s,t,small){
  const {silk}=dyes[s],violet=s===3;
  const colors=[['#a3744a','#f4d49f','#a97845'],['#ab7449','#ffdaa8','#c28f58'],['#703923','#dc9062','#844028'],['#22192d','#534268','#261b32'],['#211f20','#4a403b','#161417']][s];
  const rim=s===4?gold:violet?'#dcc4db':colors[0];
  c.rotate(-.125);
  if(violet){
    c.save();c.translate(-4,-75);c.rotate(.09*sin(t*2.83));
    cut(c,'M0 0 C-65 35 -70 -14 -125 42 Q-91 21 -68 25 Q-28 24 0 0 M0 0 C-95 12 -85 97 -155 87 C-97 117 -88 36 0 13Z','#654276');
    seam(c,'M-8 5 Q-55 20 -89 59','#b999d5',3.3);c.restore();
  }
  cut(c,'M-111 -13 Q0 -55 111 -13 Q5 12 -111 -13Z','#281e1a');
  for(const side of [-1,1]){
    const x=side*59;
    c.save();c.translate(x,-24);c.rotate(side*-.15+.055*sin(2.2*t+side));
    line(c,[[0,0],[0,46]],ink,5.4);line(c,[[0,0],[0,46]],silk,2.75);
    tassel(c,0,43,.63,silk,.095*sin(t*2.6+side),3);c.restore();
  }
  const p=cut(c,'M-112 -13 Q-58 -60 -8 -80 Q1 -83 10 -80 Q79 -50 112 -13 Q0 -30 -112 -13Z',wash(c,-95,0,95,-12,...colors),ink,2.9);
  c.save();c.clip(p);
  for(let j=-8;j<=8;j++){
    const x=j*14;
    line(c,[[0,-84],[x*.6,-47],[x,-13]],'#19101a88',small?2.5:1.42);
    if(!small)line(c,[[0,-81],[x*.58+3,-45],[x+3,-11]],'#ffe7ac62',.99);
  }
  for(const y of [-67,-52,-39,-27]){
    seam(c,`M-120 ${y+11} Q0 ${y-12} 120 ${y+11}`,'#1c141790',1.93);
    if(!small)seam(c,`M-120 ${y+13} Q0 ${y-10} 120 ${y+13}`,'#fff2dc72',1.43);
  }
  c.restore();
  seam(c,'M-109 -14 Q0 -30 109 -14',ink,5.9);seam(c,'M-109 -14 Q0 -30 109 -14',rim,3.25);
  cut(c,'M-13 -78 Q-12 -95 2 -93 Q14 -92 14 -78Z',s===4?metal(c):colors[1]);
  seam(c,'M-16 -78 H17',ink,4.8);seam(c,'M-14 -79 H15',rim,2.5);
  if(s===2)mapleLeaf(c,50,-54,24,.3);
  if(s===3)stitch(c,3,16,-46,1.58,-.1);
  if(s===4)for(const j of [-1,1]){
    c.save();c.scale(j,1);stitch(c,4,42,-40,1.31,.21);stitch(c,4,67,-31,.75,.17);c.restore();
  }
}
function lion(c,t,m){
  const bounce=m?.lift||0;
  c.save();c.translate(0,-42+14*bounce);c.rotate(-.1+.16*bounce);
  cut(c,'M-69 3 Q-88 -31 -42 -34 Q-20 -58 34 -44 Q86 -32 70 3 Q88 25 60 36 Q0 -20 -58 31 Q-77 35 -69 3Z','#b22213');
  for(const j of [-1,1]){
    c.save();c.scale(j,1);
    cut(c,'M51 -25 Q66 -48 78 -27 Q87 -8 64 -14 Q70 2 84 -7 Q84 17 62 7 Q80 17 65 28 L51 20Z',metal(c));
    for(const [x,y] of [[40,-27],[23,-21],[48,-11],[25,-7],[44,1]])bead(c,x,y,12,paper,'#9b6732');
    bead(c,36,-13,17,'#e6af59');bead(c,35,-13,12,'#c82d1c');bead(c,33,-13,8,ink);
    cut(c,'M14 -27 Q32 -48 60 -36 L44 -33 52 -27 Q33 -34 14 -14Z',paper);
    c.restore();
  }
  bead(c,0,-44,13,gold);bead(c,0,-44,8,red);
  c.save();c.translate(0,-57);c.rotate(.19*sin(3.4*t)+.42*bounce);bead(c,0,-8,17,red);
  for(let i=-3;i<=3;i++)spear(c,0,0,i*6,-26+Math.abs(i)*3,3.9,'#e84224');c.restore();
  cut(c,'M-65 15 Q-53 -1 -35 2 Q-17 -13 0 -9 Q22 -14 35 4 Q60 3 68 20 Q66 39 47 24 Q0 -17 -46 25 Q-66 38 -65 15Z',paper);
  seam(c,'M-56 23 Q-4 -26 58 22','#d09a58',3.3);
  cut(c,'M-15 -9 Q0 -27 15 -9 L1 -3Z',red);
  tie(c,65,11,red,t,.73);c.restore();
}
function mask(c,s,t,m){
  if(s===8){lion(c,t,m);return}
  c.save();c.translate(30,-37);c.rotate(s===7?-.35:.31);
  const {base,detail,silk}=dyes[s],rabbit=s===5;
  tie(c,28,-2,silk,t);
  for(const j of [-1,1]){
    c.save();c.scale(j,1);
    if(rabbit){
      c.translate(12,-11);c.rotate(.046*sin(2.7*t+j)+(m?.lift||0)*(.18*j+.12*sin(t*11+j)));
      cut(c,'M-10 0 Q-29 -41 4 -73 Q21 -52 12 -28 Q11 -11 5 0Z',paper,ink,2.8);
      cut(c,'M-5 -6 Q-10 -37 3 -56 Q9 -36 -5 -6Z',red,null);
    }else{
      if(s===7){
        const antler='M18 -17 C28 -48 71 -33 58 -93 Q70 -80 66 -58 Q77 -58 86 -72 Q84 -52 63 -48 Q54 -35 44 -32 Q69 -34 76 -44 Q73 -26 44 -25 Q24 -19 20 -8Z';
        cut(c,antler,'#dfc9b5',ink,2.35);seam(c,'M24 -20 Q69 -38 62 -70',paper,2.8);
      }
      cut(c,'M7 -17 L27 -47 Q36 -27 28 -8Z',base);
      cut(c,'M13 -14 L26 -37 24 -16Z',detail,null);
    }
    c.restore();
  }
  cut(c,rabbit?'M-31 3 Q-33 -29 1 -26 Q31 -26 32 4 Q24 25 0 23 Q-25 25 -31 3Z':
    'M-32 -9 Q-12 -32 0 -25 Q19 -29 33 -7 L24 9 14 12 0 31 -12 16 -28 10Z',rabbit?paper:base,ink,2.62);
  for(const j of [-1,1]){
    c.save();c.scale(j,1);
    if(!rabbit)cut(c,'M1 25 L4 -6 25 -18 18 -10 31 -11 Q20 10 12 8Z',paper,null);
    cut(c,'M5 4 Q13 -7 25 -7 Q18 6 5 4Z',ink,null);
    if(!rabbit)seam(c,'M10 1 L17 -3',detail,2.6);
    seam(c,'M7 -6 L17 -17 M9 9 L22 6 M16 10 L22 12',detail,2.25);
    c.restore();
  }
  if(rabbit)seam(c,'M-4 8 L0 10 4 8 M-6 14 Q-3 16 0 11 Q3 16 6 14',red,1.83);
  else cut(c,'M-4 22 L4 22 0 27Z',ink,null);
  c.restore();
}
function machine(c,s,t){
  const {base,detail,silk}=dyes[s];
  c.save();c.rotate(.12);
  if(s<=10){
    cut(c,'M-51 -23 Q-26 -65 22 -51 Q51 -41 53 -11 Q-4 -42 -51 -13Z',wash(c,-40,0,47,0,base,detail,base));
    seam(c,'M-48 -21 Q-9 -48 45 -21',s===9?'#b79b7e':'#93abc4',2.1);
    tie(c,49,-23,silk,t);
    if(s===9){
      cut(c,'M-33 -15 L-48 -35 -37 -47 -22 -46 -11 -36 14 -58 12 -77 47 -111 39 -66 -11 -31 53 -65 89 -86 72 -45 27 -39Z',paper);
      seam(c,'M-35 -39 L-33 -15 -14 -36 M-31 -17 L39 -93 M-11 -32 L76 -72','#c9aa8b',2.5);
    }else{
      seam(c,'M9 -38 L45 -26 M42 -25 L48 -11',ink,9);
      seam(c,'M9 -38 L45 -26 M42 -25 L48 -11',gold,4.6);
      bead(c,13,-37,18,metal(c));bead(c,13,-37,12,wash(c,7,-48,17,-27,'#d5faff','#0f697d','#92f3f3'));
      seam(c,'M4 -36 Q7 -45 16 -46',paper,2.35);
    }
    c.restore();return;
  }
  if(s===11)for(const side of [-1,1]){
    c.save();c.translate(10*side,-68);c.scale(1,.73);
    c.rotate(.048*sin(t*2.22+side)-side*.31);
    const d='M0 0 C-3 -53 76 -160 121 -86 Q103 -135 59 -113 C13 -93 -13 -23 0 0Z';
    cut(c,d,'#633752','#45223f',1.5);seam(c,'M0 0 Q39 -135 107 -101','#c388b5',2.6);
    for(let j=0;j<14;j++){
      const u=j/15,v=1-u,x=-9*v*v*u+228*v*u*u+121*u*u*u,y=-159*v*v*u-480*v*u*u-86*u*u*u;
      spear(c,x,y,x+6+6*u,y-10+13*u,3.25,j%2?'#66375e':'#a86995');
    }
    c.restore();
  }
  c.translate(0,-45);
  if(s===12)for(let j=0;j<2;j++){
    line(c,[[-62+j*14,-6-j*14],[62-j*14,-6-j*14]],ink,6);
    line(c,[[-62+j*14,-6-j*14],[62-j*14,-6-j*14]],gold,3);
    for(const m of [-1,1])bead(c,m*(62-j*14),-6-j*14,4.3);
  }
  cut(c,'M-39 9 L-47 -18 Q-46 -27 -28 -25 Q-26 -38 -12 -32 Q0 -57 13 -32 Q30 -38 30 -21 Q53 -27 40 6 Q0 -7 -39 9Z',base);
  seam(c,'M-39 6 Q0 -10 39 3 M-35 -1 L-39 -18 M34 -3 L35 -16',gold,4.5);
  for(const j of [-1,1])bead(c,j*28,-22,5.1,metal(c));
  bead(c,0,-21,14,metal(c));if(s===11)flower(c,0,-21,12);else bead(c,0,-21,9,gold);
  c.restore();
}
export function headwear(c,s,t,small=false,m=null){
  if(m?.id===1)c.rotate(-.115*m.lift);
  if(s<=4)hat(c,s,t,small);
  else if(s<=8)mask(c,s,t,m);
  else machine(c,s,t);
}
