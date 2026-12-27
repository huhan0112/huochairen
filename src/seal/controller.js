import {threshold} from '../chronicle/realms.js';
import {hudGoal} from '../mainline.js';
import {skillKey,collectSkill,skillHelp,clearCombatInput} from '../skills.js';
import {SWORDS} from '../weapons.js';
import {warnAt} from '../threats.js';
import {CATALOGUE} from '../catalogue.js';
import {loadArt} from '../paint.js';
import {AudioBus} from '../sound.js';
import {STEP,DEPTH,AIM_LIFT} from '../math.js';
import {owned,plainSeries,trials,collection,filled,empty,LIMIT,qualities} from './loot.js';
import {SealTrial} from './trial.js';
import {advice,title as moveName} from './duel.js';
import {treasureFlight} from './treasure.js';
import {SealView,loadStage} from './stage.js';
import {Procession,INTRO_SECONDS} from './procession.js';
import {Book,rewardTile} from './book.js';
import paper from '../../art/valley-banks.png';
import icons from '../../art/travel-kit.png';
import {materialIcon,preloadDrops,preloadGearPlates} from '../catalogue-icons.js';
import font from '../../art/seal.woff2';

import {root} from './root.js';

// One front end for the standalone rehearsal and the optional world encounter.
// Only the world owner can supply a real traveller or commit a victory.
export function createSeal(host=null){
const $=id=>root.getElementById(id);
const state={book:collection(),gear:empty(),series:plainSeries(),d:0,sword:0};
const sound=host?.sound||new AudioBus();
const coarse=matchMedia('(pointer:coarse)').matches;
let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const gameArgs=new URLSearchParams(location.search);
const manual=gameArgs.has('probe');
let art,map,atlas,g,view,scene='home',skill=null,raf=0,previous=null,carry=0,toastTimer,ready=false;
let left=false,click=false,parry=false,mouse=null,evade=null,sword=null,stick=null,move=[0,0],stage=-1;
let guard=0,unsealTime=0,interrupted=false,paintRevision=0,retry=0;
// The battle only draws to this canvas. Let the browser accelerate full-screen
// cloud, terrace and wash compositing. Keep the context-loss recovery below.
const context=()=>$('play').getContext('2d',{alpha:false});
const flight=$('dropFlight');
let procession,scenery,elapsed=0,idle=0,passageRaf=0,lastSceneFrame=null;
let prior='home',finished=false;
const keys=new Set(),paperBook=new Book(state,(onlyBook=false)=>{
  let saved=true;
  if(host){
    if(onlyBook)saved=host.archiveKit(state.travel);
    else if(!host.equip(state.gear,state.travel,state.series))return false;
  }
  if(procession)procession.cast(state);
  refresh();return saved;
},notice,()=>art??host?.art);
const active=()=>!host||host.active;
function exit(){
  if(!host)return home();
  setScene('away');g=view=null;stage=-1;host.leave(finished,state.travel);
}
function goBack(){
  if(!host)return home();
  if(scene==='bag'||scene==='loot'){
    if(prior==='away')return exit();
    if(prior==='won'&&g?.reward)return renderSummary(true);
    if(prior==='lost')return setScene(prior);
    return home();
  }
  if(scene==='art')return home();
  exit();
}
function enter(travel,type,reward){
  state.travel=travel;state.book=travel.kit.book;state.sword=travel.sword;state.gear=travel.kit.gear.slice();state.series=travel.kit.series.slice();
  state.d=travel.level>=trials[travel.kit.lastTier??0].level?(travel.kit.lastTier??0):0;finished=false;reduced=travel.reduced;
  $('sound').textContent=sound.muted?'静音':'声音开';$('sound').setAttribute('aria-pressed',!sound.muted);
  $('openMaterials').hidden=!host?.openMaterials||travel.showcase||type!=='bag';
  if(type){prior='away';setScene(type);paperBook.show(type,reward)}else home();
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
  parry=click=left=false;skill=sword=evade=mouse=stick=null;
  if(g)clearCombatInput(g.p);
  keys.clear();move=[0,0];$('stick').firstElementChild.style.transform='';
}
function setScene(s){
  if(scene==='bag')paperBook.room.close();
  if(scene==='settling'&&s!=='settling'){
    flight.hidden=true;flight.width=flight.height=0;
  }
  scene=s;$('page').dataset.scene=s;$('page').classList.toggle('quiet',reduced);
  $('crossing').hidden=s!=='intro';
  $('gate').hidden=s!=='home';$('returnArt').hidden=s!=='art';
  $('arena').hidden=!['fight','paused','won','lost','settling','unwritten'].includes(s);
  $('pages').hidden=s!=='bag'&&s!=='loot';
  $('veil').hidden=!['paused','won','lost'].includes(s);
  $('toast').hidden=true;
  if(s!=='fight')resetInput();
  $('arena').inert=s!=='fight';
  sound.pause(s==='paused'||!!host&&s!=='fight'&&s!=='settling');
  if(s!=='fight'){cancelAnimationFrame(raf);raf=0}
  previous=null;carry=0;
  cancelAnimationFrame(passageRaf);passageRaf=0;lastSceneFrame=null;
  if(s==='home'||s==='art'||s==='intro')stageFrame();
}
function refresh(){
  const {d,book:b}=state;
  $('mapleStory').textContent=!b.total?'墨蚀咬断叶脉，枫印将熄。击退山魈，听清树根里的钟声。':
    '树根连着江底的沉钟。再守一回，收集遗落在枫下的行装。';
  $('bagCount').textContent=CATALOGUE.reduce((n,x)=>n+owned(b,x),0)+' 件';
  $('difficulties').innerHTML=trials.map((t,i)=>'<button data-tier="'+i+'" aria-pressed="'+(i===d)+'"'+(state.travel&&t.level>state.travel.level?' disabled':'')+'>'+t.name+'<small>'+threshold(t.level)+(state.travel&&t.level>state.travel.level?'解锁':'')+'</small></button>').join('');
  $('tierNote').textContent=trials[d].copy;
  $('entryGift').textContent=!b.total?'首胜额外获赠一件白装':d===2?'必得一件　·　'+b.dry+' / '+LIMIT:b.repeat>=2?'下次必补未得部位':'必得一件装备与一株枫露草';
  const t=state.travel,rest=t?.kit.remaining(t.id)||0;
  $('start').disabled=$('stone').disabled=!ready||!allowed(d);
  $('start').querySelector('span').textContent=!ready?'展卷中':rest?'歇印 '+Math.ceil(rest)+' 秒':allowed(d)?'入谷守印':'凡身初成开启';
  if(t){
    $('gate').querySelector('.hint').textContent=t.guest?'试药限一株 · 不写入画卷':'本场限一株 · 服下即消耗，重试不返还';
    if(rest)$('tierNote').textContent='回到山野游历，枫印才会复苏。';
    else if(t.level<trials[0].level)$('tierNote').textContent='凡身初成后可触印，可先赏景、翻看掉落簿。';
  }
}
function home(){
  idle=elapsed=0;
  preloadGearPlates();
  if(procession)procession.cast(state);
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
function toggleSound(){
  sound.mute();$('sound').textContent=sound.muted?'静音':'声音开';
  $('sound').setAttribute('aria-pressed',!sound.muted);
}
// Replacing identical text nodes at frame rate triggers needless layout and
// repeated live-region updates. Keep the stage markup and HUD values stable.
function hudText(id,value){
  const el=$(id);
  if(el.textContent!==value)el.textContent=value;
}
function healthBar(el,percent){
  if(el._percent===percent)return;
  el._percent=percent;el.style.width=percent+'%';
}
function hud(){
  if(scene==='settling')return;
  const p=g.p,w=g.waves,k=w.phase,boss=w.boss;
  if(stage!==k||guard!==w.phaseTwo){
    stage=k;guard=w.phaseTwo;
    const label=k===1?'循叶破阵':k===2?'叶脉显形':k===5?'半声钟鸣':w.phaseTwo?'山魈 · 折枝':'山魈 · 除墨蚀';
    $('stage').innerHTML='<span>'+g.rule.name+' · </span>'+label;
  }
  const hints=['侧闪狐影，避开短刀','绕开正面，先制弓手','横移避箭，绕击盾卫'];
  const m=boss?.move;
  hudText('waveText',k===1?hints[g.tier]:k===2?'山魈将至，留一次闪避':k===5?'古枫归静':
    g.mark?'万枫落　·　离开原处':g.crack?(g.crack.spent?'余震已散　·　趁隙追击':'分叉地裂　·　侧闪避震'):
    m?.reverse?'回身扫　·　绕后或弹剑':
    m?({sweep:'折枝横扫　·　绕至背后',charge:'奔山撞　·　横向闪避',quake:boss.state==='wind'&&boss.timer<=warnAt(m)?'锤势将落　·　Shift 闪避':'震地不可弹　·　留意抬臂'})[m.kind]:
    boss?.state==='recover'?'山魈力竭　·　趁隙追击':'观察山魈起势');
  hudText('clock',k===1?String(w.guards):k===2?'破':k===5?'成':Math.ceil(100*boss.hp/boss.maxHp)+'%');
  hudText('clockLine',k===1?'守卫余数':k===2?'古印':k===5?'枫印':'山魈气血');
  hudText('sword',p.weapon.name+(p.swap&&p.swap!==p.weapon?' → '+p.swap.name:''));
  hudText('hp',Math.ceil(p.hp)+' / '+p.maxHP);
  healthBar($('blood'),Math.max(0,100*p.hp/p.maxHP));
  const life=$('bossLife'),hidden=!boss||!!boss.dead;
  if(life.hidden!==hidden)life.hidden=hidden;
  if(!hidden)healthBar(life.querySelector('i'),100*boss.hp/boss.maxHp);
  const dt=g.time-w.phaseAt,call=$('announce');
  let flash=dt<1.1?(k===1?'找回叶脉':k===2?'铜纹显现':k===5?'半声钟鸣':w.phaseTwo?'守住枫印':'清除墨蚀'):'';
  const swapping=g.swapNotice&&g.time-g.swapNotice.at<1.35;
  if(swapping)flash=g.swapNotice.text;
  call.classList.toggle('swap',!!swapping);
  call.classList.toggle('in',!!flash);
  if(flash)hudText('announce',flash);
}
function draw(){
  if(view&&!interrupted){
    view.draw();hud();
    if(coarse){
      const i=SWORDS.indexOf(g.p.weapon),cycle=$('cycle'),next=String(i<0?3:i);
      if(cycle.dataset.current!==next)cycle.dataset.current=next;
    }
  }
}
function renderSummary(won){
  const items=won?g.reward:[];
  const t=g.time.toFixed(1);
  setScene(won?'won':'lost');
  const title=won?'枫印已成':'此印未成';
  const field=state.travel?.field,first=won&&state.book.total===1;
  const next=field?.saga&&field.jianghu?.towns?hudGoal(field):null;
  const story=first?'<div class="sealAfter"><b>树根里传来半声钟响</b><br>枫印一亮，水纹就沿着树根往江边走。沉钟渡那口哑钟，在水下应了另半声。'+
    (next?'<strong>下一步　'+next.step+(next.direction?'　'+next.direction:'')+'</strong>':'')+'</div>':'';
  const note=won?'<span aria-hidden="true" style="display:inline-grid;width:2em;height:2em;vertical-align:middle;margin-right:.36em">'+
    materialIcon()+'</span>另得枫露草 ×1 · '+(host?'此树游历 90 秒后复苏':'点选装备查看。'):'失守不消耗首胜和保底。';
  $('result').innerHTML='<span class="serial">丹 枫 谷　/　'+g.rule.name+'</span><h2>'+title+'</h2>'+
    '<p class="summary">'+t+' 秒　·　斩敌 '+g.stats.killed+'　·　受击 '+g.stats.hurt+'　·　闪避 '+(g.stats.rolls+g.stats.dashes)+'</p>'+
    (won?'<div class="treasure">'+items.map((item,i)=>rewardTile(item,i,state)).join('')+'</div>':
      '<p class="resNotes">'+(moveName[g.lastInjury]?'败于'+moveName[g.lastInjury]+'　·　':'')+
       (advice[g.lastInjury]||'看清对手起势，趁收招时回身接剑。')+'</p>')+
    '<p class="note">'+note+'　'+(g.tier===2?'烬印计数 '+state.book.dry+' / '+LIMIT:'已集齐 '+filled(state.book.best)+' / 6 部位')+'</p>'+story+
    '<div class="endBtns">'+(host&&won?'<button data-show="bag">查看行囊</button><button data-leave class="red"><kbd>F</kbd> 返回山野</button>':
    '<button data-home>返回谷口</button>'+(host?'<button data-leave>返回山野</button>':won?'<button data-show="bag">查看行囊</button>':'')+'<button data-run class="red"><kbd>F</kbd> 再战</button>')+'</div>';
  refresh();
}
function reveal(elapsed){
  if(scene!=='settling')return;
  // run() already painted the final battle frame. Only the drops move.
  const {width,height}=view.c.canvas;
  if(flight.width!==width||flight.height!==height){
    flight.width=width;flight.height=height;
  }
  const c=flight.getContext('2d');
  c.clearRect(0,0,width,height);
  treasureFlight(c,view,g.reward,Math.min(1,elapsed/580),reduced,atlas);
}
function finish(){
  finished=true;
  if(g.status!=='won')return renderSummary(false);
  // The host publishes the inventory only after read-back of the same slot.
  if(host){
    if(!host.won(state.travel,g,finish,exit)){setScene('unwritten');return}
  }else g.collect(state.book);
  if(reduced||manual&&!gameArgs.has('reveal'))return renderSummary(true);
  preloadDrops(g.reward);
  setScene('settling');unsealTime=performance.now();
  flight.hidden=false;
  $('announce').classList.add('in');
  hudText('announce',g.reward.length>1?'枫印已成　·　首胜双礼':'枫印已成　·　'+qualities[g.reward[0].q].name+'行装');
  function animate(ts){
    if(scene!=='settling')return;
    const elapsed=Math.max(0,ts-unsealTime);
    if(elapsed>=580){sound.play('take');renderSummary(true);return}
    reveal(elapsed);raf=requestAnimationFrame(animate);
  }
  if(!manual)raf=requestAnimationFrame(animate);else reveal(0);
}
function pause(){
  if(scene!=='fight')return;
  setScene('paused');
  $('result').innerHTML='<span class="serial">丹 枫 谷　/　'+g.rule.name+'</span><h2>暂歇</h2><p class="summary">击破守卫阵，斩退朱枫山魈。</p>'+
  '<p class="resNotes">'+(coarse?'摇杆移动，按住挥剑，点「换」换武器。<br>点「滚」「冲」闪避，点「弹」格挡。':'WASD 移动　·　左键挥剑　·　右键 弹反<br>Shift 闪避　·　1 / 2 / 3 换武器'+(g.gear[5]>=0?'　·　4 '+g.steel.name:''))+
  '<br>'+skillHelp(g.p.weapon)+'<br>临击闪避或弹剑后出剑反击，破势后再出剑处决。<br>冲撞和地面攻击不可格挡。失守或离开不消耗首胜与保底。</p>'+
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
    const ay=(((mouse[1]-innerHeight*.5)/view.scale+f.dy)/f.zoom+AIM_LIFT)/DEPTH+g.cam.y-g.p.y;
    if(Math.hypot(ax,ay)>10)aim=Math.atan2(ay,ax);
  }
  const o={mx:x/len,my:y/len,aim,fire:left||keys.has('KeyJ'),skill,click,evade,sword,guard:parry,
    charge:keys.has('Space'),drink:keys.delete('dose')};
  parry=click=false;skill=evade=sword=null;return o;
}
function run(count,controls){
  for(let i=0;i<count&&g.status==='fighting'&&!host?.blocked&&!g.dosePending;i++)g.step(controls?{...controls,skill:i?null:controls.skill,evade:i?null:controls.evade,guard:!i&&controls.guard,click:i?false:controls.click}:input());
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
function scenePaint(){
  if(!procession)return;
  const showing=scene==='intro';
  procession.paint(showing?elapsed:0,reduced,showing?0:idle);
  if(showing){
    const alpha=Math.min(1,elapsed*2,Math.max(0,(3.5-elapsed)*1.6));
    $('crossing').style.setProperty('--reveal',alpha);
  }
}
function stageFrame(ts){
  passageRaf=0;
  if(!procession||!active()||!['intro','art','home'].includes(scene))return;
  if(document.hidden||interrupted){lastSceneFrame=null;return}
  const dt=lastSceneFrame==null||ts==null?0:Math.min(.1,Math.max(0,ts-lastSceneFrame)*.001);
  lastSceneFrame=ts??null;
  if(scene==='intro'){
    elapsed+=dt*(reduced?2:1);
    if(elapsed>=INTRO_SECONDS){beginEncounter();return}
  }else idle+=dt;
  scenePaint();
  if(!manual&&(scene==='intro'||!reduced))passageRaf=requestAnimationFrame(stageFrame);
}
function start(){
  if(interrupted||!ready||!allowed(state.d)||!['home','won','lost'].includes(scene))return;
  sound.unlock();resetInput();
  const retryNow=scene==='lost';
  g=view=null;elapsed=0;procession.cast(state);
  $('entryRank').textContent='秘 境 壹  ·  '+trials[state.d].name;
  setScene('intro');
  if(retryNow)beginEncounter();
}
function beginEncounter(){
  if(scene!=='intro'||interrupted||!active())return;
  if(!allowed(state.d))return home();
  cancelAnimationFrame(passageRaf);passageRaf=0;
  resetInput();stage=-1;
  if(host){host.remember(state.d);host.start()}
  g=new SealTrial(state.d,{gear:state.gear,series:state.series,sword:state.sword,travel:state.travel,glamour:state.book.glamour,sound:(...args)=>sound.play(...args),reduced});
  if(host){g.feedback.visible=state.travel.numbers;g.fx.shakeScale=state.travel.shakeScale}
  view=new SealView(context(),art,g,scenery);
  $('guide').textContent='左键 挥剑　右键 弹反　Shift 闪避　落日 空格蓄势　R 服药　1–3 换刃'+(g.gear[5]>=0?'　4 '+g.steel.name:'');
  if(coarse)$('guide').textContent='';
  setScene('fight');draw();schedule();
}
function bind(){
  const canvas=$('play'),pad=$('stick');
  $('page').addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    const k=b.dataset;
    if(b.id==='openMaterials'&&host?.openMaterials){exit();host.openMaterials();return}
    if('tier' in k)select(+k.tier);
    else if('home' in k){if(scene==='paused'||scene==='lost')home();else goBack()}
    else if('leave' in k)exit();
    else if('resume' in k)resume();
    else if('tryItem' in k)sheet('bag',g?.reward?.[+k.tryItem]);
    else if('show' in k)sheet(k.show);
    else if('run' in k)start();
    if(b.id==='stone'||b.id==='start')start();
    if(b.id==='skip')beginEncounter();
    if(b.id==='viewArt')setScene('art');
    if(b.id==='returnArt')home();
    if(b.id==='sound')toggleSound();
    if(b.id==='cycle'&&scene==='fight')sword=(Math.max(0,+b.dataset.current)+1)%(g.gear[5]>=0?4:3);
    if(b.id==='pause')pause();
    if(e.detail>0)b.blur();
  });
  const keyAction=e=>{
    if(!active()||interrupted||e.altKey||e.metaKey||e.ctrlKey)return;
    const k=e.code;
    if(scene==='intro'){
      e.preventDefault();
      if(!e.repeat&&['Space','Enter','Escape','KeyF'].includes(k))beginEncounter();
      return;
    }
    if(scene==='settling'){
      if(['KeyF','Space','Enter','Escape'].includes(k)){e.preventDefault();if(!e.repeat)renderSummary(true)}
      return;
    }
    if(scene==='fight'){
      if(['Space','Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k))e.preventDefault();
      if(e.repeat)return;
      keys.add(k);
      if(k==='KeyR')keys.add('dose');
      if(k==='Escape'||k==='KeyP'||k==='Tab')pause();
      else if(k==='KeyM')toggleSound();
      else if(skillKey(k))skill=collectSkill(skill,skillKey(k));
      else if(k==='KeyJ')click=true;
      else if(k==='ShiftLeft'||k==='ShiftRight')evade='dash';
      else if(/^Digit[1234]$/.test(k))sword=+k[5]-1;
      else if(k==='KeyV'){
        reduced=g.fx.reduced=!g.fx.reduced;$('page').classList.toggle('quiet',reduced);
        if(host)state.travel.reduced=reduced;notice('减弱特效 · '+(reduced?'开':'关'));
      }else if(k==='BracketLeft'||k==='BracketRight'){
        g.fx.shakeScale=Math.min(1,Math.max(0,g.fx.shakeScale+(k==='BracketLeft'?-.25:.25)));
        if(host)state.travel.shakeScale=g.fx.shakeScale;
        notice('镜头震动 '+Math.round(100*g.fx.shakeScale)+'%');
      }else if(k==='KeyN'){g.feedback.visible=!g.feedback.visible;g.feedback.numbers.length=0;if(host)state.travel.numbers=g.feedback.visible}
      return;
    }
    if(e.repeat){if(k==='Enter'||k==='Space'||k==='Tab')e.preventDefault();return}
    if(scene==='paused'){if(k==='Escape'||k==='KeyP'||k==='Tab'){e.preventDefault();resume()}return}
    if(scene==='bag'&&paperBook.room.key(k)){e.preventDefault();return}
    if(scene==='won'&&/^(Digit|Numpad)[12]$/.test(k)){
      e.preventDefault();
      $('result').querySelector(`[data-try-item="${+k.slice(-1)-1}"]`)?.click();
      return;
    }
    if(k==='Escape'||k==='Tab'&&['bag','loot'].includes(scene)){e.preventDefault();goBack();return}
    if(host&&scene==='won'&&k==='KeyF'){e.preventDefault();exit();return}
    if(k==='KeyF'&&['home','won','lost'].includes(scene)){e.preventDefault();start();return}
    if((k==='KeyB'||k==='Tab')&&scene!=='art'){e.preventDefault();if(scene==='bag')goBack();else sheet('bag');return}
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
  addEventListener('resize',()=>{
    if(view){view.resize();draw()}
    procession?.resize();
    if(active()&&['intro','art','home'].includes(scene))scenePaint();
  });
  document.addEventListener('visibilitychange',()=>{
    lastSceneFrame=null;
    if(document.hidden&&scene==='fight')pause();
    else if(!document.hidden&&active()&&!passageRaf)stageFrame();
  });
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
      art=fresh;if(procession)procession.art=fresh;
      if(g)view=new SealView(context(),art,g,scenery);
      interrupted=false;previous=null;carry=0;resetInput();
      if(document.hidden&&scene==='fight')pause();
      draw();if(active()&&!passageRaf)stageFrame();if(active())sound.pause(scene==='paused'||document.hidden);
      if(scene==='fight'){notice('画面已恢复');schedule()}
    }catch(e){
      if(id!==paintRevision)return;
      interrupted=true;retry=setTimeout(recover,900);
    }
  }
  $('passage').addEventListener('contextrestored',()=>{if(active())scenePaint()});
  canvas.addEventListener('contextlost',suspend);
  canvas.addEventListener('contextrestored',recover);
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    if(scene!=='fight'||interrupted)return;
    if(e.pointerType!=='mouse')e.preventDefault();
    canvas.setPointerCapture(e.pointerId);mouse=[e.clientX,e.clientY];
    if(e.button===2)parry=true;
    if(e.button===0)left=click=true;
  };
  canvas.onpointermove=e=>{if(scene==='fight')mouse=[e.clientX,e.clientY]};
  canvas.onmousedown=e=>{
    if(scene!=='fight'||interrupted)return;
    if(e.button===2&&(e.buttons&1)){e.preventDefault();mouse=[e.clientX,e.clientY];parry=true}
    if(e.button===0&&(e.buttons&2))left=click=true;
  };
  canvas.onmouseup=canvas.onpointerup=e=>{if(e.button===0)left=false};
  canvas.onpointercancel=()=>{left=false;mouse=null};
  function drag(e){
    if(stick!==e.pointerId)return;
    const b=pad.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
    const length=Math.hypot(x,y),scale=Math.min(1,b.width*.29/(length||1));
    move=length>b.width*.08?[x/(length||1),y/(length||1)]:[0,0];
    pad.firstElementChild.style.transform='translate('+x*scale+'px,'+y*scale+'px)';
  }
  pad.onpointerdown=e=>{if(stick!==null)return;e.preventDefault();pad.setPointerCapture(e.pointerId);stick=e.pointerId;drag(e)};
  pad.onpointermove=drag;
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(stick===e.pointerId){move=[0,0];stick=null;pad.firstElementChild.style.transform=''}};
  root.querySelectorAll('[data-dodge]').forEach(b=>b.onpointerdown=e=>{e.preventDefault();if(scene==='fight')evade=b.dataset.dodge});
  $('parry').onpointerdown=e=>{e.preventDefault();if(scene==='fight')parry=true};
  $('parry').onclick=e=>{if(!e.detail&&scene==='fight')parry=true};
  return keyAction;
}
async function open(){
  if(!host&&!['#bag','#loot'].includes(location.hash))preloadGearPlates();
  const fontFace=new FontFace('Maple Ink','url('+font+')');document.fonts.add(fontFace);
  const style=document.createElement('style');
  style.textContent='.art{background-image:url('+icons+')}';
  (host?root:document.head).append(style);
  if(host){
    $('gate').querySelector('nav').insertAdjacentHTML('beforeend','<i></i><button data-leave>返回山野</button>');
  }
  map=new Image();map.src=paper;atlas=new Image();atlas.src=icons;refresh();
  [art,scenery]=await Promise.all([host?.art||loadArt(),loadStage(),map.decode(),fontFace.load().catch(()=>{}),atlas.decode()]);
  procession=new Procession($('passage'),$('stone'),art,map);
  procession.cast(state);stageFrame();
  const fiber=document.createElement('canvas');fiber.width=fiber.height=320;
  const ctx=fiber.getContext('2d');ctx.fillStyle='#fcf8ee';ctx.fillRect(0,0,320,320);
  ctx.globalAlpha=.135;ctx.drawImage(art.silk,0,0,320,320);
  (host?root.host:document.documentElement).style.setProperty('--silk','url('+fiber.toDataURL()+')');
  ready=true;$('start').disabled=false;refresh();
  if(!host){if(location.hash==='#loot')sheet('loot');else if(location.hash==='#bag')sheet('bag')}
  if(manual&&!host)window.sealTest=api;
  $('page').dataset.ready='1';
}
const api={state,get elapsed(){return elapsed},
  advanceIntro(seconds){
    if(!manual||scene!=='intro'||interrupted)return;
    elapsed+=Math.max(0,seconds);
    if(elapsed>=INTRO_SECONDS)beginEncounter();else scenePaint();
  },get game(){return g},get scene(){return scene},get interrupted(){return interrupted},draw,reveal,
  enter,key:bind(),step:(n,controls)=>{if(scene==='fight'&&!interrupted)run(n,controls)}};
open().catch(e=>{$('start').querySelector('span').textContent='请重新打开';console.error(e);throw e});

return api;
}
