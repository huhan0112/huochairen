import {slots,qualities,FIND_SECONDS} from './seal/loot.js';
import {drawDrop,preloadDrops} from './catalogue-icons.js';
import {ease,clamp} from './math.js';

const prepared=new WeakSet();
// This is a transient view of a real stack. Opening the bag and inspecting
// a piece own the selection and read state, independently of this timer.
export function drawFind(c,g,touch=false){
  const drop=g.travel.find;if(!drop)return;
  const t=g.time-drop.when;
  if(t>=FIND_SECONDS||drop.id&&!g.travel.book.unseen.has(drop.id)){g.travel.find=null;return}
  if(g.p.down||g.deathNotice>0)return;
  const rank=qualities[drop.q],item=drop.name?drop:slots[drop.i],w=c.canvas.width,h=c.canvas.height;
  const hasArt=Number.isInteger(drop.series);
  if(hasArt&&!prepared.has(drop)){prepared.add(drop);preloadDrops([drop])}
  const s=Math.min(w/340,Math.max(w/1500,Math.min(h/720,1.8),.95));
  c.save();c.resetTransform();
  const y=h-Math.max(100*s,h*(touch?.255:.14))-(g.fx.reduced?0:12*s*ease(t,0,.27));
  c.translate(w/2,y);c.scale(s,s);c.globalAlpha=ease(t,0,.115)*ease(t,FIND_SECONDS,FIND_SECONDS-.85);
  const wash=c.createLinearGradient(-165,0,165,0);
  for(const [u,col] of [[0,'#19272100'],[.08,'#172521f5'],[.92,'#172521f5'],[1,'#19272100']])wash.addColorStop(u,col);
  c.fillStyle=wash;c.fillRect(-165,-29,330,58);
  c.textAlign='center';c.textBaseline='middle';
  // Keep the full blade and hilt inside the same quality paper as the bag.
  c.save();c.translate(-114,0);
  c.fillStyle=rank.paper;c.fillRect(-22,-22,44,44);
  c.strokeStyle=rank.ink;c.lineWidth=1;c.strokeRect(-20.5,-20.5,41,41);
  if(!hasArt||!drawDrop(c,drop.series,drop.q,drop.i,drop.i===5?40:37)){
    c.fillStyle=rank.ink;c.font='bold 16px KaiTi,serif';c.fillText(rank.name,0,1);
  }
  c.restore();
  c.textAlign='left';c.fillStyle=rank.light;
  c.font='bold 19px KaiTi,serif';c.fillText(item.name,-80,-10,144);
  c.font='15px KaiTi,serif';c.fillText(rank.name,-80,12);
  c.fillStyle='#fff0cc';c.fillText('·  枫露草 ×1',-43,12,104);
  c.fillStyle='#ffe8b650';c.fillRect(73,-16,1,32);
  c.textAlign='center';c.fillStyle='#fff0cc';
  if(!touch){
    c.strokeStyle='#ffe8b6ad';c.lineWidth=1;c.strokeRect(88.5,-20.5,39,20);
    c.font='bold 14px Georgia,serif';c.fillText('Tab',108,-10);
  }else c.fillText('行囊',108,-10);
  c.font='15px KaiTi,serif';c.fillText(touch?'查看':'定位',108,12);
  c.fillStyle=rank.light;c.fillRect(-136,28,272*clamp(1-t/FIND_SECONDS),1);
  c.restore();
}

export function drawSwap(c,g,touch){
  const p=g.p,n=g.swapNotice,pending=p.swap&&p.swap!==p.weapon;
  const wing=g.supportHint!=null&&g.time-g.supportHint<1.34;
  if(p.down||!pending&&!wing&&(!n||g.time-n.at>1.32))return;
  const name=w=>w.id==='plain'&&g.travel?.blade?g.travel.blade.name:w.name;
  const text=wing?'侧翼将至　·　留意狐影':pending?name(p.weapon)+'　→　'+name(p.swap):n.text;
  const w=c.canvas.width,h=c.canvas.height;
  const s=Math.min(w/332,Math.max(.88,Math.min(h/740,w/1070,1.65)));
  c.save();c.resetTransform();c.translate(w/2,Math.max(70*s,h*(touch?.154:.113)));c.scale(s,s);
  c.font='17px KaiTi,serif';c.textBaseline='middle';c.textAlign='center';
  if(!pending&&!wing)c.globalAlpha=ease(g.time-n.at,1.32,.93);
  const r=Math.min(159,c.measureText(text).width*.5+28);
  const wash=c.createLinearGradient(-r,0,r,0);
  for(const [u,color] of [[0,'#23201900'],[.12,'#1b241fe8'],[.88,'#1b241fe8'],[1,'#23201900']])wash.addColorStop(u,color);
  c.fillStyle=wash;c.fillRect(-r,-16,2*r,32);c.fillStyle='#ffebb4';c.fillText(text,0,0,277);c.restore();
}
