import {realmPainting} from './chronicle/ink.js';
import {hudGoal} from './mainline.js';
import {heroRealm,worldOf,realmAt,realmLabel,isBoundaryLevel,growthHint} from './chronicle/realms.js';
import {skillFor} from './skills.js';
import {injuryName} from './scroll-record.js';
import {glanceable} from './riposte.js';
import {barrier,progressLabel,volumeAt} from './realms/journey.js';
import {RANKS,GIFTS,preview,need} from './growth.js';
import {PI,TAU,cos,sin,max,min,clamp,frac,ease,mix,hypot,DEPTH,HERO_SCALE} from './math.js';
import {glow,gleam,oval,line,poly,offscreen,spear} from './paint.js';
import crystal from '../art/shards.png';

const brush='"Scroll Brush","KaiTi",serif',book='"Songti SC",SimSun,serif',numbers='Georgia,"Microsoft YaHei",sans-serif';
const pearl='#fff5d9',gold='#f7ce87',pale='#cbded6';
function text(c,t,x,y,size,col=pearl,font=book,weight=500,width=Infinity){
  c.textAlign='center';c.textBaseline='middle';c.font=weight+' '+size+'px '+font;
  c.fillStyle=col;if(Number.isFinite(width))c.fillText(t,x,y,width);else c.fillText(t,x,y);
}
function diamond(c,x,y,r,color){
  poly(c,[[x,y-r],[x+r*.68,y],[x,y+r],[x-r*.68,y]],color);
}
function ornament(c,x,y,r,col=gold){
  for(const s of [-1,1]){
    const x1=x+s*r;
    spear(c,x1,y,x1+105*s,y,1.1,col);
    diamond(c,x1-s*8,y,5,col);
    diamond(c,x1+s*7,y,3,col);
  }
}
export async function loadShards(){
  const img=new Image();img.src=crystal;await img.decode();
  return GIFTS.map((_,i)=>{
    const x=[300,763,1234,296,765][i],y=i<3?0:512;
    const part=offscreen(348,512),p=part.getContext('2d',{willReadFrequently:true});
    p.drawImage(img,x-174,y,348,512,0,0,348,512);
    return part;
  });
}
// Keeps combat imagery immutable while the ceremony uses a separate clock.
export class Ceremony{
  constructor(renderer,shards){
    this.r=renderer;this.shards=shards;
    this.g=renderer.game;this.cards=this.g.run.choices.slice();
    this.level=this.g.run.level;this.world=worldOf(this.g);
    this.realm=realmAt(this.level,this.world);this.boundary=isBoundaryLevel(this.level);
    // A returned traveller may already have settled this chapter. Read the
    // saved objective once, after settlement, instead of guessing by rank.
    if(this.boundary&&this.g.saga&&this.g.jianghu?.towns)this.next=hudGoal(this.g);
    this.hint=growthHint(this.g);this.stats=this.g.run.stats;
    const kit=this.g.travel;
    this.descriptions=this.cards.map(card=>preview(this.stats,card,kit?.fitted?kit.attributes(this.g.run,card):undefined));
    this.fast=this.g.fx.reduced;
    this.time=0;this.out=0;this.choice=-1;this.hover=-1;this.hot=[0,0,0];
    this.capture();
  }
  capture(){
    const r=this.r,c=r.c,g=this.g;
    r.draw();
    const w=this.w=c.canvas.width,h=this.h=c.canvas.height;
    this.tall=w/h<.98;
    this.scale=this.tall?min(w/416,h/726):min(w/1110,h/704);
    this.col=clamp(w/this.scale*.25,295,346);
    this.origin=[(g.p.x-g.cam.x)*r.scale*r.ratio/this.scale,((g.p.y-g.cam.y)*DEPTH-57*HERO_SCALE)*r.scale*r.ratio/this.scale];
    this.frame=offscreen(w,h);
    this.frame.getContext('2d').drawImage(c.canvas,0,0);
    this.shade=offscreen(w,h);
    const d=this.shade.getContext('2d');
    d.fillStyle='#122325';d.fillRect(0,0,w,h);
    d.filter='blur('+Math.ceil(this.scale*4)+'px) saturate(.68)';
    d.drawImage(c.canvas,-16,-16,w+32,h+32);
    d.filter='none';
    const tint=d.createRadialGradient(w*.5,h*.46,0,w*.5,h*.46,hypot(w,h)*.54);
    tint.addColorStop(0,'#092222d6');tint.addColorStop(.63,'#061c20d2');tint.addColorStop(1,'#07161beb');
    d.fillStyle=tint;d.fillRect(0,0,w,h);
  }
  at(x,y){
    const dx=(x/innerWidth-.5)*this.w/this.scale,dy=(y/innerHeight-.5)*this.h/this.scale;
    if(this.tall){
      const i=Math.round((dy-34)/148)+1;
      return i>=0&&i<3&&Math.abs(dx)<189&&Math.abs(dy-34-(i-1)*148)<68?i:-1;
    }
    const k=Math.round(dx/this.col);
    return Math.abs(k)<=1&&Math.abs(dx-k*this.col)<this.col*.467&&dy>-174&&dy<268?k+1:-1;
  }
  ready(){return this.choice<0&&this.time>=(this.fast?.16:.56)}
  skip(){
    if(!this.boundary||this.choice>=0)return;
    this.time=Math.max(1.75,this.time);this.fast=true;
  }
  choose(i){
    if(!this.ready()||!this.cards[i])return false;
    this.choice=i;this.out=0;
    const [k,r]=this.cards[i];
    this.g.take(i);
    this.g.sound('take',.93+.082*r);
    const p=this.g.p,col=GIFTS[k].hue;
    this.g.fx.ring(p.x,p.y,8,124,col,.36);
    this.g.fx.flash(p.x,p.y,48,42,p.a,col,.14);
    return true;
  }
  update(dt){
    this.time+=dt;
    for(let i=0;i<3;i++)this.hot[i]=mix(this.hot[i],this.hover===i?1:0,1-Math.exp(-15*dt));
    if(this.choice<0)return false;
    this.out+=dt;
    return this.out>=(this.fast?.13:.36);
  }
  draw(){
    const c=this.r.c,t=this.time,w=this.w,h=this.h;
    const q=this.choice<0?0:clamp(this.out/(this.fast?.13:.36));
    const fade=ease(t,this.fast?0:.14,this.fast?.14:.47)*(1-ease(q,.16,.96));
    c.save();c.resetTransform();
    if(fade<1)c.drawImage(this.frame,0,0);
    if(fade>0){c.globalAlpha=fade;c.drawImage(this.shade,0,0);c.globalAlpha=1}
    c.translate(w/2,h/2);c.scale(this.scale,this.scale);
    const [ox,oy]=this.origin;
    if(!this.fast&&t<.68){
      const a=clamp(t/.68);
      c.save();c.translate(ox,oy);c.globalAlpha=1-ease(a,.35,1);
      for(let i=0;i<34;i++){
        const u=TAU*i/34+1.8*a,r=(120+i%4*26)*(1-ease(a,0,.43));
        gleam(c,r*cos(u),r*.76*sin(u),4+(i%3)*2,u,gold);
      }
      const size=ease(a,.21,1)*490;
      c.strokeStyle='#ffe6a5';c.lineWidth=2.3;
      for(const d of [0,11,53]){
        c.beginPath();c.ellipse(0,36,size+d,(size+d)*.54,0,0,TAU);c.stroke();
      }
      glow(c,0,0,175,gold,.76*sin(a*PI));
      gleam(c,0,0,128*sin(a*PI),.08,gold);c.restore();
    }
    if(fade>.001){
      c.save();c.globalAlpha=fade;
      const offset=this.fast?0:16*(1-fade);
      const label=realmLabel(this.level,this.world);
      if(this.boundary){
        c.save();c.translate(0,-264+offset);realmPainting(c,this.realm,t,this.fast,this.tall,this.world);c.restore();
        text(c,'破境 · '+label,0,-266+offset,this.world?40:48,pearl,brush,500,this.tall?298:390);
        text(c,this.realm.principle,0,-207+offset,this.tall?14:20,gold,book,600,this.tall?392:995);
      }else{
        text(c,label,0,-265+offset,this.world?41:55,pearl,brush);
        if(!this.tall)ornament(c,0,-265+offset,this.world?221:139);
        text(c,'凝聚碎片　·　'+this.hint,0,-205+offset,this.tall?15:19,gold,book,600);
      }
      if(this.boundary){
        const dest=this.next?'下一步 · '+this.next.chapter+'　'+this.next.step:this.realm.insight;
        text(c,dest,0,this.tall?279:297,this.tall?16:19,gold,book,600,this.tall?385:990);
      }
      const skip=this.boundary&&!this.fast&&t<1.75?'     ·     空格略过演出':'';
      text(c,this.tall?'点选碎片    ·    战斗已暂停':'按 1 / 2 / 3 或点击选择     ·     战斗已暂停'+skip,0,this.boundary&&!this.tall?327:307,16,'#c4d3cd',numbers);
      c.restore();
    }
    for(let i=0;i<3;i++)this.tall?this.row(c,i,fade,q):this.card(c,i,fade,q);
    if(q>.08&&!this.fast){
      const k=this.cards[this.choice][0],x=this.tall?-108:(this.choice-1)*this.col;
      const y=this.tall?34+(this.choice-1)*148:-50;
      const col=GIFTS[k].hue;
      for(let i=0;i<50;i++){
        const t0=clamp((q-.08-i%6*.026)/.758),f=ease(t0),angle=i*2.4;
        const d=(27+(i*13%90))*sin(t0*PI);
        const px=mix(x,ox,f)+cos(angle)*d,py=mix(y,oy,f)+sin(angle)*d-75*sin(f*PI);
        c.globalAlpha=sin(t0*PI);
        gleam(c,px,py,3+i%7,angle,col);
      }
      c.globalAlpha=1;glow(c,ox,oy,139,col,sin(ease(q,.4,1)*PI));
    }
    c.restore();
  }
  // In portrait retain the full stat preview and a broad finger target.
  // Both orientations use the same three cards and the same choice clock.
  row(c,i,fade,q){
    const [kind,tier]=this.cards[i],rank=RANKS[tier],gift=GIFTS[kind],hot=this.hot[i];
    const picked=this.choice===i,desc=this.descriptions[i];
    const show=this.fast?fade:ease(this.time,.17+i*.054,.48+i*.054);
    c.save();c.translate(0,34+148*(i-1));
    c.globalAlpha=show*(1-ease(q,picked?.22:.06,picked?.89:.52));
    const grad=c.createLinearGradient(-192,0,192,0);
    grad.addColorStop(0,'#162c2a00');grad.addColorStop(.32,'#193932a1');
    grad.addColorStop(.82,'#0d2628a4');grad.addColorStop(1,'#0d222200');
    c.fillStyle=grad;c.fillRect(-193,-66,386,132);
    for(const sign of [-1,1])spear(c,0,sign*66,sign*182,sign*66,1,'#daa96794');
    c.save();c.translate(-108,this.fast?0:sin(this.time*2+i*2)*3);
    const z=1+.07*hot+(picked?.19*q:0);c.scale(z,z);
    glow(c,0,0,79,gift.hue,.38);
    c.strokeStyle=rank.hue+'92';c.lineWidth=1.2;c.beginPath();c.arc(0,0,52,.22,TAU-.32);c.stroke();
    c.drawImage(this.shards[kind],-31,-47,63,94);
    gleam(c,9,-35,this.fast?6:7+3*sin(this.time*4+i),.1,rank.hue);c.restore();
    text(c,gift.name,28,-34,31,pearl,brush);text(c,rank.name,104,-35,16,rank.hue,book,600);
    text(c,desc[0],63,5,21,gift.hue,numbers,600);text(c,desc[1],63,37,16,'#e5e8db',numbers);
    c.restore();
  }
  card(c,i,fade,q){
    const [kind,tier]=this.cards[i],rank=RANKS[tier],gift=GIFTS[kind];
    const t=this.time,hot=this.hot[i],selected=this.choice===i,col=rank.hue;
    const f=this.fast?fade:ease(t,.22+i*.065,.64+i*.065);
    if(f<=0)return;
    const alpha=selected?1-ease(q,.02,.42):1-ease(q,0,.63);
    const x=(i-1)*this.col;
    const flow=this.fast?0:sin(t*1.93+i*1.7);
    const opacity=this.choice<0&&this.hover>=0&&this.hover!==i?.79:1;
    c.save();
    c.globalAlpha=f*opacity*alpha;
    c.translate(x,0);
    glow(c,0,34,190,gift.hue,.064+.09*hot,1.64);
    if(fade>.001){
      c.save();c.globalAlpha*=fade;
      if(i<2){
        const x=this.col*.5;
        spear(c,x,47,x,-133,1,'#dec28868');spear(c,x,47,x,236,1,'#dec28868');
        diamond(c,x,47,6,'#dec288ad');
      }
      const desc=this.descriptions[i];
      text(c,gift.name,0,93,43,pearl,brush);
      text(c,rank.name,0,134,18,col,book,600);
      for(let j=0;j<=tier;j++){
        diamond(c,-33-j*9,133,4,col);diamond(c,33+j*9,133,4,col);
      }
      text(c,desc[0],0,178,24,gift.hue,numbers,600);
      text(c,desc[1],0,209,17,'#e5e8db',numbers);
      c.translate(0,254);
      c.beginPath();c.moveTo(0,-20);c.lineTo(20,0);c.lineTo(0,20);c.lineTo(-20,0);c.closePath();
      c.fillStyle=hot>.5?col:'#102b2b82';c.fill();c.lineWidth=1.3;c.strokeStyle=col;c.stroke();
      text(c,String(i+1),0,1,19,hot>.5?'#0d2b2b':pearl,numbers,600);
      c.restore();
    }
    const fly=this.fast?0:1-f;
    c.translate(-x*fly,-55+fly*90+flow*5-hot*9-(selected?0:18*q));
    const z=(.23+.77*f)*(1+.115*hot)*(selected?1+.48*q:1-.5*q);
    c.scale(z,z);
    c.rotate(fly*(i-1)*.66);
    glow(c,0,0,150,gift.hue,.26+.1*hot+.034*tier);
    glow(c,0,90,97,col,.26,.135);
    c.save();
    const angle=this.fast?0:t*.18;
    c.rotate(angle);
    for(let n=0;n<2;n++){
      c.beginPath();
      c.arc(0,0,92+5*n,n*PI+.11,n*PI+2.69);
      c.strokeStyle=col+(hot>.2?'ad':'6a');c.lineWidth=n?1.2:.9;c.stroke();
      for(const s of [0,PI]){
        c.save();c.rotate(s+n*1.2);
        diamond(c,0,93+5*n,n?2.7:4.5,col);c.restore();
      }
    }
    c.restore();
    const n=this.fast?4:14+tier*8;
    for(let j=0;j<n;j++){
      const a=j*2.4+angle*(1+j%3);
      const y=frac((this.fast?0:t*.26)+j*.438);
      const r=66+(j*37)%58;
      c.save();c.globalAlpha*=sin(y*PI)*.84;
      const px=cos(a)*r,py=117-230*y;
      if(j%6===0)gleam(c,px,py,4+j%5,a,col);
      else oval(c,px,py,1.18,1.76,j%3?col:gift.hue,a);
      c.restore();
    }
    c.scale(1-.73*sin(fly*PI),1);
    c.imageSmoothingQuality='high';
    c.drawImage(this.shards[kind],-60,-88,120,176);
    const glint=(this.fast?.35:Math.pow(max(0,sin(t*2.86+i)),6));
    gleam(c,19,-67,5+glint*17,.12,col);
    c.restore();
  }
}
export function motes(c,g){
  const p=g.p;
  c.save();
  for(const e of g.lights){
    const t=clamp((g.time-e.at)/.42),f=ease(t,.2,1);
    const sway=sin(t*PI),k=e.size;
    const x=mix(e.x,p.x,f)+cos(e.angle)*sway*36;
    const y=mix(e.y*DEPTH-24,p.y*DEPTH-56*HERO_SCALE,f)+sin(e.angle)*sway*28-sway*28;
    const col=k>2?'#ffc255':'#78fff1';
    c.globalAlpha=g.fx.reduced?.55:.95;
    glow(c,x,y,11*k,col,.82);
    oval(c,x,y,1.7*k,1.7*k,'#fffada');
    if(!g.fx.reduced)spear(c,x,y,x+(e.x-x)*.095,y+(e.y*DEPTH-24-y)*.105,1.13*k,col);
  }
  c.restore();
}
export function progress(c,g,pause=false,touch=false){
  const w=c.canvas.width,h=c.canvas.height;
  const s=touch?min(w/393,max(h/590,min(w/720,h/420)),(devicePixelRatio||1)*1.18):min(w/860,h/620);
  const extent=min(w/s*(touch?.391:.235),308);
  const level=g.run.level,ceiling=need(level),amount=ceiling?g.run.xp/ceiling:1;
  const a=clamp(1-(g.time-g.lastEarn)/.56);
  c.save();c.resetTransform();c.translate(w/2,h-24*s);c.scale(s,s);
  if(!ceiling){
    glow(c,0,0,104,'#102e2a',.75,.21);
    text(c,heroRealm(g)+' · 圆满',0,0,15,pearl,numbers,600);
  }else{
    glow(c,0,0,extent+138,'#152f2d',.54,.115);
    const start=-extent+(worldOf(g)?148:94),end=extent-77;
    const full=barrier(g.passage,level)&&amount>=1,b=volumeAt(level);
    const total=full?(b?progressLabel(g.passage,b):['圆满 · 取铜','圆满 · 采珠','圆满 · 问钟','齐备 · 开脉'][g.passage.stage]):g.run.xp+' / '+ceiling;
    const lx=-extent+(worldOf(g)?66:33),rx=extent-9;
    glow(c,lx,0,59,'#0e2827',.68,.38);glow(c,rx,0,80,'#0e2827',.69,.29);
    c.shadowColor='#102320';c.shadowBlur=3*s;
    text(c,heroRealm(g),lx,0,15,pearl,book,700);
    text(c,total,rx,0,14,pearl,numbers,600);
    line(c,[[start,0],[end,0]],'#17342fe3',6);
    c.shadowBlur=0;
    line(c,[[start,0],[end,0]],'#5e8477',2.8);
    const fill=mix(start,end,clamp(amount));
    if(fill>start)line(c,[[start,0],[fill,0]],'#ffdb87',3.5);
    diamond(c,start-4,0,4,gold);diamond(c,end+4,0,4,gold);
    if(a>0&&!g.fx.reduced)glow(c,fill,0,25,'#ffe793',a,.6);
    diamond(c,fill,0,5,pearl);
    if(g.survey&&g.time-g.survey.at<1.15&&!pause&&g.age>5.5){
      const dt=g.time-g.survey.at;
      c.save();c.globalAlpha=ease(dt,1.15,.62)*ease(dt,0,.1);
      c.translate(start+44,g.fx.reduced?-22:-17-8*ease(dt,0,.92));
      glow(c,0,0,81,'#102827',.84,.25);
      text(c,(g.survey.site?'发现地标':g.survey.road?'行战':'探图')+'  +'+g.survey.xp,0,0,13.5,'#d6ffed',numbers,600);
      c.restore();
    }
  }
  // Tour stops use this row for their own interaction and travel hints.
  if(!pause&&!g.saga&&g.age<5.5&&!g.jianghu?.demo&&!g.deathNotice&&!g.stats.downs&&!g.travel?.find){
    c.globalAlpha=ease(g.age,5.5,3.8);
    glow(c,0,-36,302,'#102827',.82,.083);
    text(c,touch?'按住挥剑  ·  点「弹」格挡  ·  阵亡重置修为和碎片':'左键挥剑  ·  右键弹反  ·  Shift 闪避  ·  T 山河图  ·  1 / 2 / 3 换武器',0,-36,14.5,pearl,numbers);
    c.globalAlpha=1;
  }
  if(g.deathNotice>0&&!pause){
    const mode=g.scroll?'普通画卷':'临时试游';
    const counter=glanceable(g.lastInjury)?(touch?'临击点「弹」':'临击按右键弹反'):(touch?'点「冲」闪避':'按 Shift 闪避');
    c.globalAlpha=clamp(g.deathNotice/.48);
    c.shadowBlur=0;
    glow(c,0,-106,345,'#102827',.94,.26);
    glow(c,0,-106,298,'#102827',.87,.23);
    c.shadowColor='#071c1b';c.shadowBlur=4*s;
    text(c,mode+'  ·  墨散重生',0,-134,24,pearl,brush);
    text(c,'回归初境  ·  保留行囊、地图与突破',0,-104,15,pearl,numbers);
    text(c,'最后一击　'+injuryName(g.lastInjury)+'  ·  '+counter,0,-79,15,gold,numbers,600);
  }
  if(pause){
    c.resetTransform();c.globalAlpha=1;c.fillStyle='#081e22a8';c.fillRect(0,0,w,h);
    c.translate(w/2,h/2);c.scale(s,s);
    text(c,'暂 停',0,-26,58,pearl,brush);
    for(const [index,key] of ['q','e'].entries()){
      const cut=skillFor(g.p.weapon,key);
      text(c,key.toUpperCase()+'  '+cut.name+'　·　'+cut.hint+'　·　冷却 '+cut.cool+' 秒',0,-226+index*31,16,pearl,numbers);
    }
    text(c,'鼠标右键 弹反    ·    Shift 闪避    ·    T 山河图    ·    R 服药',0,-159,16,gold,numbers);
    text(c,'临击闪避或弹剑后出剑反击，敌人破势时再出剑处决',0,-126,15,pearl,numbers);
    text(c,'冲撞、震地与落枫不可格挡，用 Shift 闪避',0,-98,15,pearl,numbers);
    text(c,'P 继续战斗     ·     Esc 保存并返回画卷',0,36,18,gold,numbers);
    text(c,'N 伤害数字     ·     V 减弱特效     ·     M 声音',0,69,15,pearl,numbers);
    text(c,'[ / ] 镜头震动 '+Math.round(g.fx.shakeScale*100)+'%     ·     减弱特效 '+(g.fx.reduced?'开':'关'),0,176,15,pearl,numbers);
    text(c,'G 收放方位指引    ·    F 交互    ·    Tab 行囊',0,142,15,pearl,numbers);
    text(c,pauseTip(g.p.weapon),0,211,15,pearl,numbers);
    text(c,'服药前 0.7 秒受伤会被打断　·　冷却 18 秒　·　首领战限一株',0,241,14,pearl,numbers);
    text(c,g.scroll?.mode==='permadeath'?'绝命画卷 · 山野身亡后不可再续，副本可重试':
      (g.scroll?'普通画卷':'临时试游')+' · 阵亡回归初境，保留行囊、地图与突破',0,108,15,gold,numbers);
  }
  c.restore();
}
function pauseTip(w){
  return w.twoHanded?'落日 · 按住空格蓄势，剑锷一响，松开破盾':
    w.dual?'寒月 · 命中续锋，背击多一层，满锋以背击或武学兑现':'青溪 · 弹反或极闪聚剑意，出剑破势，回雪保留剑意';
}
