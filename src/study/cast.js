import {ground,landscape} from './stage.js';
import {STEP,DEPTH,ease} from '../math.js';
import {loadBook,definition,drawSprite} from '../jianghu/atlas.js';
import {drawWalker,waiting} from '../jianghu/walk-art.js';
import {bossHeight} from '../jianghu/guard-ink.js';
import {guardBody} from '../jianghu/guard-stage.js';
import {guardHeight,guardVisual} from '../jianghu/guard-trial.js';
import {mountFighter,animateFighter} from '../realms/enemy-rig.js';
import {actor} from '../realms/actors.js';
import {keeper} from '../tide-stage.js';
import {mountainApe} from '../seal/mountain.js';
import {advanceTravel,patrolPose} from '../locomotion.js';
import {model as heroModel} from './actor.js';
import {HERO_SCALE} from '../math.js';
import {oval} from '../paint.js';

// This study drives only the drawing rigs. No game, AI, combat or save state.
const cast=[
  ['江湖行人',{merchant:'行脚商人',wanderer:'游侠',villager:'避乱百姓',healer:'采药游医',
    outlaw:'拦路山贼',broker:'神秘商人',disciple:'名门弟子',renegade:'竹间客'}],
  ['据点守卫',{bamboo:'青竹剑客',chief:'披甲山匪',wolf:'白鬃狼王',ape:'撼山石猿',
    scorpion:'赤焰巨蝎',wanderer:'游侠',outlaw:'山贼',disciple:'名门弟子',renegade:'竹间客'}],
  ['秘境首领',{mountain:'朱枫山魈',keeper:'守钟人'}],
  ['双卷武者',{saber:'掠影刀客',guard:'横关校尉',pike:'追枪客',bow:'逐风弓手',wind:'燕回',
    coal:'投炭手',hook:'锁炉使',shield:'镇砧卫',forge:'铸阙'}]
];
export const roster=cast.flatMap(([group,people],kind)=>Object.entries(people)
  .map(([id,name])=>({group,kind,id,name})));
const art={};
export async function prepare(){
  const ape=new Image();ape.src=INK_JIANGHU.ape;
  await Promise.all([ape.decode(),loadBook()]);art.ape=ape;
}
export function backdrop(w=720){
  const img=document.createElement('canvas');img.width=w;img.height=560;
  landscape(img.getContext('2d'),w);return img;
}
const current={mountFighter,animateFighter,actor,keeper,mountainApe};
const display={wind:1.81,pike:2.48,keeper:1.86,mountain:2.13,forge:2.38};
export function model(index,source=null,mode='walk',sign=1){
  const {kind,id,name}=roster[index],draw=source||current;
  const g={time:0,fx:{reduced:false},armored:true,book:+['coal','hook','shield','forge'].includes(id)};
  const e={x:0,y:0,vx:0,vy:0,a:sign>0?0:Math.PI,anim:0,hitA:0,id:1,actor:id,
    role:id,boss:kind===2||['wind','forge'].includes(id),state:'chase',hurt:0,flash:0,
    r:id==='mountain'?46:41,phase:0,dead:false};
  const fighter=kind===3,guard=kind===1;
  if(fighter)draw.mountFighter(e);
  const h=fighter?(id==='wind'?124:87)*e.rig.s:guard?(bossHeight(id)||guardHeight(e)):kind===0?74:e.r*3.5;
  const zoom=display[id]??(fighter?3.06:306/h);
  const frame=kind===0?id+(mode==='still'?'-idle':'-stride'):id+'_ready';
  const travel=()=>advanceTravel(e,h);
  if(!fighter&&!source)travel();
  function step(t){
    g.time=t;e.anim=t;
    const pace=mode==='stop'?ease(t,.36,1.03)*(1-ease(t,3.75,4.33)):
      mode==='run'?2.15:mode==='still'?0:.88;
    const route=mode==='patrol'&&kind===0;
    const vertical=id==='merchant'||id==='villager',radius=id==='villager'?21:17;
    const u=t*(id==='villager'?.55:.72)+Math.PI*.5;
    if(route){
      const p=-sign*Math.cos(u)*radius;
      e[vertical?'y':'x']=p;
      e.travelPose=patrolPose(u,radius,vertical);
      e.travelPose.dx*=-sign;e.travelPose.dy*=-sign;
      if(!vertical)e.a=e.travelPose.dx>0?0:Math.PI;
    }else{
      e.vx=sign*pace*h;e.x+=e.vx*STEP;
      if(fighter)draw.animateFighter(e,t);
      else if(!source)travel();
    }
  }
  function paint(c,x,y,z=zoom,bones=false){
    c.save();c.translate(x,y);c.scale(z,z);
    c.lineCap=c.lineJoin='round';c.imageSmoothingQuality='high';
    if(kind<2){
      const flip=Math.cos(e.a)>0;
      oval(c,0,1,h*.28,h*.061,'#1b352d48');
      if(source)drawSprite(c,frame,0,0,{scale:h/definition(frame).referenceHeight,flip});
      else if(guard)guardBody(c,e,guardVisual(e),0,0,h,g.time);
      else if(mode==='still')waiting(c,frame,0,0,h/definition(frame).referenceHeight,flip,g.time);
      else drawWalker(c,frame,0,0,h,flip,e.travelPose,g.time);
    }else{
      c.translate(-e.x,-e.y*DEPTH);
      if(fighter)draw.actor(c,g,e,bones);
      else if(id==='keeper')draw.keeper(c,g,e);
      else draw.mountainApe(c,g,e,art);
    }
    c.restore();
  }
  return {e,step,paint,zoom,name,id,sign};
}
export function panel(c,p,paper,old=false,labels=true,bones=false){
  const w=paper.width,y=438;
  c.save();c.beginPath();c.rect(0,0,w,560);c.clip();
  c.drawImage(paper,0,0);ground(c,p.e,w,y,p.zoom*.75);
  const offset=({wind:43,pike:63,guard:56,keeper:29,forge:44,saber:22,hook:45,shield:35})[p.id]||0;
  p.paint(c,w*.5-offset*p.sign,y,p.zoom,bones);
  if(labels){
    const ink=old?'#65766d':'#a03b28';c.fillStyle=ink;c.fillRect(35,30,5,34);
    c.textAlign='left';c.font='29px KaiTi,serif';c.fillText(old?'原版':'新版',53,57);
    c.textAlign='right';c.fillStyle='#334d43';c.font='25px KaiTi,serif';c.fillText(p.name,w-37,56);
  }
  c.restore();
}
// A single camera scale, and each combatant's own pace. Only the
// presentation origin is recentered. No game or save is instantiated.
export function lineup(mode,sign,paper){
  const motion=mode==='run'||mode==='still'?mode:'walk';
  let players,hero,n;
  function reset(){
    n=0;hero=heroModel({mode:motion,angle:sign<0?Math.PI:0});
    players=['wind','forge'].map(id=>model(roster.findIndex(p=>p.id===id),null,motion,sign));
    for(let i=1;i<=144;i++)for(const p of players)p.step(i*STEP);
  }
  reset();
  return {
    seek(frame){
      frame=Math.round(frame);if(frame<n)reset();
      while(n<frame){
        n++;hero.step(n*STEP);
        for(const p of players)p.step((144+n)*STEP);
      }
    },
    paint(c,bones=false){
      const z=1.87,y=415;
      c.save();c.drawImage(paper,0,0);
      c.fillStyle='#5e685f55';c.fillRect(0,y,1440,1);
      hero.draw(c,201,y,z*HERO_SCALE,bones);
      players[0].paint(c,665-sign*48,y,z,bones);
      players[1].paint(c,1184-sign*24,y,z,bones);
      c.textAlign='center';c.fillStyle='#2b443d';c.font='27px KaiTi,serif';
      for(const [x,name] of [[201,'主角'],[665,'燕回'],[1184,'铸阙']])c.fillText(name,x,500);
      c.font='22px KaiTi,serif';c.fillText('同一镜头比例    /    各自步速',720,54);
      c.restore();
    }
  };
}
export function reel(index,before,mode,sign,paper){
  let players,n;
  function reset(){
    players=(before?[before,null]:[null]).map(src=>model(index,src,mode,sign));n=0;
    // Start the steady gait with both versions already in motion.
    if(mode==='walk'||mode==='run')for(let i=1;i<=72;i++)for(const p of players)p.step(i*STEP);
    if(mode==='patrol')for(const p of players)p.step(0);
  }
  reset();
  return {
    seek(frame){
      frame=Math.round(frame);if(frame<n)reset();
      const lead=mode==='walk'||mode==='run'?72:0;
      while(n<frame){n++;for(const p of players)p.step((lead+n)*STEP)}
    },
    paint(c,bones=false){
      for(const [i,p] of players.entries()){
        c.save();c.translate(i*paper.width,0);panel(c,p,paper,!!before&&!i,true,bones);c.restore();
      }
      if(before){c.fillStyle='#faf7ec';c.fillRect(718,0,4,560)}
    }
  };
}
