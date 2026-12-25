import {TAU,PI,DEPTH,cos,sin,ease,clamp,hypot} from './math.js';
import {spear,line,poly} from './paint.js';
import {skillFor,skillState,skillPhase} from './skills.js';

// Directional strokes live on the ground. The actual weapon ribbons are
// drawn separately, from the same sub-step samples as contact.
export function skillFloor(c,g){
  const p=g.p,a=p.action,k=a?.cut;
  if(!k?.slot)return;
  const u=clamp(a.t/a.dur),weak=g.fx.reduced,heavy=p.weapon.twoHanded;
  const tint=heavy?'#f4b142':p.weapon.dual?'#9abfff':'#62e6de';
  const prep=ease(u,0,.1)*ease(u,k.active[0]+.11,k.active[0]-.025);
  if(prep){
    c.save();c.translate(p.x,p.y*DEPTH);c.scale(1,DEPTH);c.rotate(a.dir);
    const r=30+21*prep;
    c.globalAlpha=prep*(weak?.36:.76);c.lineWidth=1.6;
    for(const angle of [0,PI]){
      c.beginPath();c.arc(0,0,r,angle-.83,angle+.64);
      c.strokeStyle='#153b3c';c.stroke();
      c.beginPath();c.arc(0,0,r+3,angle-.51,angle+.55);c.strokeStyle=tint;c.stroke();
    }
    if(k.slot==='q')spear(c,38,0,102,0,3.4,'#fffbda');
    c.restore();
  }
  if(k.slot==='q'&&!weak){
    const dx=p.x-a.rootX,dy=p.y-a.rootY,d=hypot(dx,dy);
    if(d>8){
      c.save();c.translate(a.rootX,a.rootY*DEPTH);c.scale(1,DEPTH);c.rotate(Math.atan2(dy,dx));
      c.globalAlpha=ease(u,.12,.35)*ease(u,.92,.51);
      for(const side of [-1,1]){
        const y=side*(p.weapon.dual?21:14);
        spear(c,d+17,y,0,y*1.38,heavy?4.4:2.7,p.weapon.color+'ab');
        spear(c,d+11,y-side*2,-7,y*1.43,1.5,'#fffce2');
        if(p.weapon.dual)spear(c,d-7,-y,d*.23,y,2.14,tint);
      }
      c.restore();
    }
  }
  if(a.groundMark){
    // A small fixed point at the actual blade contact. The wide ring below
    // is still drawn from the collision wave, never from the moving wrist.
    const {x,y,at}=a.groundMark,age=u-at;
    c.save();c.translate(x,y*DEPTH);c.scale(1,DEPTH);c.rotate(a.dir);
    c.globalAlpha=ease(age,.26,.075)*(weak?.64:.94);
    const radius=weak?11:7+14*ease(age,0,.145);
    for(const side of [-1,1]){
      line(c,[[0,0],[-radius*.55,side*4],[-radius,side*radius*.64]],'#502d20',4);
      line(c,[[0,0],[-radius*.55,side*4],[-radius,side*radius*.64]],'#fff0af',1.7);
    }
    c.restore();
  }
  if(a.shock){
    const {x,y,r}=a.shock;
    c.save();c.translate(x,y*DEPTH);c.scale(1,DEPTH);
    c.globalAlpha=ease(u,1,.84)*(weak?.57:1);
    for(let j=0;j<(weak?5:11);j++){
      const angle=j*2.39996+a.dir,v=r*(.63+.25*cos(7.19*j));
      c.save();c.rotate(angle);
      const pts=[[13,0],[v*.35,-6],[v*.45,4],[v*.64,-6],[v,0]];
      if(v>20){line(c,pts,'#512e20c2',4);line(c,pts,'#ffe799',1.35)}
      c.beginPath();c.arc(0,0,r,.09,.59);c.lineWidth=4.6;c.strokeStyle='#713515c2';c.stroke();
      c.beginPath();c.arc(0,0,r+1,.14,.56);c.lineWidth=2.1;c.strokeStyle='#ffed9f';c.stroke();
      if(!weak)spear(c,r-8,6,r+5+12*sin(j*13),7,2.2,'#fff3d3');
      c.restore();
    }
    c.restore();
  }
}

const ivory='#fff7d9';
function sigil(c,art,key,accent){
  c.save();c.strokeStyle=accent;c.lineWidth=1.6;c.lineCap='round';
  if(key==='e'){
    const count=art==='flow'?1:2;
    for(let i=0;i<count;i++){
      c.beginPath();
      if(art==='weight')c.ellipse(0,1,11-i*4,6-i*2,0,0,TAU);
      else c.arc(i?2:-1,0,10-i*3,.27+i*PI,5.52+i*PI);
      c.stroke();
    }
    if(art==='weight')spear(c,0,3,0,-13,2.8,ivory);
    else spear(c,6,-8,0,6,2.6,ivory);
  }else{
    if(art==='weight'){
      poly(c,[[-10,8],[-5,-4],[0,3],[5,-7],[11,8],[3,4],[-4,8]],accent);
      spear(c,2,5,-3,-13,3,ivory);
    }else{
      spear(c,11,-9,-11,8,2.7,ivory);
      if(art==='speed')spear(c,-9,-10,9,9,2.2,accent);
      else {spear(c,4,-8,-12,3,1.2,accent);spear(c,10,-3,-7,9,1.3,accent)}
    }
  }
  c.restore();
}
// The keycap stays in the same place across all four combat scenes.
// No screen flash, floating text or motion is needed to read the receipt.
const labels={ready:'可用',queued:'待出招',casting:'出招中',cooling:'冷却',blocked:'冷却中',expired:'未接续',cancelled:'已取消'};
const frame=[[-61,-21],[-53,-25],[53,-24],[61,-18],[59,22],[37,24],[-60,23]];
const slots=[['q',-191],['e',-62]];
export function skillDeck(c,g){
  const p=g.p;
  if(p.down||g.run.choices||g.status&&g.status!=='fighting')return;
  const w=c.canvas.width,h=c.canvas.height;
  const scale=Math.min(w/1040,h/680,2),unit=Math.min(scale,Math.max(.92,h/865));
  const bottom=g.practice?Math.max(145*unit,h*.192):g.ring?h*.13:h*.071;
  c.save();c.resetTransform();c.translate(w-22*unit,h-bottom);c.scale(unit,unit);
  c.textAlign='center';c.textBaseline='middle';
  for(const [key,x] of slots){
    const state=skillState(p,key,g.time),left=p.cooldown[key];
    const active=state==='casting',queued=state==='queued',denied=state==='blocked'||state==='expired'||state==='cancelled';
    const weapon=queued&&p.swap?p.swap:p.weapon,data=skillFor(weapon,key);
    const accent=weapon.twoHanded?'#ffcb72':weapon.dual?'#b5dcff':'#92eee1';
    const ink=denied?'#ffb19a':queued?'#ffe7a2':active?'#ffe1a6':left?'#d6d1be':accent;
    const recoil=g.fx.reduced||!active?0:ease(p.action.t,.2,0)*2;
    c.save();c.translate(x,recoil);
    poly(c,frame,denied?'#53241ff5':queued?'#69400ef5':active?'#712e1ef2':left?'#182524ed':'#102d2bf2');
    c.strokeStyle=denied?'#ff9e80':queued?'#ffdf86':active?'#ffd185':left?'#a59d83':'#dbbb7d';
    c.lineWidth=queued||denied?2:1;c.stroke();
    c.save();c.translate(-38,0);
    if(queued){
      // Two chevrons are distinct even with no colour or animation.
      for(const i of [-9,1])line(c,[[i,-8],[i+8,0],[i,8]],ink,2.8);
    }else if(!left||active)sigil(c,weapon.art,key,accent);
    else{
      c.beginPath();c.arc(0,0,16,-PI/2,-PI/2+TAU*(1-left/p.recharge[key]));
      c.strokeStyle=denied?ink:accent;c.lineWidth=1.8;c.stroke();
      c.font='bold 15px Georgia,serif';c.fillStyle=ivory;
      c.fillText((Math.ceil(left*10)/10).toFixed(1),0,0,28);
    }
    c.restore();
    c.fillStyle=state==='cooling'?'#dedccb':ivory;
    c.font='19px KaiTi,STKaiti,serif';c.fillText(data.name,5,-7,42);
    c.fillStyle=ink;c.font='12px "Microsoft YaHei",sans-serif';
    const phase=active&&(data.shock||data.twin)?skillPhase(p.action):labels[state];
    c.fillText(phase,5,11,45);
    c.fillStyle=queued||denied?ink:active?'#fff2cb':'#dbc59a';c.fillRect(32,-11,20,22);
    c.fillStyle='#262d24';c.font='bold 15px Georgia,serif';c.fillText(key.toUpperCase(),42,.5);
    c.restore();
  }
  c.restore();
}
