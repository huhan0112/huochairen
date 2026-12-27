import {residentSample} from './ink-resident.js';
import {DEPTH,TAU,clamp,dist,ease} from '../math.js';
import {oval,glow,line} from '../paint.js';
import {bearing} from '../passage.js';
import {STORIES,REGIONS,appearance,title,isGuard,rankName} from './routes.js';
import {definition,drawSprite,drawSurface,drawChest,paintSprite} from './atlas.js';
import {samplePatrol} from './field.js';
import {drawWalker,waiting} from './walk-art.js';
import {routeRibbon} from '../chronicle/compass.js';
import {queueTowns,marker} from '../chronicle/streets.js';

const rockTypes={rock:'s',rocks:'m',peak:'l',ridge:'l'};
const {abs,cos,sin,min,max}=Math;
// The stable visual choice uses only terrain data, never the buried roll.
function stoneArt(e,g){
  if(e.jade)return e.jade;
  const zone=g.land.atlas.sample(e.x,e.y).zone.type;
  if(!REGIONS.includes(zone))return;
  const id=zone+'_'+rockTypes[e.kind]+'_'+(e.flip===1?'a':'b'),f=definition(id);
  if(!f)return;
  const scale=76*e.scale*f.heightRatio/f.visibleHeight;
  let grain=0;
  for(const ch of e.id)grain=(Math.imul(grain,31)+ch.charCodeAt(0))>>>0;
  e.jade={id,zone,scale,width:f.rect[2]*scale,height:f.rect[3]*scale,grain:grain%3};
  return e.jade;
}
function faultLines(c,w,h,mark){
  if(mark==='light'){c.fillStyle='#fffbe7';c.fillRect(0,0,w,h);return}
  const [stage,grain]=mark.split('-').map(Number);
  if(grain===1){c.translate(w,0);c.scale(-1,1)}
  if(grain===2){c.translate(w*.47,h*.5);c.rotate(-.47);c.translate(-w*.52,-h*.52)}
  const paths=[
    [[.43,.28],[.49,.41],[.455,.49],[.53,.56],[.51,.67]],
    [[.46,.49],[.36,.54],[.32,.52],[.22,.63]],
    [[.53,.56],[.65,.47],[.7,.48],[.83,.31]],
    [[.51,.67],[.59,.74],[.56,.8],[.62,.94]],
    [[.355,.54],[.37,.65],[.27,.78],[.15,.8]],
    [[.65,.47],[.61,.38],[.64,.33],[.57,.11]]
  ];
  const weight=min(w,h)*(.005+stage*.003);
  for(const path of paths.slice(0,[0,1,3,6][stage])){
    const pts=path.map(([x,y])=>[w*x,h*y]);
    line(c,pts,'#182828db',weight*1.7);
    line(c,pts.map(([x,y])=>[x+weight*.56,y-weight*.34]),'#ffe2aeb0',weight*.51);
  }
}
export function stone(c,g,e,shadow=false){
  if(!g.jianghu||!rockTypes[e.kind])return false;
  const frame=stoneArt(e,g);
  if(!frame)return false;
  const {id,scale,zone,width,height}=frame;
  const growth=e.germ==null?1:ease(g.time-e.germ,0,e.span);
  const left=e.dead?clamp(e.fall/e.deathTime):1;
  const x=e.x,y=e.y*DEPTH;
  if(shadow){
    if(!e.dead)glow(c,x+3,y+1,max(e.r*1.67,width*.5),'#1f3931',.36*growth,.41);
    return true;
  }
  c.save();c.translate(x,y);c.globalAlpha=.19+.81*growth;
  if(growth<1){c.beginPath();c.rect(-width,-height*growth,width*2,height*1.6);c.clip()}
  if(!e.dead||left>.54){
    c.save();
    // Large stones keep their footing. Small stones translate as one rigid
    // body, without changing their aspect ratio, outline or collision shape.
    const hit=clamp(e.flash/.109);
    if(!g.fx.reduced&&e.kind==='rock'&&hit>0){
      const kick=1.8*hit*sin((1-hit)*10);
      c.translate(cos(e.hitA)*kick,sin(e.hitA)*kick*DEPTH);
    }
    if(e.dead)c.globalAlpha*=ease(left,.54,.88);
    drawSprite(c,id,0,0,{scale});
    if(e.hp<e.maxHp){
      const loss=1-e.hp/e.maxHp,stage=loss<.36?1:loss<.68?2:3;
      drawSurface(c,id,scale,stage+'-'+frame.grain,.62+loss*.38,faultLines);
    }
    if(hit>0&&!g.fx.reduced)drawSurface(c,id,scale,'light',hit*.44,faultLines);
    c.restore();
  }
  if(e.dead){
    const burst=ease(left,1,.68)*ease(left,.24,.47);
    if(!g.fx.reduced)drawSprite(c,'rock_'+zone+'_burst',0,0,{width:width*1.24,alpha:burst});
    drawSprite(c,'rock_'+zone+'_debris',0,0,{width,alpha:ease(left,.51,.28)*min(1,left*9)});
  }
  c.restore();return true;
}
const nearFrame=(s,cam,pad)=>abs(s.x-cam.x)<cam.halfW+pad&&abs(s.y-cam.y)<cam.halfH+pad;
export function queueField(c,g,queue){
  const j=g.jianghu;
  if(j.towns){
    queueTowns(c,g,queue);
    for(const s of j.towns.visible)if(!s.actor)marker(c,g,s,s.x,s.y*DEPTH);
    for(const e of g.foes)if(e.mission&&!e.dead&&!e.withdraw){
      const y=e.y*DEPTH-80;
      line(c,[[e.x-12,y],[e.x-3,y-6],[e.x+2,y+2],[e.x+12,y-4]],'#ffeabb',4);
      line(c,[[e.x-12,y],[e.x-3,y-6],[e.x+2,y+2],[e.x+12,y-4]],'#a72719',2.4);
    }
  }
  for(const s of j.locals){
    if(!nearFrame(s,g.cam,616))continue;
    queue.push({encounter:s,y:s.y});
  }
  for(const actor of j.people){
    if(!nearFrame(actor,g.cam,160))continue;
    const speaking=actor.role!=='passer'&&j.focus?.id===actor.s.id;
    const witness=actor.role==='passer'&&j.activity?.id===actor.s.id&&j.activity.code==='exposed';
    const pause=speaking?j.attentionAt:witness?j.activity.watchAt:null;
    const sample=actor.route?samplePatrol(actor,pause??(j.clock+j.watchTime)):actor;
    const n=speaking||witness?{...sample,moving:false}:sample;
    oval(c,n.x+1,n.y*DEPTH,22,6,'#232d2842');
    queue.push({person:n,y:n.y});
  }
}
function pose(n,j,g){
  const s=n.s,action=j.activity?.id===s.id?j.activity:null;
  const time=action?g.time-action.at:99;
  const speak=j.dialog?.id===s.id||j.focus?.id===s.id;
  if(n.role==='passer'&&action?.code==='exposed')return time<.78?'folk-1':time<1.7?'folk-2':'folk-3';
  if(n.moving)return n.actor+'-stride';
  if(n.role==='owner'){
    if(action?.code==='returned')return time<1.1?'merchant-2':'merchant-3';
    if(!j.done(s)&&speak)return 'merchant-1';
  }
  if(s.kind==='doctor'){
    if(action)return time<1.4?'doctor-2':'doctor-3';
    if(!speak&&!j.done(s))return 'doctor-1';
  }
  if(s.kind==='injured'&&action)return time<.93&&action.code==='aid'?'wounded-1':time<1.86?'wounded-2':'wounded-3';
  if(s.kind==='villager'&&action)return time<1.1?'folk-2':'folk-3';
  if(s.kind==='villager'&&speak)return 'folk-1';
  if(s.kind==='raid'){
    if(action)return 'bandit-3';
    if(speak)return j.dialog?'bandit-2':'bandit-1';
  }
  return n.actor+'-'+(speak&&n.role!=='passer'?'interact':n.moving?'stride':'idle');
}
export function person(c,g,n){
  const j=g.jianghu,id=pose(n,j,g),f=definition(id);
  if(!f)return;
  const x=n.x,y=n.y*DEPTH,scale=74/f.referenceHeight;
  // The merchant searches the far side of the cart. Facing the player
  // here would contradict the actual witness check during confirmation.
  const facingPlayer=j.focus?.id===n.s.id&&n.role==='speaker';
  const flip=facingPlayer?g.p.x>x:n.moving&&n.travelPose?.dx?n.travelPose.dx>0:cos(n.a)>0;
  if(!residentSample(c,n,x,y,flip,j.clock+j.watchTime+n.s.x)&&!drawWalker(c,id,x,y,74,flip,n.travelPose)){
    if(id.endsWith('-idle'))waiting(c,id,x,y,scale,flip,j.clock+j.watchTime+n.s.x);
    else drawSprite(c,id,x,y,{scale,flip});
  }
  if(n.s.kind==='resident'){marker(c,g,n.s,x,y);return}
  if(n.role==='passer'||j.done(n.s)&&!(n.s.kind==='forest'&&j.hasLetter())&&!j.returnReady(n.s))return;
  const badge=STORIES[n.s.kind]?.[3];
  if(badge)paintSprite(c,badge,x-14,y-110,28,28);
}
function twig(c,x,y,n,lit){
  const h=30+n*17;
  line(c,[[x+3,y+2],[x+3,y-h]],'#203b30',12);
  line(c,[[x,y],[x,y-h]],lit?'#bf7734':'#597955',8);
  for(let i=0;i<n;i++){
    const v=y-12-i*17;
    line(c,[[x-7,v],[x+7,v-1]],'#203728',5);line(c,[[x-7,v-1],[x+7,v-2]],'#f5d58a',2.8);
  }
}
export function guardDais(c,s,x,y,width,opened,bloom=0,bonus=false){
  const id=appearance(s),f=definition(id);
  if(!f)return;
  const scale=width/f.referenceWidth;
  const tx=x+(f.pivot[0]-f.chestAnchor[0])*scale,ty=y+(f.pivot[1]-f.chestAnchor[1])*scale;
  drawSprite(c,id,tx,ty,{scale});
  drawChest(c,s.tier||3,x,y,80,opened,bloom,bonus);
}
export function vignette(c,g,s){
  const j=g.jianghu,opened=j.done(s),n=j.stage(s);
  const rising=!g.fx.reduced&&j.bloom?.id===s.id?clamp(1-(g.time-j.bloom.at+(j.bloom.elapsed||0))/1.52):0;
  const shift=j.shifts?.get(s),base=shift?.get(opened?'remember':'begin')??s;
  const bonus=!!(rising&&j.bloom.bonus),x=base.x,y=base.y*DEPTH;
  const tier=j.chests.get(s.id)?.tier??s.tier;
  const spot=(part,dx,dy)=>{
    const p=part&&shift?.get(part);
    return p?[p.x,p.y*DEPTH]:[x+dx,y+dy*DEPTH];
  };
  const sprite=(id,dx,dy,width,part)=>drawSprite(c,id,...spot(part,dx,dy),{width});
  const item=(i,dx,dy,width,part)=>drawSprite(c,'item-'+i,...spot(part,dx,dy),{width,pivot:definition('item-'+i)?.groundPivot});
  switch(s.kind){
    case 'guard':{
      guardDais(c,tier===s.tier?s:{...s,tier},x,y,322,opened,rising,bonus);
      if(!j.clears.has(s.id))paintSprite(c,'rank-'+j.rank(s),x-25,y-130,50,50);
      break;
    }
    case 'cave':case 'cache':{
      const state=opened?'looted':g.time-(s.revealedAt??-10)<.42?'sealed':'revealed';
      sprite(s.kind+'_'+state,0,6,130);
      if(state!=='sealed')drawChest(c,tier,x,y,62,opened,rising,bonus);
      break;
    }
    case 'wild':
      oval(c,x,y,45,10,'#28353458');drawChest(c,tier,x,y,76,opened,rising,bonus);break;
    case 'road':
      sprite('cart_broken',-32,-50,134);sprite('cart_wheel',62,-41,42);
      sprite('cargo_bags',31,-27,54);
      if(!opened)item(5,0,7,38);
      break;
    case 'doctor':
      sprite('camp_tent',-62,-59,133);sprite('camp_pot',4,-10,61);sprite('camp_wood',43,0,52);
      if(!opened)item(2,-14,17,29);
      break;
    case 'injured':
      sprite('trail_blade',16,-18,60);sprite('fire_ash',0,18,66);if(!opened)item(1,37,8,31);break;
    case 'trade':
      sprite('cart_loaded',-33,-63,151);sprite('cargo_grain',22,-13,67);sprite('cargo_silk',76,8,62);break;
    case 'raid':
      if(!opened&&!j.clears.has(s.id)){sprite('barrier_whole',17,-8,160);item(6,5,8,36)}
      else{
        sprite('barrier_broken_left',-101,2,96);sprite('barrier_broken_right',101,-3,83);
        if(j.clears.has(s.id))drawChest(c,tier,x,y,76,opened,rising,bonus);
      }break;
    case 'challenge':sprite('trail_blade',10,4,83);if(!opened)item(4,65,9,40);break;
    case 'villager':sprite('trail_remains',22,-32,98);if(!opened)item(9,-1,6,34);break;
    case 'rare':sprite('trail_grave',12,-21,119);if(!opened)item(8,12,9,50);break;
    case 'field':
      if(opened){if(j.notes.get(s.id).code!=='herb')item(10,0,-8,98);break}
      item(10,0,4,76);
      if(n){
        line(c,[spot('herb',-135,0),[x,y-6],[x+240,y-4],spot('letter',540,0)],'#6e492cbd',1.6);
        item(1,-135,8,51,'herb');for(const dx of [170,319,445])item(4,dx,0,26);
        item(10,540,-5,75,'letter');item(3,536,8,43,'letter');
      }break;
    case 'hills':
      for(const sign of [-1,1]){
        const taken=n&(sign<0?1:2);
        const part=sign<0?'left':'right';
        sprite('hills_m_'+(sign<0?'a':'b'),160*sign,0,123,part);
        if(!opened&&!taken)item(11,160*sign,9,46,part);
      }
      sprite('hills_s_b',0,185,116,'rub');if(n===3)item(11,0,185,47,'rub');break;
    case 'forest':
      sprite('camp_tent',-68,-92,154);sprite(opened?'fire_lit':'fire_laid',0,5,96);
      sprite('camp_pot',69,-6,58);sprite('trail_log',0,258,139,'wood');
      if(n===1)sprite('camp_wood',0,266,75,'wood');break;
    case 'bowl':
      for(const [dx,bit] of [[0,1],[-225,2],[225,4]]){
        const part='lamp'+bit,[u,v]=spot(part,dx,0);
        if(opened||n&bit)glow(c,u,v-29,60,'#ffb233',.62);
        item(12,dx,0,opened||n&bit?59:43,part);
      }
      if(j.lamps?.site===s)for(const e of j.lamps.targets.values())paintSprite(c,'item-12',e.x-13,e.y*DEPTH-100,26,26);
      break;
    case 'bamboo':
      for(let k=1;k<=3;k++)twig(c,...spot('reed'+k,(k-2)*172,0),k,opened||[2,1,3].slice(0,n).includes(k));
      sprite('bamboo_s_a',0,160,115,'listen');if(!opened)item(4,0,158,52,'listen');break;
  }
  if(!opened||s.kind==='forest'&&j.hasLetter()||j.returnReady(s)){
    for(const p of j.points){
      if(p.site!==s||p.part==='remember'||dist(g.p,p)>483)continue;
      const v=g.fx.reduced?0:sin(g.time*3.6)*2;
      const u=p.x,z=p.y*DEPTH+11+v;
      c.save();c.beginPath();c.ellipse(u,z,14,5,0,0,TAU);
      c.strokeStyle='#183e38b8';c.lineWidth=3;c.stroke();c.strokeStyle='#ffdf91';c.lineWidth=1.55;c.stroke();c.restore();
    }
  }
}
const ink='#163b36';
function placard(c,x,y,text,button='',accent=false){
  c.save();c.translate(x,y);c.textAlign='center';c.textBaseline='middle';
  c.font='bold 16px KaiTi,STKaiti,"Microsoft YaHei",serif';
  const w=c.measureText(text).width+38+(button?36:0);
  const col=accent?'#8a3925':ink;
  c.fillStyle=col+'ec';c.strokeStyle='#f8e6ac';c.lineWidth=1.2;
  c.beginPath();c.moveTo(-w/2+7,-18);c.lineTo(w/2-8,-18);c.lineTo(w/2,-7);c.lineTo(w/2,8);
  c.lineTo(w/2-9,18);c.lineTo(-w/2+6,18);c.lineTo(-w/2,8);c.lineTo(-w/2,-8);c.closePath();c.fill();c.stroke();
  c.fillStyle='#ffefc1';c.fillText(text,button?16:0,1);
  if(button){
    const k=-w/2+24;
    c.fillRect(k-10,-11,21,22);c.fillStyle=col;c.font='bold 16px Georgia';c.fillText(button,k,1);
  }
  c.restore();
}
export function fieldHints(c,g,renderer){
  const j=g.jianghu;
  if(!j||g.p.down||j.dialog)return;
  const p=j.focus,ratio=renderer.ratio,w=c.canvas.width/ratio,h=c.canvas.height/ratio;
  c.save();c.setTransform(ratio,0,0,ratio,0,0);
  routeRibbon(c,g,w,h);
  if(p){
    const s=p.site;
    const label=j.clears.has(s.id)&&!j.done(s)?'打开宝箱':isGuard(s)&&!j.done(s)&&s.kind!=='raid'?p.name+' · '+rankName(j.rank(s)):p.name;
    placard(c,w*.5,h*.5+69,label,g.touchControls?'':'F',isGuard(s)&&!j.done(s));
  }else if(j.tracked&&!g.saga){
    const to=j.guide(j.tracked),d=dist(g.p,to),dir=bearing(g.p,to);
    const dx=to.x-g.p.x,dy=(to.y-g.p.y)*DEPTH,a=Math.atan2(dy,dx);
    const seen=j.demo||g.passage?.seen(to.x,to.y);
    if(seen){
      const x=w*.5+Math.cos(a)*min(w*.31,270),y=h*.5+Math.sin(a)*min(h*.235,162);
      placard(c,x,y,(to.name||title(j.tracked))+' · '+dir+' '+Math.ceil(d/10)+'步');
    }else placard(c,w*.5,h-54,title(j.tracked)+' · '+dir+'方');
  }
  if(!g.touchControls&&(j.demo||g.saga&&!g.showcase)){
    const guide=g.tutorial&&!g.tutorial.done;
    placard(c,guide?117:95,h-33,j.demo?'江湖试游 · 不存档':guide?'手册　U 跳过引路':'江湖手册','L');
  }
  c.restore();
}
