import {cos,sin,clamp,ease,DEPTH,TAU,PI,max} from './math.js';
import {glow,oval,line,spear,gleam} from './paint.js';
import {compression} from './feedback.js';
import {canBlock} from './encounter.js';

// Each frame has a mask anchor rather than a uniform centre. A loose bow or
// club can move more than a body width while the mask stays on the same pin.
const frame=[
  [[80,128,445,394,286,323],[663,55,552,479,798,369],null,
    [57,644,494,565,332,867],[694,718,508,484,919,839]],
  [[96,61,457,498,260,304],[590,45,622,482,721,379],null,
    [40,649,498,537,272,797],[598,674,632,507,799,801]]
];
const size=[[3.30,3.53,0,3.92,3.62],[3.46,3.59,0,3.72,3.98]];
function bar(c,e,top,guard){
  const s=clamp(1/c.getTransform().a,.9,1.48),w=(e.elite?63:42)*s;
  const y=top-7*s;
  c.fillStyle='#231d18d9';c.fillRect(-w/2-1,y-1,w+2,5*s);
  c.fillStyle=guard?'#f5c470':'#dd6040';c.fillRect(-w/2,y,w*e.hp/e.maxHp,3*s);
  c.fillStyle='#fff1cc';c.fillRect(-w/2,y,w*e.hp/e.maxHp,.94*s);
}
export function maskSpirit(c,e,g,art){
  const k=e.kind;
  const t=g.time,wind=e.state==='wind',rush=e.state==='rush',u=wind?clamp(1-e.timer/(e.move?.wind||e.windup)):0;
  const acc=g.fx.reduced?0:1,guard=canBlock(e),arrow=k===3;
  const alt=k===4?!guard:arrow?!wind:wind;
  const [x,y,w,h,cx,cy]=frame[+alt][k],s=e.r*size[+alt][k]/max(w,h);
  const facing=cos(e.a)>0?-1:1,hit=compression(e,t,g.fx.reduced),dead=e.dead;
  const life=dead?clamp(e.fall/e.deathTime):1,spawn=e.state==='born'?ease(e.timer,.32,.035):1;
  const energy=sin(e.anim*1.23+e.phase);
  const yAnchor=-e.r*(k===4?1.82:arrow?1.97:1.28)-4;
  const lift=sin(PI*u)*9*(k===1?-1:1)+energy*2.3;
  const ready=wind?u:0,drive=rush?1:0,lean=(.14*drive-.135*ready)*acc;
  c.save();c.translate(e.x,e.y*DEPTH);
  c.globalAlpha=spawn*life*(e.withdraw?ease(e.withdraw,1.22,.21):1);
  glow(c,0,-1,e.r*1.75,'#1c2626',.64,.33);
  oval(c,1,-2,e.r*.91,e.r*.27,'#1825254c');
  if(!dead&&e.hp<e.maxHp&&!e.withdraw)bar(c,e,yAnchor-(cy-y)*s-8,guard);
  c.translate(cos(e.a)*(-4*ready+drive*5)+cos(e.hitA)*hit*e.r*.51,
              yAnchor-lift*acc+(1-life)*21-9*(1-spawn));
  if(wind)glow(c,0,-4,e.r*2.3,'#ad2921',.15+.53*u);
  c.save();c.scale(facing,1);
  c.rotate(-lean+energy*.025*acc+(1-life)*e.side*.84);
  c.scale(s*(1+.19*hit),s*(1-hit*.48));
  const atlas=alt?art.readySpirits:art.spirits;
  c.drawImage(atlas,x,y,w,h,x-cx,y-cy,w,h);
  c.restore();
  if(wind&&u>.48){
    const v=ease(u,.48,.91);
    glow(c,0,-1,23,'#fe5430',v*.72);
    gleam(c,facing*-4,0,9*v,.66,'#fff3a5');
  }
  if(guard){
    // The shield only protects the illuminated front 110 degrees.
    c.save();c.translate(0,-yAnchor-3);c.scale(1,DEPTH);c.rotate(e.a);
    c.lineCap='round';
    c.beginPath();c.arc(0,0,e.r+7,-.959931,.959931);
    c.strokeStyle='#4a2d1c';c.lineWidth=5;c.stroke();c.strokeStyle='#ffcf6e';c.lineWidth=2.4;c.stroke();c.restore();
  }
  if(e.flash>.02){glow(c,0,0,32,'#fff7bc',e.flash*5);gleam(c,0,-2,15,.41,'#ffebc5')}
  if(k===4&&t-e.blockAt<.24){
    const x=cos(e.a)*e.r,y=sin(e.a)*e.r*DEPTH;
    glow(c,x,y,42,'#ffec91',.7);gleam(c,x,y,20,.68,'#fff9d2');
  }
  c.restore();
}
export function arrowTell(c,e,g,front){
  const m=e.move,u=clamp(1-e.timer/m.wind),r=m.radius;
  c.save();c.translate(m.x,m.y*DEPTH);c.scale(1,DEPTH);c.rotate(m.a);
  if(e.state==='wind'){
    if(front){
      c.setLineDash([14,7]);c.lineDashOffset=g.fx.reduced?0:-u*46;
      line(c,[[0,0],[m.length,0]],'#fff7de',5.7);
      line(c,[[0,0],[m.length,0]],'#972b1c',3);c.setLineDash([]);
      for(const y of [-r,r]){
        line(c,[[0,y],[u*m.length,y]],'#af331d',1.65);
        line(c,[[m.length-14,y],[m.length,0]],'#923119',2);
      }
    }else{
      c.fillStyle='#ba2c2138';c.fillRect(0,-r,m.length,r*2);
    }
  }else if(front){
    const x=m.tip||0;c.translate(x,0);c.lineCap='round';
    spear(c,0,0,-75,0,7.5,'#f4dd984d');line(c,[[-34,0],[0,0]],'#291919',4.3);
    line(c,[[-29,0],[0,0]],'#ffdf9a',1.8);
    for(const j of [-1,1])line(c,[[-23,0],[-35,j*6]],'#1d6c67',3.4);
    spear(c,2,0,-13,0,7,'#ac2b21');gleam(c,1,0,5,.56,'#fffeef');
  }
  c.restore();
}
