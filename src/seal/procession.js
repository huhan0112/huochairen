import {dressAppearance} from '../glamour.js';
// Six-second passage into the seal. This small stage has its own clock,
// skeleton and cloth. There is no encounter, damage or gameplay RNG here.
import {fighter} from '../game.js';
import {poseAt,cloth,changePose} from '../rig.js';
import {strideSpan} from '../gait.js';
import {drawHero,heroShadow,costumeSurfaces} from '../swordsman.js';
import {advanceDrape,setLook} from '../drape.js';
import {BY_ID,SWORDS} from '../weapons.js';
import {STEEL} from '../field-kit.js';
import {animal} from '../entities.js';
import {HERO_SCALE,DEPTH,STEP,TAU,clamp,ease,cos,sin,mix} from '../math.js';
import {sprite,glow,gleam,oval,line} from '../paint.js';
import {greatTree,mapleLeaf} from './grove.js';

export const INTRO_SECONDS=6;
const {min,max}=Math;
function water(c,t){
  // Reflections stay on the winding channel, including during camera pushes.
  c.save();c.lineWidth=1.3;
  for(const [x,y,r] of [[350,207,46],[270,295,24],[84,460,26],[122,641,33],[34,804,19]]){
    for(let j=0;j<3;j++){
      const u=(t*.55+j/3)%1;
      c.globalAlpha=sin(u*Math.PI)*.76;c.strokeStyle='#fff9cd';
      c.beginPath();c.ellipse(x+3*sin(t+j),y+u*6,r*(.24+.77*u),r*(.09+.23*u),0,j*2+t*.22,j*2+t*.22+3.6);c.stroke();
    }
  }
  c.restore();
}
function rays(c,w,h,t,strength){
  c.save();c.globalCompositeOperation='screen';
  for(let j=0;j<6;j++){
    const x=w*(.07+.085*j+.015*sin(t*.74+j)),length=h*(.71+.077*cos(j*17)),d=w*(.014+.016*(1+sin(j*42)));
    c.save();c.translate(x,0);c.transform(1,0,.79,1,0,0);
    const beam=c.createLinearGradient(0,0,0,length);
    beam.addColorStop(0,'#ffd27b');beam.addColorStop(1,'#ffed9700');
    c.globalAlpha=(.12+.068*sin(j*11+t))*strength;
    c.fillStyle=beam;c.beginPath();c.moveTo(-d,0);c.lineTo(d,0);
    c.lineTo(d*2,length);c.lineTo(-d*2,length);c.fill();c.restore();
  }
  c.restore();
}
function lantern(c,a,x,y,s,v,t){
  c.save();c.translate(x,y);c.scale(s,s);
  oval(c,9,0,32,9,'#291e1c42');sprite(c,a.lamp,60,85);
  if(v>0){
    const intensity=v*(.94+.05*cos(t*7+x));
    glow(c,0,-48,76,'#ffac27',.91*intensity);
    glow(c,0,-48,26,'#fff68e',intensity);
    c.globalAlpha=v;c.fillStyle='#fff2a2';c.fillRect(-6,-54,12,11);
  }
  c.restore();
}
function leafStream(c,t,x0,y0,x1,y1,energy,reduced){
  const point=u=>[mix(x0,x1,u),mix(y0,y1,u)-sin(TAU*u)*48-39*sin(Math.PI*u)];
  c.save();c.globalAlpha=.28*energy;
  if(energy>.05)line(c,Array.from({length:74},(_,i)=>point(i/73)),'#fff5a5',2);
  for(let i=0;i<50;i++){
    const u=(i*.61803+t*(.044+.23*energy+.033*sin(i*5)))%1;
    const [x,y]=point(u),s=sin(Math.PI*u);
    c.globalAlpha=s*(.67+.32*energy);
    mapleLeaf(c,x+s*32*sin(i*81+t*2),y+s*31*cos(i*11+3*t),3.4+4.1*(1+sin(i*17))*.5,
      i+2*t,i%3?'#c93113':'#ef7f16');
    if(i%4===0&&energy&&!reduced)gleam(c,x,y,6*energy,t+i,'#ffef8c');
  }
  c.restore();
}
function curtain(c,w,h,u){
  if(u<=0)return;
  // Layered, dry-brushed edges cover the lens before the location changes.
  c.save();
  for(let i=0;i<3;i++){
    const v=clamp(1.4*u-.13*i),top=h*(1.14-1.37*v);
    c.fillStyle=['#192c2fa3','#0e2227cc','#091a1d'][i];
    c.beginPath();c.moveTo(0,h);
    for(let k=0;k<=110;k++){
      const x=k/110;
      const y=top+h*(.032*sin(28*x+i)+.043*cos(18*x+v)+.018*sin(k*47)+.11*(.5-x));
      c.lineTo(w*x,y);
    }
    c.lineTo(w,h);c.fill();
  }
  c.restore();
}

export class Procession{
  constructor(canvas,stone,art,banks){
    this.canvas=canvas;this.stone=stone;this.art=art;this.banks=banks;
    this.ctx=canvas.getContext('2d',{alpha:false});this.surfaces=costumeSurfaces();
    this.resize();
  }
  resize(){
    const w=innerWidth,h=innerHeight,d=min(devicePixelRatio||1,2,Math.sqrt(3300000/(w*h)));
    this.canvas.width=Math.round(w*d);this.canvas.height=Math.round(h*d);
    this.W=w;this.H=h;this.d=d;
  }
  cast(state){
    this.p=fighter();
    const p=this.p,mask=dressAppearance(p,state.gear,state.series,state.book?.glamour);
    p.weapon=state.gear[5]>=0?STEEL:SWORDS[state.travel?.sword??state.sword??0];
    p.a=p.moveA=-.493;p.pose=null;p.silk=null;p.feet=null;p.pose=poseAt(p);
    cloth(p,STEP);setLook(p,state.travel?.look??mask);
    this.actorTime=0;this.walkSpan=undefined;this.drawn=false;
  }
  actor(t,pathX,pathY){
    const p=this.p;
    // Move in the same world coordinate system as planted ankles, tassel
    // and silk. The camera only projects the result. Renormalise on rotate.
    const span=Math.hypot(pathX,pathY);
    const heading=Math.atan2(pathY,pathX);
    if(this.walkSpan!==undefined&&this.walkSpan!==span){
      const u=ease(this.actorTime,.55,3.1);
      p.x=pathX*u;p.y=pathY*u;
      p.plantL=p.plantR=p.silk=p.feet=p.knot=null;
      p.pose=poseAt(p);cloth(p,STEP);
    }
    this.walkSpan=span;
    while(this.actorTime+STEP*.5<t){
      this.actorTime+=STEP;
      const now=this.actorTime,u=ease(now,.55,3.1);
      const nextX=pathX*u,nextY=pathY*u;
      const step=Math.hypot(nextX-p.x,nextY-p.y);
      p.a=p.moveA=mix(heading,-.493,ease(now,2.43,3.67));
      p.run=ease(step/STEP,2,98);p.strideLength=strideSpan(step/STEP);
      p.phase+=step/p.strideLength;p.clock+=STEP;
      p.vx=(nextX-p.x)/STEP;p.vy=(nextY-p.y)/STEP;p.travel=step;p.transition+=STEP;
      p.x=nextX;p.y=nextY;
      if(!this.drawn&&now>=4.06){
        this.drawn=true;changePose(p,.23);
        p.action={kind:'attack',cut:BY_ID.rise,rate:1,dir:p.a,dur:1.12,t:0,swung:true};
      }
      if(p.action)p.action.t=min(p.action.dur*.68,now-4.06);
      p.pose=poseAt(p);cloth(p,STEP);if(p.look)advanceDrape(p,STEP);
    }
  }
  paint(seconds,reduced=false,idle=0){
    const c=this.ctx,a=this.art,p=this.p;
    const t=reduced?0:seconds+idle;
    const v=seconds,ratio=this.W/this.H;
    const s=max(this.W/1672,this.H/941),w=this.W/s,h=this.H/s;
    const portrait=ratio<1,skinny=ratio<.72;
    // Recompose the foreground for tall windows, rather than shrinking
    // a landscape screenshot or hiding the shrine off the right edge.
    const focalX=portrait?.65:ratio<1.45?.681:.709;
    const treeX=w*focalX,treeY=h*(portrait?.46:.414);
    const tw=min(w*(portrait?1.03:.659),h*1.38);
    const scale=tw/1090,sealY=treeY-tw*.0648;
    const sealX=treeX+tw*.0042;
    const hx=w*(portrait?.25:.264)+w*.187*ease(v,.55,3.1);
    const hy=h*(portrait?.637:.722)-h*(portrait?.098:.159)*ease(v,.55,3.1);
    // A close opening on the stream hands the eye to the light on the seal.
    const early=ease(v,0,.82)*ease(v,2.6,1.05),push=ease(v,2.46,5.67);
    const z=reduced?1:1+early*.22+push*.43;
    const focusX=mix(w*.27,treeX,push),focusY=mix(h*.31,treeY,push);
    const ox=(1-z)*focusX,oy=(1-z)*focusY;
    c.setTransform(this.d*s,0,0,this.d*s,0,0);
    c.save();c.translate(ox,oy);c.scale(z,z);
    const bgx=-(1672-w)*(portrait?.191:.42),bgy=-(941-h)*.42;
    c.save();c.translate(bgx,bgy);
    c.drawImage(this.banks,0,0,1672,941);water(c,t);
    const run=ease(v,2,3.85),look=ease(v,.9,1.65),g={time:t};
    const deer={kind:'deer',x:358+run*158,y:(211-run*239)/DEPTH,w:98,a:-.18,scale:1.29,
      phase:-t*.87+look*1.86,speed:124*ease(v,1.95,2.32),anim:run*13.5,flash:0};
    animal(c,deer,g,a);
    if(w>990)animal(c,{kind:'hare',x:1346+run*127,y:(781+run*173)/DEPTH,w:53,
      a:0,scale:1.05,phase:.2,speed:run*134,anim:run*21,flash:0},g,a);
    c.restore();
    const wake=ease(v,2.56,4.21),split=ease(v,4.05,5.29);
    if(!skinny)for(let i=0;i<14;i++){
      const ang=.23+i*.20;
      c.save();c.translate(treeX+247*scale*cos(ang),treeY+127*scale*sin(ang));c.rotate(.3*sin(i*63));
      c.scale(scale,scale);c.drawImage(a.rock.base,-17,-10,34,18);
      c.restore();
    }
    greatTree(c,a,treeX,treeY,tw,t,.31+.69*wake,{tags:false,breakSeal:split,leafCount:reduced?0:18});
    for(const side of [-1,1])lantern(c,a,treeX+side*197*scale,treeY+(side<0?59:91)*scale,scale,
      seconds?ease(v,side<0?2.14:2.59,side<0?2.75:3.28):.41,t);
    rays(c,w,h,t,.7+wake);
    const k=min(1.39,h/627,w/536);
    this.actor(seconds,w*.187/(k*HERO_SCALE),-h*(portrait?.098:.159)/(k*HERO_SCALE*DEPTH));
    c.save();c.translate(hx,hy);c.scale(k,k);c.translate(-p.x,-p.y*DEPTH);
    heroShadow(c,p);drawHero(c,p,null,this.surfaces);c.restore();
    leafStream(c,t,hx+41*k,hy-22*k,sealX,sealY,wake,reduced);
    if(split>0){
      glow(c,sealX,sealY,151*scale,'#fff6a4',split*.67);
      gleam(c,sealX,sealY,62*split*scale,t,'#ffdf6d');
    }
    c.restore();
    if(!seconds){
      this.stone.style.left=sealX*s+'px';this.stone.style.top=sealY*s+'px';
    }else{
      if(!reduced)for(let i=0;i<9;i++){
        const u=clamp((v-4.37-.097*i)/1.01);
        if(u>0&&u<1)mapleLeaf(c,mix(sealX,(.5+.76*sin(7*i))*w,u),mix(sealY,(.52+.7*cos(3*i))*h,u),
          10+59*u*u,7*u+i,i%2?'#bf3119':'#9d2011');
      }
      curtain(c,w,h,ease(v,5.31,5.99));
    }
    c.resetTransform();
  }
}
