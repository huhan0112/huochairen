import alea from 'alea';
import {offscreen} from './paint.js';

// A paper tooth for painted sword washes. Painting an extra frame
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
