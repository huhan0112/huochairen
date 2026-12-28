import visuals from 'realm-art:all';
import {entrance} from './entrance.js';
import {books,blank,normalize,nextRoom,settle,count,ascend,windowAt} from './scrolls.js';
import {Duo} from './duo.js';
import {paint} from './paint.js';
import {aimAt,frame,mountScene,panScene,captionRow} from './camera.js';
import {AIM_LIFT,DEPTH,STEP} from '../math.js';
import {SWORDS} from '../weapons.js';
import {skillFor,collectSkill,clearCombatInput} from '../skills.js';
import {AudioBus} from '../sound.js';
import {openManual} from './manual.js';
import {drills,breakdown,practiceSection} from './yan/encounter.js';
import {realmLabel,threshold} from '../chronicle/realms.js';
let yanPage=document.body.dataset.start==='yan'||location.hash==='#yan',drill=0;
let manualView;
const $=id=>document.getElementById(id),view=$('view'),panel=$('panel');
const audio=new AudioBus(),storage='inkbound.duo.design.v1';
const num=['壹','贰','叁'],types=['直剑','重剑','双刀'];
const keys=new Set(),pointer={x:720,y:174};let edge={},held=false;
let i=0,room=0,sword=0,state='home',g,canvas,c,practice=false,film,elapsed=0,last=0,bank=0;
let minimal=matchMedia('(prefers-reduced-motion: reduce)').matches,returnToTrial=false;
const unreadable='无法读取试打记录，原记录保留。',conflict='其他页面已更改试打记录，未覆盖。',unsaved='试打进度未保存。';
let data=books.map(blank),lastSaved,saveProblem='';
try{
  const raw=localStorage.getItem(storage);
  if(raw!==null){
    const parsed=JSON.parse(raw);
    // Never turn an invalid or newer record into a writable blank trial.
    if(!Array.isArray(parsed)||parsed.length!==books.length)throw Error('Invalid trial record');
    data=parsed.map(x=>{
      const valid=normalize(x);
      if(x?.seals!==valid.seals||x.advanced!==valid.advanced||Object.keys(x).length!==2)throw Error('Invalid trial progress');
      return valid;
    });
  }
  lastSaved=raw;
}catch{saveProblem=unreadable}
function save(){
  if(lastSaved===undefined)return false;
  try{
    if(localStorage.getItem(storage)!==lastSaved){
      saveProblem=conflict;return false;
    }
    const raw=JSON.stringify(data);
    localStorage.setItem(storage,raw);lastSaved=raw;saveProblem='';return true;
  }catch{saveProblem=unsaved;return false}
}
const book=()=>books[i],progress=()=>data[i],roomData=()=>book().rooms[room];
const sound=(s,pitch)=>audio.play(s,pitch);
const btn=(action,text,cls='')=>`<button class="${cls}" data-action="${action}">${text}</button>`;
const saveAction=compact=>saveProblem===unsaved?btn('saveAgain',compact?'仅本页 · 重试保存':'重试保存','minor'):
  saveProblem===conflict?btn('reloadTrial',compact?'进度冲突 · 查看':'载入本机记录','minor'):'';
const saveStatus=()=>`<div class="saveStatus" role="status">${saveProblem?
  `<small>${saveProblem}本次进度仅本页有效。</small>${saveAction(false)}`:
  '<small>已保存到本机试打记录</small>'}</div>`;
const relic=n=>`<span class="relic" style="background-position:${n*50}% ${i*100}%"></span>`;
const art=()=>visuals.books[book().id];
const relicStyle=document.createElement('style');
relicStyle.textContent='.relic{background-image:url("'+visuals.relics+'")}';
document.head.append(relicStyle);
const resetKeys=()=>{keys.clear();held=false;edge={};bank=0;if(g)clearCombatInput(g.p)};
const booklet=()=>progress().advanced?book().gift+' · 已悟':nextRoom(progress())===3?'材料齐备':'凭证 '+nextRoom(progress())+' / 3';
function yanHome(){
  const b=book();
  view.innerHTML=`<section class="home"><img class="scene" alt="白缨重甲，燕回横枪守崖" src="${art().portrait}"></section>
    <div class="header"><div class="brand">画中行<span class="seal">决战</span></div>
      <div class="yanPlace">断 风 崖　 ／　 止 马 台</div>
      <div class="tools">${btn('manual','演武谱')}${btn('sound',audio.muted?'音效关':'音效开')}${btn('motion',minimal?'弱动效':'全动效')}${btn('volumes','破境双卷 ↗')}</div></div>
    <section class="heading"><div class="over">${threshold(20)}　·　守崖将</div><h1>燕回</h1><p>${b.line}</p></section>
    ${btn('preview','▷　首领登场','watch')}
    <section class="tray challenge">
      <div class="chapter">
        <div class="row"><span>止马台切磋</span><small>${drills[drill][1]}　·　不发放信物</small></div>
        <div class="modes">${drills.map(([name],j)=>btn('drill'+j,name,j===drill?'dark':'outline')).join('')}</div>
        <p>${drills[drill][2]}</p>
      </div>
      <div class="actions">
        <div class="row">${btn('weapons','兵器　'+types[sword]+' · '+SWORDS[sword].name+' ﹀')}${btn('controls','按键')}</div>
        ${btn('challenge',drill?'从此式起':'迎　战','primary')}
        <div class="row"><span>右键弹反　·　Shift 闪避</span>${btn('manual','拆招 ›')}</div>
      </div>
    </section>`;
}
function closeModal(){panel.innerHTML='';view.inert=false}
function home(){
  resetKeys();manualView=film=null;returnToTrial=false;audio.pause(false);g=null;state='home';closeModal();
  document.querySelector('main').className=book().id;
  if(yanPage){yanHome();return}
  drill=0;
  const b=book(),save=progress(),n=nextRoom(save);
  view.innerHTML=`<section class="home"><img class="scene" alt="${b.title}${b.boss}对阵红巾侠客" src="${art().portrait}"></section>
   <div class="header"><div class="brand">画中行<span class="seal">破境</span></div>
   <nav>${books.map((v,j)=>btn('book'+j,'<i>'+threshold(v.level)+'</i>'+v.name,j===i?'active':'')).join('')}</nav>
   <div class="tools">${i?'':btn('yan','燕回分段')}${btn('manual','演武谱')}${btn('sound',audio.muted?'音效关':'音效开')}${btn('motion',minimal?'弱动效':'全动效')}${btn('help','试炼说明')}</div></div>
   <section class="heading"><div class="over">第 ${i?'二':'一'} 卷　·　${b.realm}境</div><h1>${b.name}</h1><p>${b.theme}</p></section>
   ${btn('preview','▷　首领登场　·　'+b.boss,'watch')}
   <section class="tray">
    <div class="chapter"><div class="row"><span>三关信物</span><small>${booklet()}　·　首胜必得</small></div>
     <div class="route">${b.rooms.map(([r,item,qty],j)=>btn('info'+j,`${relic(j)}<div><em>${num[j]}　${j<n?'已通关':j===n?'下一关':'未通关'}</em><strong>${r}</strong><br><small>${item} × ${qty}</small></div>`,'room')).join('<div class="divider">◆</div>')}</div>
    </div>
    <div class="actions"><div class="row">${btn('weapons','兵器　'+types[sword]+' · '+SWORDS[sword].name+' ﹀')}${btn('gift','悟 · '+b.gift)}</div>
     ${btn('next',n===3?(save.advanced?'重游三关':'前往突破'):n===0?'启程入关':'继续试炼','primary')}
     <div class="row">${btn('boss','首领切磋 ↗')}${saveAction(true)||`<span>${saveProblem?'临时试打 · 仅本页有效':'独立试打 · 随时入关'}</span>`}</div>
    </div>
   </section>`;
}
function modal(inner){
  resetKeys();view.inert=true;panel.innerHTML=`<div class="veil"><div class="dialog" role="dialog" aria-modal="true">${inner}</div></div>`;
}
const keysHelp=()=>`<div class="keys"><b>WASD</b> 移动　<b>左键 / J</b> 持续出剑　<b>右键</b> 弹反　<b>Shift</b> 闪避<br><b>Q / E</b> 招式　<b>1 / 2 / 3</b> 换剑　<b>Esc</b> 暂停　<b>鼠标</b> 瞄准<br><b>空格</b> 落日蓄势　<b>R</b> 试服枫露草，首领战限一株。<br>青色「弹」可弹反，朱色「避」靠走位或闪避。</div>`;
function weapons(){
  modal(`<div class="over">行囊　/　择剑</div><h2>随行兵器</h2>
  <div class="row">${SWORDS.map((s,j)=>btn('sword'+j,types[j]+' · '+s.name,'choice '+(j===sword?'active':''))).join('')}</div>
  ${['q','e'].map(key=>{const s=skillFor(SWORDS[sword],key);return `<p>${key.toUpperCase()}　${s.name}　·　${s.hint}　<small>调息 ${s.cool} 秒</small></p>`}).join('')}
  ${keysHelp()}<div class="row">${btn('home','携剑入卷','primary right')}</div>`);
}
function manual(){
  const w=windowAt(elapsed);
  modal(`<div class="over">独立试打　／　不读写山河画卷</div><h2>破境双卷</h2>
  <p>两卷均按对应境界满修为入场。过一关，得一件信物，败北从本关重试。三关皆过后可主动突破。切磋与重游不重复发奖。</p>
  ${keysHelp()}
  <p>正式设定为发现后开门五分钟，随后封门十分钟。进场后无时限。试打可随时入场。</p>
  <small>开门演示　${w.open?'开放':'封门'}　·　距下次变化 ${w.left} 秒　／　${saveProblem?'本次进度仅本页有效':'本浏览器单独记录通关'}</small>
  ${saveProblem?saveStatus():''}
  <div class="row">${lastSaved===undefined||saveProblem===conflict?'':btn('reset','清除本卷试打记录','minor')}${btn('home','返回','outline')}</div>`);
}
function showRoom(n,kind){
  room=n;practice=kind;
  const [name,item,qty,foes,tip]=roomData();
  state='brief';
  modal(`<div class="row headingRow"><div><div class="over">${book().name}　/　${num[room]}　·　${practice?'切磋':'试炼'}</div>
   <h2>${name}</h2><small>${foes}</small></div><div class="center">${relic(n)}<small>${item} × ${qty}</small></div></div>
   <img class="strip" alt="${book().name}关隘长卷" src="${art().road}" style="object-position:${room*50}% 54%">
   <p>${tip}</p>${keysHelp()}
   <div class="row">${btn('home','回卷','outline')}<small>${practice?'仅供练习 · 不发放材料':'初次通关 · 固定获得'}　</small>${btn('enter',room===2?'赴会':'迎战','primary')}</div>`);
}
function reward(){
  const b=book(),x=progress(),ready=nextRoom(x)===3&&!x.advanced;
  modal(`<div class="over">${threshold(b.level)}　·　${b.realm}</div><h2>${x.advanced?'已悟':'破境'} · ${b.gift}</h2>
    <div class="row prize">${b.rooms.map((r,j)=>`<div class="center">${relic(j)}<small>${r[1]}　${x.advanced?'已用':count(x,b,j)+' / '+r[2]}</small></div>`).join('')}</div>
    <p>${b.bonus}</p><small>${x.advanced?'已突破至 '+realmLabel(b.level+1)+'。重游与切磋时生效。':'本卷修为已满，集齐三件信物后消耗材料突破至 '+realmLabel(b.level+1)+'。'}</small>
    ${saveProblem?saveStatus():''}
    <div class="row">${btn('home','回卷','outline')}${ready?btn('ascend','消耗信物 · 突破','primary'):''}</div>`);
}
function movie(preview){
  resetKeys();state='movie';closeModal();
  const controls=`<div class="skip">${btn('pause','P　暂停')}${btn('skip','空格　跳过 ›')}</div>`;
  film={preview,advance:entrance(view,book(),art().road,art().portrait,controls,minimal,sound)};
}
function skip(){
  if(state!=='movie')return;
  const preview=film.preview;film=null;
  if(preview)home();else start();
}
function start(){
  deckCache=bossCache='';
  resetKeys();closeModal();state='fight';audio.pause(false);
  const b=book();g=new Duo(i,room,{sword,sound,drill:practice?drill:0,reduced:minimal,gifts:[data[0].advanced,i===1&&data[1].advanced]});
  const f=frame(g);
  pointer.x=g.boss?.role==='wind'?f.x+g.boss.x*f.w:720;
  pointer.y=g.boss?.role==='wind'?f.y+(g.boss.y*DEPTH-AIM_LIFT)*f.h:180;
  view.innerHTML=`<div class="field" id="scene" aria-hidden="true"></div><canvas class="reticle" id="board" width="1440" height="810"></canvas>
  <div class="hud"><div class="badge"><div class="row"><span>${b.name} · ${roomData()[0]}</span><span class="small" id="life"></span></div>
  <div class="hp"><i id="hp"></i></div><div class="small" id="stance"></div></div><div id="boss" class="enemy"></div>
  ${btn('pause','暂停　Esc','pause')}<div class="hint" id="tip"></div><footer id="skills"></footer></div>`;
  mountScene($('scene'),art().backgrounds[room],i===1,room);
  canvas=$('board');c=canvas.getContext('2d');g.note(!i&&room===2?drills[drill][2]:roomData()[4],3);
  render();sound('swap');
}
function render(){
  const f=frame(g);panScene($('scene'),f);paint(c,g,f);
  const p=g.p,w=p.weapon,e=g.boss,t=g.time;
  $('life').textContent=Math.ceil(p.hp)+' / '+p.maxHP;$('hp').style.width=p.hp/p.maxHP*100+'%';
  $('stance').textContent=w.name+' · '+(drill?'练习 · '+drills[drill][0]:practice?'切磋':'第 '+num[room]+' 关')+'　'+(g.ward>t?'护劲':g.tailwind>t?'踏风':p.counterUntil>t?'可反击':'');
  if(e){
    const frac=e.hp/e.maxHp;
    const cue=e.plan?.kind==='rush'&&e.plan.sweep!=null?(e.plan.sweep?'　·　绷旗，冲后快扫':'　·　垂旗，冲后慢刺'):'';
    const info=g.flag?'护旗 · 绕背斩扣 / 撞石 / 弹末击':i&&g.phase===2&&g.armored?'炉甲 · '+g.cracks+'/2  裂':book().phases[g.phase]+cue;
    const bossHTML=`<div class="row"><span>${e.name}　${Math.ceil(frac*100)}%</span><span class="small">${info}</span></div><div class="hp"><i style="width:${frac*100}%"></i></div>`;
    if(bossHTML!==bossCache){$('boss').innerHTML=bossHTML;bossCache=bossHTML}
  }
  const tip=$('tip'),message=g.until>t?g.focusText:'';
  if(tip.textContent!==message)tip.textContent=message;
  if(message)tip.style.top=captionRow(g,f)/810*100+'%';
  const cool=(txt,val)=>val>0?val.toFixed(1)+' 秒':txt;
  const deck=`<span><b>左键</b> 出剑</span><span><b>右键</b> ${cool('弹反',p.guardCD)}</span><span><b>Shift</b> ${cool('闪避',p.dashCD)}</span>`+
    ['q','e'].map(k=>`<span><b>${k.toUpperCase()}</b> ${cool(skillFor(w,k).name,p.cooldown[k])}</span>`).join('')+'<span><b>1 / 2 / 3</b> 换剑</span>';
  if(deck!==deckCache){$('skills').innerHTML=deck;deckCache=deck}
}
let deckCache='',bossCache='';
const backToFight=()=>btn('full',returnToTrial?'重试整关':'完整切磋','outline');
function pause(reason=''){
  if(state!=='fight'&&state!=='movie')return;
  audio.pause(true);state='pause';
  const why=reason?`<small class="pauseReason">${reason}，已自动暂停。</small>`:'';
  if(film){
    modal(`<div class="over">${book().name}　／　${book().boss}登场</div><h2>暂歇</h2>${why}
      <p>${film.preview?'看完登场后回到选卷页。':'登场结束后才会接战。'}按 P 从此处继续，空格可在播放时跳过。</p>
      <div class="row">${btn('home',yanPage?'返回选段':'回卷','outline')}${btn('resume','继续登场　P','primary')}</div>`);
  }else{
    modal(`<div class="over">${book().name}　／　${roomData()[0]}${drill?' · '+drills[drill][0]+'练习':''}</div><h2>暂歇</h2>${why}
      <p>${drill?drills[drill][2]:roomData()[4]}</p>
      ${drill?`<small>${returnToTrial?'本段只练招。重试整关并取胜，才能获得回风将印。':'分段练习和完整切磋均不发信物。'}</small>`:''}${keysHelp()}
      <div class="row">${btn('home',yanPage?'选段':'回卷','outline')}${drill?backToFight():''}${btn('retry',drill?'重练此段':'重试本关','outline')}${btn('resume','接战　P','primary')}</div>`);
  }
}
function resume(){
  if(state!=='pause'||document.hidden)return;
  closeModal();resetKeys();last=performance.now();audio.pause(false);state=film?'movie':'fight';
}
function defeatTip(){
  if(room!==2)return roomData()[4];
  if(!i)return breakdown(g);
  if(g.lastBlow==='铜槽地火')return '先离开燃起的铜槽。开炉后，引锤砸中泉闸，泉水就能压住这一路地火。';
  if(g.phase<2)return '横柄和踏步撩锤可以弹反。看见他举锤过顶，等锤势定住再侧闪，落砧后回身出剑。';
  if(!g.armored)return '炉甲已碎。前两锤连续落下，第三锤会悬停。等锤头落下再反击。';
  return g.cracks?'炉甲已有一道裂痕。避开第三锤，趁炉心发白再击中一次。':'把第三锤引到泉闸或水道上，闪开后趁炉心发白出剑，一次就能破甲。';
}
function result(){
  state='result';
  const win=g.status==='won',x=progress(),paid=win&&!practice&&settle(x,room);
  if(paid)save();
  const stats=g.stats;
  const final=room===2,advance=!practice&&nextRoom(x)===3&&!x.advanced;
  const section=!win?practiceSection(g):0,offer=section&&section!==drill;
  const again=drill?btn('retry','重练此段','primary'):yanPage?btn('retry','再战此段','primary'):!win?btn('retry','重试本关','primary'):
    advance?btn('gift','前往突破','primary'):final?btn('boss','再战首领','primary'):btn('continue','前往'+book().rooms[room+1][0],'primary');
  sound(win?'rise':'stone');sword=SWORDS.indexOf(g.p.weapon);if(sword<0)sword=0;
  modal(`<div class="over">${book().name}　／　${roomData()[0]}　·　${practice?'切磋':'试炼'}</div>
    <h2>${win?(final&&!i?'燕回 · 败阵':final?'守关人已败':'此关已破'):'败于' + (g.lastBlow||'守关人')}</h2>
    <small>交锋 ${g.time.toFixed(1)} 秒　·　命中 ${stats.hits}　·　极闪 ${stats.perfect}　·　完美弹反 ${stats.parries}　·　受击 ${stats.hurt}</small>
    ${g.breakMethod?'<p>破旗　·　'+g.breakMethod+'</p>':''}
    <p>${win?roomData()[5]:defeatTip()}</p>
    ${paid?`<div class="row prize">${relic(room)}<span>${roomData()[1]} × ${roomData()[2]}</span>${saveStatus()}</div>`:
     `<small>${drill&&returnToTrial?'练习不发信物。重试整关并取胜，才能获得回风将印。':practice?'切磋与重游不发放材料。':win?'信物已领取。':'已获信物保留，重试从本关开始。'}</small>`}
    ${!paid&&saveProblem?saveStatus():''}
    ${offer?`<div class="row lesson"><small>从${drills[section][0]}起练，练习不发信物。</small>${btn('lesson','单练 · '+drills[section][0],'minor')}</div>`:''}
    <div class="row">${btn('home',yanPage?'选段':'回卷','outline')}${drill?backToFight():''}${again}</div>`);
}
function act(k){
  audio.unlock();
  if(k==='home')home();
  if(k==='volumes'){yanPage=false;home()}
  if(k==='yan'){i=0;yanPage=true;drill=0;home()}
  if(k.startsWith('drill')){drill=+k.slice(-1);yanHome()}
  if(k==='controls')modal(`<div class="over">断风崖　／　止马台</div><h2>迎战燕回</h2>${keysHelp()}
    <p>七成血后，他会在冲锋后回身。绷旗快扫，垂旗慢刺。三成半血时需破旗，断旗后看准两道风刃的白隙。</p>
    <div class="row">${btn('home','返回','outline')}${btn('challenge','迎战','primary')}</div>`);
  if(k==='challenge'){room=2;practice=true;if(drill)start();else movie(false)}
  if(k.startsWith('book')){i=+k.slice(-1);home()}
  if(k.startsWith('info')){const n=+k.slice(-1);showRoom(n,n!==nextRoom(progress()))}
  if(k==='preview')movie(true);
  if(k==='manual'){state='manual';resetKeys();manualView=openManual(view,i,minimal,home)}
  if(k==='sound'){audio.mute();home()}
  if(k==='motion'){minimal=!minimal;home()}
  if(k==='help')manual();
  if(k==='weapons')weapons();
  if(k.startsWith('sword')){sword=+k.slice(-1);weapons()}
  if(k==='gift')reward();
  if(k==='next'){
    const n=nextRoom(progress());
    if(n===3&&!progress().advanced)reward();else showRoom(n%3,n===3);
  }
  if(k==='boss')showRoom(2,true);
  if(k==='enter'){if(room===2)movie(false);else start()}
  if(k==='continue')showRoom(room+1,practice);
  if(k==='skip')skip();
  if(k==='pause')pause();
  if(k==='resume')resume();
  if(k==='lesson'&&state==='result'&&g.status==='lost'&&practiceSection(g)){
    if(!drill)returnToTrial=!practice;
    drill=practiceSection(g);practice=true;start();
  }
  if(k==='full'&&drill){drill=0;practice=!returnToTrial;returnToTrial=false;start()}
  if(k==='retry')start();
  if(k==='reloadTrial'&&saveProblem===conflict){
    modal(`<h2>载入本机试打记录？</h2><p>${conflict}载入后将回到选卷页，本页两卷尚未保存的进度会丢失。</p>
      <div class="row">${btn('home','保留本页','outline')}${btn('confirmReload','载入本机记录','primary')}</div>`);
  }
  if(k==='confirmReload'&&saveProblem===conflict)location.reload();
  if(k==='saveAgain'&&saveProblem===unsaved){
    save();
    const line=panel.querySelector('.saveStatus');
    if(line)line.outerHTML=saveStatus();else home();
  }
  if(k==='ascend'&&ascend(progress())){
    save();sound('rise');
  modal(`<div class="center"><div class="over">三物合印　·　${realmLabel(book().level+1)}</div><h2>${book().gift} · 已悟</h2><p>${book().bonus}</p>${saveStatus()}
    <div class="row">${btn('home','回卷','outline')}${btn('boss','携新境切磋','primary')}</div></div>`);
  }
  if(k==='reset')modal(`<h2>重置${book().name}？</h2><p>仅清除本卷的试打信物和破境记录。正式存档与另一卷保持原样。</p>
    <div class="row">${btn('home','取消','outline')}${btn('confirm','清除本卷','primary')}</div>`);
  if(k==='confirm'){
    const old=data[i],previousProblem=saveProblem;data[i]=blank();
    if(save())home();
    else{
      data[i]=old;
      const retry=saveProblem===unsaved;
      if(retry)saveProblem=previousProblem;
      modal(`<h2>未能清除</h2><p>已保留本卷的试打进度。${retry?'请检查浏览器存储空间后重试。':saveProblem}</p>
        <div class="row">${btn('home','回卷','outline')}${retry?btn('confirm','重试清除','primary'):saveAction(false)}</div>`);
    }
  }
}
document.addEventListener('click',e=>{const k=e.target.closest('button')?.dataset.action;if(k)act(k)});
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const k=e.code;
  if(k==='Space'||k==='Escape'||(k==='Enter'&&state==='movie'))e.preventDefault();
  if(state==='manual'&&['Escape','Space','ArrowRight','ArrowLeft','KeyB'].includes(k)){
    if(e.target.tagName==='SELECT'&&k.startsWith('Arrow'))return;
    e.preventDefault();if(!e.repeat||k.startsWith('Arrow'))manualView.key(k);return;
  }
  if(e.repeat)return;
  if(k==='KeyP'){
    if(state==='pause')resume();else pause();
    return;
  }
  if(state==='movie'&&['Space','Enter','Escape'].includes(k)){e.preventDefault();skip();return}
  if(k==='Escape'){
    if(state==='fight')pause();else if(state==='pause')resume();else if(panel.innerHTML)home();
    return;
  }
  if(state!=='fight')return;
  keys.add(k);
  if(k==='KeyR')edge.drink=true;
  if(k==='KeyJ')edge.click=true;
  if(k==='ShiftLeft'||k==='ShiftRight')edge.evade='dash';
  if(k==='KeyQ'||k==='KeyE')edge.skill=collectSkill(edge.skill,k.slice(-1).toLowerCase());
  if(/^Digit[123]$/.test(k))edge.sword=+k.slice(-1)-1;
});
addEventListener('keyup',e=>keys.delete(e.code));
function move(e){
  if(state!=='fight')return;
  const box=canvas.getBoundingClientRect();pointer.x=(e.clientX-box.x)/box.width*1440;pointer.y=(e.clientY-box.y)/box.height*810;
}
addEventListener('pointermove',move);
addEventListener('pointerdown',e=>{
  if(state!=='fight'||e.target!==canvas)return;
  move(e);if(e.button===0)held=edge.click=true;if(e.button===2)edge.guard=true;
});
addEventListener('pointerup',e=>{if(e.button===0)held=false});
addEventListener('blur',()=>{resetKeys();pause('窗口失去焦点')});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause('页面转入后台')});
function readInput(){
  const x=keys.has('KeyD')-keys.has('KeyA'),y=keys.has('KeyS')-keys.has('KeyW'),d=Math.hypot(x,y)||1;
  const a=aimAt(g,pointer);
  const result={mx:x/d,my:y/d,aim:a,fire:held||keys.has('KeyJ'),charge:keys.has('Space'),auto:false,...edge};edge={};return result;
}
function loop(now){
  const dt=Math.max(0,Math.min(.1,(now-last)*.001));last=now;
  if(!document.hidden){
    if(state!=='pause')elapsed+=dt;
    if(state==='manual')manualView.tick(dt);
    else if(state==='movie'){if(film.advance(dt))skip()}
    else if(state==='fight'){
      bank+=dt;
      while(bank>=STEP&&g.status==='fighting'){g.step(readInput());bank-=STEP}
      if(g.status==='fighting')render();else result();
    }
  }
  requestAnimationFrame(loop);
}
home();
if(location.hash==='#moves'){state='manual';manualView=openManual(view,i,minimal,home)}
requestAnimationFrame(loop);
