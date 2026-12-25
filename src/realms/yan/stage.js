import peaks from '../../../art/peaks.png';
import terrace from '../../../art/sky-terrace.png';
import {clamp,mix,proj} from '../../math.js';
import {line,oval,poly,offscreen} from '../../paint.js';
import {duration,contacts,lead,rear} from './score.js';
const {sin,cos}=Math;
const ink='#183b3c',seal='#a23b26';
const brush='YanBrush,"KaiTi","STKaiti",serif',song='"KaiTi","STKaiti","SimSun",serif';
async function loadImage(src){
  const image=new Image();image.src=src;await image.decode();return image;
}
export function write(c,mark,x,y,size,color=ink,align='left',face=song){
  c.font=size+'px '+face;c.textAlign=align;c.fillStyle=color;c.fillText(mark,x,y);
}
function signature(c){
  write(c,'燕回',59,117,82,ink,'left',brush);
  c.save();c.translate(243,52);c.rotate(.054);
  c.fillStyle=seal;c.fillRect(-1,-1,32,62);c.strokeStyle='#fcf2d9';c.lineWidth=1.2;c.strokeRect(1.5,1.5,27,57);
  for(let j=0;j<2;j++)write(c,'断风'[j],15.5,25.5+j*26,21,'#fff3d8','center',brush);
  c.restore();
  // Keep the upper arc of the overhead pass clear of lettering.
  write(c,'画 中 行   /   断 风 崖',62,37,17,'#80694a');
  write(c,'守崖将 · 回风枪',62,149,23);
}
function bird(c,x,y,size,tilt){
  c.save();c.translate(x,y);c.rotate(tilt);c.scale(size,size);c.fillStyle='#486359';
  c.beginPath();c.moveTo(-11,-4);c.quadraticCurveTo(-4,-5,0,-.4);c.quadraticCurveTo(3,-4,11,-4);
  c.quadraticCurveTo(5,-3,0,2);c.quadraticCurveTo(-6,-3,-11,-4);c.fill();c.restore();
}
export async function background(){
  const [p,stone]=await Promise.all([loadImage(peaks),loadImage(terrace),document.fonts.load('80px YanBrush')]);
  const bg=offscreen(1600,900),c=bg.getContext('2d');
  const wash=(y,h,...stops)=>{
    const g=c.createLinearGradient(0,y,0,y+h);
    for(const [v,color] of stops)g.addColorStop(v,color);
    c.fillStyle=g;c.fillRect(0,y,1600,h);
  };
  const tiles=[[8,13,479,460],[517,7,500,470],[1055,3,473,471],[2,520,504,471],[525,519,443,491],[1025,524,509,478]];
  function tree(index,x,y,w,h,opacity,flip=false){
    c.save();c.globalAlpha=opacity;c.translate(x,y);
    if(flip){c.translate(w,0);c.scale(-1,1)}
    c.drawImage(p,...tiles[index],0,0,w,h);c.restore();
  }
  wash(0,900,[0,'#f7f2e2'],[.4,'#f5ecd5'],[.63,'#e5e8da'],[1,'#f4edda']);
  const sun=c.createLinearGradient(0,143,0,317);
  sun.addColorStop(0,'#ce4c2ee8');sun.addColorStop(.6,'#ea704990');sun.addColorStop(1,'#e38d593b');
  oval(c,1231,226,86,86,sun);
  tree(5,42,167,703,414,.23,true);tree(5,845,186,894,409,.3);
  tree(4,1264,133,449,507,.53);tree(4,-147,116,595,485,.45,true);
  wash(155,424,[0,'#fffaee00'],[.52,'#faf6e9a9'],[.74,'#fcf7e9eb'],[1,'#e0ebe77d']);
  tree(5,-326,214,741,478,.59);tree(5,1198,293,713,389,.61,true);
  tree(4,897,350,619,304,.24);
  wash(313,345,[0,'#fef9ee00'],[.53,'#fefbef72'],[1,'#f9f4e7']);
  for(const a of [[1088,203,.9,-.17],[1120,212,.62,.15],[1147,190,.48,-.16],[1056,216,.5,.12],[1096,228,.42,.19]])bird(c,...a);
  tree(0,-403,103,740,630,.84,true);
  tree(1,1397,-98,704,598,.85);
  c.drawImage(stone,-440,358,2480,551);
  wash(423,388,[0,'#fff2d600'],[.44,'#fff5ddb8'],[.79,'#f9f2dda8'],[1,'#f6eedc9a']);
  // A fixed paper grain is cached with the scenery. It never crawls with playback.
  let seed=109;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let j=0;j<71000;j++){
    const x=rand()*1600,y=rand()*900;
    c.fillStyle=j%2?'#714e1b10':'#fffbec30';c.fillRect(x,y,.4+rand()*1.6,1);
  }
  wash(0,148,[0,'#faf6e7cc'],[1,'#faf6e700']);
  wash(665,235,[0,'#f7f1e300'],[.66,'#f8f4e4d6'],[1,'#f4efde']);
  signature(c);
  return bg;
}
export function leaves(c,t){
  // Paired leaves exchange places at the seam, keeping the breeze at
  // its original speed even though the new phrase takes half the time.
  for(let j=0;j<12;j++){
    const i=j%6,u=(t/(2*duration)+i*.387+(j>=6?.5:0))%1;
    const x=1780-1930*u+37*sin(14*u+i),y=93+(i*131)%326+u*238+sin(i+22*u)*26;
    if(x>1616||x< -16)continue;
    c.save();c.globalAlpha=clamp(Math.min(u,1-u)*7)*.64;c.translate(x,y);
    c.rotate(-.5+.79*sin(i+16*u));c.scale(.72+i%3*.23,cos(22*u+i));
    poly(c,[[-9,0],[-4,-1],[-6,-4],[0,-2],[4,-6],[3,-2],[9,-1],[4,1],[4,4],[-2,2]],i%3?'#b74122':'#db8a34');
    c.restore();
  }
}
export function compareLabels(c){
  for(const [x,title] of [[401,'燕回  ·  回风枪'],[1199,'主角  ·  长剑']]){
    write(c,title,x,687,30,ink,'center');
    for(const h of [-1,1])line(c,[[x+h*131,677],[x+h*179,677]],'#9873349c',1.4);
  }
  const g=c.createLinearGradient(0,159,0,656);
  g.addColorStop(0,'#90774b00');g.addColorStop(.5,'#90774ba8');g.addColorStop(1,'#90774b00');
  c.fillStyle=g;c.fillRect(799,159,1,497);
}
// Dust is tied to a new ground contact, never to a stationary parry.
const landings=[...lead.map(arc=>[arc.at(-1)[0],'L']),...rear.map(arc=>[arc.at(-1)[0],'R'])];
export function dust(c,q){
  for(const [hit,leg] of landings){
    const u=(q.t-hit)/.21;
    if(u<0||u>1)continue;
    c.save();c.globalAlpha=(1-u)**2*(leg==='L'?1:.45);
    const [x,y]=proj(q[leg][3]);
    for(let j=0;j<13;j++){
      const dx=(u*(j%2===0?-1:1)*(10+(j*11)%29)),dy=-u*(1-u)*(j*7%38);
      oval(c,x+dx,y+dy+2,1.45-.05*j,.62,j%3?'#a18858':'#6f6241',dx*.015);
    }
    c.restore();
  }
}

// Only the final six samples of the actual steel leave a trace. Its width
// falls to zero on a hold or reversal, including when seeking backwards.
export function wake(c,take,j){
  if(j<7)return;
  const t=take[j].t;
  const contact=contacts.find(s=>t>s-.21&&t<s+.15);
  if(contact==null)return;
  const points=[];
  for(let i=j-6;i<=j;i++)points.push(proj(take[i].tip));
  const speed=Math.hypot(points[6][0]-points[0][0],points[6][1]-points[0][1])/6;
  const power=clamp((speed-1.2)/6)*clamp((t-contact+.21)*15)*clamp((contact+.15-t)*15);
  if(!power)return;
  c.save();c.globalAlpha=power*.7;
  for(const [width,color] of [[5.5,'#f8efbe75'],[2.8,'#729f9b96'],[1.2,'#faffec']]){
    const side=s=>points.map(([x,y],i)=>{
      const a=points[Math.max(0,i-1)],b=points[Math.min(6,i+1)];
      const dx=b[0]-a[0],dy=b[1]-a[1];
      const scale=s*width*(i/6)**.85/(Math.hypot(dx,dy)||1);
      return [x-dy*scale,y+dx*scale];
    });
    const path=[...side(1),...side(-1).reverse()];
    c.beginPath();c.moveTo(...path[0]);
    for(let i=1;i<path.length;i++){
      const a=path[i],b=path[(i+1)%path.length];
      c.quadraticCurveTo(...a,mix(a[0],b[0],.5),mix(a[1],b[1],.5));
    }
    c.fillStyle=color;c.fill();
  }
  c.restore();
}
