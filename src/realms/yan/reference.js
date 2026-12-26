import {Game,NEUTRAL} from '../../game.js';
import {drawHero,heroShadow} from '../../swordsman.js';
import {DEPTH,HERO_SCALE,STEP,blend,ease,mix} from '../../math.js';
import {frames} from './pose.js';

// Drive a real, isolated player through the normal 120 Hz combat tick.
// Pose objects are replaced by the rig, while scarf nodes are mutated.
export function recordHero(){
  const game=new Game({quiet:true}),take=[];
  game.p.a=0;
  for(let j=-150;j<frames;j++){
    const t=j*STEP;
    // Match impact beats by scheduling inputs, leaving the hero's own
    // attack speed, hit frames and return-to-idle behaviour untouched.
    const mx=t>=3.12&&t<3.766?-1:0;
    const skill=j===47?'q':j===222?'e':null;
    game.tick(STEP,{...NEUTRAL,aim:0,mx,click:j===119||j===320,skill});
    if(j<0)continue;
    const p=game.p;
    take.push({...p,pose:p.pose.display||p.pose,action:p.action?{...p.action}:null,
      silk:p.silk.map(v=>v.slice())});
  }
  // Close the resting pose over the last 250 ms. No attack or step is
  // retimed. The game scarf is in world space, the joints are player-local.
  const first=take[0];
  for(let i=frames-30;i<frames;i++){
    const p=take[i],q=p.pose,to=first.pose,w=ease(i,frames-30,frames);
    const towards=(a,b)=>blend(a,b,w);
    const chain=(a,b)=>a.map((v,index)=>towards(v,b[index]));
    p.x=mix(p.x,first.x,w);p.y=mix(p.y,first.y,w);
    p.silk=chain(p.silk,first.silk);
    p.pose={...q,blade:{...q.blade}};
    for(const key of ['hip','neck','head'])p.pose[key]=towards(q[key],to[key]);
    for(const key of ['left','right','L','R'])p.pose[key]=chain(q[key],to[key]);
    for(const key of ['guard','hand','tip','pommel'])p.pose.blade[key]=towards(q.blade[key],to.blade[key]);
    if(q.blade.knot&&to.blade.knot)p.pose.blade.knot=chain(q.blade.knot,to.blade.knot);
  }
  return take;
}

export function paintReference(c,p,x,y,scale){
  c.save();
  // A following camera keeps the long sword dashes in the right half.
  c.translate(x+scale*(p.x*.235-68),y);
  c.scale(scale/HERO_SCALE,scale/HERO_SCALE);
  c.translate(-p.x,-p.y*DEPTH);
  heroShadow(c,p);drawHero(c,p);
  c.restore();
}
