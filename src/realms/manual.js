import {Duo,point,names} from './duo.js';
import {STEP,clamp,DEPTH,HEIGHT} from '../math.js';
import {kit,motion,previewBeat} from './motion-library.js';
import {mountFighter,animateFighter} from './enemy-rig.js';
import {actor,line} from './actors.js';
const stages={wind:2,forge:5,bow:0,guard:0,saber:1,pike:1,coal:3,hook:4,shield:4};
// Isolated rehearsal. Use the real plan, fixed step, locks, release and
// rig. The dummy has no Journey or loot callbacks outside this instance.
const start=.4;
const facings=[.09,Math.PI-.09,1.18,-1.18];
export function rehearsal(role,clip,dir=0,reduced=false){
  const room=stages[role],g=new Duo(+(room>=3),room%3,{reduced});
  const e=g.foes.find(e=>e.role===role);
  g.foes=[e];const a=facings[dir];
  const [kind,track,lock,n]=previewBeat(role,clip);
  const contact=start+track+lock;
  const rush=kind==='rush',range=rush?118:kind==='hammer'?116:role==='bow'?195:125;
  const step=rush?110:kind==='hammer'?56:clip==='fleche'||clip==='vault'?79:38;
  const from=point({x:0,y:0},a+Math.PI,step*.62);
  Object.assign(e,from,{a,next:99});mountFighter(e);
  Object.assign(g.p,point(e,a,range));
  g.harm=()=>false;
  function advance(){
    g.time+=STEP;
    if(g.time+1e-7>=start&&e.seq===0){
      e.seq=1;
      if(kind==='cast')e.casting={clip,at:g.time,hit:g.time+lock};
      else g.plan(e,kind,motion[clip].label,track,lock,rush?step:range,kind==='hammer'?108:22,1,3,
        {clip,n,sweep:clip==='wheel',finisher:role==='wind'&&(clip==='wheel'||clip==='return')});
    }
    if(e.plan||e.casting)g.enemy(e);
    animateFighter(e,g.time);
  }
  return {g,e,advance,contact,lock:start+track,duration:contact+motion[clip].after+(rush?.59:.4)};
}
export function openManual(view,which,reduced,leave){
  let role=which?'forge':'wind',clip=which?'leap':'vault',dir=0,model,playing=true,rig=false,rate=.65;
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
    <select aria-label="播放速度" id="speed"><option value="1">原速</option><option value=".65" selected>0.65 倍</option><option value=".25">0.25 倍</option></select></div>
    <div class="footnote"><span>空格 播放或暂停　 ·　 ← → 逐帧　 ·　 B 骨骼</span><span>朱线为出招判定　／　每秒 120 帧</span></div></footer></div>`;
  for(const [key,no] of Object.entries(stages)){
    const b=document.createElement('button');b.textContent=names[key];b.dataset.role=key;
    b.onclick=()=>{role=key;clip=kit[key][0];playing=true;select()};
    id(no<3?'windFoes':'forgeFoes').append(b);
  }
  const c=id('demo').getContext('2d');
  function restart(){model=rehearsal(role,clip,dir,reduced)}
  // Fit the entire swing once. Per-frame zoom would disguise foot sliding
  // and make the apparent weapon length change near impact.
  function fit(){
    const probe=rehearsal(role,clip,dir,true);
    let top=0,bottom=0,left=0,right=0;
    while(probe.g.time<probe.duration){
      for(let n=0;n<4;n++)probe.advance();
      const p=probe.e.rig.pose;
      for(const v of [p.head,p.tip,p.butt,p.offTip,...p.arms.flat(),...p.legs.flat()]){
        const y=v[1]*DEPTH-v[2]*HEIGHT;
        top=Math.min(top,y);bottom=Math.max(bottom,y);
        left=Math.min(left,v[0]);right=Math.max(right,v[0]);
      }
    }
    const pad=probe.e.boss?36:24;
    zoom=Math.min(probe.e.boss?3.08:3.7,616/(bottom-top+2*pad),1240/(right-left+2*pad));
    center=[750-(right+left)*zoom*.29,338-(top+bottom)*zoom*.5];
  }
  function select(){
    for(const b of view.querySelectorAll('[data-role]'))b.classList.toggle('current',b.dataset.role===role);
    id('who').textContent=names[role]+'　/　'+(kit[role].indexOf(clip)+1)+'　式';
    id('moveName').textContent=motion[clip].label;id('variants').replaceChildren();
    for(const key of kit[role]){
      const b=document.createElement('button');b.textContent=motion[key].label;
      if(key===clip)b.className='current';b.dataset.clip=key;
      b.onclick=()=>{clip=key;playing=true;select()};id('variants').append(b);
    }
    fit();restart();id('contact').style.left=100*model.contact/model.duration+'%';seek(0);
  }
  function draw(){
    const {e,g,contact,lock,duration}=model;
    c.clearRect(0,0,1500,750);c.save();c.lineCap=c.lineJoin='round';
    c.translate(...center);c.scale(zoom,zoom);
    c.globalAlpha=.55;
    for(const rad of [62,112,166]){
      c.beginPath();c.ellipse(0,0,rad,rad*.28,0,0,Math.PI*2);c.strokeStyle='#95754e58';c.lineWidth=.52;c.stroke();
    }
    line(c,'#95683164',.65,[-188,0],[188,0]);
    c.globalAlpha=1;
    actor(c,g,e,rig);c.restore();
    id('play').textContent=playing?'暂停':'播放';
    id('seek').value=1000*at/duration;id('elapsed').textContent=at.toFixed(2)+' 秒';
    id('beat').textContent=at<start?'起势':at<lock?'跟步':at<contact-.13?'蓄势':at<contact+.12?'出招':at<duration-.3?'收势':'归位';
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
