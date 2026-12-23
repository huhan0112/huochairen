// A repeatable input script, never used by the game. Follow a bending path
// with E held and use ordinary movement keys when an ink seal is about to fire.
import {contains} from '../src/threats.js';
export function reader(g,t,dir,step,state){
  state.follow=Math.max(0,(state.follow||0)-step);
  const p=g.p;
  let evade=null;
  if(!state.follow&&p.immune<.07&&p.dodgeBuffer<=0){
    for(const e of g.foes){
      const m=e.move;
      if(e.dead||!m||e.state!=='wind'||e.timer>(m.line?.148:.183))continue;
      const dx=p.x-e.x,dy=p.y-e.y,h=Math.min(.16,Math.max(.035,e.timer));
      if(!contains(m,p.x+p.vx*h,p.y+p.vy*h))continue;
      state.heading=m.line?m.a+(dx*m.sin-dy*m.cos<0?1:-1)*Math.PI/2:Math.atan2(dy,dx);
      evade=p.rollCD<=.03?'roll':'dash';
      state.follow=evade==='roll'?.37:.19;break;
    }
  }
  const a=state.follow>0?state.heading:dir;
  return {auto:true,mx:Math.cos(a),my:Math.sin(a),evade};
}
