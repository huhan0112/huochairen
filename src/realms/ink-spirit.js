import style from '../../art/portable/style.json' with {type:'json'};
import shapes from '../../art/portable/guard-shapes.json' with {type:'json'};
const P=style.palette;
const {PI,cos,sin,abs}=Math;
const line=(c,a,b,w=1,col=P.ink)=>{c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.lineWidth=w;c.strokeStyle=col;c.stroke()};
const poly=(c,pts,fill,stroke=P.ink,w=.8)=>{c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}};
const ellipse=(c,x,y,rx,ry,fill,stroke=P.ink,w=.8,rot=0)=>{c.beginPath();c.ellipse(x,y,rx,ry,rot,0,PI*2);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}};
const ring=(c,x,y,rx,ry,stroke=P.ink,w=.8,rot=0)=>{c.beginPath();c.ellipse(x,y,rx,ry,rot,0,PI*2);c.strokeStyle=stroke;c.lineWidth=w;c.stroke()};

// Non-human spirits share the same dry-ink edge, paper face and restrained red danger mark.
// Their identities remain silhouette-based and never become human soldiers.
export function drawInkSpirit(c,e,{size=52,flash=0,fade=0}={}){
  const kind=e.kind??0, elite=!!e.elite, wind=e.state==='wind'||e.state==='rush';
  const s=size/52, phase=e.anim??0, facing=cos(e.a??0)>=0?1:-1;
  c.save();c.scale(s,s);c.lineCap='round';c.lineJoin='round';
  const outline=elite?1.05:.82, inside=.42;
  if(kind===0){
    ellipse(c,0,-16,18,14,P.paper,P.ink,outline);
    poly(c,[[-14,-20],[0,-28],[14,-20],[10,-11],[-10,-11]],P.dark,P.ink,.7);
    line(c,[-8,-16],[8,-16],inside,P.jade);
    line(c,[facing*4,-13],[facing*12,-6],1.35,P.red);
    line(c,[facing*12,-6],[facing*21,-1],1.1,P.ink);
    line(c,[facing*13,-7],[facing*17,-11],.55,P.cloth);
  }else if(kind===1){
    ellipse(c,0,-17,15,12,P.dark,P.ink,outline);
    ellipse(c,0,-18,8,6,P.paper,P.ink,.62);
    line(c,[-5,-18],[5,-18],inside,P.jade);
    for(const side of [-1,1]){
      const x=side*10;
      c.beginPath();c.moveTo(x,-11);c.bezierCurveTo(side*24,-4,side*27,13,side*13,19);c.bezierCurveTo(side*4,23,side*4,12,side*15,8);c.strokeStyle=side===facing?P.red:P.cloth;c.lineWidth=2.1;c.stroke();
    }
  }else if(kind===2){
    ellipse(c,0,-20,27,22,P.dark,P.ink,elite?1.18:1);
    for(let i=-2;i<=2;i++){
      const x=i*10, y=-20+sin(phase*1.4+i)*2;
      ellipse(c,x,y-16+abs(i)*2,8,13,P.far,P.ink,.58);
    }
    ellipse(c,0,-21,15,12,P.paper,P.ink,.78);
    poly(c,[[-11,-26],[0,-34],[11,-26],[7,-14],[-7,-14]],P.dark,P.ink,.62);
    line(c,[-7,-20],[7,-20],inside,P.jade);
    line(c,[-7,-15],[7,-15],.72,P.red);
  }else if(kind===3){
    const lean=sin(phase*.9)*2;
    poly(c,[[-9,-36+lean],[9,-36+lean],[12,-11],[-12,-11]],P.paper,P.ink,outline);
    poly(c,[[-9,-37+lean],[0,-48+lean],[9,-37+lean]],P.dark,P.ink,.7);
    line(c,[-5,-29],[5,-29],inside,P.jade);
    const hand=[facing*10,-20],tip=[facing*31,-15];
    line(c,[-4,-22],hand,1.0,P.ink);line(c,hand,tip,1.15,P.ink);line(c,[facing*17,-30],[facing*17,0],.58,P.cloth);
    c.beginPath();c.arc(hand[0],hand[1],16,facing>0?-1.1:2.05,facing>0?2.05:5.18);c.strokeStyle=P.ink;c.lineWidth=.8;c.stroke();
    line(c,[facing*18,-30],[facing*18,-9],.5,P.jade);
  }else{
    ellipse(c,0,-19,22,24,P.dark,P.ink,elite?1.1:1);
    ring(c,0,-19,15,18,P.paper,.72);
    poly(c,[[-6,-34],[6,-34],[12,-19],[6,-4],[-6,-4],[-12,-19]],P.far,P.ink,.7);
    line(c,[-8,-19],[8,-19],inside,P.jade);
    line(c,[-9,-11],[9,-27],.72,P.red);
    line(c,[facing*17,-25],[facing*31,-9],1.1,P.ink);
    line(c,[facing*31,-9],[facing*24,-6],.8,P.cloth);
  }
  if(wind){
    ring(c,0,-18,elite?34:27,elite?30:24,P.red,.75);
    line(c,[-10,2],[10,2],.72,P.silk);
  }
  if(flash>.02){c.globalAlpha=Math.min(1,flash/.08);ellipse(c,0,-18,34,30,P.paper,null,0)}
  if(fade>0){c.globalAlpha=Math.max(0,1-fade*.55)}
  c.restore();
}

// Each joint has a local pivot and three angular offsets. Cache geometry only.
const paths=new Map();
export function drawInkBeast(c,spec,{front,side,load,strike,step,breath,hurt}){
  const parts=shapes[spec.species][front?'front':'side'];
  const fills={main:P[spec.coat],wash:P[spec.secondaryInk]+'ac'};
  c.save();c.scale(front?1:side,1);c.lineJoin=c.lineCap='round';
  for(const [joint,x,y,wind,hit,stride,layers] of parts){
    const planted=['legs','hind','fore'].includes(joint);
    const lift=planted?0:breath+load*5-strike*2;
    c.save();c.translate(x,y+lift);
    c.rotate((wind*load+hit*strike+step*stride-(planted?0:hurt*9))*PI/180);
    c.translate(-x,-y);
    for(const [tone,d,w=1.1] of layers){
      if(!paths.has(d))paths.set(d,new Path2D(d));
      const path=paths.get(d);
      c.fillStyle=fills[tone]??P[tone];c.fill(path);
      if(w){c.lineWidth=w;c.strokeStyle=P.ink;c.stroke(path)}
    }
    c.restore();
  }
  c.restore();
}
