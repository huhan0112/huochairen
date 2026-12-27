import {paintStreet,worldMood} from './chronicle/streets.js';
import {queueField,vignette,person,stone} from './jianghu/world-art.js';
import {DEPTH,WIDE_ZOOM,HERO_SCALE,clamp,max,min,cos,sin,abs,PI,TAU,ease} from './math.js';
import {glow,oval,offscreen} from './paint.js';
import {Paper} from './ground.js';
import {nearbyShrines,drawShrine} from './maple-shrine.js';
import {floaters,inkPortrait,inkEdge} from './ink-impact.js';
import {motes} from './attune.js';
import {gateMark} from './realms/landmark.js';
import {opened} from './realms/journey.js';
import {drawHero,heroShadow,costumeSurfaces} from './swordsman.js';
import {culled,propShadow,prop,spirit,animal,contactMasks} from './entities.js';
import {combatSigns} from './danger-art.js';
import {maskSpirit,drawArrow} from './mask-art.js';
import {skillFloor,skillDeck} from './skill-ink.js';
import {groundFx,frontFx,slash,flashLayer} from './draw-fx.js';

// Cut a soft window only in the foreground plate. A shared scratch canvas
// leaves the floor, fog, sleepers, collisions and everything behind it alone.
const windows=new WeakMap();
function scenery(c,g,e,art){
  const p=g.p,w=e.jade?.width??e.w,h=e.jade?.height??e.h;
  const paint=ctx=>{if(!stone(ctx,g,e))prop(ctx,e,g,art)};
  if(!g.jianghu||!e.solid||e.dead||h<84){paint(c);return}
  const x=e.x,y=e.y*DEPTH,dx=p.x-x,dy=p.y*DEPTH-y;
  const over=!p.down&&abs(dx)<w*.47+11&&dy<=0&&-dy<h*.84-12;
  const dt=clamp(g.time-(e.windowTime??g.time),0,.22);
  e.windowTime=g.time;
  e.windowAlpha=clamp((e.windowAlpha||0)+(over?dt/.15:-dt/.22));
  if(!e.windowAlpha){paint(c);return}
  if(over){e.windowX=dx;e.windowY=dy-52}
  let b=windows.get(c);
  if(!b){b=offscreen(1024,1024).getContext('2d');windows.set(c,b)}
  const size=Math.ceil(max(w,h)*1.6+42),k=min(2,1024/size);
  const left=x-size*.5,top=y-size*.8;
  const edge=Math.min(1024,Math.ceil(size*k));
  b.save();b.resetTransform();b.clearRect(0,0,edge,edge);
  b.setTransform(k,0,0,k,-left*k,-top*k);b.inkWash=c.inkWash;paint(b);
  b.globalCompositeOperation='destination-out';
  b.translate(x+e.windowX,y+e.windowY);b.scale(.81,1);
  const fade=b.createRadialGradient(0,0,22,0,0,76);
  fade.addColorStop(0,'#000');fade.addColorStop(.36,'#000');fade.addColorStop(1,'#0000');
  b.fillStyle=fade;b.globalAlpha=.62*e.windowAlpha;b.fillRect(-77,-77,154,154);
  b.restore();c.drawImage(b.canvas,0,0,edge,edge,left,top,edge/k,edge/k);
}

// A brush-thin crescent under the feet. It appears on a change, remains
// visible below 40%, and never pushes a permanent combat panel into the view.
function vitality(c,g){
  const p=g.p,k=clamp(p.hp/p.maxHP);
  if(p.down||k>=1)return;
  const alpha=k<=.4?1:ease(g.time-(p.healthAt??-10),3.4,2.55);
  if(!alpha)return;
  const x=p.x,y=p.y*DEPTH+4;
  const size=clamp(1.05/c.getTransform().a,.88,1.48);
  c.save();c.globalAlpha=alpha;c.lineCap='round';
  const stroke=(a,col,width)=>{
    c.beginPath();c.ellipse(x,y,29*size,13*size,0,.22,.22+2.70*a);
    c.lineWidth=width*size;c.strokeStyle=col;c.stroke();
  };
  stroke(1,'#fff3d5bf',5.8);stroke(1,'#192e31eb',4.45);
  stroke(k,k<=.4?'#ff5432':'#e8c077',2.65);
  c.restore();
}
export function viewport(){
  const W=innerWidth||1280,H=innerHeight||720;
  const factor=min(W/1120,H/649);
  return {W,H,baseScale:max(factor,min(W/784,H/649),W/2080,H/1390)};
}
export class Renderer{
  constructor(c,art,g,paper,zoom=WIDE_ZOOM){
    this.c=c;this.art=art;this.game=g;
    this.ground=paper?.land.seed===g.land.seed&&paper.land.atlas?.wide===g.land.atlas?.wide?paper:new Paper(art,c,g.land);
    this.ground.land=g.land;
    this.inkEdge=inkEdge();this.costumes=costumeSurfaces();
    this.zoom=this.goalZoom=zoom;this.prevTime=0;
    this.resize();
  }
  resize(){
    const c=this.c,g=this.game;
    const {W,H,baseScale}=viewport();
    const dpr=min(devicePixelRatio||1,2,Math.sqrt(3456000/(W*H)));
    this.baseScale=baseScale;this.arenaFactor=1;
    const s=this.baseScale*this.zoom;
    c.canvas.width=Math.round(W*dpr);c.canvas.height=Math.round(H*dpr);
    this.w=W/s;this.h=H/s;this.scale=s;this.ratio=dpr;
    g.cam.halfW=this.w*.5;g.cam.halfH=this.h*.5/DEPTH;
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low';
    const w=c.canvas.width,h=c.canvas.height;
    // These smooth washes only change on resize. Bake to modest CPU
    // textures once instead of compiling full-frame gradient shaders mid-run.
    const ratio=min(1,1152/max(w,h));
    const plate=()=>offscreen(w*ratio,h*ratio);
    this.film=plate();this.hurt=plate();
    const b=this.film.getContext('2d',{willReadFrequently:true});
    const red=this.hurt.getContext('2d',{willReadFrequently:true});
    for(const d of [b,red])d.scale(this.film.width/w,this.film.height/h);
    const corners=b.createRadialGradient(w*.47,h*.48,h*.26,w*.47,h*.48,Math.hypot(w,h)*.58);
    corners.addColorStop(0,'#fffde300');corners.addColorStop(.56,'#48665805');
    corners.addColorStop(1,'#213d3fc4');
    const edge=red.createRadialGradient(w*.5,h*.5,h*.18,w*.5,h*.5,Math.hypot(w,h)*.53);
    edge.addColorStop(0,'#f5331800');edge.addColorStop(.56,'#ef581c05');edge.addColorStop(1,'#af1816da');
    red.fillStyle=edge;red.fillRect(0,0,w,h);
    const light=b.createLinearGradient(0,h*.05,w*.83,h);
    light.addColorStop(0,'#fff0b02b');light.addColorStop(.35,'#fff4a007');
    light.addColorStop(.75,'#19393e04');light.addColorStop(1,'#21444e22');
    b.fillStyle=light;b.fillRect(0,0,w,h);
    b.fillStyle=corners;b.fillRect(0,0,w,h);
  }
  setZoom(delta){
    this.goalZoom=clamp(this.goalZoom*Math.exp(-clamp(delta,-215,215)*.00114),WIDE_ZOOM,1.53);
  }
  draw(){
    const c=this.c,g=this.game,art=this.art,p=g.p,cam=g.cam;
    const W=c.canvas.width,H=c.canvas.height;
    const t=g.time;
    const framing=cam.arenaZoom??1;
    if(Math.abs(this.zoom-this.goalZoom)>.0001||this.arenaFactor!==framing){
      this.zoom+=(this.goalZoom-this.zoom)*(1-Math.exp(-15*min(.075,t-this.prevTime)));
      this.arenaFactor=framing;this.scale=this.baseScale*this.zoom*framing;
      this.w=innerWidth/this.scale;this.h=innerHeight/this.scale;
      cam.halfW=this.w*.5;cam.halfH=this.h*.5/DEPTH;
    }
    this.prevTime=t;
    const view=g.feedback.focusView(g),unit=this.scale*this.ratio;
    const s=unit*view.zoom;
    const shake=g.fx.reduced?0:g.fx.shake*g.fx.shakeScale;
    const shx=cos(g.fx.shakeA)*shake*sin(t*152)+shake*.33*sin(t*231);
    const shy=sin(g.fx.shakeA)*shake*cos(t*167)+shake*.35*cos(t*213);
    c.setTransform(s,0,0,s,W*.5-s*(cam.x+shx)-unit*view.dx,H*.5-s*(cam.y*DEPTH+shy)-unit*view.dy);
    const matrix=c.getTransform();
    c.inkWash=g.feedback.focus?.big&&!g.fx.reduced?ease(view.u,.83,.26):0;
    this.ground.draw(c,g,this.w,this.h);
    const props=[],queue=[],impacts=[];
    for(const e of g.land.props){
      if(culled(e)||abs(e.x-cam.x)>cam.halfW+e.w||abs(e.y-cam.y)>cam.halfH+e.h/DEPTH+15)continue;
      props.push(e);if(!e.dead&&(!e.germ||g.time-e.germ>e.span*.81))this.ground.scatter(c,e);
    }
    for(const e of props)if(!stone(c,g,e,true))propShadow(c,e,g,art);
    for(const e of props){
      if(e.kind==='pit'||e.kind==='lotus')prop(c,e,g,art);else queue.push(e);
    }
    if(g.jianghu)queueField(c,g,queue);
    if(g.passage)art.drawFerry?.(c,g,art,g.passage.gate);
    if(g.passage?.gates)for(const site of Object.values(g.passage.gates)){
      if(abs(site.x-cam.x)<cam.halfW+220&&abs(site.y-cam.y)<cam.halfH+320)
        queue.push({realm:site,y:site.y-46});
    }
    groundFx(c,g,art);skillFloor(c,g);
    for(const e of g.land.animals)if(!culled(e)&&abs(e.x-cam.x)<cam.halfW+86&&abs(e.y-cam.y)<cam.halfH+118)queue.push(e);
    for(const e of g.foes){
      if(abs(e.x-cam.x)>cam.halfW+158||abs(e.y-cam.y)>cam.halfH+209)continue;
      queue.push(e);
    }
    if(!p.down)heroShadow(c,p);
    this.ground.airPass(c,g,this.w,this.h,false);
    if(g.travel)for(const shrine of nearbyShrines(g.land,p.x,p.y))queue.push({shrine,y:shrine.y});
    queue.sort((a,b)=>a.y-b.y);
    for(const e of queue){
      if(e.house||e.streetSign)paintStreet(c,g,e);
      else if(e.realm){
        const s=e.realm;
        gateMark(c,s.kind,s.x,s.y*DEPTH,1,opened(g.passage.volumes[s.kind]),g.fx.reduced?0:g.time);
      }else if(e.shrine)drawShrine(c,g,art,e.shrine,g.travel.remaining(e.shrine.id));
      else if(e.encounter)vignette(c,g,e.encounter);
      else if(e.person)person(c,g,e.person);
      else if(e.animal)animal(c,e,g,art);
      else if(e.mat==='shade'){if(!this.ground.actor?.(c,g,e)){
        if(e.elite)spirit(c,e,g,art,impacts);else maskSpirit(c,e,g,art);
      }}
      else scenery(c,g,e,art);
    }
    let crowd=0;
    for(const e of g.foes)if(!e.dead){
      const d2=(e.x-p.x)**2+(e.y-p.y)**2;
      crowd+=1-ease(d2,36**2,104**2);
    }
    if(crowd>.02&&!p.down){
      const a=clamp(crowd*.31);
      glow(c,p.x,p.y*DEPTH-51*HERO_SCALE,49,'#ffedbc',a*.53,1.32);
      glow(c,p.x+2,p.y*DEPTH-80*HERO_SCALE,31,'#fff8da',a*.41);
    }
    c.inkWash=0;
    for(const ghost of g.fx.ghosts){
      c.globalAlpha=(ghost.life/ghost.max)**1.44*.33;
      drawHero(c,ghost,ghost.weapon.color,this.costumes);
    }
    c.globalAlpha=1;
    const portrait=g.feedback.focus?.big&&!g.fx.reduced;
    if(portrait)c.globalAlpha=1-.75*view.strength;
    for(const trail of g.fx.trails)slash(c,trail,g,this.battleInk?.wash);
    c.globalAlpha=1;
    flashLayer(c,g);
    if(impacts.length&&!portrait)contactMasks(c,g,art,impacts);
    motes(c,g);
    inkPortrait(this,matrix,view);
    for(const e of g.foes)if(e.move?.kind==='arrow'&&e.state==='rush'&&!e.dead)drawArrow(c,e.move);
    for(const arrow of g.arrows||[])if(arrow.move)drawArrow(c,arrow.move);
    drawHero(c,p,null,this.costumes);
    vitality(c,g);
    frontFx(c,g);
    this.ground.airPass(c,g,this.w,this.h,true);
    c.resetTransform();
    c.drawImage(this.film,0,0,W,H);
    worldMood(c,g,W,H);
    if(g.hurtFlash>0||p.hp<=p.maxHP*.4){
      const health=p.hp/p.maxHP,pulse=g.fx.reduced?0:g.feedback.pulse/.45;
      const danger=p.down?0:health<=.1?.31:health<=.2?.19:health<=.4?.072:0;
      c.globalAlpha=clamp(g.hurtFlash*(g.fx.reduced?1.3:2.4)+danger*(1+.71*pulse));
      c.drawImage(this.hurt,0,0,W,H);c.globalAlpha=1;
    }
    // Very short warm exposure compensation in addition to the local flares.
    if(g.fx.light>.025&&!g.fx.reduced){
      c.globalAlpha=.047*g.fx.light;c.fillStyle='#fff4bc';c.fillRect(0,0,W,H);c.globalAlpha=1;
    }
    c.setTransform(matrix);
    floaters(c,g,view,this.battleInk);combatSigns(c,g,this.ratio);c.resetTransform();
    if(!g.jianghu?.dialog)skillDeck(c,g);
  }
}
