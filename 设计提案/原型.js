import {Profile,loadProfile} from '../src/profile.js';
import {Portrait} from '../src/portrait.js';
import {dressFigure} from './衣装绘制.js';
import {SWORDS} from '../src/weapons.js';
import {kit,bonus,attributes,player,count,labels,unit,amount} from './试装.js';
import map from './素材/丹枫谷.png';
import icons from '../art/travel-kit.png';
import brush from './素材/提案题字.woff2';
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{
  const v=document.createElement(tag);if(cls)v.className=cls;
  if(text!==undefined)v.textContent=text;return v;
};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const scenes=[
  ['循叶','枫叶逆风，溪声引路','循着红叶向上游走。古枫下有一枚残印，暂不解开，也可以自在游谷。','查看枫印'],
  ['解印','千年朱枫 · 石下残印','触印才会惊醒墨灵。守住树下三十秒即可，随时能离开，下次再试。','演示守印'],
  ['守树','三十秒，三拨来敌','先清溪畔小怪，再躲狐影扑袭，最后迎战一只山魈。守印时，谷外不再补怪。','查看奖励'],
  ['拾遗','枫落无声，拾得素铁剑','首次守印优先补齐未曾获得的部位。本次拾取素铁剑，可在行囊内试穿整套。','拾取并试穿']
];
let art,panel,actor,mini,view='home',step=0,weapon=0,selection=0,source='bag',tryOn=true;
let owned,equipped,picked,time=0,timer=0,anim=0,last=0,layout,lastDraw=-100;
const pickedNow=()=>source==='equipped'&&equipped[selection];
const bagQty=i=>owned[i]-Number(equipped[i]);
const visibleGear=()=>{
  const a=equipped.slice();
  if(tryOn&&source==='bag'&&bagQty(selection)>0)a[selection]=true;
  return a;
};
function notice(s){
  clearTimeout(timer);const v=$('toast');v.textContent=s;v.hidden=false;
  timer=setTimeout(()=>v.hidden=true,1850);
}
function reset(){
  equipped=[false,true,true,true,false,false];
  owned=[1,2,3,2,1,0];picked=false;weapon=0;
  selection=0;source='bag';tryOn=true;step=0;
}
function img(url){
  const v=new Image();v.src=url;return v.decode().then(()=>v);
}
function icon(i){
  const v=el('span','icon');v.style.setProperty('--px',(i%3*50)+'%');
  v.style.setProperty('--py',Math.floor(i/3)*100+'%');
  v.setAttribute('aria-hidden','true');return v;
}
function ambient(){
  for(let i=0;i<29;i++){
    const leaf=el('i');const f=x=>x-Math.floor(x);
    leaf.style.cssText='left:'+(49+f(i*.6272)*55)+'%;top:'+(f(i*.29827)*38)+'%;--time:'+(5+f(i*.466)*8)+'s;--delay:-'+f(i*.785)*10+'s;--size:'+(6+f(i*.354)*12)+';--color:'+['#a32a11','#ca3918','#d85d1b'][i%3];
    $('leaves').append(leaf);
  }
}
function story(n){
  step=(n+4)%4;
  const [_,heading,copy,action]=scenes[step];
  $('storyName').textContent=heading;
  $('storyCopy').textContent=step===3&&picked?'素铁剑已收进画卷，同一处古枫仅在首次守印后赠装。':copy;
  $('proceed').replaceChildren(el('kbd','', 'F'),document.createTextNode(step===3&&picked?'查看行囊':action));
  $('steps').replaceChildren();
  scenes.forEach(([title],i)=>{
    if(i)$('steps').append(el('i'));
    const b=el('button',i===step?'current':'',title);
    b.setAttribute('aria-pressed',String(i===step));b.onclick=()=>story(i);$('steps').append(b);
  });
  $('seal').querySelector('em').textContent=['枫印','解印','守印 · 演示',picked?'已拾取':'素铁剑'][step];
}
function takeBlade(){
  const already=picked;
  if(!picked){owned[5]++;picked=true}
  selection=5;source=equipped[5]?'equipped':'bag';tryOn=!equipped[5];step=3;
  show('bag');if(!already)notice('拾得  ·  素铁剑　已放入行囊');
}
function next(){
  if(step<3)story(step+1);else takeBlade();
}
function fullSet(){
  const remove=view!=='home'&&count(equipped)===6;
  equipped=kit.map(()=>!remove);owned=owned.map(n=>Math.max(1,n));picked=true;
  selection=5;source=remove?'bag':'equipped';tryOn=false;
  if(view==='home')time=1.5;
  show(view==='bag'?'bag':'hero');
}
function fitLabel(){
  document.querySelector('.poseButtons [data-action=look]').textContent=count(equipped)===6?'卸下全套':'试穿全套';
}
function lift(){
  if(view==='home')return;
  if(time%14.5>3.57&&time%14.5<7.45&&!reduced)return;
  time=3.57;
  // Explicit playback is available even with the system motion setting on.
  playUntil=7.76;last=0;
}
let playUntil=0;
function show(v){
  clearTimeout(timer);$('toast').hidden=true;
  view=v;panel=null;last=0;
  $('valley').hidden=v!=='home';$('sheets').hidden=v==='home';
  $('charView').hidden=v!=='hero';$('bagView').hidden=v!=='bag';
  for(const b of document.querySelectorAll('.papernav button')){
    b.classList.toggle('active',b.dataset.action===v);
    if(b.dataset.action===v)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  }
  if(v==='home'){story(step);$('valley').classList.remove('clean')}
  $('sheets').classList.toggle('inventory',v==='bag');
  if(v==='bag')bag();
  if(v==='hero')character();
  cancelAnimationFrame(anim);
  if(v!=='home')anim=requestAnimationFrame(animate);
}
function measure(c){
  const d=Math.min(devicePixelRatio||1,2);
  c.width=Math.round(c.clientWidth*d);c.height=Math.round(c.clientHeight*d);
  return {w:c.width,h:c.height,c:c.getContext('2d')};
}
function socket(i,full){
  const worn=equipped[i],b=el('button','socket'+(worn?'':' empty')+(selection===i&&!full?' chosen':''));
  const name=worn?kit[i].name:i===5?SWORDS[weapon].name:'空位';
  b.title=kit[i].label+' · '+name+'　打开行囊';b.setAttribute('aria-label',b.title);
  b.dataset.slot=i;
  if(full&&worn&&i===5)b.classList.add('steelSlot');
  if(i===5&&!worn&&full){
    b.className='socket stock';
    b.style.cssText='background:transparent;border:0;box-shadow:none;outline:none';
  }else{
    b.append(icon(i));
    if(i===5&&!worn)b.classList.add('native');
  }
  if(!full)b.append(el('span','hint',kit[i].label));
  b.onclick=()=>choose(i,worn?'equipped':'bag');return b;
}
function character(){
  fitLabel();
  const c=$('hero'),frame=measure(c);
  const demo={p:player(equipped,weapon),run:{stats:attributes(equipped),level:18},fx:{reduced}};
  panel=new Profile({game:demo,c:frame.c},art);panel.opening=null;panel.actor.paintFigure=dressFigure;panel.time=time;
  const l=panel.layout,slots=$('heroSlots');slots.replaceChildren();
  l.slots.forEach((r,i)=>{
    const b=socket(i,true);
    Object.assign(b.style,{left:100*r.x/l.w+'%',top:100*r.y/l.h+'%',width:100*r.w/l.w+'%',height:100*r.h/l.h+'%'});
    slots.append(b);
  });
  // The standard tooltip attributes every bonus to shards. Split the demo's
  // permanent and equipment values instead of showing that attribution.
  const no=attributes([false,false,false,false,false,false]);
  ['life','power','speed','crit','armor'].forEach((k,i)=>{
    const v=demo.run.stats[k];
    panel.data.stats[i].lines=['角色基础与碎片　'+no[k]+unit(k),'装备与套装　+'+(v-no[k])+unit(k)];
  });
  panel.draw();
}
function choose(i,where){
  source=where;selection=i;tryOn=where==='bag'&&!equipped[i]&&bagQty(i)>0;
  if(view!=='bag')show('bag');else bag();
}
function wear(){
  const i=selection,prev=count(equipped),remove=pickedNow();
  if(remove)equipped[i]=false;
  else if(!equipped[i]&&bagQty(i)>0)equipped[i]=true;
  else return;
  source=equipped[i]?'equipped':'bag';tryOn=false;
  const n=count(equipped),change=bonus.find(([k])=>k===Math.max(prev,n));
  bag();
  notice((remove?'卸下':'穿戴')+' · '+kit[i].name+(change?'　'+change[0]+' 件效果'+(remove?'解除':'生效'):''));
}
function swap(i){
  const was=equipped[5];equipped[5]=false;weapon=i;
  if(selection===5){source='bag';tryOn=false}
  if(view==='hero')character();else bag();
  notice('换剑  ·  '+SWORDS[i].name+(was?'　素铁剑已放回行囊':''));
}
function sockets(){
  const v=$('sockets');v.replaceChildren();
  for(let i=0;i<6;i++){
    const b=socket(i,false);
    Object.assign(b.style,{width:'12.6%',left:(i<3?3.5:83.9)+'%',top:(13+(i%3)*24.5)+'%'});
    v.append(b);
  }
}
function contents(){
  const list=kit.map((_,i)=>i).filter(i=>bagQty(i)>0),grid=$('pockets');
  $('capacity').replaceChildren(el('strong','',list.length),document.createTextNode(' / 20'));
  grid.replaceChildren();
  for(let cell=0;cell<20;cell++){
    const i=list[cell],b=el('button','cell');
    if(i===undefined){
      b.disabled=true;b.setAttribute('aria-label','空格位');
    }else{
      b.dataset.item=i;b.classList.toggle('chosen',i===selection&&source==='bag');
      b.title=kit[i].name+' × '+bagQty(i);b.setAttribute('aria-label',b.title);
      b.append(icon(i));
      if(bagQty(i)>1)b.append(el('span','qty','×'+bagQty(i)));
      if(i===5&&picked&&!equipped[5])b.append(el('span','fresh','新'));
      b.onclick=()=>choose(i,equipped[i]?'equipped':'bag');
    }
    grid.append(b);
  }
  $('bagHint').textContent='点物品试穿，点身上的装备可卸下。';
  $('pickup').disabled=picked;
  $('pickup').textContent=picked?'古枫赠礼已收下':'模拟拾取 · 古枫赠礼';
}
function details(){
  const d=$('details'),item=kit[selection],on=equipped[selection],missing=!owned[selection];
  d.replaceChildren();
  const title=el('div','itemHead'),words=el('div');
  const rank=el('div','rank');
  rank.append(el('b','','普通'),el('span','',item.label+' · '+(missing?'未获得':on?'已穿戴':'可穿戴')));
  words.append(el('h2','',item.name),rank);title.append(icon(selection),words);
  const attr=el('div','attribute');
  attr.append(el('span','',labels[item.stat]),el('strong','',amount(item.stat,item.value)));
  d.append(title,el('p','flavor',item.flavor),attr);
  const n=count(equipped),after=equipped.slice();after[selection]=!on&&!missing;
  const m=count(after);
  const set=el('div','setTitle','行旅 · 六件');
  set.append(el('span','',n+' / 6 件'));d.append(set);
  const perks=el('div','tiers');
  for(const [k,stat,v] of bonus){
    const enabled=k<=n,changing=!missing&&k===Math.max(m,n);
    const row=el('div','pair'+(enabled?' active':'')+(changing&&!enabled?' next':''));
    row.dataset.tier=k;
    row.append(el('em','',k+' 件　'+labels[stat]+' '+amount(stat,v)),
      el('b','',enabled?'已生效':changing?'穿上生效':'未激活'));
    perks.append(row);
  }
  d.append(perks);
  const change=el('div','delta'),from=attributes(equipped),to=attributes(after);
  if(missing)change.textContent='可从野外墨灵或古枫赠礼中获得。';
  else {
    change.append(el('span','',on?'卸下后':'穿上后'));
    for(const k of Object.keys(labels))if(to[k]!==from[k]){
      const tag=el('strong',to[k]<from[k]?'minus':'',labels[k].replace('上限','').replace('物理攻击','物攻').replace('攻击速度','攻速').replace('防御力','防御')+' '+from[k]+unit(k)+' → '+to[k]+unit(k));
      change.append(tag);
    }
  }
  d.append(change);
  const actions=el('div','do'),action=el('button','mainbtn',missing?'模拟拾取':on?'卸 下':'穿 戴');
  action.id='wear';action.onclick=missing?takeBlade:wear;
  const minor=el('button','minor',on||missing?'查看侠客':tryOn?'看原样':'试穿外观');
  minor.id='compare';minor.onclick=()=>{
    if(on||missing)show('hero');else{tryOn=!tryOn;bag()}
  };
  actions.append(minor,action);d.append(actions);
}
function bag(){
  fitLabel();sockets();contents();details();
  const preview=visibleGear();
  mini=player(preview,weapon);
  $('blade').textContent=mini.weapon.name;
  const n=count(equipped);
  $('tryState').textContent=tryOn?'试穿中 · '+kit[selection].name+'　尚未生效':'行旅 '+n+' / 6　·　'+(n<3?'尚未成套':(n-2)+' 档已生效');
  layout=measure($('actor'));
  const {w,h}=layout;
  layout.s=Math.min(w/859,h/815);
  actor=new Portrait(layout.s,dressFigure);
  drawActor();
}
function drawActor(){
  const {c,w,h,s}=layout;
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);c.save();
  c.translate(w/2-836*s,(h-815*s)/2);c.scale(s,s);
  c.drawImage(art.base,0,0);
  actor.draw(c,mini,time,.65,reduced&&time>=playUntil,true);c.restore();
}
function animate(now){
  if(view==='home')return;
  if(!last)last=now;
  if(now-lastDraw>=1000/60-1&&!document.hidden&&!$('rules').open){
    time+=Math.min(.08,(now-last)/1000);last=lastDraw=now;
    if(view==='bag')drawActor();else {panel.g.fx.reduced=reduced&&time>=playUntil;panel.time=time;panel.draw()}
  }
  anim=requestAnimationFrame(animate);
}
function artMode(){
  const off=$('valley').classList.toggle('clean');
  $('artMode').querySelector('span').textContent=off?'返回':'赏景';
}
function bind(){
  document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{
    const v=b.dataset.action;
    if(v==='look')fullSet();
    else if(v==='lift')lift();
    else if(v==='rules')$('rules').showModal();
    else if(v==='close')$('rules').close();
    else if(v==='reset'){reset();show('bag');notice('试穿已重置')}
    else show(v);
  });
  $('seal').onclick=$('proceed').onclick=next;$('artMode').onclick=artMode;
  $('pickup').onclick=takeBlade;
  $('hero').onpointermove=e=>{if(panel)panel.pointer(e.clientX,e.clientY)};
  $('hero').onpointerleave=()=>{if(panel)panel.hot=-1};
  $('hero').onclick=e=>{if(panel?.at(e.clientX,e.clientY)===11)show('home')};
  $('rules').onclick=e=>{
    if(e.target!==$('rules'))return;
    const b=e.target.getBoundingClientRect();
    if(e.clientX<b.x||e.clientX>b.right||e.clientY<b.y||e.clientY>b.bottom)$('rules').close();
  };
  window.addEventListener('resize',()=>{
    if(view==='bag')bag();if(view==='hero')character();
  });
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||$('rules').open)return;
    const k=e.code;
    if(k==='Tab')e.preventDefault();
    if(e.repeat)return;
    if(k==='Tab'){show(view==='home'?'hero':'home');return}
    if(k==='Escape'){
      if(view==='home'&&$('valley').classList.contains('clean'))artMode();
      else if(view!=='home')show('home');
      return;
    }
    if(view==='home'){
      if(k==='KeyH')artMode();
      if($('valley').classList.contains('clean'))return;
      if(k==='KeyF')next();
      if(k==='ArrowRight')story(step+1);
      if(k==='ArrowLeft')story(step-1);
      if(k==='KeyB')show('bag');
      return;
    }
    if(k==='KeyR')lift();
    if(k==='KeyQ'||k==='KeyB')show(view==='bag'?'hero':'bag');
    if(/^Digit[123]$/.test(k))swap(+k[5]-1);
    if(view==='bag'){
      if(k==='KeyE')$('wear').click();
      if(k==='ArrowLeft'||k==='ArrowRight'){
        const i=(selection+(k==='ArrowLeft'?5:1))%6;
        choose(i,equipped[i]?'equipped':'bag');
      }
    }
  });
}
async function start(){
  const font=new FontFace('Scroll Brush','url('+brush+')');document.fonts.add(font);
  [art]=await Promise.all([loadProfile(),img(icons),font.load(),img(map)]);
  const s=document.documentElement.style;
  // Multi-megabyte image URLs exceed Chromium's custom-property limit.
  // Insert them as ordinary image declarations, never as CSS variables.
  const images=el('style');
  images.textContent='.landscape{background-image:url("'+map+'")}.icon{background-image:url("'+icons+'")}';
  document.head.append(images);
  const fiber=el('canvas');fiber.width=302;fiber.height=330;
  fiber.getContext('2d').drawImage(art.base,1350,12,302,330,0,0,302,330);
  s.setProperty('--fiber','url('+fiber.toDataURL()+')');
  reset();ambient();bind();
  const entry=location.hash.slice(1);
  if(entry==='look')fullSet();else show(['bag','hero'].includes(entry)?entry:'home');
  $('book').classList.add('ready');
}
start().catch(e=>{document.body.textContent='预览加载失败，请重新打开完整的离线页面。';throw e});
