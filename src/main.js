import {init,GameLoop} from 'kontra';
import {Game,NEUTRAL} from './game.js';
import {SWORDS,FORMS} from './weapons.js';
import {DEPTH,STEP,atan2,hypot,clamp} from './math.js';
import {loadArt} from './paint.js';
import {Renderer,viewport} from './render.js';
import {Land} from './world.js';
import {Paper} from './ground.js';
import {AudioBus} from './sound.js';

import {Ceremony,loadShards,progress} from './attune.js';
import {Archive,restore} from './archive.js';
import {gallery,prepare} from './gallery.js';
import {Profile,loadProfile} from './profile.js';

async function boot(){
  const {canvas,context}=init('scroll');
  const q=new URLSearchParams(location.search),manual=q.has('probe');
  const sound=new AudioBus();
  const [art,shards,portrait]=await Promise.all([loadArt(),loadShards(),loadProfile(),prepare()]);
  let g=null,renderer=null,ceremony=null,profile=null;
  let keys=new Set(),mx=null,my=null,left=false,auto=false,pause=false;
  let click=false,evade=null,sword=null,heldCard=-1,lastSave=0,numbers=true;
  let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let storage=null;
  try{storage=window.localStorage}catch{}
  const book=new Archive(storage);
  const menu=gallery(book,play,sound,preview);
  // Only deterministic pigments are prepared. No game, RNG state, archive
  // write, live world or player clock is touched before a slot is chosen.
  let paper=null,freshSeed=null,warming=0;
  function seedFor(data){
    if(data)return data.seed;
    if(!freshSeed)freshSeed=q.get('seed')||Date.now()+'-'+Math.floor(Math.random()*1e9);
    return freshSeed;
  }
  function preview(data){
    if(g)return;
    const seed=seedFor(data);
    cancelAnimationFrame(warming);
    const fill=()=>{
      if(g)return;
      if(paper?.land.seed!==seed)paper=new Paper(art,context,new Land(seed));
      const {W,H,baseScale}=viewport();
      if(!paper.warm(data?.x||0,((data?.y||0)-39)*DEPTH,W/baseScale,H/baseScale,null)){
        warming=requestAnimationFrame(fill);
      }
    };
    warming=requestAnimationFrame(fill);
  }
  const playSound=(...a)=>sound.play(...a);
  let saveFailed=false;
  function save(){
    if(!g||book.slot===null)return true;
    try{
      book.save(g);lastSave=g.time;
      if(saveFailed)menu.toast('已恢复自动保存');
      saveFailed=false;
      return true;
    }catch(e){
      saveFailed=true;lastSave=g.time;
      menu.toast((e.message?.startsWith('其他窗口')?e.message:'本地保存失败，请检查存储空间')+'。Shift + Esc 可放弃未保存进度返回。',true);
      return false;
    }
  }
  function play(i,file){
    flush();auto=false;pause=false;saveFailed=false;
    const seed=seedFor(file.data);
    const next=file.data?restore(file.data,playSound):
      new Game({seed,sound:playSound,quiet:manual&&q.has('quiet')});
    const view=new Renderer(context,art,next,paper);
    cancelAnimationFrame(warming);paper=freshSeed=null;
    book.open(i,file.raw);g=next;renderer=view;g.fx.reduced=reduced;
    g.feedback.visible=numbers;
    profile=ceremony=null;canvas.style.cursor='crosshair';
    sound.pause(false);
    if(g.run.choices)beginChoice();
    if(!file.data)save();
    lastSave=g.time;draw();
  }
  function back(force){
    if(!force&&!save())return;
    book.close();flush();g=renderer=ceremony=profile=null;auto=pause=false;
    sound.pause(true);menu.show();
    if(force)menu.toast('已返回画卷');
  }
  function showProfile(){
    if(!g||ceremony||g.p.down)return;
    flush();
    if(profile){
      profile=null;canvas.style.cursor='crosshair';sound.pause(pause);
      renderer.prevTime=g.time;
    }else{
      save();sound.pause(true);
      profile=new Profile(renderer,portrait);canvas.style.cursor='default';
    }
    draw();
  }
  function beginChoice(){
    click=false;sword=evade=null;heldCard=-1;
    ceremony=new Ceremony(renderer,shards);
    canvas.style.cursor='default';
    sound.play('rise');
    save();
  }
  function choose(i){
    if(ceremony?.choose(i)){
      canvas.style.cursor='default';heldCard=-1;click=false;save();
    }
  }
  function input(){
    const x=+!!(keys.has('KeyD')||keys.has('ArrowRight'))-!!(keys.has('KeyA')||keys.has('ArrowLeft'));
    const y=+!!(keys.has('KeyS')||keys.has('ArrowDown'))-!!(keys.has('KeyW')||keys.has('ArrowUp'));
    const l=hypot(x,y)||1;
    const focus=g.feedback.focusView(g);
    const ax=((mx-innerWidth*.5)/renderer.scale+focus.dx)/focus.zoom+g.cam.x-g.p.x;
    const ay=(((my-innerHeight*.5)/renderer.scale+focus.dy)/focus.zoom+37)/DEPTH+g.cam.y-g.p.y;
    const aim=mx===null||hypot(ax,ay)<10?null:atan2(ay,ax);
    const result={mx:x/l,my:y/l,aim,fire:left,auto:!left&&(keys.has('KeyJ')||auto),evade,sword,click};
    click=false;evade=null;sword=null;
    return result;
  }
  function flush(){keys.clear();left=click=false;evade=null;sword=null;mx=my=null;heldCard=-1}
  function pointer(e){
    if(profile){profile.pointer(e.clientX,e.clientY);return}
    mx=e.clientX;my=e.clientY;
    if(ceremony){
      ceremony.hover=ceremony.at(mx,my);
      canvas.style.cursor=ceremony.hover>=0&&ceremony.ready()?'pointer':'default';
    }
  }
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointermove',pointer);
  canvas.addEventListener('pointerleave',()=>{if(profile){profile.hot=-1;profile.pressed=-1}});
  canvas.addEventListener('mousedown',e=>{
    if(profile){
      e.preventDefault();pointer(e);profile.pressed=e.button===0?profile.hot:-1;return;
    }
    if(!g||pause)return;
    e.preventDefault();sound.unlock();pointer(e);
    if(ceremony){
      heldCard=e.button===0&&ceremony.ready()?ceremony.hover:-1;
      return;
    }
    if(e.button===0)left=click=true;
    if(e.button===2)evade='dash';
  });
  window.addEventListener('mouseup',e=>{
    if(e.button!==0)return;
    left=false;
    if(profile){
      if(profile.pressed===11&&profile.at(e.clientX,e.clientY)===11)showProfile();
      else profile.pressed=-1;
      return;
    }
    if(ceremony&&heldCard>=0&&ceremony.at(e.clientX,e.clientY)===heldCard)choose(heldCard);
    heldCard=-1;
  });
  window.addEventListener('pointercancel',flush);
  window.addEventListener('blur',()=>{flush();if(profile)profile.pressed=-1;save();sound.pause(true)});
  window.addEventListener('focus',()=>sound.pause(pause||!!profile));
  window.addEventListener('pagehide',()=>save());
  document.addEventListener('visibilitychange',()=>{if(document.hidden){flush();save()}});
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    const k=e.code;
    if(g&&k==='Tab')e.preventDefault();
    if(e.repeat)return;
    if(!g){
      if(/^Digit[123]$/.test(k)||k==='Escape'){e.preventDefault();menu.key(k)}
      return;
    }
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault();
    if(k==='Tab'||(profile&&k==='Escape')){e.preventDefault();showProfile();return}
    if(profile&&k!=='KeyM'&&k!=='KeyF')return;
    if(!profile)sound.unlock();
    if(k==='Escape'){
      if(document.fullscreenElement){document.exitFullscreen().catch(()=>{});return}
      back(e.shiftKey&&saveFailed);return;
    }
    if(k==='KeyM'){sound.mute();return}
    if(k==='KeyF'){
      if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
      else if(document.documentElement.requestFullscreen){
        document.documentElement.requestFullscreen().catch(()=>menu.toast('浏览器未允许全屏，可按 F11 切换'));
      }else menu.toast('浏览器未启用全屏，可按 F11 切换');
      return;
    }
    if(ceremony){
      if(/^Digit[123]$/.test(k))choose(Number(k[5])-1);
      return;
    }
    if(k==='KeyP'){pause=!pause;flush();sound.pause(pause);if(pause)save();draw();return}
    if(pause)return;
    keys.add(k);
    if(k==='Space'||k==='KeyK')evade='roll';
    if(k==='ShiftLeft'||k==='ShiftRight'||k==='KeyL')evade='dash';
    if(k==='KeyJ')click=true;
    if(k==='KeyE')auto=!auto;
    if(k==='KeyV')g.fx.reduced=reduced=!reduced;
    if(k==='KeyN'){
      g.feedback.visible=numbers=!numbers;
      if(!numbers)g.feedback.numbers.length=0;
    }
    if(/^Digit[1-9]$/.test(k)&&SWORDS[+k[5]-1])sword=+k[5]-1;
  });
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey||!g||pause||ceremony||profile)return;
    e.preventDefault();renderer.setZoom(e.deltaY*(e.deltaMode===1?26:1));
  },{passive:false});
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('resize',()=>{
    if(!g)return;
    renderer.resize();if(ceremony)ceremony.capture();if(profile)profile.resize();draw();
  });
  function step(dt,controls=null){
    if(!g||document.hidden)return;
    if(profile){profile.update(dt);return}
    if(pause)return;
    if(ceremony){
      const ready=ceremony.ready();
      if(ceremony.update(dt)){
        ceremony=null;
        canvas.style.cursor='crosshair';
        if(g.run.choices)beginChoice();
      }else if(!ready&&ceremony.ready()&&ceremony.hover>=0)canvas.style.cursor='pointer';
      return;
    }
    const before=g.stats.downs;
    g.tick(dt,controls||input());
    if(g.run.choices)beginChoice();
    else if(before!==g.stats.downs||g.time-lastSave>=5)save();
  }
  function draw(){
    if(!g)return;
    if(profile)profile.draw();
    else if(ceremony)ceremony.draw();
    else {renderer.draw();progress(context,g,pause)}
  }
  const loop=GameLoop({fps:120,clearCanvas:false,context,
    update:dt=>step(dt),render:()=>{if(profile||!pause)draw()}
  });
  if(manual||q.has('inspect')){
    window.ink={forms:FORMS,get g(){return g},get renderer(){return renderer},get ceremony(){return ceremony},get profile(){return profile},sound,input,loop,draw,
      step(n,controls=null,render=true){
        for(let i=0;i<n;i++)step(STEP,controls===null?null:{...NEUTRAL,...controls,evade:i===0?controls.evade:null,click:i===0?controls.click:false});
        if(render)draw();
      },
      status:()=>g?{time:g.time,stats:g.stats,x:g.p.x,y:g.p.y,act:g.p.action?.kind,
        weapon:g.p.weapon.id,foes:g.foes.length,leaves:g.fx.particles.length,ground:renderer.ground.cache.size,hp:g.p.hp,
        level:g.run.level,xp:g.run.xp,choices:g.run.choices,attributes:g.run.stats,auto,pause,profile:!!profile}:null
    };
  }
  if(manual&&!q.has('gallery')){menu.hide();play(null,{data:null,raw:null})}
  else menu.show();
  canvas.dataset.ready='1';
  if(!manual)loop.start();
}
boot().catch(e=>{console.error(e);throw e});
