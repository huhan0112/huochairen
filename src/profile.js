import paper from '../art/moon-paper.png';
import sprites from '../art/hero-atlas.png';
import kit from '../art/travel-kit.png';
import variants from '../art/attire-atlas.png';
import {slotRect} from './attire.js';
import {dressFigure} from './travel-portrait.js';
import {characterData,profileLayout,inside} from './character-stats.js';
import {Portrait} from './portrait.js';
import {drawSword} from './swordsman.js';
import {min,max,clamp,sin,cos,PI,ease,frac} from './math.js';
import {line,poly,glow,gleam,offscreen,spear,oval} from './paint.js';

const book='"Scroll Brush","KaiTi",serif',serif='"Times New Roman",Georgia,serif',body='"Microsoft YaHei",sans-serif';
export async function loadProfile(){
  const [base,atlas,gear,skins]=await Promise.all([paper,sprites,kit,variants].map(async src=>{
    const img=new Image();img.src=src;await img.decode();return img;
  }));
  return {base,atlas,gear,skins};
}
function write(c,str,x,y,size,font,color,weight=400,maxWidth=1e5,align='center'){
  c.textAlign=align;c.textBaseline='middle';c.font=weight+' '+size+'px '+font;
  c.fillStyle=color;c.fillText(str,x,y,maxWidth);
}
function paperAt(c,art,l){
  const {w,h,top,s,deck}=l,{base}=art;
  // Tiling unpainted paper keeps the fiber scale constant in tall windows.
  if(!art.paper){
    art.paper=offscreen(310,386);
    art.paper.getContext('2d').drawImage(base,1350,12,310,386,0,0,310,386);
  }
  c.fillStyle=c.createPattern(art.paper,'repeat');
  c.fillRect(0,0,w,h);
  const center=w/2;
  if(w<1672*s){
    // Preserve the painted circle and branches instead of squeezing the sides.
    c.drawImage(base,center-836*s,top,1672*s,941*s);
  }else{
    const left=center-390*s,right=center+390*s;
    // Keep the maple corners near their painted aspect on ultrawide screens.
    const edge=min(393*s*1.4,left*393/446);
    c.drawImage(base,0,0,393,941,0,top,edge+1,941*s);
    c.drawImage(base,393,0,53,941,edge,top,left-edge+1,941*s);
    c.drawImage(base,1226,0,53,941,right-1,top,w-right-edge+1,941*s);
    c.drawImage(base,1279,0,393,941,w-edge-1,top,edge+1,941*s);
    c.drawImage(base,446,0,780,941,left,top,right-left,941*s);
  }
  if(deck>top+897*s){
    const y=top+826*s;
    c.drawImage(base,372,826,928,109,0,y,w,deck-y+1);
  }
  if(w/s<1117){
    // Isolate two small maple sprigs for the corners when the main painting
    // has been cropped. Soft edges meet the water without a rectangular seam.
    if(!art.sprigs)art.sprigs=[0,1].map(i=>{
      const stamp=offscreen(332,235),d=stamp.getContext('2d');
      d.drawImage(base,i?1340:0,563,332,234,0,0,332,234);
      d.globalCompositeOperation='destination-in';
      const weight=d.createLinearGradient(0,0,0,235);
      weight.addColorStop(0,'#0000');weight.addColorStop(.18,'#000');weight.addColorStop(.87,'#000');weight.addColorStop(1,'#0000');
      d.fillStyle=weight;d.fillRect(0,0,332,235);
      const fade=d.createLinearGradient(i?332:0,0,i?0:332,0);
      fade.addColorStop(.54,'#000');fade.addColorStop(1,'#0000');
      d.fillStyle=fade;d.fillRect(0,0,332,235);return stamp;
    });
    c.save();c.globalCompositeOperation='multiply';
    const k=min(s,w/1360);
    for(let j=0;j<2;j++)c.drawImage(art.sprigs[j],j?w-332*k:0,deck-235*k-3,332*k,235*k);
    c.restore();
  }
}
function title(c,atlas,scale,n){
  c.save();c.scale(scale,scale);
  c.beginPath();c.moveTo(0,0);c.lineTo(535,0);c.lineTo(439,120);c.lineTo(322,167);
  c.lineTo(322,233);c.lineTo(231,347);c.lineTo(104,414);c.lineTo(0,508);c.clip();
  // The brush edge darkens the existing paper; its open spaces remain clear.
  c.globalCompositeOperation='darken';c.filter='brightness(1.12)';
  c.drawImage(atlas,0,0,535,508,0,0,535,508);
  c.globalCompositeOperation='source-over';
  c.beginPath();c.moveTo(0,0);c.lineTo(342,0);c.lineTo(330,87);
  c.lineTo(263,155);c.lineTo(259,219);c.lineTo(0,239);c.clip();
  c.drawImage(atlas,0,0,342,240,0,0,342,240);c.filter='none';
  // Blank black fibers from just above the calligraphy cover the sample level.
  c.fillStyle='#101010';c.fillRect(103,148,72,45);
  c.globalAlpha=.31;c.drawImage(atlas,103,8,78,23,103,148,72,45);c.globalAlpha=1;
  write(c,String(n),165,176,48,serif,'#fffdf7',500,97,'right');
  c.restore();
}
const cards=[[332,169],[332,329],[332,489],[1196,169],[1196,329],[1196,489]];
function card(c,atlas,i,r,w){
  c.save();c.translate(r.x,r.y);c.scale(r.w/144,r.h/144);
  const [x,y]=cards[i],pad=i===5?11:0;
  if(i===5&&w.id!=='stream')c.filter=w.profile==='heavy'?'hue-rotate(-132deg)':'hue-rotate(60deg)';
  c.drawImage(atlas,x-pad,y-pad,144+2*pad,144+2*pad,-pad,-pad,144+2*pad,144+2*pad);
  c.filter='none';
  if(i===5&&w.id!=='stream'){
    // Retain the frame, but give the two non-default swords their real blade.
    const bg=c.createRadialGradient(72,72,2,72,72,88);
    bg.addColorStop(0,w.color);bg.addColorStop(.88,'#0b1418');
    c.fillStyle=bg;c.fillRect(10,10,124,124);
    c.save();c.beginPath();c.rect(6,6,132,132);c.clip();c.translate(71,75);c.rotate(2.31);
    const scale=148/(w.length+w.grip);
    c.scale(scale,scale);
    const origin=-(w.length-w.grip)*.5;
    const q={blade:{guard:[origin,0,0],pommel:[origin-w.grip,0,0],tip:[origin+w.length,0,0]}};
    drawSword(c,q,w,1.11,null,true);
    c.restore();
  }
  c.restore();
}
function fittingCard(c,art,i,r,worn,style=0){
  const {x,y,cols,rows}=slotRect(i,style);
  const image=style?art.skins:art.gear,w=image.width/cols,h=image.height/rows;
  c.save();c.translate(r.x,r.y);c.scale(r.w/144,r.h/144);
  c.fillStyle=worn?'#1c1d1a':'#292c28';c.fillRect(0,0,144,144);
  c.lineWidth=1.35;c.strokeStyle='#393426';c.strokeRect(-1,-1,146,146);
  c.strokeStyle='#dbd2bb';c.strokeRect(2.5,2.5,139,139);
  c.lineWidth=.9;c.strokeStyle=worn?'#aaa28c':'#827e6b';c.strokeRect(7,7,130,130);
  if(!worn)c.globalAlpha=.24;
  c.drawImage(image,x*w,y*h,w,h,13,13,118,118);
  if(worn){
    c.fillStyle='#b43319';c.fillRect(122,122,18,18);
    c.strokeStyle='#e4c5a0';c.strokeRect(122,122,18,18);
  }
  c.restore();
}
function dressingKeys(l){
  const {s,w,narrow,slots}=l;
  const touch=matchMedia('(pointer:coarse)').matches;
  const u=touch?min(w/367,max(w/innerWidth,s),slots[3].y/49):min(w/545,max(.8,s));
  const right=w-min(w*.045,55*u);
  const y=min(slots[3].y-24*u,max(34*u,narrow?l.top-56*u:l.top+57*s));
  if(y<17*u)return null;
  const x=narrow?-88:-104;
  const height=touch?43:32;
  const box=(k,width)=>({x:right+(k-width)*u,y:y-height*.5*u,w:width*u,h:height*u});
  const bx=x-212;
  return {right,y,u,x,bx,touch,boxes:[box(x+8,112),box(7,76),box(bx+92,92)],hint:y+39*u<slots[3].y};
}
function drawKeys(c,keys,worn,hot,fitted){
  const {right,y,u,x,hint,touch}=keys;
  c.save();c.translate(right,y);c.scale(u,u);
  const bx=keys.bx;
  c.fillStyle=hot===14?'#77371d':'#233d34';c.fillRect(bx,-16,92,32);
  c.lineWidth=.8;c.strokeStyle='#ebcb8d';c.strokeRect(bx+3,-13,86,26);
  write(c,touch?'行囊':'B   行囊',bx+46,0,17,body,'#fff3d4',400,80);
  const label=fitted?(worn?'隐藏行装':'显示行装'):(worn?'卸下行装':'穿上行装');
  write(c,touch?label:'C  '+label,x,0,17.5,body,'#432f24',400,95,'right');
  line(c,[[x+16,-8],[x+16,8]],'#7d705b99',.84);
  if(hot===12||hot===13){
    const left=hot===12?x-95:-65,end=hot===12?x+4:4;
    spear(c,left,15,end,11,1.43,'#b6381e');spear(c,left+7,14,end-7,15,.83,'#c23f28');
  }
  if(hint)write(c,fitted?'点击部位可打开行囊':'外观试装 · 点击部位穿脱',0,27,13.5,body,'#706454',400,195,'right');
  c.restore();
}
const labels=[[188,813,146,45],[493,813,144,45],[731,813,161,45],[1003,812,150,47],[1249,812,141,47]];
function lifeBar(c,x,y,width,portion,s){
  const h=16*s,r=h/2;
  c.save();c.translate(x-width/2,y-r);
  c.beginPath();c.moveTo(r,0);c.lineTo(width-r,0);c.arc(width-r,r,r,-PI/2,PI/2);c.lineTo(r,h);c.arc(r,r,r,PI/2,1.5*PI);
  c.closePath();c.fillStyle='#382929';c.fill();c.strokeStyle='#171212';c.lineWidth=2.55*s;c.stroke();c.clip();
  c.fillStyle='#d52b14';c.fillRect(0,0,width*portion,h);
  c.fillStyle='#ff5a32';c.fillRect(0,1.8*s,width*portion,2.6*s);
  c.lineWidth=3.7*s;c.strokeStyle='#fff4db';c.stroke();c.restore();
}
function stripe(c,art,l,data){
  const {w,h,deck,narrow,cells}=l;
  c.fillStyle=c.createPattern(art.paper,'repeat');c.fillRect(0,deck,w,h-deck);
  const rail=clamp((h-deck)/(narrow?288:141),.42,2.6);
  c.drawImage(art.atlas,0,797,1672,11,0,deck-3*rail,w,11*rail);
  for(let i=0;i<cells.length;i++){
    const cell=cells[i],{x,y,w:b,h:a,cx}=cell;
    if((narrow?i%3:i)&&i!==5)line(c,[[x,y+a*.17],[x,y+a*.79]],'#30211e96',1.46*rail);
    if(narrow&&i===5){
      line(c,[[x,y+a*.17],[x,y+a*.79]],'#30211e96',1.46*rail);
      line(c,[[w*.027,y],[w*.973,y]],'#44312b67',rail);
    }
    if(i===5){
      const s=min(b/201,a/126);
      if(matchMedia('(pointer:coarse)').matches){
        write(c,'返回',cx,y+a*.51,43*s,book,'#301d14',400,b*.83);
        spear(c,cx-62*s,y+a*.51+34*s,cx+61*s,y+a*.51+22*s,3.8*s,'#ad2f1e');
      }else c.drawImage(art.atlas,1463,854,199,71,cx-99.5*s,y+a*(narrow?.5:.634)-35.5*s,199*s,71*s);
      continue;
    }
    const [ox,oy,ow,oh]=labels[i],z=min(a/141,b/(narrow?184:207)),f=min(a/141,b/180);
    const labelY=y+a*(narrow?.25:.247);
    c.drawImage(art.atlas,ox,oy,ow,oh,cx-ow*z/2,labelY-oh*z/2,ow*z,oh*z);
    const size=(i===0?35.4:40.5)*f;
    write(c,data.stats[i].value,cx,y+a*(i===0?.552:.624),size,serif,'#0b0808',500,b*.89);
    if(i===0)lifeBar(c,cx,y+a*.748,min(b*(narrow?.81:.74),270*f),data.fraction,min(f,b/185));
  }
}
function badge(c,x,y,s,label){
  c.save();c.translate(x,y);c.scale(s,s);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);c.translate(103,0);
    for(const k of [-1,1]){
      spear(c,5,k*2,53,k*2.7,1.43,'#191515');
      spear(c,1,k*7,24,k*6,1.38,'#191515');
    }
    poly(c,[[-25,0],[-7,-12],[2,-12],[16,0],[2,12],[-7,12]],'#191616');
    poly(c,[[-16,0],[0,-10],[12,0],[0,10]],'#fff9ef');
    oval(c,0,0,7.9,8,'#181818');oval(c,0,0,5.3,5.6,'#fff9ef');
    oval(c,0,0,2.23,2.47,'#151314');c.restore();
  }
  oval(c,0,0,92,27,'#141313');
  for(let i=-32;i<=32;i++){
    const v=i/32,t=Math.sqrt(max(0,1-v*v)),w=84*t+10;
    const a=w+14*sin(46.56*i),b=w+14*cos(i*29.94);
    const tone=i%3?'#121111be':'#191717ca';
    line(c,[[-a,i+sin(i*5)*1.2],[0,i+.93],[b,i-1.71]],tone,1.22+(i%3)*.27);
    if(i%3)for(const side of [-1,1])spear(c,side*w*.83,i,side*(w+11*sin(i*78.1)),i+2,.92,'#1414139b');
  }
  write(c,label,0,.45,51,book,'#fffef6',400,140);c.restore();
}
function leaf(c,x,y,s,a){
  c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);
  poly(c,[[0,8],[-13,5],[-9,1],[-19,-9],[-5,-6],[-3,-18],[1,-12],[10,-21],[8,-3],[18,-5],[12,3],[18,6],[2,8]],'#cf2917');
  spear(c,-7,18,4,-8,.78,'#ae2919');spear(c,0,6,13,-11,1,'#ee5331');c.restore();
}
function breeze(c,l,t,reduced){
  const {w,s,top}=l;
  c.save();
  for(let i=0;i<9;i++){
    const u=frac((reduced?0:t)*(.031+.002*(i%5))+i*.149);
    const x=w*(.06+frac(.128+i*.351+u*.26)*.9)+s*28*sin(8*u+i);
    const y=top+(-31+u*841)*s;
    const alpha=ease(u,0,.2)*ease(u,1,.81);
    if(Math.abs(x-w/2)<98*s&&y<top+354*s)continue;
    c.globalAlpha=alpha*(.22+.48*(i%3)*.5);
    leaf(c,x,y,s*(.21+.069*(i%5)),i+9*u);
  }
  c.restore();
}

function hoverbox(c,l,r,item){
  const {w,h,narrow}=l;
  const u=min(max(narrow?w/553:min(w/1220,h/720),min(w/390,h/530,1)),w/247,h/192);
  const bw=222*u,bh=(61+item.lines.length*23)*u;
  const x=clamp(r.x+r.w/2-bw/2,7*u,w-bw-7*u);
  const anchor=min(r.y,l.deck);
  const y=anchor>bh+16*u?anchor-bh-8*u:min(h-bh-6*u,r.y+r.h+8*u);
  c.save();c.translate(x,y);c.scale(u,u);
  const width=bw/u,height=bh/u;
  c.shadowColor='#160c0d50';c.shadowBlur=10*u;
  c.fillStyle='#181718f6';c.fillRect(0,0,width,height);c.shadowBlur=0;
  c.strokeStyle='#d3ab6eac';c.lineWidth=.94;c.strokeRect(4,4,width-8,height-8);
  c.fillStyle='#c92b13';c.fillRect(12,14,3,20);
  write(c,item.title,23,24,18.8,book,'#fff6e8',400,98,'left');
  write(c,item.value,width-16,24,15,body,'#ffddaa',500,109,'right');
  line(c,[[14,42],[width-14,42]],'#ffd18857',.84);
  item.lines.forEach((text,i)=>write(c,text,17,59+i*23,13,body,'#f6edda',400,width-31,'left'));
  c.restore();
}
function reveal(c,w,h,t){
  c.beginPath();c.moveTo(0,0);
  const x=(ease(t,0,.29)*1.25-.11)*w;
  for(let i=0;i<=46;i++)c.lineTo(x+w*(.077*cos(i*.079)+.013*sin(i*4.3)),i*h/46);
  c.lineTo(0,h);c.closePath();c.clip();
}
export class Profile {
  constructor(renderer,art){
    this.renderer=renderer;this.art=art;this.g=renderer.game;
    this.data=characterData(this.g);
    this.time=0;this.hot=-1;this.pressed=-1;
    this.resize();
    if(!this.g.fx.reduced){
      const {canvas}=renderer.c;
      this.opening=offscreen(canvas.width,canvas.height);
      this.opening.getContext('2d').drawImage(canvas,0,0);
    }
  }
  resize(){
    const {canvas}=this.renderer.c,W=canvas.width,H=canvas.height;
    const l=this.layout=profileLayout(W,H);
    this.areas=[...l.slots,...l.cells];this.hot=-1;this.pressed=-1;
    this.opening=null;
    this.actor=new Portrait(l.s,this.g.p.look?dressFigure:undefined);
    this.page=offscreen(W,H);
    const c=this.page.getContext('2d');
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
    paperAt(c,this.art,l);
    title(c,this.art.atlas,l.heading,this.data.level);
    stripe(c,this.art,l,this.data);
    const {p}=this.g,live=p.look!==undefined;
    for(let i=0;i<6;i++){
      if(live&&(i<5||p.weapon.id==='plain'))fittingCard(c,this.art,i,l.slots[i],i===5||p.look&(1<<i),p.style);
      else card(c,this.art.atlas,i,l.slots[i],p.weapon);
    }
    this.fitting=live;
    this.keys=live?dressingKeys(l):null;
    if(this.keys)this.areas.push(...this.keys.boxes);
  }
  refreshLook(){
    // Only the five cells and the hint change. Keep the idle time,
    // the current page and its paper, reflection, cursor and viewport intact.
    this.data=characterData(this.g);
    this.actor.paintFigure=this.g.p.look?dressFigure:this.actor.basePainter;
    const c=this.page.getContext('2d'),l=this.layout;
    for(let i=0;i<5;i++)fittingCard(c,this.art,i,l.slots[i],this.g.p.look&(1<<i),this.g.p.style);
  }
  at(x,y){
    const {w,h}=this.layout;
    return this.areas.findIndex(r=>inside(r,x*w/innerWidth,y*h/innerHeight));
  }
  pointer(x,y){
    this.hot=this.at(x,y);
    this.renderer.c.canvas.style.cursor=(this.hot>=11||this.fitting&&this.hot>=0&&this.hot<5)?'pointer':this.hot>=0?'help':'default';
  }
  update(dt){
    this.time+=dt;
    if(this.time>=.29)this.opening=null;
  }
  draw(){
    const c=this.renderer.c,l=this.layout,{s,w,h,top,deck}=l,t=this.time;
    const reduced=this.g.fx.reduced;
    c.save();c.resetTransform();c.globalAlpha=1;
    if(this.opening){c.drawImage(this.opening,0,0);reveal(c,w,h,t)}
    c.drawImage(this.page,0,0);
    if(this.keys)drawKeys(c,this.keys,this.g.p.look,this.hot,this.g.travel?.fitted);
    c.save();c.beginPath();c.rect(0,0,w,deck);c.clip();
    breeze(c,l,t,reduced);
    c.save();c.translate(w/2-836*s,top);c.scale(s,s);
    this.actor.draw(c,this.g.p,t,l.span,reduced,l.narrow);
    c.restore();
    badge(c,w/2,l.nameY,l.nameScale,this.data.sword);
    c.restore();
    const slot=l.slots[5],a=slot.w/144;
    if(!reduced){
      const phase=frac((t+.9)/5.61);
      if(phase<.18){
        const u=phase/.18;
        gleam(c,slot.x+slot.w*(.16+.67*u),slot.y+slot.h*(.86-.72*u),a*23*sin(PI*u),-.12,this.g.p.weapon.edge);
      }
    }
    const k=this.hot;
    if(k>=0&&k<12){
      const r=this.areas[k],back=k===11;
      if(k<6){
        c.strokeStyle='#d73c1d';c.lineWidth=3*a;
        c.strokeRect(r.x-3*a,r.y-3*a,r.w+6*a,r.h+6*a);
      }else{
        const rad=min(r.w*.43,r.h*.89);
        glow(c,r.cx,r.y+r.h*.53,rad,'#f2ae64',.23,.63);
        const y=r.y+r.h*.89;
        spear(c,r.cx-r.w*.31,y,r.cx+r.w*.34,y-2*s,2.2*s,'#ba2819');
      }
      if(!back)hoverbox(c,l,r,k<6?this.data.gear[k]:this.data.stats[k-6]);
    }
    c.restore();
  }
}
