import {slots,qualities} from './seal/loot.js';
import {ease,clamp} from './math.js';

// The loot has already been credited and saved. This label is disposable.
export function drawFind(c,g,touch=false){
  const drop=g.travel.find;if(!drop)return;
  const t=g.time-drop.when;
  if(t>=4.4){g.travel.find=null;return}
  const rank=qualities[drop.q],item=drop.name?drop:slots[drop.i],w=c.canvas.width,h=c.canvas.height;
  const s=Math.min(w/343,Math.max(w/1500,Math.min(h/720,1.8),.95));
  c.save();c.resetTransform();
  const y=h-Math.max(68*s,h*(touch?.255:.13))-(g.fx.reduced?0:12*s*ease(t,0,.27));
  c.translate(w/2,y);c.scale(s,s);c.globalAlpha=ease(t,0,.115)*ease(t,4.4,3.55);
  const wash=c.createLinearGradient(-165,0,165,0);
  for(const [u,col] of [[0,'#19272100'],[.12,'#172521ed'],[.88,'#172521ed'],[1,'#19272100']])wash.addColorStop(u,col);
  c.fillStyle=wash;c.fillRect(-165,-18,330,36);
  c.fillStyle=rank.light;c.textAlign='center';c.textBaseline='middle';
  c.font='18px KaiTi,serif';c.fillText(rank.name+' · '+item.name,-53,0,161);
  c.fillStyle='#fff0cc';c.font='15px KaiTi,serif';c.fillText(touch?'枫露草 ×1':'枫露草 ×1  Tab',86,0);
  c.fillStyle=rank.light;c.fillRect(-113,17,226*clamp(1-t/4.4),1);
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
