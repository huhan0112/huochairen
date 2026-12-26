import {books,blank,normalize,nextRoom,settle,count,ascend,windowAt} from './scrolls.js';
import {Duo} from './duo.js';
import {paint} from './paint.js';
import {aimAt,frame,mountScene,panScene,captionRow} from './camera.js';
import {AIM_LIFT,DEPTH,STEP,clamp} from '../math.js';
import {SWORDS} from '../weapons.js';
import {skillFor,collectSkill} from '../skills.js';
import {AudioBus} from '../sound.js';
import {openManual} from './manual.js';
import {drills,breakdown} from './yan/encounter.js';
let yanPage=document.body.dataset.start==='yan'||location.hash==='#yan',drill=0;
let manualView;
const $=id=>document.getElementById(id),view=$('view'),panel=$('panel');
const audio=new AudioBus(),storage='inkbound.duo.design.v1';
const num=['壹','贰','叁'],types=['直剑','重剑','双刀'];
const keys=new Set(),pointer={x:720,y:174};let edge={},held=false;
let i=0,room=0,sword=0,state='home',g,canvas,c,practice=false,film,elapsed=0,last=0,bank=0;
let minimal=matchMedia('(prefers-reduced-motion: reduce)').matches,local=true;
let data=[blank(),blank()];
try{
  const parsed=JSON.parse(localStorage.getItem(storage));data=data.map((_,n)=>normalize(parsed?.[n]));
}catch{local=false}
function save(){
  try{localStorage.setItem(storage,JSON.stringify(data))}catch{local=false}
}
const book=()=>books[i],progress=()=>data[i],roomData=()=>book().rooms[room];
const sound=(s,pitch)=>audio.play(s,pitch);
const btn=(action,text,cls='')=>`<button class="${cls}" data-action="${action}">${text}</button>`;
const relic=n=>`<span class="relic" style="background-position:${n*50}% ${i*100}%"></span>`;
const art=key=>artbook[book().id+key];
const resetKeys=()=>{keys.clear();held=false;edge={};bank=0};
const booklet=()=>progress().advanced?book().gift+' · 已悟':nextRoom(progress())===3?'材料齐备':'凭证 '+nextRoom(progress())+' / 3';
function yanHome(){
  const b=book();
  view.innerHTML=`<section class="home"><img class="scene" alt="白缨重甲，燕回横枪守崖" src="${art('armored')}"></section>
    <div class="header"><div class="brand">画中行<span class="seal">决战</span></div>
      <div class="yanPlace">断 风 崖　 ／　 止 马 台</div>
      <div class="tools">${btn('manual','演武谱')}${btn('sound',audio.muted?'音效关':'音效开')}${btn('motion',minimal?'弱动效':'全动效')}${btn('volumes','破境双卷 ↗')}</div></div>
    <section class="heading"><div class="over">贰拾级　·　守崖将</div><h1>燕回</h1><p>${b.line}</p></section>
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
function home(){
  resetKeys();manualView=null;audio.pause(false);g=null;state='home';panel.innerHTML='';
  document.querySelector('main').className=book().id;
  if(yanPage){yanHome();return}
  drill=0;
  const b=book(),save=progress(),n=nextRoom(save);
  view.innerHTML=`<section class="home"><img class="scene" alt="${b.title}${b.boss}对阵红巾侠客" src="${art('armored')}"></section>
   <div class="header"><div class="brand">画中行<span class="seal">破境</span></div>
   <nav>${books.map((v,j)=>btn('book'+j,'<i>'+v.level+' 级</i>'+v.name,j===i?'active':'')).join('')}</nav>
   <div class="tools">${i?'':btn('yan','燕回分段')}${btn('manual','演武谱')}${btn('sound',audio.muted?'音效关':'音效开')}${btn('motion',minimal?'弱动效':'全动效')}${btn('help','试炼说明')}</div></div>
   <section class="heading"><div class="over">第 ${i?'二':'一'} 卷　·　${b.realm}境</div><h1>${b.name}</h1><p>${b.theme}</p></section>
   ${btn('preview','▷　首领登场　·　'+b.boss,'watch')}
   <section class="tray">
    <div class="chapter"><div class="row"><span>三关信物</span><small>${booklet()}　·　首胜必得</small></div>
     <div class="route">${b.rooms.map(([r,item,qty],j)=>btn('info'+j,`${relic(j)}<div><em>${num[j]}　${j<n?'已通关':j===n?'下一关':'未通关'}</em><strong>${r}</strong><br><small>${item} × ${qty}</small></div>`,'room')).join('<div class="divider">◆</div>')}</div>
    </div>
    <div class="actions"><div class="row">${btn('weapons','兵器　'+types[sword]+' · '+SWORDS[sword].name+' ﹀')}${btn('gift','悟 · '+b.gift)}</div>
     ${btn('next',n===3?(save.advanced?'重游三关':'前往突破'):n===0?'启程入关':'继续试炼','primary')}
     <div class="row">${btn('boss','首领切磋 ↗')}<span>${local?'独立试打 · 随时入关':'临时试打 · 关闭后不保存'}</span></div>
    </div>
   </section>`;
}
function modal(inner){
  resetKeys();panel.innerHTML=`<div class="veil"><div class="dialog">${inner}</div></div>`;
}
const keysHelp=()=>`<div class="keys"><b>WASD</b> 移动　<b>左键</b> 持续出剑　<b>右键</b> 弹反　<b>Shift</b> 闪避<br><b>Q / E</b> 招式　<b>1 / 2 / 3</b> 换剑　<b>Esc</b> 暂停　<b>鼠标</b> 瞄准<br>青色「弹」可弹反，朱色「避」靠走位或闪避。看对手转身和兵器起落，等收招再追击。</div>`;
function weapons(){
  modal(`<div class="over">行囊　/　择剑</div><h2>随行兵器</h2>
  <div class="row">${SWORDS.map((s,j)=>btn('sword'+j,types[j]+' · '+s.name,'choice '+(j===sword?'active':''))).join('')}</div>
  ${['q','e'].map(key=>{const s=skillFor(SWORDS[sword],key);return `<p>${key.toUpperCase()}　${s.name}　·　${s.hint}　<small>调息 ${s.cool} 秒</small></p>`}).join('')}
  ${keysHelp()}<div class="row">${btn('home','携剑入卷','primary right')}</div>`);
}
function manual(){
  const w=windowAt(elapsed);
  modal(`<div class="over">独立试打　／　不读写山河画卷</div><h2>破境双卷</h2>
  <p>两卷均按对应等级满经验入场。过一关，得一件信物，败北从本关重试。三关皆过后可主动突破。切磋与重游不重复发奖。</p>
  ${keysHelp()}
  <p>正式设定为发现后开门五分钟，随后封门十分钟。进场后无时限。试打可随时入场。</p>
  <small>开门演示　${w.open?'开放':'封门'}　·　距下次变化 ${w.left} 秒　／　${local?'本浏览器单独记录通关':'存储不可用，仅本页有效'}</small>
  <div class="row">${btn('reset','清除本卷试打记录','minor') }${btn('home','返回','outline')}</div>`);
}
function showRoom(n,kind){
  room=n;practice=kind;
  const [name,item,qty,foes,tip]=roomData();
  state='brief';
  modal(`<div class="row headingRow"><div><div class="over">${book().name}　/　${num[room]}　·　${practice?'切磋':'试炼'}</div>
   <h2>${name}</h2><small>${foes}</small></div><div class="center">${relic(n)}<small>${item} × ${qty}</small></div></div>
   <img class="strip" alt="${book().name}关隘长卷" src="${art('road')}" style="object-position:${room*50}% 54%">
   <p>${tip}</p>${keysHelp()}
   <div class="row">${btn('home','回卷','outline')}<small>${practice?'仅供练习 · 不发放材料':'初次通关 · 固定获得'}　</small>${btn('enter',room===2?'赴会':'迎战','primary')}</div>`);
}
function reward(){
  const b=book(),x=progress(),ready=nextRoom(x)===3&&!x.advanced;
  modal(`<div class="over">${b.level} 级　·　${b.realm}境</div><h2>${x.advanced?'已悟':'破境'} · ${b.gift}</h2>
    <div class="row prize">${b.rooms.map((r,j)=>`<div class="center">${relic(j)}<small>${r[1]}　${x.advanced?'已用':count(x,b,j)+' / '+r[2]}</small></div>`).join('')}</div>
    <p>${b.bonus}</p><small>${x.advanced?'已突破至 '+(b.level+1)+' 级。重游与切磋时生效。':'本卷经验已满，集齐三件信物后消耗材料突破至 '+(b.level+1)+' 级。'}</small>
    <div class="row">${btn('home','回卷','outline')}${ready?btn('ascend','消耗信物 · 突破','primary'):''}</div>`);
}
function movie(preview){
  resetKeys();state='movie';panel.innerHTML='';
  const b=book();
  view.innerHTML=`<div class="movie"><img class="road" id="pan" src="${art('road')}" alt=""><img class="scene" id="duel" src="${art('armored')}" alt="${b.boss}披甲出战">
   <div class="matte"></div><canvas id="dust" width="1440" height="810"></canvas>
   <div class="inscription" id="title"><div class="role">${b.rooms[2][0]}　／　${b.title}</div><h2>${b.boss}<span class="seal">决战</span></h2><div class="quote">${b.line}</div></div>
   <div id="ink"></div>${btn('skip','空格　跳过 ›','skip')}</div>`;
  film={preview,t:0,ready:false,stroke:false};const token=film;
  Promise.all([$('pan').decode(),$('duel').decode()]).catch(()=>{}).then(()=>{if(film===token&&state==='movie')film.ready=true});
  cinematic(0);sound('cloth');
}
function cinematic(dt){
  if(film.ready)film.t+=dt;
  const t=film.t,duration=minimal?3.1:5.8,entry=minimal?0:1.38;
  if(t>=duration){skip();return}
  if(t>entry+.12&&!film.stroke){film.stroke=true;sound('gong',i?.77:1.08)}
  $('pan').style.transform=minimal?'none':'translateX('+Math.max(0,1-t/1.58)*9+'%)';
  $('duel').style.opacity=+(t>=entry);
  // Reveal the opponent first, then the entire standoff, without distorting the painting.
  const s=minimal?1:clamp((t-entry)/.63),a=100*(1-s);
  $('duel').style.clipPath=s===1?'none':'polygon('+a+'% 0,100% 0,100% 100%,'+(a-18)+'% 100%,'+(a-11)+'% 72%,'+(a-15)+'% 74%,'+(a-4)+'% 38%,'+(a-7)+'% 39%)';
  $('title').style.opacity=clamp((t-entry-.19)/.58);
  $('ink').style.opacity=Math.max(clamp(1-t/.36),minimal?0:clamp(1-Math.abs(t-entry)/.36),clamp(1-(duration-t)/.48));
  if(minimal)return;
  const c=$('dust').getContext('2d');c.clearRect(0,0,1440,810);
  for(let n=0;n<85;n++){
    const speed=1+(n%7)/6;
    const x=i?(n*273.4+48*Math.sin(t*speed+n))%1440:1510-(n*207.1+t*speed*198)%1610;
    const y=i?790-((n*127+t*speed*63)%780):n*133.68%800+Math.sin(t*speed+n)*23;
    c.beginPath();c.ellipse(x,y,i?2:4*speed,i?3:1.3,i?t:.15*Math.sin(n+t),0,Math.PI*2);
    c.fillStyle=i?'#ffc763b8':n%4?'#fffdeecd':'#aa683b91';c.fill();
  }
}
function skip(){if(state==='movie'){if(film.preview)home();else start()}}
function start(){
  deckCache=bossCache='';
  resetKeys();panel.innerHTML='';state='fight';audio.pause(false);
  const b=book();g=new Duo(i,room,{sword,sound,drill:practice&&yanPage?drill:0,reduced:minimal,gifts:[data[0].advanced,i===1&&data[1].advanced]});
  const f=frame(g);
  pointer.x=g.boss?.role==='wind'?f.x+g.boss.x*f.w:720;
  pointer.y=g.boss?.role==='wind'?f.y+(g.boss.y*DEPTH-AIM_LIFT)*f.h:180;
  const backdrop=[['range','pass','stage'],['coal','sluice','stage']][i][room];
  view.innerHTML=`<div class="field" id="scene" aria-hidden="true"></div><canvas class="reticle" id="board" width="1440" height="810"></canvas>
  <div class="hud"><div class="badge"><div class="row"><span>${b.name} · ${roomData()[0]}</span><span class="small" id="life"></span></div>
  <div class="hp"><i id="hp"></i></div><div class="small" id="stance"></div></div><div id="boss" class="enemy"></div>
  ${btn('pause','暂停　Esc','pause')}<div class="hint" id="tip"></div><footer id="skills"></footer></div>`;
  mountScene($('scene'),art(backdrop),i===1);
  canvas=$('board');c=canvas.getContext('2d');g.note(!i&&room===2?drills[drill][2]:roomData()[4],3);
  render();sound('swap');
}
function render(){
  const f=frame(g);panScene($('scene'),f);paint(c,g,f);
  const p=g.p,w=p.weapon,e=g.boss,t=g.time;
  $('life').textContent=Math.ceil(p.hp)+' / '+p.maxHP;$('hp').style.width=p.hp/p.maxHP*100+'%';
  $('stance').textContent=w.name+' · '+(practice?'切磋':'第 '+num[room]+' 关')+'　'+(g.ward>t?'护劲':g.tailwind>t?'踏风':p.counterUntil>t?'可反击':'');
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
function pause(){
  if(state!=='fight')return;
  audio.pause(true);state='pause';
  modal(`<div class="over">${book().name}　／　${roomData()[0]}</div><h2>暂歇</h2><p>${roomData()[4]}</p>
   ${keysHelp()}<div class="row">${btn('home','回卷','outline')}${btn('retry','重试本关','outline')}${btn('resume','接战','primary')}</div>`);
}
function resume(){panel.innerHTML='';resetKeys();audio.pause(false);state='fight'}
function result(){
  state='result';
  const win=g.status==='won',x=progress(),paid=win&&!practice&&settle(x,room);
  if(paid)save();
  const stats=g.stats;
  const final=room===2,advance=!practice&&nextRoom(x)===3&&!x.advanced;
  sound(win?'rise':'stone');sword=SWORDS.indexOf(g.p.weapon);if(sword<0)sword=0;
  modal(`<div class="over">${book().name}　／　${roomData()[0]}　·　${practice?'切磋':'试炼'}</div>
    <h2>${win?(final&&!i?'燕回 · 败阵':final?'守关人已败':'此关已破'):'败于' + (g.lastBlow||'守关人')}</h2>
    <small>交锋 ${g.time.toFixed(1)} 秒　·　命中 ${stats.hits}　·　极闪 ${stats.perfect}　·　完美弹反 ${stats.parries}　·　受击 ${stats.hurt}</small>
    ${g.breakMethod?'<p>破旗　·　'+g.breakMethod+'</p>':''}
    <p>${win?roomData()[5]:!i&&final?breakdown(g):roomData()[4]}</p>
    ${paid?`<div class="row prize">${relic(room)}<span>${roomData()[1]} × ${roomData()[2]}</span><small>已入卷</small></div>`:
     `<small>${practice?'切磋与重游不发放材料。':win?'信物已领取。':'已获信物保留，重试从本关开始。'}</small>`}
    <div class="row">${btn('home',yanPage?'选段':'回卷','outline')}${yanPage?btn('retry','再战此段','primary'):!win?btn('retry','重试本关','primary'):advance?btn('gift','前往突破','primary'):final?btn('boss','再战首领','primary'):btn('continue','前往'+book().rooms[room+1][0],'primary')}</div>`);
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
  if(k==='retry')start();
  if(k==='ascend'&&ascend(progress())){
    save();sound('rise');
    modal(`<div class="center"><div class="over">三物合印　·　${book().level+1} 级</div><h2>${book().gift} · 已悟</h2><p>${book().bonus}</p>
    <div class="row">${btn('home','回卷','outline')}${btn('boss','携新境切磋','primary')}</div></div>`);
  }
  if(k==='reset')modal(`<h2>重置${book().name}？</h2><p>仅清除本卷的试打信物和破境记录。正式存档与另一卷保持原样。</p>
    <div class="row">${btn('home','取消','outline')}${btn('confirm','清除本卷','primary')}</div>`);
  if(k==='confirm'){data[i]=blank();save();home()}
}
document.addEventListener('click',e=>{const k=e.target.closest('button')?.dataset.action;if(k)act(k)});
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const k=e.code;
  if(k==='Space'||k==='Escape')e.preventDefault();
  if(state==='manual'&&['Escape','Space','ArrowRight','ArrowLeft','KeyB'].includes(k)){
    if(e.target.tagName==='SELECT'&&k.startsWith('Arrow'))return;
    e.preventDefault();if(!e.repeat||k.startsWith('Arrow'))manualView.key(k);return;
  }
  if(e.repeat)return;
  if(state==='movie'&&['Space','Enter','Escape'].includes(k)){e.preventDefault();skip();return}
  if(k==='Escape'){
    if(state==='fight')pause();else if(state==='pause')resume();else if(panel.innerHTML)home();
    return;
  }
  if(state!=='fight')return;
  keys.add(k);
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
addEventListener('blur',()=>{resetKeys();pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function readInput(){
  const x=keys.has('KeyD')-keys.has('KeyA'),y=keys.has('KeyS')-keys.has('KeyW'),d=Math.hypot(x,y)||1;
  const a=aimAt(g,pointer);
  const result={mx:x/d,my:y/d,aim:a,fire:held,auto:false,...edge};edge={};return result;
}
function loop(now){
  const dt=Math.min(.1,(now-last)*.001);last=now;
  if(!document.hidden){
    elapsed+=dt;
    if(state==='manual')manualView.tick(dt);
    else if(state==='movie')cinematic(dt);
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
