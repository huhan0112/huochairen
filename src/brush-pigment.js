import alea from 'alea';
import {offscreen} from './paint.js';
import {PI,TAU,cos,sin} from './math.js';

// A paper tooth shared by sword washes and cinnabar. Painting an extra frame
// must never draw from the game's combat or loot random sequence.
const pigments=new WeakMap(),plates=new Map();
function sheet(color){
  if(!plates.has(color)){
    const size=96,plate=offscreen(size,size),b=plate.getContext('2d',{willReadFrequently:true});
    const rng=alea('scroll-fiber'),pixels=b.createImageData(size,size),data=pixels.data;
    const rgb=parseInt(color.slice(1),16);
    for(let i=0;i<data.length;i+=4){
      data[i]=rgb>>16;data[i+1]=(rgb>>8)&255;data[i+2]=rgb&255;
      data[i+3]=Math.max(0,rng()*335-53);
    }
    b.putImageData(pixels,0,0);b.globalCompositeOperation='destination-out';
    b.beginPath();
    for(let i=0;i<165;i++){
      const x=rng()*size,y=rng()*size;
      b.moveTo(x,y);b.lineTo(x+rng()*7-3.5,y+rng()*3-1.5);
    }
    b.stroke();plates.set(color,plate);
  }
  return plates.get(color);
}
export function pigment(c,color){
  let inks=pigments.get(c);
  if(!inks)pigments.set(c,inks=new Map());
  if(!inks.has(color))inks.set(color,c.createPattern(sheet(color),'repeat'));
  return inks.get(color);
}
// The caller has clipped the exact capsule. In Chromium, a pattern from a
// CPU canvas used by fillRect can push the entire field into software raster
// until the backing store is recreated. Stamp the same seeded fibres in the
// same local coordinates. Do not stretch them as a charge advances.
export function stampLane(c,x,y,w,h){
  const plate=sheet('#b5230e'),s=plate.width;
  for(let j=Math.floor(y/s)*s;j<y+h;j+=s)
    for(let i=Math.floor(x/s)*s;i<x+w;i+=s)c.drawImage(plate,i,j);
}

// Walk the true perimeter of a circle or capsule in its own ground plane.
// Pressure marks are baked once per telegraph, leaving a continuous contact
// line over the rough margin. Do not warp the footprint to match the bristles.
const edges=new WeakMap();
export function vermilion(c,owner,r,length=0){
  let rim=edges.get(owner);
  if(!rim){
    const bleed=new Path2D(),flecks=new Path2D(),rng=alea('seal',r,length);
    const perimeter=TAU*r+2*length;
    const point=(s,offset)=>{
      s%=perimeter;
      if(s<length)return [s,-r-offset];
      s-=length;
      if(s<PI*r)return [length+cos(s/r-PI/2)*(r+offset),sin(s/r-PI/2)*(r+offset)];
      s-=PI*r;
      if(s<length)return [length-s,r+offset];
      const a=(s-length)/r+PI/2;
      return [cos(a)*(r+offset),sin(a)*(r+offset)];
    };
    // An uneven deposit mostly inside the line and an occasional split nib.
    for(let s=0;s<perimeter;s+=17+rng()*22){
      const w=18+rng()*42;
      bleed.moveTo(...point(s,1));
      for(let j=1;j<12;j++)bleed.lineTo(...point(s+j*w/12,-(3+rng()*9)*sin(j*PI/12)));
      for(let j=12;j>=0;j--)bleed.lineTo(...point(s+j*w/12,1+rng()*3));
      bleed.closePath();
      for(let j=0;j<5;j++){
        const a=s+rng()*w,d=rng()<.35?2+rng()*3:-4-rng()*9;
        flecks.moveTo(...point(a,d));flecks.lineTo(...point(a+2,d+1+rng()*1.6));
        flecks.lineTo(...point(a+3+rng()*16,d-.5));flecks.closePath();
      }
    }
    edges.set(owner,rim={bleed,flecks});
  }
  c.fillStyle='#cf2b0d48';c.fill(rim.bleed);
  c.fillStyle='#9e1a0da8';c.fill(rim.flecks);
}
