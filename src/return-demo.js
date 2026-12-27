import {returnDrill,TURN,FINISH} from './return-drill.js';
import {STEP} from './math.js';
import {drawHero,heroShadow} from './swordsman.js';
import {maskSpirit} from './mask-art.js';
import {slash,flashLayer} from './draw-fx.js';

function paint(c,{game:g,target},art){
  c.resetTransform();c.clearRect(0,0,c.canvas.width,c.canvas.height);
  c.save();c.setTransform(2,0,0,2,282,376);
  heroShadow(c,g.p);
  if(target.y<=g.p.y)maskSpirit(c,target,g,art);
  drawHero(c,g.p);
  if(target.y>g.p.y)maskSpirit(c,target,g,art);
  for(const trail of g.fx.trails)slash(c,trail,g);
  flashLayer(c,g);c.restore();
}

export function showReturnDemo(trigger,art,reduced,onClose){
  const root=trigger.getRootNode(),dialog=document.createElement('dialog');
  dialog.className='returnDemo';dialog.setAttribute('aria-labelledby','returnTitle');
  dialog.innerHTML=`<h2 id="returnTitle">行旅 · 回锋</h2>
    <p>同用青溪直剑，按住左键出剑，起手后将鼠标移向对手。</p>
    <div class="returnPair">${['行旅两件','行旅三件 · 回锋'].map(title=>`
      <figure><figcaption>${title}</figcaption><canvas width="800" height="610" aria-hidden="true"></canvas><b></b></figure>`).join('')}</div>
    <p role="status"></p><p>「截流」多出 60 毫秒调整剑向，命中后定向。</p>
    <div class="returnKeys"><button autofocus>重播</button><button aria-pressed="false">慢放 ×¼</button><button>返回行囊</button></div>`;
  (root.body||root).append(dialog);
  const contexts=[...dialog.querySelectorAll('canvas')].map(el=>el.getContext('2d'));
  const results=dialog.querySelectorAll('b'),caption=dialog.querySelector('[role=status]');
  const buttons=[...dialog.querySelectorAll('button')], [replay,slow,back]=buttons;
  const events=new AbortController(),{signal}=events;
  let drill,raf=0,last=null,elapsed=0,rate=1,paused=false,held=false;
  function draw(){
    const {frame,sides}=drill;
    const cue=frame<0?'对手侧移':frame<TURN?'截流起手':frame>=FINISH?'收剑 · 可慢放再看一次':
      held?sides.map(({hit},i)=>`${i?'三':'两'}件${hit!=null?'命中':'落空'}`).join(' · '):'同时移动鼠标';
    if(caption.textContent!==cue)caption.textContent=cue;
    sides.forEach((side,i)=>{
      paint(contexts[i],side,art);
      const text=side.hit!=null?'命中':held?'落空':'';
      if(results[i].textContent!==text)results[i].textContent=text;
    });
  }
  function stop(){cancelAnimationFrame(raf);raf=0;last=null}
  function pause(){if(raf){stop();paused=true}}
  function resume(){
    if(paused&&!document.hidden&&document.hasFocus()&&dialog.open){
      paused=false;raf=requestAnimationFrame(tick);
    }
  }
  function tick(now){
    raf=0;elapsed+=Math.min(60,now-(last??now))*rate;last=now;
    const before=drill.frame;
    while(elapsed>=STEP*1000&&drill.frame<FINISH){
      elapsed-=STEP*1000;drill.step();
      if(!held&&strikeOver()){held=true;elapsed-=550*rate}
    }
    if(before!==drill.frame)draw();
    if(drill.frame<FINISH)raf=requestAnimationFrame(tick);
  }
  function strikeOver(){
    return drill.frame>=TURN&&drill.sides.every(({game})=>{
      const a=game.p.action;return !a||a.t>=a.cut.active[1]*a.dur;
    });
  }
  function start(speed,still=false){
    stop();drill=returnDrill(reduced);rate=speed;elapsed=0;held=paused=false;
    slow.setAttribute('aria-pressed',String(rate<1));
    if(still){while(!strikeOver()&&drill.frame<FINISH)drill.step();held=true}
    draw();
    if(!still){paused=true;resume()}
  }
  function close(){
    if(signal.aborted)return;
    stop();events.abort();dialog.close();dialog.remove();onClose();
    if(trigger.isConnected)trigger.focus({preventScroll:true});
  }
  function key(e){
    e.stopPropagation();
    if(e.type==='keyup')return;
    if(e.key==='Escape'){e.preventDefault();close()}
    if(e.key==='Tab'){
      e.preventDefault();const i=buttons.indexOf(root.activeElement);
      buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
    }
    if(e.repeat&&(e.key===' '||e.key==='Enter'))e.preventDefault();
  }
  window.addEventListener('keydown',key,{capture:true,signal});
  window.addEventListener('keyup',key,{capture:true,signal});
  window.addEventListener('blur',pause,{signal});window.addEventListener('focus',resume,{signal});
  document.addEventListener('visibilitychange',()=>document.hidden?pause():resume(),{signal});
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>{
    if(e.matches){reduced=true;start(1,true)}
  },{signal});
  replay.onclick=()=>start(1);slow.onclick=()=>start(.25);back.onclick=close;
  dialog.oncancel=e=>{e.preventDefault();close()};
  dialog.showModal();start(1,reduced);return close;
}
