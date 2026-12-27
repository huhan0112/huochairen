import {drawRetainer} from './ink-resident.js';
import alea from 'alea';
import {Renderer} from '../render.js';
import {DEPTH,TAU,clamp,ease} from '../math.js';
import {offscreen,line,oval,glow,poly,sprite} from '../paint.js';
import {paintFootfalls} from '../seal/footfalls.js';
import {guardVisual,guardHeight} from './guard-trial.js';
import {drawWalker,waiting} from './walk-art.js';
import {drawBeast} from '../beast-stride.js';
import {drawSprite,definition,paintSprite} from './atlas.js';
import {guardDais} from './world-art.js';
import {paintBambooGuard} from './bamboo/live.js';

const {min,max,sin,cos,PI,abs}=Math;
const palettes={
  field:['#6e9487','#e4cd96','#a17b4d','#725431','gold','plume'],
  hills:['#486b74','#d5d2b9','#7a948f','#384e54','pine','fern'],
  forest:['#34594b','#cabd91','#788454','#414f32','pine','fern'],
  bowl:['#944f38','#e6bf89','#bd8055','#6b3e2e','gold','grass'],
  bamboo:['#3d746b','#c0d1ab','#70a382','#315743','bamboo','grass']
};
function ribbon(c,x,y,sign,h,body){
  c.save();c.translate(x,y);c.scale(sign,1);
  line(c,[[1,0],[2,-h]],'#332c24',6);
  line(c,[[0,0],[1,-h]],'#be9b62',2.2);
  oval(c,1,-h-2,6,6,'#392d22');oval(c,1,-h-3,3.8,4,'#c8ac71');
  poly(c,[[4,12-h],[38,5-h],[62,12-h],[49,21-h],[67,35-h],[35,29-h],[4,38-h]],body);
  line(c,[[8,15-h],[38,9-h],[55,14-h]],'#efe1a1c7',2);
  line(c,[[8,34-h],[35,25-h],[52,30-h]],'#f6de99aa',1.4);
  oval(c,25,20-h,6,6,'#f0ca83');oval(c,25,20-h,3,3,body);
  c.restore();
}
function stonework(c,w,h,r,timber){
  const by=timber?27:55,bx=timber?247:115;
  for(let j=0,y=-h-1;y<h;j++,y+=by){
    const start=-w-bx*r();
    for(let x=start;x<w;x+=bx){
      const p=[[x+1,y+3],[x+bx-6,y+.8],[x+bx-1,y+3],[x+bx-1,y+by-4],[x+bx-5,y+by-1],[x+3,y+by-.5],[x+1,y+by-4]];
      poly(c,p,r()>.47?'#ffe6b930':'#62432310');
      line(c,[p[0],p[1]],'#fff3c280',1.34);
      line(c,[p[2],p[3],p[4],p[5]],timber?'#552b1b59':'#463f3946',1.4);
      if(timber){
        for(let k=0;k<6;k++){
          const a=x+bx*.55*r(),v=y+4+(by-10)*r();
          line(c,[[a,v],[a+42,v+r()*3],[a+66+27*r(),v]],r()<.5?'#fff4bf61':'#65483236',.9);
        }
        for(const u of [x+7,x+bx-8])oval(c,u,y+by*.5,2.2,1.6,'#45351fc4');
      }
    }
  }
}
function terrain(art,g,r){
  const {halfW:w,halfH}=g.arena,h=halfH*DEPTH,zone=g.site.zone;
  const [bank,ground,margin,edge,tree,grass]=palettes[zone];
  const timber=zone==='field'&&g.site.variant==='a'||zone==='forest'&&g.site.variant==='b';
  const stone=zone==='hills'||zone==='bowl'&&g.site.variant==='a';
  const W=w+675,H=Math.ceil(h)+470,plate=offscreen(2*W,2*H);
  const c=plate.getContext('2d',{alpha:false});c.translate(W,H);
  c.fillStyle=bank;c.fillRect(-W,-H,W*2,H*2);
  for(let i=0;i<3000;i++){
    const x=(r()*2-1)*W,y=(r()*2-1)*H;
    const col=i%3?'#e4eaaf23':'#122f2b1d';
    oval(c,x,y,21+r()*124,1+r()*9,col);
  }
  const spriteAt=(name,x,y,s)=>{
    c.save();c.translate(x,y);sprite(c,art[name],s,s*(name===tree?1.04:.65));c.restore();
  };
  for(let i=0;i<92;i++){
    const x=(r()*2-1)*(w+390),y=-h-26-r()*272;
    if(i%3===0||zone==='hills')drawSprite(c,zone+'_l_'+(i%2?'a':'b'),x,y,{width:148+r()*295});
    else spriteAt(tree,x,y,179+r()*234);
  }
  for(const sign of [-1,1])for(let i=0;i<38;i++){
    const y=-h-36+i*(h*2+204)/38,x=sign*(w+108+r()*272);
    if(i%2)spriteAt(tree,x,y,181+r()*195);
    else drawSprite(c,zone+'_m_'+(i%4?'a':'b'),x,y,{width:125+r()*169});
  }
  const pad=19;
  c.fillStyle='#172d2c96';c.fillRect(-w-pad+3,-h-pad+13,2*w+2*pad,2*h+2*pad);
  const wash=c.createRadialGradient(-w*.19,-h*.28,40,0,0,w*1.08);
  wash.addColorStop(0,ground);wash.addColorStop(.7,timber?'#c9a16d':ground);wash.addColorStop(1,margin);
  c.fillStyle=wash;c.fillRect(-w-pad,-h-pad,w*2+pad*2,h*2+pad*2);
  c.save();c.beginPath();c.rect(-w-pad,-h-pad,2*(w+pad),2*(h+pad));c.clip();
  if(timber||stone)stonework(c,w+pad,h+pad,r,timber);
  else{
    for(let k=0;k<2100;k++){
      const x=(r()*2-1)*(w+pad),y=(r()*2-1)*(h+pad);
      const onPath=abs(y-sin(.005*x)*54)<75||abs(x+sin(y*.01)*53)<60;
      oval(c,x,y,12+41*r(),2+r()*14,onPath?'#ffebc639':k%2?'#fbf4c42f':'#49664415',r()*.4-.2);
    }
  }
  c.save();c.globalAlpha=timber?.22:.29;c.globalCompositeOperation='multiply';
  const paper=c.createPattern(art.silk,'repeat');
  if(paper){c.fillStyle=paper;c.fillRect(-w-pad,-h-pad,2*w+2*pad,2*h+2*pad)}
  c.restore();
  for(let i=0;i<4200;i++){
    const x=(r()*2-1)*w,y=(r()*2-1)*h;
    oval(c,x,y,r()*4+.3,.2+r(),i%2?'#37322221':'#ffe9bc61',r()-.5);
  }
  // A faded compass rose is decorative. The double cord on the outside
  // coincides with the centre limit used by GuardGround.separate.
  c.save();c.scale(1,DEPTH);c.globalAlpha=.24;
  for(const radius of [111,117,156,167]){
    c.beginPath();c.arc(0,0,radius,0,TAU);c.lineWidth=radius===156?4:1.4;c.strokeStyle=edge;c.stroke();
  }
  for(let i=0;i<16;i++){
    c.rotate(PI/8);
    line(c,[[-14,132],[0,150],[14,132],[0,123],[-14,132]],edge,2.3);
    oval(c,0,138,3.6,3.6,edge);
  }
  c.restore();c.restore();
  for(let i=0;i<150;i++){
    const side=i%2?-1:1,across=i%3===0;
    const x=across?side*(w+12-r()*16):(r()*2-1)*w,y=across?(r()*2-1)*h:side*(h+18-r()*16);
    if(!timber&&abs(x)>96)spriteAt(grass,x,y,22+r()*50);
  }
  for(const [offset,col,width] of [[12,edge,11],[7,'#ead2a1',3],[0,edge,4.7],[0,'#ffdfa0',1.8]]){
    c.lineWidth=width;c.strokeStyle=col;c.strokeRect(-w-offset,-h-offset,2*w+2*offset,2*h+2*offset);
  }
  for(const sign of [-1,1]){
    for(const u of [-.96,-.54,.54,.96])ribbon(c,w*u,sign*(h+16),u<0?-1:1,sign<0?121:65,zone==='bamboo'?'#236356':'#9b3724');
    for(let i=0;i<=10;i++){
      const v=-h+2*h*i/10;
      oval(c,sign*(w+7),v,7.4,5,'#272e24');oval(c,sign*(w+7),v-2,4.3,3,'#f1cb84');
    }
  }
  const raid=g.site.kind==='raid';
  if(raid){
    drawSprite(c,'camp_tent',-128,-h+48,{width:186});drawSprite(c,'camp_tent',138,-h+40,{width:163});
    drawSprite(c,'barrier_broken',0,-h+28,{width:251});
  }else guardDais(c,g.site,0,g.arena.chest.y*DEPTH,314,false);
  for(const o of g.arena.obstacles){
    const x=o.x,y=o.y*DEPTH;
    oval(c,x+4,y+3,o.r*1.28,o.r*DEPTH,'#27373556');
    oval(c,x,y,o.r,o.r*DEPTH,'#55462794');
    c.beginPath();c.ellipse(x,y,o.r,o.r*DEPTH,0,0,TAU);c.strokeStyle='#fff2bdbd';c.lineWidth=2;c.stroke();
    drawSprite(c,zone+'_m_'+(x<0?'a':'b'),x,y+o.r*.38,{width:o.r*2.28});
  }
  // A gate at the south end, with no invisible barrier behind it.
  for(const d of [-1,1]){
    drawSprite(c,zone+'_l_'+(d<0?'a':'b'),d*(w-73),h+140,{width:292});
    drawSprite(c,'barrier_broken_'+(d<0?'left':'right'),d*147,h+65,{width:171});
    for(let i=0;i<12;i++)spriteAt(grass,d*(239+48*i),h+60+r()*48,41+r()*63);
  }
  return plate;
}
export function guardBody(c,e,v,x,y,h,time){
  if(drawRetainer(c,e,v,x,y,h,time))return;
  if(e.boss&&e.actor==='bamboo'&&e.rank>=2){
    paintBambooGuard(c,e,x,y,h,time);return;
  }
  const mobile=v.phase==='chase'||v.phase==='idle';
  const walking=mobile&&e.travelPose?.amount>.035;
  const scale=h/definition(v.frame).referenceHeight;
  if(walking&&['wolf','ape','scorpion'].includes(e.actor)){
    c.save();c.translate(x,y);c.scale((v.flip?-1:1)*h/200,h/200);
    drawBeast(c,e.actor,e.travelPose,()=>drawSprite(c,v.frame,0,0,{scale:scale*200/h}),v.flip);
    c.restore();
  }else if(!(mobile&&drawWalker(c,v.frame,x,y,h,v.flip,e.travelPose,time+e.id))){
    if(mobile)waiting(c,v.frame,x,y,scale,v.flip,time+e.id);
    else drawSprite(c,v.frame,x,y,{scale,flip:v.flip});
  }
}
function artFx(c,g,e,v,h){
  const f=definition(v.fx);
  if(!f)return;
  const phase=v.fxPhase;
  let opacity=v.phase==='wind'?.28+.67*phase:v.phase==='hit'?.92:clamp(1-phase*1.5)*.85;
  if(g.fx.reduced)opacity*=.55;
  const s=h/f.referenceHeight;
  const x=v.fxX+(v.fxFixed?0:f.offset[0]*s*(v.flip?-1:1));
  const y=v.fxY*DEPTH+(v.fxFixed?0:f.offset[1]*s);
  drawSprite(c,v.fx,x,y,{width:h*f.relativeWidth,alpha:opacity,flip:v.flip});
}
class GuardPaper{
  constructor(art,g){
    this.land=g.land;
    const r=alea('guard-ground',g.site.zone,g.site.variant);
    this.plate=terrain(art,g,r);
    this.wind=Array.from({length:58},()=>[r()-.5,r()-.5,r()*TAU]);
  }
  draw(c,g,w,h){
    const a=this.plate,x=g.cam.x,y=g.cam.y*DEPTH;
    c.fillStyle=palettes[g.site.zone][0];c.fillRect(x-w,y-h,w*2,h*2);
    c.drawImage(a,-a.width*.5,-a.height*.5);
    if(!g.fx.reduced)paintFootfalls(c,g,()=>{});
  }
  scatter(){}
  actor(c,g,e){
    const v=guardVisual(e),f=definition(v.frame);
    if(!f)return false;
    // The new rig carries its own blade. Do not overlay the old atlas
    // thrust, even on the exact impact tick or during a perfect parry.
    const rig=e.boss&&e.actor==='bamboo'&&e.rank>=2;
    const x=e.x,y=e.y*DEPTH,h=guardHeight(e),fx=rig?null:definition(v.fx);
    c.save();c.globalAlpha=v.alpha;
    oval(c,x+4,y+1,e.r*1.15,e.r*.44,'#1b352d66');
    if(fx&&fx.layer!=='front')artFx(c,g,e,v,h);
    if(e.boss&&e.rank>1&&g.time<1.27){
      const n=g.fx.reduced?3:1+Math.min(3,Math.floor(g.time/.31));
      drawSprite(c,'rise-'+n,x,y,{width:h*2.48,alpha:clamp((1.27-g.time)*4)});
    }
    guardBody(c,e,v,x,y,h,g.time);
    if(fx&&fx.layer==='front')artFx(c,g,e,v,h);
    if(e.hurt>0&&!e.dead)glow(c,x,y-h*.47,h*.48,'#ffd486',.42*clamp(e.hurt/.12));
    if(!e.dead){
      const top=rig?y-h*1.09:y-max(h,(f.pivot[1]+4)*h/f.referenceHeight);
      if(e.boss&&!rig)paintSprite(c,'rank-'+e.rank,x-16,top-48,32,32);
      const k=clamp(e.hp/e.maxHp),len=e.boss?91:50;
      c.fillStyle='#452c20dc';c.fillRect(x-len*.5-1,top-14,len+2,5);
      c.fillStyle=e.boss?'#cf4b2f':'#ed9a4a';c.fillRect(x-len*.5,top-13,len*k,3);
    }
    c.restore();return true;
  }
  airPass(c,g,w,h,front){
    if(!front||g.fx.reduced)return;
    const bamboo=g.site.zone==='bamboo';
    for(const [u,v,a] of this.wind){
      const x=u*w+g.cam.x+21*sin(a+g.time*.48),y=((v+.5+g.time*.043)%1-.5)*h+g.cam.y*DEPTH;
      if(abs(x-g.p.x)<88&&abs(y-g.p.y*DEPTH)<104)continue;
      if(bamboo)line(c,[[x,y],[x-2,y+13]],'#fcffed69',1);
      else oval(c,x,y,3.3,1.15,'#fcf2bd87',sin(g.time+a));
    }
  }
}
export class GuardView extends Renderer{
  constructor(c,art,g){super(c,art,g,new GuardPaper(art,g),1)}
  resize(){super.resize();this.game.followArena()}
}
