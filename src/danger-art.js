import {TAU,PI,cos,sin,clamp,min,max,mix,ease,DEPTH} from './math.js';
import {glow,gleam,oval,line,poly,spear,sprite,offscreen} from './paint.js';
import {stampLane,vermilion} from './brush-pigment.js';
import {committed,warnAt,contains} from './threats.js';
import {posture,PARRY,GUARD,GUARD_CD,glanceable} from './riposte.js';

// Like the rest of the terrain, the ink seal is projected once, after rotation.
function contour(c,m,r,x=0,to=m.length){
  c.beginPath();
  if(m.line){
    c.moveTo(x,-r);c.lineTo(to,-r);c.arc(to,0,r,-PI/2,PI/2);
    c.lineTo(x,r);c.arc(x,0,r,PI/2,PI*1.5);
  }else{
    if(m.kind!=='quake')c.moveTo(0,0);
    c.arc(0,0,r,-m.half,m.half);
  }
  c.closePath();
}
// The color wash is fixed in local coordinates. Paint it once on two small
// plates to keep the first GPU gradient compilation off the first dodge.
// Clip the exact moving footprint on every frame, including both lane ends.
let band,disc;
function wash(c,m,r,advance){
  let plate=m.line?band:disc;
  if(!plate){
    plate=offscreen(m.line?4:512,512);
    const b=plate.getContext('2d',{willReadFrequently:true});
    const fill=m.line?b.createLinearGradient(0,0,0,512):b.createRadialGradient(256,256,256*.03,256,256,256);
    fill.addColorStop(0,m.line?'#b32216b8':'#7b19138c');
    fill.addColorStop(.52,'#ee311535');fill.addColorStop(1,'#cd241799');
    b.fillStyle=fill;b.fillRect(0,0,plate.width,plate.height);
    if(m.line)band=plate;else disc=plate;
  }
  c.save();
  contour(c,m,r,advance);c.clip();
  if(m.line)c.globalAlpha*=.74;
  c.drawImage(plate,advance-r,-r,r*2+(m.line?m.length-advance:0),r*2);
  if(m.line){
    c.globalAlpha*=.41;
    stampLane(c,advance-r,-r,r*2+m.length-advance,r*2);
  }
  c.restore();
}
function stroke(c,w,color){c.lineWidth=w;c.strokeStyle=color;c.stroke()}
function split(c,m,r,t){
  const n=m.kind==='quake'?13:8;
  for(let i=0;i<n;i++){
    const a=m.half*((i+.45)*2/n-1)+.059*sin(i*5.2);
    const h=r*ease(t,.011,.83)*(.74+.17*sin(i*4.15+1.74));
    c.save();c.rotate(a);
    const points=[[7,0],[h*.31,-4],[h*.42,6],[h*.62,-6],[h*.68,4],[h,0]];
    line(c,points,'#5b1f1ab6',3.6);
    line(c,points,'#ffae63',1.1);
    spear(c,h*.62,-6,h*.83,-h*.12,1.28,'#671d17');
    c.restore();
  }
}
function arrows(c,m,t){
  const r=m.radius;
  for(let i=0;i<4;i++){
    const u=(t*.66+i*.25)%1,x=m.length*u,f=ease(u,0,.08)*ease(u,1,.87);
    c.save();c.translate(x,0);c.globalAlpha*=f;
    // Two loaded strokes meet at the point; each leaves a broken dry tail.
    c.scale(r,r);
    for(const side of [-1,1]){
      c.save();c.scale(1,side);
      const tip=side>0?-.48:-.36;
      c.beginPath();c.moveTo(.31,0);
      c.quadraticCurveTo(.08,.16,tip,.57);
      c.lineTo(-.23,.38);c.lineTo(tip-.14,.52);
      c.quadraticCurveTo(-.02,.06,.13,-.055);
      c.lineTo(.27,-.04);c.closePath();c.fillStyle='#84180e';c.fill();
      spear(c,.24,0,tip-.07,.56,.042,'#ffdb96');
      spear(c,.1,.011,tip-.14,.4,.018,'#a21e10');
      spear(c,.055,.113,tip-.08,.43,.013,'#fff3d9');
      c.restore();
    }
    c.restore();
  }
}
function arc(c,r,a,b,w,col){
  c.beginPath();c.arc(0,0,r,a,b);stroke(c,w,col);
}
export function tell(c,e,g,front){
  if(!committed(e))return;
  const m=e.move,r=m.radius,wind=e.state==='wind';
  const t=1-clamp(e.timer/(wind?m.wind:m.active));
  const reduced=g.fx.reduced,hot=wind?ease(t,.58,1):1;
  const advance=m.line&&!wind?m.length*t:0;
  c.save();c.translate(m.x,m.y*DEPTH);c.scale(1,DEPTH);c.rotate(m.a);
  c.lineCap=c.lineJoin='round';
  if(!front){
    c.globalAlpha=wind?.68+.32*t:(m.spent?.16:1)*(1-t);
    wash(c,m,r,advance);
    if(wind&&m.kind==='quake')split(c,m,r,t);
    if(wind&&m.kind==='sweep'){
      c.save();c.scale(1,m.side);
      for(let i=0;i<3;i++){
        const u=((reduced?.17:t)+i*.28)%1,h=m.half*(2*u-1),d=r*(.47+i*.18);
        arc(c,d,max(-m.half,h-.7),h,3.7,'#821e16ab');
        arc(c,d,max(-m.half,h-.58),h,1.7,'#ffdc85');
        c.save();c.rotate(h);
        poly(c,[[d-6,-4],[d+6,-4],[d,8]],'#ffe1a7');c.restore();
      }
      c.restore();
    }
    if(wind){
      contour(c,m,m.line?r-3:max(.01,r*t),0,m.line?m.length*t:m.length);
      c.fillStyle='#ff4a1c38';c.fill();
      if(!m.line)arc(c,r*t,-m.half,m.half,1.6,'#ffdca6c7');
    }
    c.restore();return;
  }
  c.globalAlpha=wind?.74+.23*t:(m.spent?.32:1)*(1-t*t);
  if(wind||m.line){
    // Keep the exact hit edge readable over trees and dense crowds. The
    // bright advancing inner stroke reaches the end only on the release tick.
    if(wind&&m.kind==='quake'&&e.timer<=warnAt(m)){
      const u=clamp(1-e.timer/warnAt(m));
      // The second line closes against the actual hit boundary at impact.
      // Keep the true outer radius stationary, including in reduced mode.
      const a=r-9-22*(1-u);
      for(let i=0;i<6;i++){
        const start=TAU*(i+.04)/6,end=TAU*(i+.96)/6;
        arc(c,a,start,end,5.5,'#79361bc2');arc(c,a,start,end,2.7,'#ffeb99');
      }
    }
    if(wind&&m.line&&!reduced)vermilion(c,m,r,m.length);
    contour(c,m,r,advance);
    c.fillStyle=wind?'#d52a0e13':'#f93a1829';c.fill();
    if(m.line){
      stroke(c,4.5,'#86180dc7');stroke(c,2.4,'#ee3416');
    }else{
      stroke(c,6.1,'#5d150fc7');stroke(c,3.95,'#ed3118');stroke(c,1.5,'#ffc87a');
    }
    if(m.line){
      if(wind)arrows(c,m,reduced?0:t);
      const x=wind?m.length*t:advance;
      for(const s of [-1,1]){
        line(c,[[advance,s*(r-6)],[x,s*(r-6)]],'#fff2cb',2);
        if(!reduced)gleam(c,x,s*(r-6),8+hot*7,0,'#ff7a1f');
      }
      if(!wind)spear(c,x,0,max(0,x-168),0,r*.51,'#c6250fa8');
    }else{
      const a=m.half*(2*t-1);
      arc(c,r-6,-m.half,a,2.25,'#fff0bd');
      if(!reduced)gleam(c,(r-6)*cos(a),(r-6)*sin(a),10+hot*13,a+PI/2,'#ff5c1b');
      const n=m.kind==='quake'?12:7;
      for(let i=0;i<n;i++){
        const a=m.half*(2*(i+.5)/n-1);
        c.save();c.rotate(a);
        const notch=[[r-9,-5],[r-20,0],[r-9,5]];
        line(c,notch,'#861b13',4);line(c,notch,'#ffdb98',1.7);
        c.restore();
      }
    }
  }else if(m.kind==='quake'){
    const edge=r*(.61+.39*ease(t,0,.75));
    arc(c,edge,0,TAU,17,'#8e201695');arc(c,edge,0,TAU,7,'#e6491c');
    arc(c,edge+4,0,TAU,2.75,'#fff2bf');
    if(!reduced)split(c,m,r,1);
  }else{
    c.scale(1,m.side);
    // The branch's leading line follows the same swept angle as collision.
    const b=m.branch?m.half*(2*t-1):m.half,a=m.branch?max(-m.half,b-1.7):b-2*m.half*(1-ease(t,.12,.84));
    if(m.branch){
      c.save();c.rotate(b);
      line(c,[[19,0],[r,0]],'#812717',11);line(c,[[24,0],[r,0]],'#ffe699',4);
      if(!reduced)gleam(c,r,0,21,.65,'#ffbd48');c.restore();
    }
    arc(c,r-13,a,b,20,'#591a1ab3');arc(c,r-13,a,b,13,'#d73b19');
    arc(c,r-10,a,b,4,'#ffda86');arc(c,r-5,a,b,2,'#fff4de');
    for(let i=0;i<6&&b-i*.088>a;i++)arc(c,r-30-i*4,a,b-i*.088,2.2,'#b32d1773');
  }
  c.restore();
}

// Re-ink only the locked charge boundary, after the slash, dust and wash.
// Use the attack's original capsule, never the moving actor or a guessed box.
// The dark rim and paper centre read in both bright and shadowed locations.
export function chargeEdges(c,g,ratio){
  if(g.p.down)return;
  let scale;
  for(const e of g.foes){
    const m=e.move;
    if(e.dead||e.withdraw||e.state!=='wind'||m?.kind!=='charge'||!m.line)continue;
    scale??=clamp(ratio/c.getTransform().a,.58,2.5);
    c.save();c.translate(m.x,m.y*DEPTH);c.scale(1,DEPTH);c.rotate(m.a);
    const closing=e.timer<=warnAt(m);
    contour(c,m,m.radius);
    stroke(c,scale*(closing?4.6:3.6),'#56170fda');
    stroke(c,scale*(closing?2.6:1.85),'#f24a23');
    if(closing){
      c.setLineDash([11*scale,6*scale]);
      stroke(c,scale*1.28,'#ffefc1');
    }
    c.restore();
  }
}
// Draw last in screen-sized ink, after hit numbers and the portrait wash.
// The foot marks remain independent of the optional damage-number layer.
export function combatSigns(c,g,ratio){
  const p=g.p,t=g.time;
  if(p.down)return;
  const s=clamp(ratio/c.getTransform().a,.72,3.5);
  const jade='#b2fff0',gold='#ffda88',paper='#fff3d8';
  c.save();c.lineCap='round';c.lineJoin='round';
  c.textAlign='center';c.textBaseline='middle';
  c.font='bold 13px KaiTi, "Microsoft YaHei", serif';
  const ac=p.action,armed=p.counterUntil>t;
  const reply=armed?p.counterName+' · 出剑':ac?.counter?p.counterName:
    p.answer?.until>t?p.answer.label:'';
  // Reserve the hero's caption first. On small screens an archer's lock
  // can otherwise land directly behind the response prompt.
  const notes=reply?[[p.x/s,(p.y*DEPTH-79)/s-13,c.measureText(reply).width/2+7]]:[];
  function mark(label,color,fraction){
    const w=c.measureText(label).width/2+6;
    poly(c,[[-w-2,-7],[w-1,-10],[w+2,8],[-w,10]],'#122b2de6');
    c.fillStyle=color;c.fillText(label,0,0);
    if(fraction!=null)line(c,[[-w,10],[-w+2*w*clamp(fraction),10]],color,1.8);
  }
  for(const e of g.foes){
    if(e.dead||e.withdraw)continue;
    const m=e.move,wind=m&&e.state==='wind',broken=e.brokenUntil>t;
    const debt=posture(e,t);
    const open=e.elite&&e.state==='recover'&&!g.mark&&(!g.crack||g.crack.spent);
    const recent=t-e.guardAt<.46;
    if(!debt&&!broken&&!open&&!recent&&!wind)continue;
    c.save();c.translate(e.x,e.y*DEPTH+e.r*.7);c.scale(s,s);
    if(debt&&!broken){
      line(c,[[-16,3],[16,3]],'#1c292bdb',4);
      line(c,[[-16,3],[-16+.32*debt,3]],gold,2);
    }
    let dy=17;
    const x=e.x/s,y=(e.y*DEPTH+e.r*.7)/s;
    const width=broken?44:m?.kind==='quake'?43:m?.reverse?27:21;
    for(let i=0;i<notes.length;i++){
      const clash=notes.find(([nx,ny,w])=>Math.abs(nx-x)<w+width&&Math.abs(ny-y-dy)<21);
      if(!clash)break;
      dy=clash[1]-y-22;
    }
    c.translate(0,dy);
    if(broken||open||recent||wind&&(e.timer<=warnAt(m)||e.elite||m.kind==='arrow'))notes.push([x,y+dy,width]);
    if(broken)mark('破势 · 出剑',gold,(e.brokenUntil-t)/1.15);
    else if(open)mark('追击',jade,e.timer/(e.recoverSpan||1));
    else if(recent)mark(e.guardNote,e.guardNote==='绕侧'?jade:gold);
    else if(wind){
      const label=m.reverse?'回身扫':m.kind==='arrow'?'锁箭':
        m.kind==='quake'?(e.timer<=warnAt(m)&&contains(m,p.x,p.y)?'震地 · 闪避':'震地'):m.kind==='charge'?'横闪':m.kind==='sweep'?'横扫':'';
      const soon=e.timer<=warnAt(m);
      if(label||soon){
        const action=glanceable(m.kind)?'可弹':'闪';
        mark(label||action,soon?gold:paper,1-e.timer/m.wind);
      }
    }
    c.restore();
  }
  if(p.guardCD>0){
    c.save();c.translate(p.x,p.y*DEPTH);c.scale(1,DEPTH);c.rotate(p.a);
    const guarding=ac?.kind==='guard'&&!ac.used&&ac.t<=GUARD;
    const r=guarding?39:29;
    arc(c,r,-1.1,1.1,5,'#133536bf');
    arc(c,r,-1.1,guarding?1.1:-1.1+2.2*(1-p.guardCD/GUARD_CD),guarding?3.3:2,
      guarding&&ac.t<=PARRY?jade:gold);
    c.restore();
  }
  if(reply){
    c.save();c.translate(p.x,p.y*DEPTH-79);c.scale(s,s);c.translate(0,-13);
    mark(reply,armed||ac?.counter||reply.endsWith('反击')?jade:gold,
      armed?(p.counterUntil-t)/(p.counterName==='极闪'&&p.school===1?1.25:.85):null);
    c.restore();
  }
  c.restore();
}

export function loadHeight(e,wind,rush){
  if(!e.move||e.dead)return 0;
  const m=e.move;
  if(!rush)return (m.kind==='quake'?8:m.kind==='sweep'?-10:-21)*ease(wind,0,.88);
  return m.kind==='quake'?-22*ease(e.timer/m.active,0,.82):m.line?-13:0;
}
// Ink tendrils pull the same claws up for a slam, trail behind a charge or
// open on the striking side for a sweep. The mask remains the contact point.
export function raisedClaws(c,e,art,h,wind){
  const m=e.move,r=e.r,t=e.state==='wind'?ease(wind,.01,.86):1;
  const release=e.state==='rush'?ease(1-e.timer/m.active,0,.6):0;
  const quake=m.kind==='quake',charge=m.kind==='charge';
  for(const side of [-1,1]){
    const active=side===m.side,base=side*r*.63;
    let x=side*r*1.14,y=-r*.75,rotation=-.2;
    if(quake){
      x+=side*r*(.73*t-.57*release);
      y-=r*(2.31*t-2.75*release);
      rotation+=-2.6*t+2.8*release;
    }else if(charge){
      x+=side*r*.41*t-r*m.cos*(.64*t+.35*release);
      y-=r*.32*t;rotation-=1.18*t;
    }else{
      const reach=active?1-release:release;
      x+=side*r*t*(.41+1.1*reach);
      y-=r*t*(.17+.91*reach);
      rotation-=t*(.63+1.01*reach);
    }
    const elbow=[mix(base,x,.59)+r*.37*side,mix(-h*.67,y,.53)+r*.4];
    line(c,[[base,-h*.7],elbow,[x,y]],'#241525',r*.45);
    line(c,[[base,-h*.7],elbow,[x,y]],'#ae4129',r*.093);
    c.save();c.translate(x,y);c.scale(side,1);c.rotate(rotation);
    sprite(c,art.wreath,r*1.43,r*1.28);
    glow(c,0,0,r*.97,'#f55716',.35+.31*t);
    for(let j=-1;j<=1;j++){
      const l=r*(.9-.21*Math.abs(j)),d=r*j*.225;
      c.beginPath();c.moveTo(d-r*.15,-5);
      c.quadraticCurveTo(d-r*.16,l*.67,d-r*.32,l);
      c.quadraticCurveTo(d+r*.2,l*.81,d+r*.104,-3);
      c.fillStyle='#2f1720';c.fill();
      spear(c,d+1,4,d-r*.27,l-1,r*.056,'#ffb054');
    }
    c.restore();
  }
}
