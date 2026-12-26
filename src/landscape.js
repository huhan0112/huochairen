import mapA from '../art/land-a.png';
import mapB from '../art/land-b.png';
import mapC from '../art/land-c.png';
import gate from '../art/tide-gate.png';
import loot from '../art/tide-loot.png';
import {DEPTH,TAU} from './math.js';
import {offscreen} from './paint.js';
import {distance} from './passage.js';

export const tidePainting=gate,tideLoot=loot;
function stamp(img,[sx,sy,w,h],hard=.43){
  const sheet=offscreen(w,h),c=sheet.getContext('2d');
  c.drawImage(img,sx,sy,w,h,0,0,w,h);
  c.globalCompositeOperation='destination-in';
  c.translate(w/2,h/2);c.scale(w/2,h/2);
  const edge=c.createRadialGradient(0,0,0,0,0,1);
  edge.addColorStop(0,'#000');edge.addColorStop(hard,'#000');
  edge.addColorStop((hard+1)*.5,'#000b');edge.addColorStop(1,'#0000');
  c.fillStyle=edge;c.fillRect(-1,-1,2,2);
  return sheet;
}
// These are individual vignette sources, never full-map backgrounds. The
// terrain field, river courses, exploration and POIs all come from the save.
export async function loadLandscape(){
  const [a,b,c,portal,materials]=await Promise.all([mapA,mapB,mapC,gate,loot].map(async url=>{
    const img=new Image();img.src=url;await img.decode();return img;
  }));
  const parts={
    field:[stamp(c,[490,376,615,305]),stamp(c,[493,533,337,135]),stamp(c,[495,386,264,144]),
      stamp(a,[431,543,253,119]),stamp(a,[708,225,317,157])],
    hills:[stamp(c,[0,3,396,558]),stamp(b,[622,0,675,324]),stamp(c,[0,351,338,534]),
      stamp(a,[834,12,367,241]),stamp(b,[1087,0,446,313]),stamp(b,[649,28,388,242])],
    forest:[stamp(c,[1015,365,511,310]),stamp(a,[892,11,596,384]),stamp(c,[1228,373,308,190]),
      stamp(c,[1067,422,271,201]),stamp(a,[977,28,365,183])],
    bowl:[stamp(c,[432,658,783,353]),stamp(c,[981,665,517,277]),stamp(c,[511,681,414,241]),
      stamp(c,[794,652,337,187]),stamp(c,[1147,663,389,207])],
    bamboo:[stamp(b,[753,219,511,336]),stamp(a,[0,508,387,388]),stamp(b,[784,266,353,125]),
      stamp(a,[0,500,149,316]),stamp(b,[817,318,174,198]),stamp(c,[1046,139,106,180])],
    maple:[stamp(c,[426,58,535,282],.52),stamp(b,[107,134,475,349],.55),stamp(a,[988,446,381,192]),
      stamp(c,[464,256,323,114]),stamp(c,[817,43,255,158]),stamp(a,[771,731,323,191])],
    bell:[stamp(a,[95,54,513,399],.62),stamp(b,[572,547,493,390],.67)],
    jetty:stamp(a,[84,41,521,421],.72),water:stamp(b,[0,609,666,388])
  };
  return {parts,portal,materials,story:{doctor:a,villager:b,injured:c}};
}

export function drawFerry(c,g,art,s){
  if(!art.landscape||!s)return;
  const {x,y}=s,{cam,p}=g;
  if(Math.abs(x-cam.x)>cam.halfW+384||Math.abs(y-cam.y)>cam.halfH+540)return;
  const v=g.passage,t=g.fx.reduced?0:g.time,surf=v.open?1:.28;
  const cy=y*DEPTH;
  c.save();c.translate(x,cy);
  // Dissolve the bank into the same paper as the rest of the valley.
  const wash=c.createRadialGradient(0,0,18,0,0,335);
  wash.addColorStop(0,'#56aa9ee0');wash.addColorStop(.66,'#62b5a96b');wash.addColorStop(1,'#6dbaac00');
  c.save();c.translate(0,-31);c.scale(1,.49);c.fillStyle=wash;c.fillRect(-340,-340,680,680);c.restore();
  const near=distance(p,s);
  if(near<310&&p.y<y-36)c.globalAlpha=.47;
  c.drawImage(art.landscape.parts.jetty,-314,-390,625,465);
  c.globalAlpha=1;
  for(let i=0;i<4;i++){
    const q=(t*.24+i/4)%1;
    c.lineWidth=1.7+1.7*(1-q);c.strokeStyle='rgba(234,255,242,'+(.83*Math.sin(Math.PI*q))+')';
    c.beginPath();c.ellipse(0,-30,72+q*166,22+q*39,0,.16,Math.PI-.1);c.stroke();
  }
  for(let k=0;k<5;k++){
    const yy=-41+k*16;
    c.fillStyle=v.open?'#d6c6a4':'#5b948b';c.globalAlpha=.45+surf*.44;
    c.beginPath();c.ellipse(2*Math.sin(k*2),yy,27+k,7,0,0,TAU);c.fill();
  }
  c.globalAlpha=1;
  if(!v.done){
    c.strokeStyle=v.open?'#ffe598':'#fffae8';c.lineWidth=2.1;
    c.beginPath();c.ellipse(0,0,70,36,0,0,TAU);c.stroke();
    const flare=c.createRadialGradient(0,-14,2,0,-14,78);
    flare.addColorStop(0,v.open?'#ffed9fcc':'#d9fffb88');flare.addColorStop(1,'#fffadb00');
    c.globalAlpha=.73+.2*Math.cos(t*3);c.fillStyle=flare;c.fillRect(-84,-96,168,170);
  }
  c.restore();
}
