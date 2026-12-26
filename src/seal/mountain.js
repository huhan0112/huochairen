import {clamp,DEPTH,ease,sin,cos,TAU} from '../math.js';
import {glow,oval,gleam} from '../paint.js';
import {compression} from '../feedback.js';
import clouds from '../../art/seal-clouds.png';
import terrace from '../../art/sky-terrace.png';
import ape from '../../art/mandrill.png';
import arts from '../../art/mountain-arts.png';
import {bough} from './grove.js';
import {PRACTICE_RADIUS} from './duel.js';

// Keep these assets out of the overworld's image decode path. Once decoded,
// the same source sheets serve all three colour keys and every retry.
export async function loadStage(){
  const result={};
  await Promise.all(Object.entries({clouds,terrace,ape,arts}).map(async([name,src])=>{
    const img=new Image();img.src=src;await img.decode();result[name]=img;
  }));
  return result;
}
const {max,min}=Math;
// Sheet, source rectangle, ground pin, scale divisor and focal point.
// Illumination is pinned to the hand/face within each pose, independently of
// the floor circle. Movement, mirroring and the lunge use the attack heading.
const frames=[
  ['ape',58,152,546,442,310,510,118,-49,-184],
  ['arts',62,39,522,573,316,575,122,-124,-431],
  ['arts',638,118,595,474,915,537,137,-78,-147],
  ['arts',18,740,593,366,316,1034,129,-175,-154],
  ['arts',612,696,592,404,1030,1025,86,-179,-166]
];
export function mountainApe(c,g,e,stage){
  const life=e.dead?clamp(e.fall/e.deathTime):1;
  const spawn=e.state==='born'?ease(e.timer,.59,.04):1;
  const m=e.move,a=m?.a??e.a,sign=cos(a)>0?-1:1,wind=!!m&&!e.dead&&e.state==='wind',rush=!!m&&!e.dead&&e.state==='rush';
  const surge=wind?clamp(1-e.timer/m.wind):0,through=rush?clamp(1-e.timer/m.active):0;
  const kind=m?.kind||e.lastMove,recover=e.state==='recover';
  const pose=e.dead?2:wind||rush?kind==='charge'?3:kind==='sweep'?4:wind?1:2:
    recover&&e.timer>.62?(kind==='quake'?2:kind==='sweep'?4:3):0;
  const [sheet,x,y,w,h,px,py,ratio,fx,fy]=frames[pose],s=e.r/ratio;
  const energy=g.fx.reduced?0:1,hit=compression(e,g.time,g.fx.reduced);
  const dip=wind?9*sin(surge*TAU):rush&&pose===2?14*sin(through*3.14):rush?-7:0;
  const lift=(dip+sin(e.anim*1.44)*2.9)*energy;
  const dx=wind?-cos(a)*10*surge:rush?cos(a)*7:0;
  c.save();c.translate(e.x,e.y*DEPTH);
  c.globalAlpha=life;
  glow(c,0,1,e.r*1.91,'#1f1a1b',.92,.38);
  oval(c,0,-2,e.r*1.17,e.r*.37,'#24181856');
  if(spawn<1)glow(c,0,-32,126*(1.1-spawn),'#331c23',1-spawn);
  c.translate(dx+hit*26*cos(e.hitA),lift-8-19*(1-spawn)+24*(1-life));
  c.scale(sign*s,s);
  const tilt=pose===4?wind?.19*surge:rush?.19-.39*through:-.18*clamp(e.timer):wind?.08*surge:rush?-.046:0;
  c.rotate(tilt*energy);c.scale(1+hit*.07,1-hit*.19);
  c.globalAlpha=life*spawn;
  c.drawImage(stage[sheet],x,y,w,h,x-px,y-py,w,h);
  if(e.flash>.02){
    glow(c,-41,-154,161,'#ffb95a',e.flash*4.8);
    gleam(c,-35,-153,56,2.6,'#fff5c5');
  }
  if(wind){
    glow(c,fx,fy,120,'#f54219',surge*.8);
    if(surge>.67)gleam(c,fx,fy,60*surge,.71,'#ffbf35');
  }
  c.restore();
}
function lamp(c,art,x,y,k){
  c.save();c.translate(x,y);
  oval(c,9,2,30,6,'#2f211930');
  c.drawImage(art.lamp.base,-20,-50,40,56);
  glow(c,0,-32,36,'#ffa636',k);c.restore();
}
// A stable platform in world coordinates; a separate distant range follows
// a fraction of camera movement. DPR and camera zoom affect both uniformly.
export function mountain(c,g,art,stage,w,h){
  const {cam,tier}=g,t=g.fx.reduced?0:g.time;
  const home=g.waves.readyAt!=null?ease(g.time,g.waves.readyAt-1.34,g.waves.readyAt+.3)*(g.waves.defeated?0:1):0;
  const dx=cam.x*.81+sin(t*.113)*11,dy=cam.y*DEPTH*.81+cos(t*.16)*6;
  const skyScale=max((w+140)/1672,(h+154)/941);
  c.save();
  c.drawImage(stage.clouds,dx-836*skyScale,dy-470.5*skyScale,1672*skyScale,941*skyScale);
  // Soft cloud streaks drifting below the rim.
  for(let i=0;i<8;i++){
    const x=(((.618*i+.009*t)%1)-.5)*1.42*w;
    glow(c,x,dy+sin(i*8.17)*.45*h,251,'#fffdf1',.61,.21);
  }
  if(tier){
    const wash=c.createLinearGradient(0,dy-h*.55,0,dy+h*.55);
    const colours=tier===1?['#552b54ab','#fc914e9e','#b54d348f']:['#081c3d91','#1d548975','#032f4db2'];
    colours.forEach((col,i)=>wash.addColorStop(i/2,col));
    // Retain the ink silhouettes across the cloud sea even at night.
    if(tier===2)c.globalCompositeOperation='multiply';
    c.fillStyle=wash;c.fillRect(dx-w,dy-h,w*2,h*2);
    c.globalCompositeOperation='source-over';
    if(tier===2)glow(c,dx+w*.22,dy-h*.35,h*.56,'#9ccdfe',.44,.77);
  }
  // Only the stone surface expands. The tree, lamps and rocks move with
  // their footing but keep their original dimensions in world space.
  const k=g.ring/PRACTICE_RADIUS;
  const width=k===1?clamp(w*.967,940,1388):g.ring*3.02;
  // The southern lip has two raised stones painted into the texture. Leave
  // them beyond the gold line, including on the south-west diagonal.
  const apron=(g.ring-PRACTICE_RADIUS)*.52;
  c.drawImage(stage.terrace,-width*.503,-427*k,width,789*k+apron);
  const rootX=-127*k,rootY=-260*k;
  c.drawImage(art.relics,520,13,828,686,rootX-131,rootY-218,262,218);
  const intensity=.48+home*.49+.075*sin(t*3.7);
  glow(c,rootX+25,rootY-101,51,'#ff7a17',intensity);
  lamp(c,art,-269*k,-269*k,intensity);lamp(c,art,122*k,-296*k,intensity);
  c.drawImage(art.rocks.base,-width*.385,-198*k-54,97,54);
  c.drawImage(art.fern.base,-width*.341,-203*k-39,48,39);
  c.drawImage(art.rock.base,width*.328,-193*k-45,64,45);
  c.drawImage(art.plume.base,width*.36,-196*k-39,42,39);
  if(tier||home>0){
    c.globalAlpha=[0,.13,.27][tier]+home*(tier===2?.095:.16);
    c.fillStyle=['#462139','#bd4a2f','#122751'][tier];c.fillRect(dx-w,dy-h,w*2,h*2);
    c.globalAlpha=1;
  }
  if(tier===2){
    // Embers ride the updraught outside the playable circle. Use isolated
    // warm motes only, so they can never be read as a warning outline.
    c.save();c.globalCompositeOperation='screen';
    const flicker=.9+.1*sin(4*t);
    glow(c,rootX+25,rootY-101,89,'#ee671b',.84*flicker);
    for(const [x,y] of [[-269*k,-269*k-32],[122*k,-296*k-32]]){
      glow(c,x,y,89,'#fa9a26',.69*flicker);
      glow(c,x,y,24,'#ffd16b',.88);
    }
    for(let i=0;i<34;i++){
      const angle=.15+i*2.39996,u=(i*.617+t*(.116+.027*cos(i*9)))%1;
      const r=g.ring+56+96*(.5+.5*sin(i*14.78)),heat=sin(u*Math.PI);
      const x=cos(angle)*r+sin(u*6+i)*13,y=sin(angle)*r*DEPTH+16-u*57;
      if(i%4===0)glow(c,x,y,28,'#f25819',heat*.57);
      oval(c,x,y,1.2*heat,2.5*heat,'#ffbc58');
    }
    c.restore();
  }
  const spread=min(w*.295,h*.56,477);
  for(const side of [-1,1]){
    bough(c,art,cam.x+side*(w*.54),cam.y*DEPTH-h*.515,spread,
      -.085+side*.025+.008*sin(t+side),side<0);
  }
  if(home>0&&!g.fx.reduced){
    const u=ease(g.time,g.waves.readyAt-1.3,g.waves.readyAt);
    const x=cos(g.waves.arrival)*232,y=sin(g.waves.arrival)*232*DEPTH;
    for(let j=0;j<17;j++){
      const a=TAU*j/17+u*5,d=(1-u)*(22+sin(j*7)*39+104);
      glow(c,x+cos(a)*d,y+sin(a)*d*.65-48,7+28*u,'#29202b',home*ease(g.time,g.waves.readyAt+.6,g.waves.readyAt));
    }
  }
  c.restore();
}
