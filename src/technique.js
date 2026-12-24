import {CUTS,BY_ID,FINISHERS,REPLIES} from './weapons.js';
import {RAD,cos,sin,wrap,abs,hypot} from './math.js';

// These preferences belong to a style, not to a specific sword instance.
// Changes to one profile never rewrite hit windows or move the grip.
const lightFlow=new Set(['cut','return','skim','retreat']);
// Short one-handed strokes can recover their guard earlier. Lunges,
// uppercuts, finishers and both other weapon styles keep their commitment.
export const defencePoint=(weapon,cut)=>(weapon.art==='flow'&&lightFlow.has(cut?.id)) ? .31 : .41;
const styles={
  flow:  {cut:1.22,rise:1.12,return:1.12,skim:.45,fall:.64,wheel:.32},
  weight:{break:2.48,fall:1.98,wheel:1.19,cut:.48,return:.38,skim:-.64,cross:-.35,thrust:-.1},
  speed: {cross:2.09,skim:1.61,thrust:1.73,retreat:.45,rise:.35,break:-1.6,fall:-.79,wheel:-.25}
};
// Favour transitions which can start on the side just vacated by the blade.
const follow={
  cut:['return','rise','cross'],return:['fall','skim','cut'],
  rise:['fall','break','thrust'],fall:['rise','return','retreat'],
  skim:['cross','return','rise'],cross:['wheel','rise','thrust'],
  thrust:['wheel','return','skim'],wheel:['thrust','retreat','cross'],
  break:['skim','return','rise'],retreat:['thrust','cut','skim'],
  dash:['rise','wheel','return'],roll:['return','cross','thrust']
};

function field(p,foes,dir,input){
  const ux=cos(dir),uy=sin(dir);
  let rear=0,close=0,face=0,elite=0,nearest=Infinity;
  for(const e of foes){
    if(e.dead)continue;
    const dx=e.x-p.x,dy=e.y-p.y;
    const range=hypot(dx,dy);
    const d=range-e.r;
    if(d>305)continue;
    const dot=dx*ux+dy*uy;
    if(d<170){
      close++;
      if(dot<-.14*range)rear++;
    }
    if(dot>.70*range){
      nearest=Math.min(nearest,d);
      if(d<184){face++;if(e.elite)elite++}
    }
  }
  return {
    pressing:input.mx*ux+input.my*uy,
    strafe:abs(input.mx*uy-input.my*ux),
    surround:close>=3&&rear>0,
    line:face>2,
    large:elite>0, reach:nearest>134&&nearest<286,
    flip:cos(p.pose.c.face-dir)<-.51
  };
}

export function chooseCut(p,foes,dir,input,now=Infinity){
  // A finishing form is an aimed input, never a teleport or an automatic
  // hit. The same sampled edge must physically reach the broken opponent.
  const styleKey=p.weapon.art;
  const exposed=foes.some(e=>!e.dead&&!e.withdraw&&e.brokenUntil>now&&
    hypot(e.x-p.x,e.y-p.y)-e.r<p.weapon.length+81&&
    cos(Math.atan2(e.y-p.y,e.x-p.x)-dir)>.88);
  if(exposed)return FINISHERS[styleKey];
  if(p.counterUntil>now)return REPLIES[styleKey];
  if(p.special>0)return BY_ID[p.specialKind];
  const f=field(p,foes,dir,input);
  const history=p.formHistory;
  const prev=p.wait>0?history[0]:null;
  // First contact from rest is reliable. Movement and a surrounded start
  // have their own explicit openings; quick taps also remember recent cuts.
  if(!history.length||p.clock-p.lastForm>2.4){
    if(f.pressing<-.53)return BY_ID.retreat;
    if(f.surround)return BY_ID.wheel;
    if(f.strafe>.67)return BY_ID.skim;
    // From a planted stance the first manual or automatic cut shows the
    // blade's identity. Run-ins, retreat, dodges and surrounds take priority.
    if(!input.mx&&!input.my){
      if(p.weapon.art==='weight')return BY_ID.fall;
      if(p.weapon.art==='speed')return BY_ID.cross;
    }
    return BY_ID.cut;
  }
  const style=styles[p.weapon.art]||styles.flow;
  const mood={
    cut:f.line?1.28:0, return:f.line?.94:0, rise:f.large?.74:.12,
    wheel:f.surround?4:f.flip?1.65:-.58,
    fall:f.large?1.24:.14,break:f.large?1.87:-.44,
    thrust:f.reach?2.4:f.pressing>.83?.77:f.surround?-1.48:0,
    skim:f.strafe*1.76+(f.pressing>.3?.47:0),
    cross:f.large?1.13:f.line?.58:.28,
    retreat:f.pressing<-.5?3.45:f.flip?.94:-1.72
  };
  let best=null,score=-Infinity;
  for(const cut of CUTS){
    const id=cut.id,recent=history.indexOf(id);
    if(recent===0||recent===1)continue;
    const opening=cut.keys[0];
    const yaw=abs(wrap(p.pose.c.sword-dir-opening[8]*RAD));
    const pitch=abs(p.pose.c.pitch-opening[9]*RAD);
    const cost=prev?yaw*.41+pitch*.39:0;
    const preference=follow[prev]?.indexOf(id)??-1;
    const continuity=preference<0?0:[1.62,1.29,.92][preference];
    // Vary repetition without consuming the loot, crit or world RNG.
    const accent=sin(p.formIndex*8.673+cut.dur*804.35)*.62;
    let rating=continuity-cost+(style[id]||0)+mood[id]+accent;
    if(recent>=0&&recent<8)rating-=[0,0,3.3,2.21,1.48,.97,.56,.36][recent];
    // Penalise a recent *pair* as well as each individual move. Otherwise
    // a light sword can get trapped in the same short phrase on retreat.
    if(prev){
      for(let j=1;j<history.length-1;j++){
        if(history[j]===id&&history[j+1]===prev){rating-=Math.min(3.1,4.74-j*.25);break}
      }
    }
    if(cut.strong&&prev&&BY_ID[prev].strong)rating-=2.1;
    if(cut.brace&&f.pressing<-.42)rating-=2.4;
    if(cut.turn&&f.pressing<-.62&&!f.surround)rating-=1.65;
    if(cut.thrust&&prev==='dash')rating-=1.6;
    if(rating>score){best=cut;score=rating}
  }
  return best;
}

// The rig and collision sampler must switch wrists on the very same substep,
// inside the unarmed interval. A return cut is a left-handed counter.
export function passAt(cut,t){
  return cut?.twin&&t>=(cut.twin[0]+cut.twin[1])*.5?1:0;
}
export function leftCut(cut,t){
  return cut?.id==='return'||!!cut?.twin&&!passAt(cut,t);
}
export function passBounds(cut,pass){
  if(!cut.twin)return cut.active;
  return pass?[cut.twin[1],cut.active[1]]:[cut.active[0],cut.twin[0]];
}
