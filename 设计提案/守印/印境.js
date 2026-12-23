import {loadArt} from '../../src/paint.js';
import {AudioBus} from '../../src/sound.js';
import {STEP,DEPTH,HERO_SCALE} from '../../src/math.js';
import {trials,collection,filled,empty,LIMIT,qualities} from './掉落.js';
import {SealTrial,beats,beatAt,HOLD} from './试炼.js';
import {treasureFlight} from './拾取.js';
import {SealView} from './谷景.js';
import {Book,rewardTile} from './书页.js';
import paper from '../素材/丹枫谷.png';
import icons from '../../art/travel-kit.png';
import font from './守印题字.woff2';

import {root} from './页面.js';

// One front end for the standalone rehearsal and the optional world encounter.
// Only the world owner can supply a real traveller or commit a victory.
export function createSeal(host=null){
const $=id=>root.getElementById(id);
const state={book:collection(),gear:empty(),d:0};
const sound=host?.sound||new AudioBus();
const coarse=matchMedia('(pointer:coarse)').matches;
let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const gameArgs=new URLSearchParams(location.search);
const manual=gameArgs.has('probe');
let art,map,atlas,g,view,scene='home',auto=coarse,raf=0,previous=null,carry=0,toastTimer,ready=false;
let left=false,click=false,mouse=null,evade=null,sword=null,stick=null,move=[0,0],stage=-1;
let guard=0,unsealTime=0,interrupted=false,paintRevision=0,retry=0;
// This compact battle, unlike the open world, repaints a single full-screen
// sheet every frame. Keep it in software-backed memory so Edge need not
// re-upload a large parchment on every frame after a device reset.
const context=()=>$('play').getContext('2d',{alpha:false,willReadFrequently:true});
let prior='home',finished=false;
const keys=new Set(),paperBook=new Book(state,()=>{
  if(host)host.equip(state.gear,state.travel);
  refresh();
},notice);
const active=()=>!host||host.active;
function exit(){
  if(!host)return home();
  setScene('away');g=view=null;stage=-1;host.leave(finished);
}
function goBack(){
  if(!host)return home();
  if(scene==='bag'||scene==='loot'){
    if(prior==='away')return exit();
    if(prior==='won'||prior==='lost')return setScene(prior);
    return home();
  }
  if(scene==='art')return home();
  exit();
}
function enter(travel,type){
  state.travel=travel;state.book=travel.kit.book;state.gear=travel.kit.gear.slice();
  state.d=0;finished=false;auto=travel.auto;reduced=travel.reduced;
  $('sound').textContent=sound.muted?'静音':'声音开';$('sound').setAttribute('aria-pressed',!sound.muted);
  home();
  if(type){prior='away';setScene(type);paperBook.show(type)}
}
function allowed(d){
  const t=state.travel;
  return !host||!!t&&t.kit.open(t.level,t.id,d);
}
function notice(text){
  clearTimeout(toastTimer);$('toast').textContent=text;$('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,1700);
}
function resetInput(){
  click=left=false;sword=evade=mouse=stick=null;
  keys.clear();move=[0,0];$('stick').firstElementChild.style.transform='';
}
function setScene(s){
  if(scene==='bag')paperBook.room.close();
  scene=s;$('page').dataset.scene=s;
  $('gate').hidden=s!=='home';$('returnArt').hidden=s!=='art';
  $('arena').hidden=!['fight','paused','won','lost','settling'].includes(s);
  $('pages').hidden=s!=='bag'&&s!=='loot';
  $('veil').hidden=!['paused','won','lost'].includes(s);
  $('toast').hidden=true;
  if(s!=='fight')resetInput();
  $('arena').inert=s!=='fight';
  sound.pause(s==='paused'||!!host&&s!=='fight'&&s!=='settling');
  if(s!=='fight'){cancelAnimationFrame(raf);raf=0}
  previous=null;carry=0;
}
function refresh(){
  const {d,book:b}=state;
  $('bagCount').textContent=filled(b.best)+' / 6';
  $('difficulties').innerHTML=trials.map((t,i)=>'<button data-tier="'+i+'" aria-pressed="'+(i===d)+'"'+(state.travel&&t.level>state.travel.level?' disabled':'')+'>'+t.name+'<small>'+t.level+' 级'+(state.travel&&t.level>state.travel.level?'解锁':'')+'</small></button>').join('');
  $('tierNote').textContent=trials[d].copy;
  $('entryGift').textContent=!b.total?'首胜额外获赠一件白装':d===2?'必得一件　·　'+b.dry+' / '+LIMIT:b.repeat>=2?'下次必补未得部位':'通关必得一件行旅装备';
  const t=state.travel,rest=t?.kit.remaining(t.id)||0;
  $('start').disabled=$('stone').disabled=!ready||!allowed(d);
  $('start').querySelector('span').textContent=!ready?'展卷中':rest?'歇印 '+Math.ceil(rest)+' 秒':allowed(d)?'入谷守印':'十二级开启';
  if(t){
    $('gate').querySelector('.hint').textContent=t.level+' 级 · '+(t.guest?'临时游玩':'随画卷保存');
    if(rest)$('tierNote').textContent='回到山野游历，枫印才会复苏。';
    else if(t.level<trials[0].level)$('tierNote').textContent='初印十二级开启，可先赏景、翻看掉落簿。';
  }
}
function home(){
  setScene('home');g=view=null;stage=-1;refresh();
}
function sheet(type,reward){
  if(!['home','loot','bag','won','lost'].includes(scene))return;
  if(host&&scene!=='bag'&&scene!=='loot'){
    prior=scene;state.travel.where=scene==='home'?'谷口':'结算';
  }
  setScene(type);paperBook.show(type,reward);if(!host)g=view=null;
}
function select(d){
  if(!trials[d]||state.travel&&trials[d].level>state.travel.level)return;
  state.d=d;refresh();
}
function toggleAuto(){
  auto=!auto;autoLabel();
}
function autoLabel(){
  $('auto').innerHTML=(auto?'自动挥剑 · 开':'自动挥剑 · 关')+' <kbd>E</kbd>';
  $('auto').setAttribute('aria-pressed',auto);
}
function toggleSound(){
  sound.mute();$('sound').textContent=sound.muted?'静音':'声音开';
  $('sound').setAttribute('aria-pressed',!sound.muted);
}
function hud(){
  const p=g.p,w=g.waves,k=beatAt(g.time),boss=w.boss;
  const overtime=g.time+1e-7>=HOLD&&!w.defeated;
  if(stage!==k||guard!==overtime){
    stage=k;guard=overtime;
    $('stage').innerHTML='<span>'+g.rule.name+' · </span>'+beats[k].name;
    $('waveText').textContent=overtime?'守印已满，击败山魈即可过关':beats[k].hint;
  }
  $('clock').textContent=String(Math.max(0,Math.ceil(HOLD-g.time-1e-7))).padStart(2,'0');
  $('clockLine').textContent=overtime?'斩退山魈':'守印余秒';
  $('sword').textContent=p.weapon.name;
  $('hp').textContent=Math.ceil(p.hp)+' / '+p.maxHP;
  $('blood').style.width=Math.max(0,100*p.hp/p.maxHP)+'%';
  $('bossLife').hidden=!boss||boss.dead;
  if(boss&&!boss.dead)$('bossLife').querySelector('i').style.width=100*boss.hp/boss.maxHp+'%';
  const dt=g.time-beats[k].at,call=$('announce');
  let flash=dt<1.9&&k!==2?['墨灵入阵','狐影渡溪','','山魈现身'][k]:'';
  if(g.mark&&g.pulseIndex===0)flash='落枫将至，离开红圈';
  if(w.defeated&&!overtime&&g.time<HOLD)flash='山魈已退，枫印将合';
  if(overtime&&g.time<31.75)flash='斩退山魈';
  call.classList.toggle('in',!!flash);
  if(flash)call.textContent=flash;
}
function draw(){if(view&&!interrupted){view.draw();hud()}}
function renderSummary(won){
  const items=won?g.reward:[];
  const t=g.time.toFixed(1);
  setScene(won?'won':'lost');
  const title=won?'枫印已成':'此印未成';
  const note=won?host?'已入行囊 · 此树游历 90 秒后复苏':'已入行囊，点选装备试穿。':'失守不消耗首胜和保底。';
  $('result').innerHTML='<span class="serial">丹 枫 谷　/　'+g.rule.name+'</span><h2>'+title+'</h2>'+
    '<p class="summary">'+t+' 秒　·　斩敌 '+g.stats.killed+'　·　受击 '+g.stats.hurt+'　·　闪避 '+(g.stats.rolls+g.stats.dashes)+'</p>'+
    (won?'<div class="treasure">'+items.map(rewardTile).join('')+'</div>':
      '<p class="resNotes">'+(g.missed>=2?'本次被落枫击中 '+g.missed+' 次。红圈锁定脚下后，横移出圈，等它落下再回身出剑。':'看准敌人蓄力的红线，在扑袭前横向翻滚。山魈砸地时可冲出圈外，再回身接剑。')+'</p>')+
    '<p class="note">'+note+'　'+(g.tier===2?'烬印计数 '+state.book.dry+' / '+LIMIT:'已集齐 '+filled(state.book.best)+' / 6 部位')+'</p>'+
    '<div class="endBtns">'+(host&&won?'<button data-show="bag">查看行囊</button><button data-leave class="red"><kbd>F</kbd> 返回山野</button>':
    '<button data-home>返回谷口</button>'+(host?'<button data-leave>返回山野</button>':won?'<button data-show="bag">查看行囊</button>':'')+'<button data-run class="red"><kbd>F</kbd> 再战</button>')+'</div>';
  refresh();
}
function reveal(elapsed){
  draw();
  const items=g.reward;
  $('announce').classList.add('in');
  $('announce').textContent=items.length>1?'枫印已成　·　首胜双礼':'枫印已成　·　'+qualities[items[0].q].name+'行装';
  treasureFlight(view,items,Math.min(1,elapsed/1350),reduced,atlas);
}
function finish(){
  finished=true;
  if(g.status!=='won')return renderSummary(false);
  g.collect(state.book);
  // Save before the very first pickup frame, including the tree's cooldown.
  if(host)host.won(state.travel);
  if(reduced||manual&&!gameArgs.has('reveal'))return renderSummary(true);
  setScene('settling');unsealTime=performance.now();
  function animate(ts){
    if(scene!=='settling')return;
    const elapsed=Math.max(0,ts-unsealTime);
    if(elapsed>=1350){sound.play('take');renderSummary(true);return}
    reveal(elapsed);raf=requestAnimationFrame(animate);
  }
  if(!manual)raf=requestAnimationFrame(animate);else reveal(0);
}
function pause(){
  if(scene!=='fight')return;
  setScene('paused');
  $('result').innerHTML='<span class="serial">丹 枫 谷　/　'+g.rule.name+'</span><h2>暂歇</h2><p class="summary">守满三十秒，并击败朱枫山魈。</p>'+
  '<p class="resNotes">WASD 移动　·　鼠标左键挥剑　·　E 自动挥剑<br>空格翻滚　·　Shift 冲刺　·　1 / 2 / 3 换剑'+(g.gear[5]>=0?'　·　4 素铁剑':'')+'<br>失守或离开不消耗首胜与保底。</p>'+
  '<div class="endBtns"><button data-home>放弃本次守印</button><button class="red" data-resume>继续守印</button></div>';
}
function resume(){
  if(scene!=='paused')return;
  sound.unlock();setScene('fight');draw();schedule();
}
function input(){
  const down=(a,b)=>Number(keys.has(a)||keys.has(b));
  const x=move[0]+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');
  const y=move[1]+down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
  const len=Math.hypot(x,y)||1;
  let aim=null;
  if(mouse){
    const f=g.feedback.focusView(g);
    const ax=((mouse[0]-innerWidth*.5)/view.scale+f.dx)/f.zoom+g.cam.x-g.p.x;
    const ay=(((mouse[1]-innerHeight*.5)/view.scale+f.dy)/f.zoom+37*HERO_SCALE)/DEPTH+g.cam.y-g.p.y;
    if(Math.hypot(ax,ay)>10)aim=Math.atan2(ay,ax);
  }
  const o={mx:x/len,my:y/len,aim,fire:left,auto:!left&&(keys.has('KeyJ')||auto),click,evade,sword};
  click=false;evade=sword=null;return o;
}
function run(count,controls){
  for(let i=0;i<count&&g.status==='fighting';i++)g.step(controls?{...controls,evade:i?null:controls.evade,click:i?false:controls.click}:input());
  draw();
  if(g.status!=='fighting')finish();
}
function schedule(){if(!interrupted&&!manual&&!raf&&scene==='fight')raf=requestAnimationFrame(tick)}
function tick(ts){
  raf=0;if(scene!=='fight'||interrupted)return;
  if(previous!==null)carry+=Math.min(.12,Math.max(0,(ts-previous)*.001));
  previous=ts;
  const n=Math.floor(carry/STEP);
  if(n>0){carry-=n*STEP;run(n)}
  schedule();
}
function start(){
  if(interrupted||!ready||!allowed(state.d)||!['home','won','lost'].includes(scene))return;
  sound.unlock();resetInput();stage=-1;
  g=new SealTrial(state.d,{gear:state.gear,travel:state.travel,sound:(...args)=>sound.play(...args),reduced});
  if(host)g.feedback.visible=state.travel.numbers;
  view=new SealView(context(),art,g,map);
  $('guide').textContent='WASD 移动　左键 挥剑　空格 翻滚　Shift 冲刺　1–3 换剑'+(g.gear[5]>=0?'　4 素铁剑':'');
  autoLabel();setScene('fight');draw();schedule();
}
function bind(){
  const canvas=$('play'),pad=$('stick');
  $('page').addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    const k=b.dataset;
    if('tier' in k)select(+k.tier);
    else if('home' in k){if(scene==='paused'||scene==='lost')home();else goBack()}
    else if('leave' in k)exit();
    else if('resume' in k)resume();
    else if('tryItem' in k)sheet('bag',g?.reward?.[+k.tryItem]);
    else if('show' in k)sheet(k.show);
    else if('run' in k)start();
    if(b.id==='stone'||b.id==='start')start();
    if(b.id==='viewArt')setScene('art');
    if(b.id==='returnArt')home();
    if(b.id==='sound')toggleSound();
    if(b.id==='auto')toggleAuto();
    if(b.id==='pause')pause();
    if(e.detail>0)b.blur();
  });
  const keyAction=e=>{
    if(!active()||interrupted||e.altKey||e.metaKey||e.ctrlKey)return;
    const k=e.code;
    if(scene==='settling'){
      if(['KeyF','Space','Enter','Escape'].includes(k)){e.preventDefault();if(!e.repeat)renderSummary(true)}
      return;
    }
    if(scene==='fight'){
      if(['Space','Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k))e.preventDefault();
      keys.add(k);
      if(e.repeat)return;
      if(k==='Escape'||k==='KeyP'||k==='Tab')pause();
      else if(k==='KeyM')toggleSound();
      else if(k==='KeyE')toggleAuto();
      else if(k==='Space'||k==='KeyK')evade='roll';
      else if(k==='ShiftLeft'||k==='ShiftRight'||k==='KeyL')evade='dash';
      else if(/^Digit[1234]$/.test(k))sword=+k[5]-1;
      else if(k==='KeyV')g.fx.reduced=!g.fx.reduced;
      return;
    }
    if(e.repeat){if(k==='Enter'||k==='Space')e.preventDefault();return}
    if(scene==='paused'){if(k==='Escape'||k==='KeyP'||k==='Tab'){e.preventDefault();resume()}return}
    if(scene==='bag'&&paperBook.room.key(k)){e.preventDefault();return}
    if(k==='Escape'||host&&k==='Tab'&&['bag','loot'].includes(scene)){e.preventDefault();goBack();return}
    if(host&&scene==='won'&&k==='KeyF'){e.preventDefault();exit();return}
    if(k==='KeyF'&&['home','won','lost'].includes(scene)){e.preventDefault();start();return}
    if(k==='KeyH'&&['home','art'].includes(scene)){if(scene==='art')home();else setScene('art');return}
    if(k==='KeyB'&&scene!=='art'){if(scene==='bag')goBack();else sheet('bag');return}
    if(k==='KeyG'&&scene!=='art'){if(scene==='loot')goBack();else sheet('loot');return}
    if(scene==='home'){
      if(/^Digit[123]$/.test(k))select(+k[5]-1);
      if(k==='ArrowRight')select((state.d+1)%3);
      if(k==='ArrowLeft')select((state.d+2)%3);
    }
  };
  if(!host)addEventListener('keydown',keyAction);
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('blur',()=>{if(scene==='fight'&&!manual)pause();else resetInput()});
  addEventListener('resize',()=>{if(view){view.resize();draw()}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&scene==='fight')pause()});
  // Do not cancel contextlost. The browser can restore this surface. Stop
  // clocks and inputs, never reconstruct the fighter, boss, or drop state.
  function suspend(){
    interrupted=true;paintRevision++;clearTimeout(retry);
    cancelAnimationFrame(raf);raf=0;previous=null;carry=0;resetInput();if(active())sound.pause(true);
    if(scene==='settling')renderSummary(true);
    if(scene==='fight')notice('画面恢复中，守印已暂停');
  }
  async function recover(){
    if(!interrupted||context()?.isContextLost?.())return;
    const id=++paintRevision;
    try{
      const fresh=await loadArt();
      if(id!==paintRevision||context()?.isContextLost?.())return;
      art=fresh;
      if(g)view=new SealView(context(),art,g,map);
      interrupted=false;previous=null;carry=0;resetInput();
      if(document.hidden&&scene==='fight')pause();
      draw();if(active())sound.pause(scene==='paused'||document.hidden);
      if(scene==='fight'){notice('画面已恢复');schedule()}
    }catch(e){
      if(id!==paintRevision)return;
      interrupted=true;retry=setTimeout(recover,900);
    }
  }
  canvas.addEventListener('contextlost',suspend);
  canvas.addEventListener('contextrestored',recover);
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    if(scene!=='fight'||interrupted)return;
    e.preventDefault();canvas.setPointerCapture(e.pointerId);mouse=[e.clientX,e.clientY];
    if(e.button===2)evade='dash';
    if(e.button===0)left=click=true;
  };
  canvas.onpointermove=e=>{if(scene==='fight')mouse=[e.clientX,e.clientY]};
  canvas.onpointerup=e=>{if(e.button===0)left=false};
  canvas.onpointercancel=()=>{left=false;mouse=null};
  function drag(e){
    if(stick!==e.pointerId)return;
    const b=pad.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
    const length=Math.hypot(x,y),scale=Math.min(1,b.width*.29/(length||1));
    move=length>b.width*.08?[x/(length||1),y/(length||1)]:[0,0];
    pad.firstElementChild.style.transform='translate('+x*scale+'px,'+y*scale+'px)';
  }
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);stick=e.pointerId;drag(e)};
  pad.onpointermove=drag;
  pad.onpointerup=pad.onpointercancel=e=>{if(stick===e.pointerId){move=[0,0];stick=null;pad.firstElementChild.style.transform=''}};
  root.querySelectorAll('[data-dodge]').forEach(b=>b.onpointerdown=e=>{e.preventDefault();if(scene==='fight')evade=b.dataset.dodge});
  return keyAction;
}
async function open(){
  const fontFace=new FontFace('Maple Ink','url('+font+')');document.fonts.add(fontFace);
  const style=document.createElement('style');
  style.textContent='.world{background-image:url('+paper+')}.art{background-image:url('+icons+')}';
  (host?root:document.head).append(style);
  for(let i=0;i<28;i++){
    const v=document.createElement('i'),f=x=>x%1;
    v.style.cssText='top:'+(-4+f(i*.631)*38)+'%;left:'+(53+f(i*.385)*56)+'%;--t:'+(6+f(i*.54)*7)+'s;--z:'+(6+f(i*.67)*12)+'px;--delay:-'+f(i*.418)*14+'s;--tone:'+['#b62d19','#a33118','#d76d12'][i%3];
    $('wind').append(v);
  }
  if(host){
    $('gate').querySelector('nav').insertAdjacentHTML('beforeend','<i></i><button data-leave>返回山野</button>');
  }
  map=new Image();map.src=paper;atlas=new Image();atlas.src=icons;refresh();
  [art]=await Promise.all([host?.art||loadArt(),map.decode(),fontFace.load().catch(()=>{}),atlas.decode()]);
  const fiber=document.createElement('canvas');fiber.width=fiber.height=320;
  const ctx=fiber.getContext('2d');ctx.fillStyle='#fcf8ee';ctx.fillRect(0,0,320,320);
  ctx.globalAlpha=.135;ctx.drawImage(art.silk,0,0,320,320);
  (host?root.host:document.documentElement).style.setProperty('--silk','url('+fiber.toDataURL()+')');
  ready=true;$('start').disabled=false;refresh();
  if(!host){if(location.hash==='#loot')sheet('loot');else if(location.hash==='#bag')sheet('bag')}
  if(manual&&!host)window.sealTest=api;
  $('page').dataset.ready='1';
}
const api={state,get game(){return g},get scene(){return scene},get interrupted(){return interrupted},draw,reveal,
  enter,key:bind(),step:(n,controls)=>{if(scene==='fight'&&!interrupted)run(n,controls)}};
open().catch(e=>{$('start').querySelector('span').textContent='请重新打开';console.error(e);throw e});

return api;
}
