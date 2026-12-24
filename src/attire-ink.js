// Foreground embellishments are built in local garment coordinates. They
// follow the animated upper arm, not a screen-facing character silhouette.
import {line,poly,oval,spear} from './paint.js';
const {sin,cos,hypot,atan2,max,min}=Math;
const copper='#e6b36c',shade='#32231a',sun='#f2ae48',jade='#53644b';
export function mapleLeaf(c,x,y,size,angle=0,colour=sun){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size/12,size/12);
  const points=[[0,-11],[3,-5],[8,-8],[7,-3],[13,-3],[8,2],[11,4],[4,5],[3,11],[0,7],[-3,11],[-4,5],[-11,4],[-8,2],[-13,-3],[-7,-3],[-8,-8],[-3,-5]];
  line(c,[...points,points[0]],shade,2.9);poly(c,points,colour);
  line(c,[[0,-7],[0,7]],'#99501d',1.1);
  for(const sign of [-1,1])line(c,[[0,3],[sign*8,-2]],'#ad5625',.97);
  c.restore();
}
export function mantle(c,style,root,elbow,full,drift=0){
  if(!style)return;
  const dx=elbow[0]-root[0],dy=elbow[1]-root[1],len=hypot(dx,dy);
  if(len<.8)return;
  const unit=full?1:.28;
  c.save();c.translate(...root);c.rotate(atan2(-dx,dy));
  c.scale(full?-unit:unit,min(1.19,max(.48,len/unit/71))*unit);
  c.lineJoin='round';c.lineCap='round';
  if(style===1){
    // Half cape, lining and a reed stitched into the moving outer edge.
    c.beginPath();c.moveTo(-16,0);c.quadraticCurveTo(-3,-16,15,-8);
    c.quadraticCurveTo(23,10,25+drift,50);
    c.lineTo(32+drift,86);c.lineTo(0,67);c.lineTo(-18,73);c.closePath();
    c.fillStyle='#364337';c.fill();c.strokeStyle='#192820';c.lineWidth=3.5;c.stroke();
    c.beginPath();c.moveTo(-14,-3);c.quadraticCurveTo(10,-16,18,-4);
    c.quadraticCurveTo(21,27,31+drift,57);c.quadraticCurveTo(7,56,-22,73);
    c.quadraticCurveTo(-25,23,-14,-3);c.closePath();c.fillStyle=jade;c.fill();c.stroke();
    line(c,[[-16,66],[4,58],[25+drift,54]],'#c3b172',2.2);
    spear(c,-7,2,-16,60,5.3,'#81906c');
    spear(c,5,5,19+drift,54,6,'#404f3b');
    line(c,[[-8,61],[-2,47],[1,40],[2,26]],'#e1ca88',1.9);
    for(const [x,y,d] of [[2,33,1],[1,39,-1],[-3,48,1],[-6,53,-1]])
      spear(c,x,y,x+d*13,y-8,3.35,'#ecd490');
    oval(c,-8,2,8,8,'#322b1e');oval(c,-8,2,6,6,copper);oval(c,-8,2,3.4,3.4,'#665434');
  }else{
    // Overlapping plates are articulated as one pauldron. The straps and
    // studs stop at the elbow even on a two-handed grip.
    for(let i=3;i>=0;i--){
      c.save();c.translate(0,i*14);c.rotate(-.135+i*.044);
      const w=23-i*1.3;
      c.beginPath();c.moveTo(-w,-5);c.quadraticCurveTo(-5,-19,w,-7);
      c.lineTo(w+3,10);c.quadraticCurveTo(2,1,-w+2,16);c.closePath();
      if(full){
        const metal=c.createLinearGradient(-w,-5,w,7);
        for(const [p,col] of [[0,'#332823'],[.28,'#524135'],[.5,'#78604a'],[.7,'#514138'],[1,'#2e2523']])metal.addColorStop(p,col);
        c.fillStyle=metal;
      }else c.fillStyle=i%2?'#443932':'#382e2b';
      c.fill();c.lineWidth=full?2.54:3.6;c.strokeStyle='#221914';c.stroke();
      c.beginPath();c.moveTo(-w+2,-4);c.lineTo(-w+3,13);c.quadraticCurveTo(3,0,w+1,8);
      c.strokeStyle=copper;c.lineWidth=full?1.84:2.6;c.stroke();
      if(full){
        line(c,[[-w+5,8],[-3,2],[w-2,5]],'#ceb18a8c',1.12);
        spear(c,-3,-5,-11,5,3.5,'#a98c6e82');
        oval(c,w-5,-1,2.61,2.48,'#ad793f');oval(c,w-5.3,-1.5,1.2,1.1,'#fbe2a2');
      }
      line(c,[[-w+4,-3],[-3,-7],[w-2,-5]],'#8b6041',1.4);
      oval(c,-w+10,1,3.45,3.3,'#b5793e');oval(c,-w+9.6,.2,1.8,1.67,'#fff1a6');c.restore();
    }
  }
  c.restore();
}
