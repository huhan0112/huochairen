// Shared 100 ms decision cadence for new scrolls and the paired survival runs.
// The caller clears discrete button edges after a single 120 Hz tick.
import {NEUTRAL} from '../src/game.js';
import {dist,toward} from '../src/math.js';
import {RANKS} from '../src/growth.js';
import {contains} from '../src/threats.js';

export function chooseCard(g,balanced){
  const weights=balanced?[1.12,1.09,1,1,1.12]:[.9,1.23,1,.96,.8];
  const scores=g.run.choices.map(([k,r])=>RANKS[r].mult*weights[k]);
  g.take(scores.indexOf(Math.max(...scores)));
}
export function command(g,i,seed,sword,dodge){
  const p=g.p,t=Math.round(i*10/120)/10;
  const targets=g.foes.filter(f=>!f.dead&&!f.withdraw&&f.state!=='born').sort((a,b)=>dist(p,a)-dist(p,b));
  const near=targets[0],d=near?dist(p,near):Infinity,route=seed*2.61+.74*Math.sin(t*.13);
  const aim=d<415?toward(p,near):route,press=d<122;
  const slot=!p.cooldown.e&&targets[1]&&dist(p,targets[1])<182?'e':
    !p.cooldown.q&&d>120&&d<305?'q':null;
  const move=d<175?aim+1.14:route;
  let cmd={...NEUTRAL,aim,sword:i===0?sword:null,mx:press?0:Math.cos(move),my:press?0:Math.sin(move),
    fire:d<214,skill:slot,guard:d<112&&near.state==='wind'&&near.timer<.15};
  if(dodge&&p.immune<=.07&&!p.dodgeBuffer){
    const hazard=targets.find(e=>e.move&&e.state==='wind'&&e.timer<.17&&
      contains(e.move,p.x+p.vx*e.timer,p.y+p.vy*e.timer));
    if(hazard){
      const m=hazard.move,dx=p.x-hazard.x,dy=p.y-hazard.y;
      const dir=m.line?m.a+(dx*m.sin-dy*m.cos<0?1:-1)*Math.PI/2:Math.atan2(dy,dx);
      cmd={...cmd,skill:null,guard:false,mx:Math.cos(dir),my:Math.sin(dir),evade:'dash'};
    }
  }
  return cmd;
}
