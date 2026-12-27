import url from '../../art/portable/cast.png';
import cast from '../../art/portable/manifest.json' with {type:'json'};
import {paperFoot,rhythm} from '../locomotion.js';
import style from '../../art/portable/style.json' with {type:'json'};
let plate;
export async function loadResidents(){
  const image=new Image();image.src=url;await image.decode();
  if(image.width!==cast.size[0]||image.height!==cast.size[1])throw Error('角色图集尺寸不符');
  plate=image;
}
export function residentSample(c,n,x,y,flip,time){
  if(!plate||!['post.merchant','reed.seeker'].includes(n.s.id))return false;
  inkResident(c,plate,cast,n,x,y,flip,time);return true;
}
// Local 100-unit figure, root at ground. Keep the original foot contacts.
export function inkLegs(c,view,travel){
  const forward=view==='left'?-1:1,front=view==='front';
  for(const side of [-1,1]){
    const f=travel?paperFoot(travel,side,1,100,9):{x:side*(front?9:7),y:0};
    const k=front?0:forward*(3+Math.abs(f.y)*.26);
    const x=side*4,y=-48,ankle=f.y-3.5;
    c.lineJoin=c.lineCap='round';c.strokeStyle=side<0?style.palette.far:style.palette.ink;
    c.beginPath();c.moveTo(x,y);c.lineTo((f.x+x)*.5+k,ankle*.5-25);c.lineTo(f.x,ankle);
    c.lineWidth=side<0?4.25:4.65;c.stroke();
    c.beginPath();c.moveTo(f.x,ankle);c.lineTo(f.x+(front?side*3:forward*5),f.y-2);c.lineWidth=4;c.stroke();
  }
}
export function inkResident(c,image,manifest,n,x,y,flip,time){
  const view=n.moving||Math.abs(Math.cos(n.a))>.38?(flip?'right':'left'):'front';
  const f=manifest.frames[n.actor+'-'+view];
  const travel=n.travelPose,s=style.roles[n.actor].scale*74/100;
  const {sink,swing}=travel?rhythm(travel):{swing:0,sink:0};
  c.save();c.translate(x,y);c.scale(s,s);inkLegs(c,view,travel);
  c.translate(0,100*sink);c.rotate(.012*Math.sin(time*2.21)+.024*swing);
  c.drawImage(image,...f.rect,-f.pivot[0]/manifest.density,-f.pivot[1]/manifest.density,f.rect[2]/manifest.density,f.rect[3]/manifest.density);
  c.restore();
}
