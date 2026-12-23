import {TILE} from './world.js';
import {DEPTH,TAU,abs,sin,cos,ease,max} from './math.js';

// Every solid in a generated chunk is inset by at least 28 + its radius.
// Place the seal on a four-way crossing and the trunk on the north path.
// This stays walkable even if felled trees regrow or a legacy tile is loaded.
const ROOT=94;
function site(land,zone){
  const cx=Math.floor(zone.x/TILE),cy=Math.floor(zone.y/TILE);
  let best,score=Infinity;
  for(let i=cx-1;i<=cx+1;i++)for(let j=cy-1;j<=cy+1;j++){
    const x=(i+.5)*TILE,y=(j+.5)*TILE;
    if(land.atlas.sample(x,y).zone.key!==zone.key)continue;
    const bank=max(land.river(x,y),land.river(x,y-ROOT),land.river(x,y+64));
    const rank=(zone.x-x)**2+(zone.y-y)**2+max(0,bank+183)*13000;
    if(rank<score){score=rank;best={id:zone.key,x,y}}
  }
  return best;
}

// Only the local set of shrine coordinates is retained. Looking for a distant
// shrine must never stream chunks, disturb sleeping props, or consume game RNG.
const areas=new WeakMap();
export function nearbyShrines(land,x,y){
  const u=Math.round(x/TILE),v=Math.round(y/TILE);
  let area=areas.get(land);
  if(!area||u!==area.u||v!==area.v){
    const key=land.atlas.sample(u*TILE,v*TILE).zone.key;
    if(area?.key===key){area.u=u;area.v=v}
    else{
      const [a,b]=key.split(',').map(Number),list=[];
      for(let r=0;r<=6;r++){
        for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
          if(max(abs(i),abs(j))!==r)continue;
          const cell=land.atlas.cell(a+i,b+j);
          if(cell.type!=='maple')continue;
          const s=site(land,cell);
          if(s)list.push(s);
        }
        if(r>=2&&list.length)break;
      }
      if(!list.length)list.push(site(land,land.atlas.cell(0,-1)));
      area={key,u,v,list};areas.set(land,area);
    }
  }
  const d=s=>(x-s.x)**2+(y-s.y)**2;
  return area.list.sort((a,b)=>d(a)-d(b)||(a.id<b.id?-1:a.id>b.id?1:0));
}

function stamp(c,s,x,y,w,h,kind='base'){
  c.drawImage(s[kind],x-w*s.u,y-h*s.v,w,h);
}
function leaf(c,x,y,size,angle,color){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
  c.beginPath();c.moveTo(-.06,.87);c.lineTo(-.01,.31);c.lineTo(-.54,.56);
  c.lineTo(-.38,.24);c.lineTo(-.95,-.22);c.lineTo(-.46,-.19);c.lineTo(-.58,-.64);
  c.lineTo(-.17,-.31);c.lineTo(0,-1.12);c.lineTo(.19,-.31);c.lineTo(.51,-.72);
  c.lineTo(.43,-.19);c.lineTo(.89,-.27);c.lineTo(.35,.23);c.lineTo(.51,.53);
  c.lineTo(.07,.31);c.lineTo(.03,.89);c.fillStyle=color;c.fill();c.restore();
}
function light(c,x,y,r,fill){
  const grad=c.createRadialGradient(x,y,0,x,y,r);
  grad.addColorStop(0,fill+'d6');grad.addColorStop(.29,fill+'66');grad.addColorStop(1,fill+'00');
  c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2);
}
function ring(c,r,start,end,width,color){
  c.beginPath();
  for(let i=0;i<=48;i++){
    const a=start+(end-start)*i/48;
    const b=r+.84*sin(7*a)+.36*sin(23*a);
    c.lineTo(cos(a)*b,sin(a)*b);
  }
  for(let i=48;i>=0;i--){
    const a=start+(end-start)*i/48;
    const b=r+width*(.35+.65*sin(Math.PI*i/48))*(1-i/55)+.65*sin(11*a);
    c.lineTo(cos(a)*b,sin(a)*b);
  }
  c.fillStyle=color;c.fill();
}
const leaves=['#b33217','#cb4b18','#fb9d22','#8e2f0b','#e65a12'];
const emblems=new Map();
function emblem(ready){
  if(emblems.has(ready))return emblems.get(ready);
  const sheet=document.createElement('canvas');sheet.width=sheet.height=464;
  const c=sheet.getContext('2d',{willReadFrequently:true});
  c.scale(2,2);c.translate(116,116);
  light(c,0,0,115,ready?'#fff6c2':'#eadabc');
  const tone=ready?'#9b3e14':'#554f3b';
  ring(c,69,-.3,5.78,8,tone+'b8');ring(c,72,2.5,6.42,4,tone+'90');
  ring(c,60,1.09,7.14,4,'#fff9cd');ring(c,58,3.15,9.1,3,tone+'ba');
  for(let k=0;k<8;k++){
    c.rotate(TAU/8);c.fillStyle=tone+'b4';
    c.beginPath();c.moveTo(0,84);c.lineTo(-6,69);c.lineTo(0,54);c.lineTo(6,69);c.fill();
    c.fillStyle='#fff1bf';c.fillRect(-1.8,64,3.6,10);
  }
  leaf(c,0,6,45,-.15,'#fff0bc');leaf(c,0,6,40,-.15,ready?'#b0431d':'#726052');
  for(let k=0;k<43;k++){
    const a=k*2.4,r=68+sin(11*k)*31;
    c.globalAlpha=.38+sin(k)*.21;
    leaf(c,r*cos(a),r*sin(a),1.5+(k%5),a*4,leaves[k%5]);
  }
  // Dry fibres break the edge of the lacquered print. Baked only twice.
  c.globalCompositeOperation='destination-out';
  for(let k=0;k<530;k++){
    c.globalAlpha=.15+.38*(k%4)/3;
    c.fillRect(86*sin(k*31.277),86*sin(k*43.91),1.2+k%5,.4+.45*(k%3));
  }
  emblems.set(ready,sheet);return sheet;
}

// A braided strand, tied to the two lower boughs, carries the wood tablet.
function ties(c,t,ready){
  c.save();c.lineCap='round';c.lineJoin='round';
  c.beginPath();c.moveTo(-108,-204);c.quadraticCurveTo(-19,-69,123,-190);
  for(const [color,width] of [['#4d240e',7],['#b23217',5],['#ffc867',2]]){
    c.strokeStyle=color;c.lineWidth=width;if(width===2)c.setLineDash([2,5]);c.stroke();
  }
  c.setLineDash([]);
  for(const [x,y,l] of [[-108,-206,124],[-77,-167,69],[92,-168,84],[123,-192,141]]){
    const w=5+3*cos(x),d=sin(t*1.7+x)*9+5;
    c.save();c.translate(x,y);c.rotate(-.11+sin(x+t*1.4)*.057);
    c.beginPath();c.moveTo(-w,0);c.bezierCurveTo(-w+4,l*.35,d-w,l*.63,d*1.7-w,l);
    c.lineTo(d*1.7,l-10);c.lineTo(d*1.7+w,l-4);c.bezierCurveTo(d+w,l*.63,w+4,l*.35,w,0);
    c.fillStyle='#be2110';c.fill();c.strokeStyle='#742612';c.lineWidth=1.6;c.stroke();
    c.beginPath();c.moveTo(-w+2,1);c.bezierCurveTo(6-w,l*.35,d-w+2,l*.63,d*1.7-w+1,l-9);
    c.strokeStyle='#f9a34c9c';c.lineWidth=1.6;c.stroke();
    c.fillStyle='#e3ad56';c.fillRect(-w-2,-2,2*w+4,7);c.fillRect(-w+1,13,w*2,3);
    c.restore();
  }
  c.translate(-10,-134);c.rotate(.045*sin(t*1.7));
  c.fillStyle='#4d2a19';c.fillRect(-3,0,6,16);
  c.beginPath();c.moveTo(-23,18);c.lineTo(0,6);c.lineTo(23,18);c.lineTo(23,75);c.lineTo(-23,75);c.closePath();
  c.fillStyle='#40261c';c.fill();c.strokeStyle='#d5903d';c.lineWidth=3;c.stroke();
  c.save();c.clip();
  for(let k=0;k<17;k++){
    const top=8+10*cos(k*3),a=2.7*k-22;
    c.strokeStyle=k%2?'#ce91423b':'#260f04ac';c.lineWidth=1+(k%3)*.32;
    c.beginPath();c.moveTo(a,top);c.quadraticCurveTo(a+4*sin(k),42,a,65+10*sin(k));c.stroke();
  }
  c.restore();
  c.fillStyle=ready?'#ffe8a8':'#c2ac86';c.textAlign='center';c.textBaseline='middle';
  c.font='35px "Scroll Brush","KaiTi",serif';c.fillText('枫',0,45);
  c.fillStyle='#edaf51';c.fillRect(-13,65,26,2);c.restore();
}

export function drawShrine(c,g,art,shrine,remaining=0){
  const {x,y}=shrine,{cam,p,fx}=g;
  if(abs(x-cam.x)>cam.halfW+257||y<cam.y-cam.halfH-134||y>cam.y+cam.halfH+590)return;
  const t=fx.reduced?0:g.time,ready=remaining<=0;
  c.save();c.translate(x,y*DEPTH);
  c.save();c.translate(0,-ROOT*DEPTH);c.transform(1,0,-.62,-.23,0,0);c.globalAlpha=.17;
  stamp(c,art.maple,0,0,370,350,'shade');c.restore();
  c.drawImage(emblem(ready),-116,-116*DEPTH,232,232*DEPTH);
  c.translate(0,-ROOT*DEPTH);
  // Unlike a collidable tree, this landmark must never conceal an attacker.
  const behind=e=>{
    const dy=(y-ROOT-e.y)*DEPTH;
    return ease(abs(x-e.x),224,91)*ease(dy,-26,39)*ease(dy,365,271);
  };
  let overlap=behind(p);
  for(const foe of g.foes)if(!foe.dead)overlap=max(overlap,behind(foe));
  c.globalAlpha*=1-.72*overlap;
  c.save();c.transform(1,0,.009*sin(t*1.36),1,0,0);
  stamp(c,art.maple,0,0,396,362,c.inkWash>.56?'mono':'base');
  ties(c,t,ready);c.restore();
  for(const side of [-1,1]){
    const x=side*93;
    stamp(c,art.lamp,x,41,44,61);
    if(ready)light(c,x,6,28+2*sin(3*t+side),'#ffdb79');
  }
  if(ready&&!fx.reduced){
    const alpha=c.globalAlpha;
    for(let k=0;k<16;k++){
      const u=(t*.17+k*.618)%1,a=TAU*u+k;
      c.globalAlpha=alpha*ease(u,0,.15)*ease(u,1,.8);
      leaf(c,140*sin(k*12.8)+23*sin(a)+26*u,-220+295*u+22*sin(2*k),4+k%4,a*2,leaves[k%5]);
    }
  }
  c.restore();
}
