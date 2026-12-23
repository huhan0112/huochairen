import {loadHeight,raisedClaws} from './danger-art.js';
import {abs,PI,TAU,cos,sin,atan2,hypot,mix,clamp,norm,frac,ease,DEPTH,min,max,dist} from './math.js';
import {oval,poly,line,ink,glow,sprite,spear,gleam,INK,CREAM,offscreen} from './paint.js';
import {compression} from './feedback.js';

const maturity=(e,g)=>e.germ==null?1:ease(g.time-e.germ,0,e.span);

export const culled=e=>e.dead&&e.fall<=0;
function obscurity(e,g){
  if(e.h<80||e.kind==='pit')return 1;
  const p=g.p;
  const dx=abs(e.x-p.x),dy=(e.y-p.y)*DEPTH;
  const over=ease(dx,e.w*.69,e.w*.3)*ease(dy,-22,31)*ease(dy,e.h+35,e.h*.67);
  return 1-over*.79;
}
export function propShadow(c,e,g,art){
  if(e.kind==='pit')return;
  const tall=e.mat==='tree'||e.h>130;
  const f=e.dead?clamp(e.fall/e.deathTime):maturity(e,g);
  c.save();c.translate(e.x,e.y*DEPTH);
  c.globalAlpha=f;
  if(e.kind==='lamp'){
    glow(c,8,1,88,'#ffca54',.44,.63);
  }
  if(tall||e.solid){
    const s=art[e.kind];
    c.save();c.globalAlpha=f*(tall?.16:.193);
    c.transform(e.flip*.94,0,-.55,-.29,0,1);
    sprite(c,s,e.w,e.h,'shade');
    c.restore();
    const size=tall?e.r*2.05:e.r*1.89;
    glow(c,11,6,size,'#1f4139',.34,.45);
    glow(c,1,2,size*.59,'#2a3926',.54,.39);
  }else {
    oval(c,3,1,e.w*.43,e.h*.144,'#314c3626');
  }
  c.restore();
}
function fracture(c,e){
  const n=1-e.hp/e.maxHp;
  if(n<.04||e.mat==='leaf')return;
  const r=e.r,k=e.kind==='pit',h=k?0:-min(55,e.h*.31);
  for(let i=0;i<Math.ceil(5*n);i++){
    const a=e.phase+2.4*i;
    const x=cos(a)*r*(k?.84:.18),y=sin(a)*r*(k?.6:.14)+h;
    const dx=cos(a)*r*(k?.45:.76),dy=sin(a)*r*(k?.26:.53);
    const pts=[[x,y],[x+dx*.43-dy*.12,y+dy*.45],[x+dx*.56+dy*.12,y+dy*.5],[x+dx,y+dy]];
    line(c,pts,'#23312dca',2.55);line(c,pts,'#ffe7a9dd',1.25);
  }
}
export function prop(c,e,g,art){
  const s=art[e.kind],leaf=e.mat==='leaf';
  const life=e.dead?clamp(e.fall/e.deathTime):1;
  const f=1-life,tree=e.mat==='tree',angle=cos(e.hitA);
  const sway=(sin(g.time*1.86+e.phase)+.32*cos(g.time*3.17+e.phase))* (tree?.012:leaf?.054:0);
  c.save();c.translate(e.x,e.y*DEPTH);
  c.globalAlpha=obscurity(e,g)*ease(life,0,.54);
  const growth=maturity(e,g);
  if(growth<1){
    // Pigment seeps upward in irregular bands. Leave the base planted.
    const h=e.h*(growth*1.5-.47);
    glow(c,0,1,e.r*(1.65+.32*growth),'#95ab76',.37*(1-growth),.41);
    c.globalAlpha*=.24+.76*growth;
    c.beginPath();c.moveTo(-e.w,e.h);c.lineTo(-e.w,-h);
    for(let k=-14;k<=14;k++){
      const x=k*e.w/14;
      c.lineTo(x,-h+sin(k*2.7+e.phase)*e.h*.06*(1-growth));
    }
    c.lineTo(e.w,e.h);c.closePath();c.clip();
    c.scale(1,.81+.19*growth);
  }
  if(e.kind==='lotus')c.translate(sin(g.time*1.77+e.phase)*2,cos(g.time*1.62+e.phase)*1.9);
  if(e.kind==='lamp')glow(c,0,-e.h*.52,43,'#ffda6a',.54+.16*sin(g.time*3.1));
  const slash=e.tilt*sin((1-e.tilt)*13);
  c.translate(slash*angle*4,slash*2);
  if(tree||leaf){
    c.transform(1,0,sway-.048*angle*slash,1,0,0);
    c.rotate((angle>=0?1:-1)*f*f*(tree?1.54:1.13));
  }
  const scaleX=(e.kind==='pit'?1+f*.12:1+.06*f),scaleY=tree?1-f*.4:1-f*f*.88;
  c.scale(e.flip*scaleX,scaleY);
  sprite(c,s,e.w,e.h);
  if(e.flash>0){
    c.save();c.globalAlpha*=clamp(e.flash/.067)*.94;
    sprite(c,s,e.w,e.h,'white');c.restore();
  }
  if(e.hp<e.maxHp)fracture(c,e);
  c.restore();
}
// Ground telegraphs use a narrowing brush line and its endpoint. The mask pulls
// back first, then lunges along the direction frozen in the last 220 ms.
export function warning(c,e,g){
  if(e.state!=='wind'||e.dead||e.move)return;
  const t=clamp(1-e.timer/e.windup),l=e.dur*e.power;
  c.save();c.translate(e.x,e.y*DEPTH);c.scale(1,DEPTH);c.rotate(e.a);
  c.globalAlpha=.25+.65*t;
  const r=e.elite?61:20;
  if(e.kind>0){
    poly(c,[[0,-12],[l,-r*.6],[l+12,0],[l,r*.6],[0,12]],'#d9391b38');
    spear(c,0,0,l+17,0,3.1,'#c13420');
    spear(c,1,0,l*t,0,1.43,'#fff1be');
  }
  const x=e.kind>0?l:24,size=r*(1.48-.49*t);
  c.beginPath();c.ellipse(x,0,size,size,0,.2,TAU*t+.21);
  c.strokeStyle='#be351d';c.lineWidth=2.52;c.stroke();
  c.restore();
}
function maskPieces(c,mask,w,h,e,fade){
  if(!e.dead||e.finish!=='split'||fade<.12){
    sprite(c,mask,w,h);return;
  }
  const u=ease(fade,.12,.86);
  for(const side of [-1,1]){
    c.save();
    c.translate(side*u*w*.38,-side*u*h*.22);
    c.rotate(-side*u*.47);
    c.beginPath();c.moveTo(-w,h*.19);c.lineTo(w,-h*.19);
    c.lineTo(w,side*h);c.lineTo(-w,side*h);c.closePath();c.clip();
    sprite(c,mask,w,h);
    line(c,[[-w*.45,h*.085],[w*.45,-h*.085]],'#ffe4b1',1.7*(1-u));
    c.restore();
  }
}
// Distant or crowded, unengaged minor shades use sampled ink poses. Every
// elite, telegraph, recoil and finishing stroke keeps its articulated path.
function approach(c,e,g,art){
  const phase=Math.floor(frac(e.anim/TAU)*16),side=e.side;
  const heading=cos(e.a)*side>0?1:-1;
  const id=e.kind*32+(heading<0?16:0)+phase;
  const cache=art.approach??(art.approach=[]);
  let stamp=cache[id];
  if(!stamp){
    const r=e.kind?19:16;
    stamp=cache[id]=offscreen(200,204);
    const b=stamp.getContext('2d',{willReadFrequently:true});
    b.translate(100,138);b.scale(1.6,1.6);
    // Keep the image independent of the first enemy's size and injury data.
    paintSpirit(b,{x:0,y:0,r,kind:e.kind,a:heading>0?.68:PI-.68,anim:TAU*(phase+.5)/16,
      state:'chase',side:1,hitA:0,tilt:0,dead:false,flash:0},g,art,null);
  }
  const scale=e.r/(e.kind?19:16)/1.6;
  c.save();c.translate(e.x,e.y*DEPTH);c.scale(side*scale,scale);
  const bob=(sin(e.anim)-sin(TAU*(phase+.5)/16))*4.5;
  c.drawImage(stamp,-100,-138-bob);c.restore();
}
export function spirit(c,e,g,art,impacts){
  if(!e.elite&&!e.dead&&!e.withdraw&&e.state==='chase'&&!e.move&&!e.flash&&!e.hurt&&
     !c.inkWash&&!(g.time-e.hitAt<.3)&&
     (e.x-g.p.x)**2+(e.y-g.p.y)**2>(g.foes.length>45?82**2:258**2)){
    approach(c,e,g,art);return;
  }
  paintSpirit(c,e,g,art,impacts);
}
function paintSpirit(c,e,g,art,impacts){
  const life=e.dead?clamp(e.fall/e.deathTime):1;
  const appear=e.state==='born'?ease(e.timer,.32,.05):1;
  const wind=e.state==='wind'?clamp(1-e.timer/(e.move?.wind||e.windup)):0;
  const rush=e.state==='rush',r=e.r;
  const f=e.anim,flap=sin(f);
  const h=r*(1.23+.16*flap)+7+wind*8+loadHeight(e,wind,rush);
  const lean=cos(e.a)*(rush?8:2.3)-e.tilt*cos(e.hitA)*7;
  const col=e.elite?'#291721':'#14262e';
  c.save();c.translate(e.x,e.y*DEPTH);
  c.globalAlpha*=ease(life,0,.55)*appear*(e.withdraw?ease(e.withdraw,1.22,.23):1);
  glow(c,4,0,r*1.53,'#193735',.55,.34);
  if(wind>0)glow(c,0,-h,r*2.37,'#ff4a21',.46+wind*.4);
  const crush=compression(e,g.time,g.fx.reduced);
  const fade=1-life,step=ease(fade,.065,.91),a=atan2(sin(e.hitA)*DEPTH,cos(e.hitA));
  if(e.dead){
    if(e.finish==='lift')c.translate(0,-sin(fade*2.84)*r*2.14);
    if(e.finish==='pierce'){
      c.save();c.translate(0,-h);c.rotate(a);
      spear(c,step*r*2,0,-r*(1.3+step*5),0,r*.43,'#132026ad');
      spear(c,r,0,-r*(1+step*4.8),0,r*.08,'#ffd992ca');
      c.restore();
      c.translate(cos(a)*step*r*1.7,sin(a)*step*r*1.7);
    }
    if(e.finish==='turn'){
      c.translate(cos(e.hitA-.98)*step*r*1.31,sin(e.hitA-.98)*step*r*.84);
      c.rotate(-step*1.31);
    }
  }
  if(crush){
    c.translate(cos(a)*crush*r*.44,-h+sin(a)*crush*r*.44);
    c.rotate(a);c.scale(1-crush,1+crush*.74);c.rotate(-a);
    c.translate(0,h);
  }
  const sx=(.89+.11*appear)*(.82+.18*life),sy=(.32+.68*appear)*(.44+.56*life);
  c.scale(sx,sy);
  c.rotate(lean*.027+sin(f*.58)*.052+(1-life)*e.side*1.13);
  const w=r*(e.elite?1.19:1.095)+wind*3;
  // The solid core, articulated wisps and the translucent capillary edges
  // move independently. Rotate the brush curl along the wake of the spirit.
  c.save();
  c.translate(0,-h*.89);
  c.globalAlpha*=.82;
  c.rotate(f*.116*e.side);
  sprite(c,art.bloom,w*3.39,w*3.12);
  c.restore();
  const flowX=-cos(e.a)*(rush?1.88:.74);
  for(let j=0;j<5;j++){
    const k=j/4,dir=k*2-1,offset=sin(f+2.12*j);
    const tx=dir*w*.68,ty=-h*.73+3*offset;
    const length=r*(.52+((j+1)%3)*.19);
    const bx=tx+flowX*length+sin(j*3.1+f)*r*.42;
    const by=ty+length*(1.34+offset*.36);
    c.beginPath();c.moveTo(tx-r*.23,ty-3);
    c.quadraticCurveTo(bx-r*.27,ty+length*.75,bx+offset*r*.54,by);
    c.quadraticCurveTo(bx+r*.12,ty+length*.57,tx+r*.19,ty-7);
    c.fillStyle=j%2?'#0f202bba':'#13111cce';c.fill();
    if(j%2)oval(c,bx,by+6,r*.079,r*.105,col);
  }
  c.save();c.translate(0,-h);
  c.rotate(e.kind===0?cos(e.a)*.53+flap*.14:flap*.18);
  c.scale(e.side,1);
  if(e.kind===0){
    sprite(c,art.wisp,w*3.35,w*3.79);
  }else{
    sprite(c,art.wreath,w*3.68,w*3.65);
  }
  c.restore();
  if(e.elite&&e.move&&!e.dead)raisedClaws(c,e,art,h,wind);
  else if(e.elite){
    for(const side of [-1,1]){
      const x=side*r*(1.16+.23*wind),y=-r*(.54+.18*sin(f+side)+wind*.53);
      c.save();c.translate(x,y);c.scale(side,1);c.rotate(-.28+wind*.39);
      sprite(c,art.wreath,r*1.21,r*1.17);
      for(let j=-1;j<=1;j++){
        const l=r*(.62-.12*abs(j)),dx=j*r*.204;
        c.beginPath();c.moveTo(dx-3,3);
        c.quadraticCurveTo(dx-3,l*.72,dx-7,l);
        c.quadraticCurveTo(dx+6,l*.76,dx+3,1);
        c.fillStyle='#33202a';c.fill();
        spear(c,dx+1,6,dx-6,l-1,1.16,'#d78d4a');
      }
      c.restore();
    }
  }
  const mask=art['mask'+e.kind],mw=r*(e.elite?2.59:1.66),mh=mw*mask.base.height/mask.base.width;
  c.translate(lean,-h+(e.elite?-7:-1));
  c.rotate(-lean*.044);
  glow(c,0,0,w*1.28,'#090d19',.96);
  if(e.elite)glow(c,0,0,w*1.35,'#973527',.56);
  maskPieces(c,mask,mw,mh,e,fade);
  if(impacts&&g.time-e.hitAt<.136&&(!e.dead||fade<.31)){
    impacts.push({matrix:c.getTransform(),mask,mw,mh,e,fade});
  }
  if(wind>0||rush){
    glow(c,0,mh*.11,mw*.73,'#ff4927',.53+wind*.32);
    for(const s of [-1,1])gleam(c,s*mw*.197,mh*.115,wind*8+4,0,'#ff320e');
  }
  if(e.flash>0){
    c.globalAlpha*=clamp(e.flash/.081)*(e.dead?ease(fade,.34,.115):.91);
    glow(c,0,1,w*1.7,'#fff8e9',.85);
    sprite(c,e.kind===0?art.wisp:art.wreath,w*2.94,w*3.16,'white');
    sprite(c,mask,mw,mh,'white');
  }
  c.restore();
}
// Only re-ink the face at the instant of contact. The bright wind is
// still visible across the rest of the spirit. This uses the transformed
// mask captured above so it can never drift away from the spring motion.
export function contactMasks(c,g,art,impacts){
  for(const {matrix,mask,mw,mh,e,fade} of impacts){
    const t=g.time-e.hitAt;
    const weight=ease(t,.136,.073)*(e.dead?ease(fade,.31,.12):1);
    c.save();c.setTransform(matrix);
    c.globalAlpha=weight*.39;
    sprite(c,art.bloom,mw*1.78,mh*1.34);
    c.globalAlpha=weight*.88;
    maskPieces(c,mask,mw,mh,e,fade);
    c.globalAlpha=weight*(g.fx.reduced?.22:.79)*ease(t,.037,0);
    sprite(c,mask,mw,mh,'white');
    c.restore();
  }
}
function hare(c,e,t,s,art){
  const f=e.anim,hop=max(0,sin(f))*s,its=sin(t*2.1+e.phase);
  const flash=e.flash>.04?'white':'base';
  c.translate(0,-hop*13);
  const dark=flash==='white'?'#fffddd':'#80634b';
  for(const i of [-1,1]){
    const leg=[[i*7,-9],[i*8-4*hop,-4],[i*(11+hop*6)+2,-1-3*hop],[i*(11+hop*6)+6,-.5-3*hop]];
    line(c,leg,dark,4.8);
    line(c,leg,'#ffeed9',3.36);
  }
  c.save();c.translate(-4,-10);c.rotate(-.055+.15*hop);
  sprite(c,art.hareBody,34,21,flash);c.restore();
  c.save();c.translate(8,-12+its);
  c.rotate(.11*cos(t*2.21+e.phase)-.28*hop+.2*ease(its,.64,.99));
  sprite(c,art.hareHead,27,26,flash);
  c.restore();
}
function deer(c,e,t,s,art){
  const f=e.anim,bob=sin(f*2)*2.87*s;
  const flash=e.flash>.04?'white':'base';
  for(const side of [-1,1])for(const j of [-1,1]){
    const a=f+(j===side?0:PI)+side*.41;
    const hip=[j*15+side*4,-32+bob];
    const knee=[hip[0]+(j>0?-.4:-8)+9*sin(a)*s,-16+bob+1];
    const foot=[hip[0]+17*sin(a+.56)*s,-1+side*2-12*max(0,cos(a))*s];
    const col=flash==='white'?'#fffef5':side===-1?'#563728':'#9b522e';
    const hock=[mix(knee[0],foot[0],.67)-j*1.6,mix(knee[1],foot[1],.67)];
    line(c,[hip,knee],col,j>0?4.15:5.45);
    line(c,[knee,hock,foot],col,2.67);
    if(side===1)line(c,[[hip[0]+1.4,hip[1]],[knee[0]+1,knee[1]],hock],'#d89a6a',1.01);
    line(c,[foot,[foot[0]+2,foot[1]+1.7]],'#362923',3.0);
  }
  c.translate(-1,-32+bob);
  c.save();c.rotate(.039+.087*sin(f)*s);
  sprite(c,art.deerBody,56.5,29,flash);c.restore();
  const graze=ease(cos(t*.87+e.phase),.63,.96)*(1-s);
  c.translate(14,2);
  c.rotate(.081*cos(t*2.48+e.phase)+s*(.36+.092*sin(f))+graze*1.51);
  sprite(c,art.deerHead,39,48,flash);
}
export function animal(c,e,g,art){
  const s=clamp(e.speed/132),life=e.dead?clamp(e.fall/e.deathTime):1;
  c.save();c.translate(e.x,e.y*DEPTH);c.globalAlpha=life*maturity(e,g);
  glow(c,1,2,e.w*.58,'#304936',.51,.31);
  const dir=cos(e.a);
  c.scale((dir<0?-1:1)*e.scale*(.82+.18*abs(dir)),e.scale);
  c.rotate(.12*sin(e.a)+(1-life)*.73);
  if(e.kind==='hare')hare(c,e,g.time,s,art);else deer(c,e,g.time,s,art);
  c.restore();
}
