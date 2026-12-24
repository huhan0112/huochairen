// Shared landmarks are anchored in the source art's pixel coordinates. Render
// every hanging object around its own pin, independent of the trunk and seal.
import {TAU,cos,sin,ease} from '../math.js';
export function mapleLeaf(c,x,y,r,a,col){
  c.save();c.translate(x,y);c.rotate(a);c.scale(r,r);
  c.beginPath();c.moveTo(-.06,.87);c.lineTo(-.01,.31);c.lineTo(-.54,.56);
  c.lineTo(-.38,.24);c.lineTo(-.95,-.22);c.lineTo(-.46,-.19);c.lineTo(-.58,-.64);
  c.lineTo(-.17,-.31);c.lineTo(0,-1.12);c.lineTo(.19,-.31);c.lineTo(.51,-.72);
  c.lineTo(.43,-.19);c.lineTo(.89,-.27);c.lineTo(.35,.23);c.lineTo(.51,.53);
  c.lineTo(.07,.31);c.lineTo(.03,.89);c.fillStyle=col;c.fill();c.restore();
}
export function halo(c,x,y,r,fill){
  const grad=c.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,fill+'db');grad.addColorStop(.29,fill+'69');grad.addColorStop(1,fill+'00');
  c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2);
}
function ribbon(c,x,y,t,long,tablet){
  const sway=sin(t*1.93+x)*.076+.055*cos(t*2.83-y);
  c.save();c.translate(x,y);c.rotate(sway);
  c.lineJoin=c.lineCap='round';
  if(tablet){
    c.strokeStyle='#572515';c.lineWidth=3.2;c.beginPath();c.moveTo(0,0);c.lineTo(0,long);c.stroke();
    c.translate(0,long);c.rotate(.12*sin(t*2.12+x));
    c.beginPath();c.moveTo(0,-4);c.lineTo(14,5);c.lineTo(14,53);c.lineTo(-14,53);c.lineTo(-14,5);c.closePath();
    c.fillStyle='#d59b53';c.fill();c.strokeStyle='#47231b';c.stroke();
    c.fillStyle='#f5cd81';c.fillRect(-11,4,3,47);c.fillStyle='#93371c';c.fillRect(-3,12,5,27);
  }else{
    const bend=18*cos(x+t*2.6)+10*sin(t*1.42+y);
    const end=bend*1.6-28*(1+cos(t*1.56+x)),k=long;
    c.beginPath();c.moveTo(-10,0);c.bezierCurveTo(-16,k*.41,bend-13,k*.72,end-11,k);
    c.lineTo(end,k-17);c.lineTo(end+7,k-5);
    c.bezierCurveTo(bend+11,k*.69,12,k*.33,10,0);
    c.fillStyle='#bd2914';c.fill();c.strokeStyle='#7d190e';c.lineWidth=2;c.stroke();
    c.beginPath();c.moveTo(-5,1);c.quadraticCurveTo(-10,k*.37,bend*.45,k*.68);
    c.strokeStyle='#f88843';c.stroke();c.fillStyle='#ea5d26';c.fillRect(-12,-4,24,11);
  }
  c.restore();
}
const pins=[[246,440,101,1],[424,416,182,0],[569,349,104,1],[785,356,190,0],
  [925,329,90,1],[1265,164,117,1],[1514,218,182,0],[1655,227,104,1]];

export function bough(c,art,x,y,width,angle,mirror=false){
  c.save();c.translate(x,y);c.scale(mirror?-1:1,1);c.rotate(angle);
  c.drawImage(art.relics,1357,63,815,461,-width,-width*.224,width,width*.566);
  c.restore();
}
// The hollow rests at (0,0). Reuse the same rock and brush emblem both
// outdoors and during the reveal. The glow originates exactly on the seal.
export function greatTree(c,art,x,y,w,t,light,{tags=true,breakSeal=0,leafCount=17,alpha=1}={}){
  const s=w/1898;
  c.save();c.translate(x,y);c.scale(s,s);c.translate(-1102,-713);c.globalAlpha*=alpha;
  const opacity=c.globalAlpha;
  c.save();c.translate(1174,718);c.scale(1,.16);
  halo(c,0,0,748,'#524326');c.restore();
  c.drawImage(art.mapleTree,0,0,1898,829);
  // Secondary branches hide the fixed upper silhouette; movement is limited
  // to their woody pin. All moving leaves follow separate ballistic arcs.
  bough(c,art,1070,275,505,.22+.011*sin(t*1.6));
  bough(c,art,1507,217,316,.16+.016*cos(t*1.4),true);
  if(tags)for(const [a,b,len,plaque] of pins)ribbon(c,a,b,t,len,plaque);
  c.save();c.translate(1110,670);
  c.scale(1,.23);halo(c,0,178,228,'#423724');c.restore();
  const dx=breakSeal*17;
  // Both stone leaves open outward around the coin.
  for(const i of [0,1]){
    const sw=i?149:157,src=i?258:101;
    c.drawImage(art.relics,src,132,sw,492,(src-258)*.58+dx*(2*i-1)+1110,458,sw*.58+.4,286);
  }
  if(light>0){
    c.globalAlpha=opacity*light*.72;
    halo(c,1110,590,108+7*sin(t*3.2),'#ff6a12');
    halo(c,1110,590,37,'#ffde62');
    c.strokeStyle='#ffdf85';c.lineWidth=2.5;c.beginPath();c.arc(1110,590,29,0,TAU);c.stroke();
    if(breakSeal){
      c.globalAlpha=opacity*breakSeal;
      const r=12+5*sin(t*13);
      c.fillStyle='#fff2a3';c.fillRect(1110-r,461,2*r,257);
      for(let j=0;j<5;j++)halo(c,1110,490+j*50,92,'#ff9b26');
    }
  }
  for(let k=0;k<leafCount;k++){
    const u=(t*(.124+.012*(k%4))+k*.618)%1,a=TAU*u+k;
    c.globalAlpha=opacity*ease(u,0,.15)*ease(u,1,.8);
    mapleLeaf(c,865+710*sin(k*12.81)+82*sin(a)+126*u,197+645*u+37*sin(2*k),6+k%6,
      a*2,['#a22914','#d04412','#eb8414','#9e2212'][k%4]);
  }
  c.restore();
}
