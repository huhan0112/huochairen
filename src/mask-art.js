import style from '../art/portable/style.json' with {type:'json'};
const P=style.palette;
import {drawInkSpirit} from './realms/ink-spirit.js';
import {cos,sin,clamp,ease,DEPTH,PI,max} from './math.js';
import {glow,oval,line,spear,gleam} from './paint.js';
import {compression} from './feedback.js';
import {canBlock} from './encounter.js';
import {resisting} from './field-balance.js';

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
  c.fillStyle=P.ink+'d9';c.fillRect(-w/2-1,y-1,w+2,5*s);
  c.fillStyle=guard?P.cloth:P.red;c.fillRect(-w/2,y,w*e.hp/e.maxHp,3*s);
  c.fillStyle=P.paper;c.fillRect(-w/2,y,w*e.hp/e.maxHp,.94*s);
}
export function maskSpirit(c,e,g,art){
  const k=e.kind;
  const t=g.time,wind=e.state==='wind',rush=e.state==='rush',u=wind?clamp(1-e.timer/(e.move?.wind||e.windup)):0;
  const acc=g.fx.reduced?0:1,guard=canBlock(e),arrow=k===3;
  const braced=resisting(e,t)&&e.state==='chase',answer=wind&&e.move?.counter;
  const alt=k===4?!guard:arrow?!wind:wind||braced;
  const [x,y,w,h,cx,cy]=frame[+alt][k],s=e.r*size[+alt][k]/max(w,h);
  const facing=cos(e.a)>0?-1:1,hit=compression(e,t,g.fx.reduced),dead=e.dead;
  const life=dead?clamp(e.fall/e.deathTime):1,spawn=e.state==='born'?ease(e.timer,.32,.035):1;
  const energy=sin(e.anim*1.23+e.phase);
  const yAnchor=-e.r*(k===4?1.82:arrow?1.97:1.28)-4;
  const probe=e.feintUntil>t?sin(PI*clamp((e.feintUntil-t)/.19)):0;
  const set=!wind&&!rush&&!dead&&e.pressureHits===2?ease(t-e.setFeetAt,.43,.04):0;
  const retreat=arrow&&e.retreatUntil>t&&!wind;
  const lift=sin(PI*u)*9*(k===1?-1:1)+energy*(braced?.62:2.3)-set*4-probe*3;
  const ready=wind?u:braced?.36:0,drive=rush?1:0;
  const lean=(.14*drive-.135*ready+.09*set+.14*probe+(retreat?-.17:0)+(e.coverPoint&&guard?.08:0))*acc;
  c.save();c.translate(e.x,e.y*DEPTH);
  c.globalAlpha=spawn*life*(e.withdraw?ease(e.withdraw,1.22,.21):1);
  glow(c,0,-1,e.r*1.75,P.dark,.64,.33);
  oval(c,1,-2,e.r*.91,e.r*.27,P.dark+'4c');
  if(!dead&&e.hp<e.maxHp&&!e.withdraw)bar(c,e,yAnchor-(cy-y)*s-8,guard);
  const load=braced?1:answer?1-ease(u,.48,1):0;
  c.translate(cos(e.a)*(-4*ready+drive*5-4*load+probe*6)+cos(e.hitA)*hit*e.r*.51,
              yAnchor-lift*acc+(1-life)*21-9*(1-spawn)+load*4);
  if(wind)glow(c,0,-4,e.r*2.3,P.fold,.15+.53*u);
  c.save();c.scale(facing,1);
  c.rotate(-lean+energy*.025*acc+(1-life)*e.side*.84);
  c.scale(s*(1+.19*hit),s*(1-hit*.48));
  drawInkSpirit(c,e,{size:Math.max(w,h)*.88,flash:e.flash,fade:1-life});
  c.restore();
  if(wind&&u>.48){
    const v=ease(u,.48,.91);
    glow(c,0,-1,23,P.silk,v*.72);
    gleam(c,facing*-4,0,9*v,.66,P.paper);
  }
  if(guard)gleam(c,-facing*e.r*.46,-3,5,.6,P.cloth);
  if(e.flash>.02){glow(c,0,0,32,P.paper,e.flash*5);gleam(c,0,-2,15,.41,P.paper)}
  if((k===4||k===0)&&t-e.blockAt<.24){
    const x=cos(e.a)*e.r,y=sin(e.a)*e.r*DEPTH;
    glow(c,x,y,42,P.paper,.7);gleam(c,x,y,20,.68,P.paper);
  }
  c.restore();
}
// A released arrow has one short shaft. Never draw its track or endpoint.
export function drawArrow(c,m){
  c.save();c.translate(m.x,m.y*DEPTH);c.scale(1,DEPTH);c.rotate(m.a);
  const x=m.tip||0;c.translate(x,0);c.lineCap='round';
  line(c,[[-34,0],[0,0]],P.ink,4.3);
  line(c,[[-29,0],[0,0]],P.cloth,1.8);
  for(const j of [-1,1])line(c,[[-23,0],[-35,j*6]],P.jade,3.4);
  spear(c,2,0,-13,0,7,P.red);gleam(c,1,0,5,.56,P.paper);
  c.restore();
}
