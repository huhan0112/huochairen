// A self-contained character reel. No Game instance, world, input handler,
// inventory or archive is created. Old and new sheets use the same stage.
import {fighter} from '../game.js';
import {poseAt,cloth} from '../rig.js';
import {advanceMotion} from '../motion.js';
import {drawHero,heroShadow} from '../swordsman.js';
import {SWORDS} from '../weapons.js';
import {STEP,HERO_SCALE,DEPTH,mix,decay,clamp,proj} from '../math.js';
import {setLook,advanceDrape} from '../drape.js';
import {strideSpan} from '../gait.js';

export function model({angle=0,weapon=0,clothes=false,mode='walk'}={}){
  let p=fighter();
  const cos=Math.cos(angle),sin=Math.sin(angle);
  p.a=p.moveA=angle;p.weapon=SWORDS[weapon];p.pose=p.silk=p.feet=null;
  p.style=1;p.pose=poseAt(p);setLook(p,clothes?31:0);
  const stage={p,fx:{reduced:false},stats:{hurt:0},foes:[]};
  let velocity=0,travel=0;
  function step(t){
    const target=mode==='still'?0:mode==='walk'?116:mode==='run'?329:
      t<.4||t>=4.97?0:t<2.12?116:t<3.94?329:116;
    velocity=mix(velocity,target,decay(target?24:31,STEP));
    p.vx=cos*velocity;p.vy=sin*velocity;p.travel=velocity*STEP;
    travel+=p.travel;p.x=cos*travel;p.y=sin*travel;
    p.clock+=STEP;p.transition+=STEP;
    p.run=mix(p.run,clamp(velocity/267),decay(20,STEP));
    const span=strideSpan(velocity);
    p.strideLength=mix(p.strideLength||span,span,decay(26,STEP));
    p.phase+=p.travel/p.strideLength;
    advanceMotion(stage,STEP,{mx:target?cos:0,my:target?sin:0});
    p.pose=poseAt(p);cloth(p,STEP);if(p.look)advanceDrape(p,STEP);
  }
  // Let the cloth hang freely before the first visible frame.
  for(let j=-144;j<0;j++)step(j*STEP);
  return {step,
    // The tape holds only a single six-second cycle. Restoring its start
    // makes a backward single-step match the currently displayed stride.
    mark(){return JSON.stringify({actor:p,velocity,travel})},
    restore(snapshot){
      ({actor:p,velocity,travel}=JSON.parse(snapshot));
      p.weapon=p.knotBlade=p.motion.weapon=SWORDS[weapon];stage.p=p;
    },
    get x(){return p.x},get y(){return p.y},get phase(){return p.phase},
    draw(c,x,y,scale,bones=false){
      c.save();c.translate(x,y);c.scale(scale/HERO_SCALE,scale/HERO_SCALE);
      c.translate(-p.x,-p.y*DEPTH);
      heroShadow(c,p);drawHero(c,p);
      if(bones){
        c.translate(p.x,p.y*DEPTH);c.scale(HERO_SCALE,HERO_SCALE);
        const q=p.pose.display||p.pose;
        for(const [i,leg] of [q.L,q.R].entries()){
          const col=i?'#bb3a1e':'#167776';
          c.lineWidth=1.1;c.strokeStyle=col;c.beginPath();
          for(const joint of leg)c.lineTo(...proj(joint));c.stroke();
          for(const joint of leg.slice(0,3)){
            c.beginPath();c.arc(...proj(joint),1.95,0,Math.PI*2);
            c.fillStyle='#fffbeb';c.fill();c.stroke();
          }
        }
      }
      c.restore();
    }
  };
}
