import alea from 'alea';
import {SealTrial} from './seal/trial.js';
import {NEUTRAL} from './game.js';
import {spawn} from './spirits.js';
import {mountIdle} from './rig.js';
import {STEP} from './math.js';

// Same slots, grades and blade. Only the boots change series.
const entry=1.1, x=165, yAt=t=>-55-166*STEP*Math.min(t,32);
export const READY=-48, TURN=7, FINISH=60;
// Spawn, critical hits and particles all draw from Math.random. Scope each
// synchronous simulation call to its own stream, never the gap between frames.
function simulate(random,run){
  const prior=Math.random;
  try{Math.random=random;return run()}finally{Math.random=prior}
}
export function returnDrill(reduced=false){
  function setup(boots,random){
    const game=new SealTrial(0,{gear:[0,0,-1,0,-1,-1],series:[0,0,0,boots,0,0],reduced});
    game.waves.update=()=>{}; // One moving practice target, no encounter waves.
    game.p.a=entry;mountIdle(game.p);
    const target=spawn(game,x,yAt(READY),0,true);
    Object.assign(target,{dummy:true,r:20,phase:0,anim:0,side:1,hp:160,maxHp:160});
    return {game,target,hit:null,advance:input=>simulate(random,()=>game.step(input))};
  }
  const sides=[1,0].map(boots=>{
    const random=alea('return-drill');
    return simulate(random,()=>setup(boots,random));
  });
  let frame=READY;
  return {sides,get frame(){return frame},step(){
    if(frame>=FINISH)return;
    const y=yAt(++frame);
    const input=frame<0||frame>=16?NEUTRAL:
      {...NEUTRAL,fire:true,aim:frame<TURN?entry:Math.atan2(y,x)};
    for(const side of sides){
      const {game,target}=side;
      target.y=y;target.a=Math.atan2(game.p.y-y,game.p.x-x);
      side.advance(input);
      if(target.hp<target.maxHp)side.hit??=frame;
    }
  }};
}
