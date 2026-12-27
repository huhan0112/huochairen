import {player} from '../equipment.js';
import {appearance,dressAppearance,outfitChange} from '../glamour.js';
import {schoolOf} from '../seal/loot.js';
import {Portrait} from '../portrait.js';
import {dressFigure} from '../travel-portrait.js';
import {offscreen} from '../paint.js';
import {ease} from '../math.js';
import {stamp} from './ink.js';

// The paper portrait owns a separate actor and canvas. It never scales the
// field, changes hit boxes, grants immunity or suspends a combat tick.
export function showOutfit(g,before){
  const kit=g.travel,change=outfitChange(before,kit);
  g.outfitNotice=null;
  if(!change||g.showcase||g.p.down)return;
  const {gear,sword,series,book}=kit;
  const {visible}=appearance(gear,series,book.glamour);
  const hero=player(visible.map((q,i)=>i===5?gear[i]>=0:q>=0),sword);
  dressAppearance(hero,gear,series,book.glamour);
  hero.school=schoolOf(gear,series);
  g.outfitNotice={...change,at:g.time,hero,frame:-1};
}
export function interruptOutfit(g,input){
  if(g.outfitNotice&&(g.p.down||g.p.wound>0||input.mx||input.my||input.fire||input.click||input.guard||
    input.charge||input.skill||input.evade||input.sword!=null||input.drink||g.time-g.outfitNotice.at>1.65))g.outfitNotice=null;
}
function portrait(n,t,reduced){
  const frame=reduced?0:Math.floor(t*24);
  if(n.frame===frame)return n.wash;
  n.frame=frame;
  if(!n.wash){n.wash=offscreen(446,574);n.actor=new Portrait(.68,dressFigure)}
  const c=n.wash.getContext('2d');
  c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,223,287);
  c.save();c.lineJoin='round';
  c.beginPath();
  for(const [x,y] of [[5,11],[46,6],[79,7],[173,3],[218,10],[215,54],[220,135],[216,238],[219,279],[165,276],[99,283],[4,279],[7,221],[3,156],[8,107]])c.lineTo(x,y);
  c.closePath();
  const paper=c.createLinearGradient(0,0,0,285);
  paper.addColorStop(0,'#e4dabd');paper.addColorStop(.55,'#f6ebce');paper.addColorStop(1,'#c7c8aa');
  c.fillStyle=paper;c.fill();c.clip();
  c.fillStyle='#c4623cba';c.beginPath();c.arc(157,68,26,0,Math.PI*2);c.fill();
  for(let i=0;i<3;i++){
    c.beginPath();c.moveTo(0,230);
    for(let x=0;x<=224;x+=3)c.lineTo(x,112+i*32+Math.sin(x*.028+i*4)*29+Math.cos(x*.083+i)*8+Math.sin(x*1.3)*2.4);
    c.lineTo(224,230);c.fillStyle=['#60827b33','#43736a34','#1a544c29'][i];c.fill();
  }
  c.save();c.translate(112,16);c.scale(.326,.326);c.translate(-836,0);
  n.actor.draw(c,n.hero,t,.7,reduced,true,true);c.restore();
  c.fillStyle='#133930f5';c.fillRect(0,234,224,54);
  c.fillStyle='#f1d18d';c.fillRect(0,234,224,1);
  stamp(c,29,32,15,n.glamour?'幻':'装',true);
  c.textBaseline='middle';c.textAlign='center';c.font='bold 19px "Scroll Brush",KaiTi,serif';c.fillStyle='#ffefcb';
  c.fillText(n.label,111,256,193);c.restore();
  return n.wash;
}
export function drawOutfit(c,g,touch=false){
  const n=g.outfitNotice;
  if(!n||g.p.down)return;
  const t=g.time-n.at,still=g.fx.reduced;
  if(t<0||t>1.65)return;
  const w=c.canvas.width,h=c.canvas.height,s=Math.min(w/(touch?1010:1120),h/720,1.85);
  const slide=still?0:(1-ease(t,0,.22))*25;
  c.save();c.resetTransform();c.globalAlpha=still?1:ease(t,0,.105)*ease(t,1.65,1.25);
  c.translate(w-(246-slide)*s,h*.45-143*s);c.scale(s,s);
  c.shadowColor='#101e18a6';c.shadowBlur=15*s;c.shadowOffsetY=4*s;
  c.drawImage(portrait(n,t,still),0,0,223,287);c.restore();
}
