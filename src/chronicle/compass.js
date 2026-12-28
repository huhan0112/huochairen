import {InkLine} from '../ink-line.js';
import {bearing,compassAngle,distance} from '../passage.js';
import {hudGoal,directionOf} from '../mainline.js';
import {lessonNow,tutorialProgress,mapleTrail} from '../tutorial.js';
import {stamp} from './ink.js';
import {table} from './script.js';
import {fought} from './state.js';
import {title} from '../jianghu/routes.js';

const brush='"Scroll Brush",KaiTi,STKaiti,serif',body='"Microsoft YaHei",sans-serif';
const ink='#123832',paper='#fff1ca',gold='#f6cb83';
const sigils=new WeakMap();
// Main story never disappears behind an optional lesson or a hand-picked pin.
// A compass reveals no more than the public eight-way clue in uncharted land.
function compass(c,g,p,caption,x,y){
  c.save();c.translate(x,y);c.fillStyle='#173f38';c.strokeStyle='#dfbf82';c.lineWidth=1;
  c.beginPath();c.arc(0,0,14,0,2*Math.PI);c.fill();c.stroke();
  const near=caption.startsWith('已到');
  if(near||!p||caption==='迎战'){
    c.fillStyle=gold;c.font='bold 16px '+brush;c.textAlign='center';c.fillText(near?g.touchControls?'到':'F':caption==='迎战'?'战':'行',0,0);
  }else{
    const a=compassAngle(bearing(g.p,p));c.rotate(a||0);
    c.beginPath();c.moveTo(11,0);c.lineTo(-7,-6);c.lineTo(-3,0);c.lineTo(-7,6);c.closePath();c.fillStyle=gold;c.fill();
  }
  c.restore();
}
function panel(c,x,y,w,h){
  c.save();c.translate(x,y);
  const bg=c.createLinearGradient(0,0,w,0);bg.addColorStop(0,'#102e2af5');bg.addColorStop(.67,'#163b35ee');bg.addColorStop(1,'#18352fdc');
  c.beginPath();c.moveTo(0,3);c.lineTo(11,0);c.lineTo(w-18,1);c.lineTo(w,8);c.lineTo(w-5,h-7);c.lineTo(w-23,h);c.lineTo(0,h-2);c.closePath();
  c.shadowColor='#33291742';c.shadowBlur=8;c.shadowOffsetY=3;c.fillStyle=bg;c.fill();c.shadowColor='transparent';c.strokeStyle='#f0d7a5ad';c.lineWidth=1;c.stroke();
  c.fillStyle='#d0a35c';c.fillRect(3,6,2,h-14);
  c.restore();
}
function taskHint(g,line){
  const b=g.saga.battle;
  if(line.node?.tactic&&line.direction==='迎战')return line.node.tactic;
  if(b&&line.node?.id===b.id&&line.direction==='迎战')return b.count?'Shift 闪避 · 右键弹反，趁收招还击':'按住 J 或鼠标左键，击退红线墨灵';
  if(line.rise)return '修为圆满 · 到朱印处按 F 确认破境';
  if(line.ascend)return '在界门按 F · 可随时回访旧卷';
  if(line.ending)return '已落款 · 到界门回访故人';
  return line.tip||line.detail.split('。')[0];
}
const touchLessons={
  move:'拖动左下摇杆，走到朱印下的驿卒身边',meet:'点右侧「交谈」，再点选答复',
  attack:'走到纸鸢下点「互动」，护住信筒',chest:'回到纸鸢下点「开匣」，取回家书线索',
  bag:'点右上角「行囊」，试穿刚拿到的行装',map:'点「山河图」，找出红线的去处'
};
function touchHint(lesson,goal,tip){
  if(lesson&&touchLessons[lesson.id])return touchLessons[lesson.id];
  if(goal.direction==='迎战'&&goal.node?.id==='spool')return '按住敌人方向挥剑 · 点「弹」格挡，点「冲」闪避';
  return tip.replaceAll('按 F','点右侧按钮').replaceAll('Tab ','').replaceAll('Shift ','点「冲」').replaceAll('按 L','点手册');
}
export function routeRibbon(c,g,w,h){
  const j=g.jianghu;if(!g.saga||!j?.towns)return;
  const goal=hudGoal(g),b=g.saga.battle,extra=b&&table.get(b.id);
  const pin=j.towns.pinned||j.tracked,manual=pin&&(pin===j.towns.pinned?pin:j.guide(pin));
  let secondary='';
  if(extra?.chapter==='side'){
    const place=j.towns.site(extra.place);
    secondary='委托 · '+extra.name+'　'+(fought(g.saga,extra)?'回去交付':b.count+' / '+extra.fight)+'　'+directionOf(g,place);
  }else if(manual)secondary='指路 · '+(pin.name||title(pin))+'　'+(distance(g.p,manual)<110?'已到':directionOf(g,manual));
  const lesson=lessonNow(g),menuStep=['bag','map','route'].includes(lesson?.id);
  const learning=lesson&&(!['move','meet'].includes(lesson.id)||goal.node?.id==='post');
  const tip=learning?lesson.detail:taskHint(g,goal);
  const progress=tutorialProgress(g.tutorial);
  if(progress)secondary='';
  const scale=Math.min(1.3,Math.max(.84,Math.min(h/775,w/1350)),(w-20)/366);
  const wide=366,high=96,pad=w<1000?12:19;
  c.save();c.translate(pad,pad);c.scale(scale,scale);c.textAlign='left';c.textBaseline='middle';
  const key=goal.chapter+'/'+(goal.node?.id||goal.step.replace(/\d+/g,''))+'/'+goal.rise;
  let seal=sigils.get(g);if(seal?.key!==key){seal={key,time:g.time};sigils.set(g,seal)}
  const t=g.fx.reduced?1:Math.min(1,Math.max(0,(g.time-seal.time)/.39));
  panel(c,0,0,wide,high);
  stamp(c,25,23,14+4*(1-t)**2,goal.seal,true);
  c.font='18px '+brush;c.fillStyle=gold;c.fillText((progress?progress:mapleTrail(g)&&g.tutorial?.flags.route?'循枫':'主线')+' · '+goal.chapter,47,23,184);
  c.textAlign='right';c.font='14px '+body;c.fillStyle='#ecdbb1';
  const where=menuStep?(lesson.id==='bag'?'Tab  行囊':'T  山河图'):goal.direction||'L  江湖手册';
  const label=g.touchControls?where.replace(/^(Tab|T|L)  /,'').replace(' · F',''):where;
  c.fillText(label,wide-18,23,108);
  if(goal.direction&&!menuStep)compass(c,g,goal.target,label,wide-38-Math.min(108,c.measureText(label).width),22);
  const heading=menuStep?lesson.label:goal.step;
  const prompt=g.touchControls?touchHint(learning&&lesson,goal,tip):tip;
  if(seal.prompt!==prompt)Object.assign(seal,{prompt,line:new InkLine(prompt,.036),last:g.time});
  if(document.hasFocus()&&!document.hidden)seal.line.tick(Math.max(0,g.time-seal.last),g.fx.reduced||goal.direction==='迎战');
  seal.last=g.time;
  c.textAlign='left';c.fillStyle=paper;c.font='23px '+brush;c.fillText(g.touchControls?heading.replace('按 F','点互动').replace('Tab ',''):heading,18+5*(1-t),52,wide-42);
  c.font='14px '+body;c.fillStyle='#d6e4d4';c.fillText(secondary||seal.line.shown,18,77,wide-40);
  c.restore();
}
