import {names} from './duo.js';
import {STEP,clamp,DEPTH,HEIGHT} from '../math.js';
import {kit,motion} from './motion-library.js';
import {actor} from './actors.js';
import {figureScale} from './ink-figure.js';
import {rehearsal,stages,start,facings} from './rehearsal.js';
import {chain} from './yan/encounter.js';
const yanMoves={phrase:'回风四式',vault:'错步压枪',lift:'迟来刺',drive:'贯崖冲',wheel:'绷旗回扫',return:'垂旗返刺',
  salute:'护旗',stagger:'失衡',gust:'断旗阵',fallen:'败阵'};
const moves=role=>role==='wind'?Object.keys(yanMoves):kit[role];
const title=(role,key)=>role==='wind'?yanMoves[key]:motion[key].label;
export function openManual(view,which,reduced,leave){
  let role=which?'forge':'wind',clip=which?'leap':'phrase',dir=0,model,playing=true,rig=false,rate=which?.65:1;
  let at=0,zoom,center;
  const id=name=>view.querySelector('#'+name);
  view.innerHTML=`<div class="manual">
   <header><div class="brand">演武谱<span class="seal">拆招</span></div><span>破境双卷　／　敌手身法</span><button id="exit">回卷　×</button></header>
   <aside><div class="over">卷一　断风崖</div><div id="windFoes"></div><div class="over">卷二　烬炉关</div><div id="forgeFoes"></div></aside>
   <section><div class="mrTitle"><div><small id="who"></small><h2 id="moveName"></h2></div>
   <div><button id="angle">朝向　↻</button><button id="bones">显示骨骼</button></div></div>
   <canvas width="1500" height="750" id="demo"></canvas>
   <div class="variants" id="variants"></div></section>
   <footer><div class="timeRow"><button id="play">暂停</button><button id="prev" title="后退一帧">‹</button><button id="nextFrame" title="前进一帧">›</button>
    <strong id="beat"></strong><div class="scrub"><i id="contact"></i><input aria-label="动作进度" id="seek" min="0" max="1000" type="range" value="0"></div><output id="elapsed"></output>
    <select aria-label="播放速度" id="speed"><option value="1">实战速度</option><option value=".65">0.65 倍</option><option value=".25">0.25 倍</option></select></div>
    <div class="footnote"><span>空格 播放或暂停　 ·　 ← → 逐帧　 ·　 B 骨骼</span><span>下方刻度标出击时机　／　每秒 120 帧</span></div></footer></div>`;
  for(const [key,no] of Object.entries(stages)){
    const b=document.createElement('button');b.textContent=names[key];b.dataset.role=key;
    b.onclick=()=>{role=key;clip=moves(key)[0];playing=true;select()};
    id(no<3?'windFoes':'forgeFoes').append(b);
  }
  const c=id('demo').getContext('2d');
  function restart(){model=rehearsal(role,clip,dir,reduced)}
  // Fit the entire swing once. Per-frame zoom would disguise foot sliding
  // and make the apparent weapon length change near impact.
  function fit(){
    const probe=rehearsal(role,clip,dir,true),scale=figureScale(role);
    let top=0,bottom=0,left=0,right=0;
    while(probe.g.time<probe.duration){
      for(let n=0;n<4;n++)probe.advance();
      const {x,y,rig:{pose:p}}=probe.e;
      for(const v of [p.head,p.tip,p.butt,p.offTip,...p.arms.flat(),...p.legs.flat()]){
        const px=x+(v[0]-x)*scale,py=y*DEPTH+((v[1]-y)*DEPTH-v[2]*HEIGHT)*scale;
        top=Math.min(top,py);bottom=Math.max(bottom,py);
        left=Math.min(left,px);right=Math.max(right,px);
      }
    }
    if(role==='wind'){
      // Let the spear travel the full presentation area. Give the trailing
      // pennant its own margin instead of shrinking all four sides equally.
      const side=Math.cos(facings[dir])>=0?1:-1;
      if(side>0)left=Math.min(left,-165);else right=Math.max(right,165);
      top-=27;bottom+=9;
      zoom=Math.min(3.78,634/(bottom-top),1370/(right-left));
      center=[750-(right+left)*zoom*.5,354-(top+bottom)*zoom*.5];
      return;
    }
    if(role==='forge'){
      // Allow room for the swept topknot through a raised hammer pose.
      top-=28;left-=36;right+=36;
    }
    const pad=probe.e.boss?36:24;
    zoom=Math.min(probe.e.boss?3.08:3.7,616/(bottom-top+2*pad),1240/(right-left+2*pad));
    center=[750-(right+left)*zoom*.29,338-(top+bottom)*zoom*.5];
  }
  function select(){
    for(const b of view.querySelectorAll('[data-role]'))b.classList.toggle('current',b.dataset.role===role);
    id('who').textContent=names[role]+'　/　'+(moves(role).indexOf(clip)+1)+'　式';
    id('moveName').textContent=title(role,clip);id('variants').replaceChildren();
    for(const key of moves(role)){
      const b=document.createElement('button');b.textContent=title(role,key);
      if(key===clip)b.className='current';b.dataset.clip=key;
      b.onclick=()=>{clip=key;playing=true;select()};id('variants').append(b);
    }
    fit();restart();
    id('variants').classList.toggle('yanMoves',role==='wind');
    id('speed').value=String(rate);
    const tick=id('contact');tick.replaceChildren();
    for(const v of model.marks){
      const mark=document.createElement('i');mark.style.left=100*v/model.duration+'%';tick.append(mark);
    }
    seek(0);
  }
  function draw(){
    const {e,g,contact,lock,duration}=model;
    c.clearRect(0,0,1500,750);c.save();c.lineCap=c.lineJoin='round';
    c.translate(...center);c.scale(zoom,zoom);
    // Only the actor's contact shadow grounds the pose. No measuring
    // circles or baseline that could be mistaken for a weapon guide.
    actor(c,g,e,rig);c.restore();
    id('play').textContent=playing?'暂停':'播放';
    id('seek').value=1000*at/duration;id('elapsed').textContent=at.toFixed(2)+' 秒';
    const n=model.marks.filter(v=>v<at-.105).length;
    id('beat').textContent=clip==='phrase'&&at>=start?(chain[n]?.[0]||'收势'):at<start?'起势':at<lock?'跟步':at<contact-.13?'蓄势':at<contact+.12?'出招':at<duration-.3?'收势':'归位';
  }
  function seek(t){
    const value=clamp(t,0,model.duration);
    if(value<model.g.time-STEP*.001)restart();
    while(model.g.time+STEP<=value+1e-7)model.advance();
    at=value;draw();
  }
  function toggle(){playing=!playing;draw()}
  function frame(n){playing=false;seek(model.g.time+STEP*n)}
  function bones(){rig=!rig;id('bones').textContent=rig?'隐藏骨骼':'显示骨骼';draw()}
  id('bones').onclick=bones;id('exit').onclick=leave;
  id('angle').onclick=()=>{dir=(dir+1)%facings.length;fit();restart();seek(at)};
  id('play').onclick=toggle;id('prev').onclick=()=>frame(-1);id('nextFrame').onclick=()=>frame(1);
  id('speed').onchange=event=>rate=+event.target.value;
  id('seek').oninput=event=>{playing=false;seek(model.duration*event.target.value/1000)};
  select();
  return {
    tick(dt){if(playing)seek((at+dt*rate)%model.duration)},
    key(k){
      if(k==='Escape')leave();
      if(k==='Space')toggle();
      if(k==='ArrowLeft')frame(-1);
      if(k==='ArrowRight')frame(1);
      if(k==='KeyB')bones();
    }
  };
}
