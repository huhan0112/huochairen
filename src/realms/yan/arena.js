import {clamp,PI} from '../../math.js';
const {sin,cos}=Math;
function stroke(c,points,col,width=1){
  c.beginPath();for(const p of points)c.lineTo(...p);
  c.strokeStyle=col;c.lineWidth=width;c.stroke();
}
function face(c,points,col){
  c.beginPath();for(const p of points)c.lineTo(...p);
  c.closePath();c.fillStyle=col;c.fill();
}
export function stele(c,g,s){
  const m=g.boss?.plan,t=g.time;
  const a=m?.a??0,dx=s.x-g.boss.x,dy=s.y-g.boss.y;
  const lined=m?.kind==='rush'&&dx*cos(a)+dy*sin(a)>0&&Math.abs(dx*sin(a)-dy*cos(a))<54;
  c.save();c.translate(s.x,s.y);
  c.fillStyle='#45321a3a';c.beginPath();c.ellipse(6,1,41,15,-.13,0,2*PI);c.fill();
  if(lined){
    c.beginPath();c.arc(0,0,33+2*sin(t*11),0,2*PI);c.strokeStyle='#8d381f';c.lineWidth=4;c.stroke();
    c.strokeStyle='#ffdf8c';c.lineWidth=2;c.stroke();
  }
  const rim=[[-26,1],[-24,-15],[-19,-21],[-19,-43],[-12,-57],[-6,-60],[5,-60],[16,-53],[17,-41],[22,-29],[21,-17],[27,-8],[28,3],[2,9]];
  face(c,rim,'#344143');stroke(c,[...rim,rim[0]],'#392e25',1.4);
  face(c,[[-25,-1],[-21,-15],[-17,-20],[-17,-43],[-10,-56],[3,-58],[10,-47],[8,-23],[14,-5],[0,5]],'#647273');
  face(c,[[-16,-43],[-10,-56],[1,-56],[-7,-39],[-11,-17],[-16,-13]],'#98a19a');
  face(c,[[-12,-55],[-5,-60],[6,-60],[15,-53],[9,-49],[-2,-51]],'#cdc3a1');
  face(c,[[9,-45],[15,-51],[15,-38],[20,-29],[15,-23],[16,-12],[11,-24]],'#455657');
  stroke(c,[[-25,0],[-20,-15],[-17,-21],[-17,-42],[-11,-55],[-5,-58],[4,-58]],'#eee0b7',1.5);
  for(let j=0;j<14;j++){
    const x=-14+(j*29%31),y=-10-(j*19%34);
    stroke(c,[[x,y],[x+1.2,y-5],[x+(j%3-1)*4,y-8]],j%2?'#f4da9a44':'#131b1d55',.8);
  }
  const mark=[[-5,-12],[-9,-24],[3,-31],[-2,-43],[-9,-35],[-1,-34],[1,-19],[6,-14]];
  stroke(c,mark,'#382e25',3.8);stroke(c,mark,lined?'#ffffee':'#efd18e',1.9);
  for(const side of [-1,1]){
    for(let j=0;j<6;j++){
      const x=side*(19+3*j),y=2+sin(j*17)*4;
      face(c,[[x-5,y],[x-3,y-j-3],[x,y-j-5],[x+4,y-3],[x+5,y+1]],j%2?'#585b4c':'#74766b');
      stroke(c,[[x-4,y-2],[x-2,y-j-4],[x+1,y-j-5]],'#dbc897',.94);
    }
    for(let j=0;j<10;j++){
      const x=side*(22+j%6),h=9+j*1.64;
      c.beginPath();c.moveTo(x,3);
      c.quadraticCurveTo(x-4+side*j,-h*.85,x-9+side*j*1.6+2*sin(t*2+j),-h);
      c.strokeStyle=j%2?'#786340':'#bc8f4d';c.lineWidth=j%3?.88:1.4;c.stroke();
    }
  }
  c.restore();
}
// The gap is measured at the inner tip of each blade, matching hazards().
// Both previews use the same edge of the arena, offset to show their order.
export function windFront(c,v,t,reduced){
  const pending=t<v.at,wait=v.at-t;
  const x=pending?-v.dir*(wait>.62?322:282):v.x;
  c.save();c.translate(x,v.gap);c.scale(v.dir,1);
  const alpha=pending?clamp(1-wait*.47,.36,.9):1;
  for(const side of [-1,1]){
    c.save();c.scale(1,side);
    const span=362-v.gap*side-54;
    c.translate(0,54);c.globalAlpha=alpha;
    const bands=[['#376a6936',24,0],['#2d6467a8',10,1],['#d3f9ed',5,2],['#fffdec',2.3,3]];
    for(const [color,width,offset] of bands){
      c.beginPath();c.moveTo(0,0);
      for(let j=1;j<=22;j++){
        const u=j/22,flutter=reduced?0:sin(u*11-t*7)*2.6;
        c.lineTo(offset+flutter+sin(u*PI)*5,u*span);
      }
      c.strokeStyle=color;c.lineWidth=width;c.lineCap='butt';
      if(pending)c.setLineDash([10,6]);
      c.stroke();
    }
    c.setLineDash([]);
    face(c,[[-1,-1],[-21,26],[-7,17],[2,58],[6,22],[2,10]],'#326562a1');
    face(c,[[0,0],[-11,19],[0,11],[5,27]],'#fffee4');
    for(let j=0;j<8&&!reduced;j++){
      const y=22+(j*53+87*t)%Math.max(30,span-20);
      c.beginPath();c.moveTo(4,y-15);
      c.quadraticCurveTo(-8,y+18,-28-j*4,y+25+sin(j)*18);
      c.strokeStyle=j%2?'#fff9dbcd':'#4169699b';c.lineWidth=1+j%2;c.stroke();
    }
    c.restore();
  }
  c.globalAlpha=alpha;
  for(const y of [-45,45])stroke(c,[[-17,y],[22,y]],'#b18a4d',1.3);
  for(let j=0;j<2;j++){
    const k=-4+j*10;
    stroke(c,[[k-4,-7],[k+2,0],[k-4,7]],'#356562',2.8);
  }
  c.restore();
}
