import {clamp,mix,ease,DEPTH,CAPTION_LIFT} from './math.js';
import {glow,line,poly,spear,sprite} from './paint.js';
import {warnAt} from './threats.js';
import {posture,PARRY,GUARD,GUARD_CD,glanceable} from './riposte.js';

function arc(c,r,a,b,w,col){
  c.beginPath();c.arc(0,0,r,a,b);c.lineWidth=w;c.strokeStyle=col;c.stroke();
}

// Draw last in screen-sized ink, after hit numbers and the portrait wash.
// Timing badges remain independent of the optional damage-number layer.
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
  const notes=reply?[[p.x/s,(p.y*DEPTH-CAPTION_LIFT)/s-13,c.measureText(reply).width/2+7]]:[];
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
    const leaf=g.mark&&e===g.waves?.boss,crack=g.crack&&!g.crack.spent&&e===g.waves?.boss;
    const recent=t-e.guardAt<.46;
    if(!debt&&!broken&&!open&&!recent&&!wind&&!leaf&&!crack)continue;
    c.save();c.translate(e.x,e.y*DEPTH+e.r*.7);c.scale(s,s);
    if(debt&&!broken){
      line(c,[[-16,3],[16,3]],'#1c292bdb',4);
      line(c,[[-16,3],[-16+.32*debt,3]],gold,2);
    }
    let dy=17;
    const x=e.x/s,y=(e.y*DEPTH+e.r*.7)/s;
    const width=broken?44:(m?.counter||m?.follow)?46:m?.kind==='quake'?43:m?.reverse?27:21;
    for(let i=0;i<notes.length;i++){
      const clash=notes.find(([nx,ny,w])=>Math.abs(nx-x)<w+width&&Math.abs(ny-y-dy)<21);
      if(!clash)break;
      dy=clash[1]-y-22;
    }
    c.translate(0,dy);
    if(broken||open||recent||wind&&(e.timer<=warnAt(m)||e.elite||m.kind==='arrow'||m.counter||m.follow))notes.push([x,y+dy,width]);
    if(broken)mark('破势 · 出剑',gold,(e.brokenUntil-t)/1.15);
    else if(leaf)mark('万枫落 · 移步',gold,(t-g.mark.at)/(g.mark.hit-g.mark.at));
    else if(crack)mark('裂地 · 闪避',gold,(t-g.crack.at)/(g.crack.hit-g.crack.at));
    else if(open)mark('追击',jade,e.timer/(e.recoverSpan||1));
    else if(recent&&!wind)mark(e.guardNote,e.guardNote==='绕侧'?jade:gold);
    else if(wind){
      const label=m.counter?'反击 · 可弹':m.follow?'再扑 · 可弹':m.reverse?'回身扫':m.kind==='arrow'?'锁箭':
        m.kind==='quake'?(e.timer<=warnAt(m)?'震地 · 闪避':'震地'):m.kind==='charge'?'横闪':m.kind==='sweep'?'横扫':'';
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
    c.save();c.translate(p.x,p.y*DEPTH-CAPTION_LIFT);c.scale(s,s);c.translate(0,-13);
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
