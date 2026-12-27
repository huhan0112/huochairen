import url from '../../art/portable/cast.png';
import cast from '../../art/portable/manifest.json' with {type:'json'};
import poses from '../../art/portable/residents.json' with {type:'json'};
import {paperFoot,rhythm} from '../locomotion.js';
import style from '../../art/portable/style.json' with {type:'json'};
import {decode} from '../asset-loader.js';
let plate;
export async function loadResidents(){
  const image=await decode(url);
  if(image.width!==cast.size[0]||image.height!==cast.size[1])throw Error('角色图集尺寸不符');
  plate=image;
}
function upper(c,image,manifest,key){
  const {rect,pivot}=manifest.frames[key],d=manifest.density;
  c.drawImage(image,...rect,-pivot[0]/d,-pivot[1]/d,rect[2]/d,rect[3]/d);
}
function lean(c,angle,sink){
  c.translate(poses.hip[0],poses.hip[1]+100*sink);c.rotate(angle);c.translate(-poses.hip[0],-poses.hip[1]);
}
export function drawResident(c,n,x,y,flip,time,gesture){
  const type=style.residents[n.actor];
  if(!plate||!type)return false;
  const view=n.moving||Math.abs(Math.cos(n.a))>.38?(flip?'right':'left'):'front';
  const travel=n.travelPose,s=style.roles[type.tier].scale*poses.height/100;
  const {sink,swing}=travel?rhythm(travel):{swing:0,sink:0};
  const bow=poses.events[gesture]??(gesture.endsWith('-interact')?poses.events.interact:0);
  c.save();c.translate(x,y);c.scale(s,s);inkLegs(c,view,travel);
  lean(c,.012*Math.sin(time*2.21)+.024*swing+(flip?bow:-bow),sink);
  upper(c,plate,cast,n.actor+'-'+view);c.restore();return true;
}
export function drawRetainer(c,e,v,x,y,h,time){
  if(!plate||e.boss||!poses.guards.includes(e.actor))return false;
  inkGuard(c,plate,cast,e,v,x,y,h,time);return true;
}
function sample(phase,t){
  const keys=poses.poses[phase];
  for(let j=1;j<keys.length;j++){
    const a=keys[j-1],b=keys[j];if(t>b[0])continue;
    const u=(t-a[0])/(b[0]-a[0]),k=u*u*(3-2*u);
    return a.map((v,i)=>v+(b[i]-v)*k);
  }
  return keys[keys.length-1];
}
// guardVisual owns phase and facing. Neither a target nor an attack distance
// enters the painter. The blade is the physical object attached to the hand.
export function inkGuard(c,image,manifest,e,v,x,y,h,time){
  const {phase,flip}=v,view=flip?'right':'left',d=flip?1:-1,P=style.palette;
  const travel=phase==='idle'||phase==='chase'?e.travelPose:null;
  const {sink,swing}=travel?rhythm(travel):{sink:0,swing:0};
  const [,tilt,ex,ey,hx,hy,angle]=sample(phase,v.fxPhase);
  c.save();c.translate(x,y);c.scale(h/100,h/100);
  if(phase==='down'){c.translate(0,-8);c.rotate(d*1.43)}
  inkLegs(c,view,travel);
  lean(c,d*(tilt+.025*swing+(phase==='idle'?.012*Math.sin(time*2.21+e.id):0)),sink);
  upper(c,image,manifest,'guard-'+e.actor+'-'+view);
  c.beginPath();c.moveTo(flip?-6:7,-66);c.lineTo(d*ex,ey);c.lineTo(d*hx,hy);
  c.strokeStyle=P.ink;c.lineWidth=poses.arm;c.stroke();
  c.translate(d*hx,hy);c.rotate(d*angle);
  c.beginPath();c.moveTo(-6*d,0);c.lineTo(5*d,0);c.moveTo(3*d,-5);c.lineTo(3*d,5);c.lineWidth=3;c.stroke();
  c.translate(4*d,0);c.beginPath();for(const pt of poses.blade[view])c.lineTo(...pt);
  c.closePath();c.fillStyle=P.paper;c.fill();c.lineWidth=1.8;c.stroke();
  c.restore();
}
// Local 100-unit figure, root at ground. Keep the original foot contacts.
export function inkLegs(c,view,travel){
  const forward=view==='left'?-1:1,front=view==='front';
  for(const side of [-1,1]){
    const f=travel?paperFoot(travel,side,1,100,9):{x:side*(front?9:7),y:0};
    const k=front?0:forward*(3+Math.abs(f.y)*.26);
    const x=side*4,y=poses.hip[1],ankle=f.y-3.5;
    c.lineJoin=c.lineCap='round';c.strokeStyle=side<0?style.palette.far:style.palette.ink;
    c.beginPath();c.moveTo(x,y);c.lineTo((f.x+x)*.5+k,ankle*.5-25);c.lineTo(f.x,ankle);
    c.lineWidth=poses.leg[side<0?0:1];c.stroke();
    c.beginPath();c.moveTo(f.x,ankle);c.lineTo(f.x+(front?side*3:forward*5),f.y-2);c.lineWidth=poses.shoe;c.stroke();
  }
}
