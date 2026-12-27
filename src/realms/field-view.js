import {threshold,realmLabel} from '../chronicle/realms.js';
import range from './art/wind-range.png';
import pass from './art/wind-pass.png';
import wind from './art/wind-stage.png';
import coal from './art/forge-coal.png';
import sluice from './art/forge-sluice.png';
import forge from './art/forge-stage.png';
import yan from './art/wind-armored.png';
import zhu from './art/forge-armored.png';
import relics from '../../docs/境界突破/双关提案/art/relics.png';
import cliffRoad from '../../docs/境界突破/双关提案/art/wind-road.png';
import furnaceRoad from '../../docs/境界突破/双关提案/art/forge-road.png';
import {entrance} from './entrance.js';
import {frame,aimAt,mountScene,panScene} from './camera.js';
import {paint} from './paint.js';
import {skillFor} from '../skills.js';
import {fmtTime,landmarkKey,distance} from '../passage.js';
import {need} from '../growth.js';
import {books,nextRoom,count} from './scrolls.js';
import {canBreak,canChallenge,secondsLeft,opened,complete} from './journey.js';

const floors=[[range,pass,wind],[coal,sluice,forge]];
export const realmImages=b=>[...floors[books.indexOf(b)],portrait(b),b.id==='wind'?cliffRoad:furnaceRoad,relics];
const order=['壹','贰','叁'];
export const portrait=b=>b.id==='wind'?yan:zhu;
export function introduction(host,b,buttons){
  return entrance(host.el,b,b.id==='wind'?cliffRoad:furnaceRoad,portrait(b),buttons,
    host.field.fx.reduced,(...args)=>host.sound.play(...args));
}
export function relic(b,i){
  return `<span class="icon token" role="img" aria-label="${b.rooms[i][1]}" style="background-position:${i*50}% ${books.indexOf(b)*100}%"></span>`;
}
export function displayRelics(node){
  // The embedded atlas is too large for a CSS custom property in Chromium.
  // Attach one direct rule to the persistent shadow root, outside #main.
  const root=node.getRootNode();
  if(root.querySelector('style[data-relics]'))return;
  const sheet=document.createElement('style');
  sheet.dataset.relics='';
  sheet.textContent=`.icon.token{background-image:url("${relics}")}`;
  root.append(sheet);
}
export function gateStatus(g,b){
  const x=g.passage.volumes[b.id];
  if(x.inherited)return '旧卷承继 · 已悟'+b.gift;
  if(x.advanced)return '已突破 · 已悟'+b.gift;
  if(complete(x))return '三关已过 · 信物齐备';
  if(g.run.level<b.level)return threshold(b.level)+'开启';
  if(x.elapsed<0)return '发现入口后开放五分钟';
  return fmtTime(secondsLeft(x))+(opened(x)?' 后闭门':' 后开门');
}
// Only committed first clears are coloured in. A win awaiting a successful
// write still belongs to the current room, even when every enemy is down.
export function realmProgress(host){
  const b=host.visit.book,x=host.pass.volumes[b.id],current=host.game.room;
  const stamps=b.rooms.map(([room,name,n],i)=>{
    const taken=count(x,b,i)>0,here=i===current;
    const label=taken?(host.options.guest?'已取得':'已入卷'):here?
      (host.scene==='unwritten'?'待保存':host.scene==='lost'?'可重试':'本关'):
      i===nextRoom(x)?'下一关':'未过关';
    return `<li class="${taken?'taken':here?'here':'later'}"${here?' aria-current="step"':''}>
      <span>${room}</span>${relic(b,i)}<span>${name} ×${n}</span><b>${label}</b></li>`;
  }).join('');
  return `<ol class="realmProgress" aria-label="三关首胜信物">${stamps}</ol>`;
}
export function returnNotice(host){
  const b=host.visit.book,x=host.pass.volumes[b.id],room=b.rooms[nextRoom(x)];
  const gate=opened(x)?'山门尚开，'+fmtTime(secondsLeft(x))+' 后闭门':'山门已闭，'+fmtTime(secondsLeft(x))+' 后再开';
  return `<p class="returnNotice">${gate}。${host.scene==='lost'?'重试不限时':'继续挑战不受闭门影响'}。<br>退回山野后，再入关从「${room[0]}」重打。${host.options.guest?'试游不存档。':''}</p>`;
}
export function realmLedger(host,main,b,btn){
  const g=host.field,p=g.passage,x=p.volumes[b.id],hero=g.run;
  const known=[...p.known.values()].filter(s=>s.kind===b.id).sort((a,c)=>distance(a,g.p)-distance(c,g.p));
  const selected=p.known.get(host.selected);
  const near=distance(p.gates[b.id],g.p)<=150;
  const target=near?p.gates[b.id]:selected?.kind===b.id?selected:known[0]||p.signs[b.id];
  const found=p.known.has(landmarkKey(target));
  const place=p.direction(g.p,target)+(found?' · '+Math.ceil(distance(g.p,target)/10)+' 步':' · 未探明');
  const ready=canBreak(g,b);
  const hint=x.advanced?b.bonus:x.seals===7&&hero.level<b.level?'信物已保留，重新升到 '+threshold(b.level)+'并积满修为即可突破。':
    x.seals===7?ready?'信物齐备，确认后消耗一次，溢出修为保留。':
    '信物齐备，尚需 '+Math.max(0,need(b.level)-hero.xp)+' 点修为。':
    hero.level<b.level?'尚未达到 '+threshold(b.level)+'。可先探明山门，修为足够时开始计时。':
    near&&nextRoom(x)===2?'首领战限服一株枫露草，服下即消耗，重试不返还。':
    near?'开放五分钟，闭门十分钟。入关后不限时，离开保留已过关卡。':
    '在山门前按 F 入关。入关后不限时，战败可重试当前关。';
  const go=ready?btn('breakRealm','突破 · '+b.realm,true):complete(x)?btn('field','返回山野',true):
    near?btn('admit',canChallenge(g,b)?'进入'+b.rooms[nextRoom(x)][0]:gateStatus(g,b),true,!canChallenge(g,b)):
    found?btn('trackRealm','追踪山门',true):btn('map','山河图辨向',true);
  host.realmTarget=target;
  main.className='shelf realmLedger';
  main.innerHTML=`<div class="meta overview"><h3>${threshold(b.level)} · ${b.realm}　／　${b.theme}</h3>
    <span class="jade">${place}　·　<span data-clock></span></span>
    <p class="realmPurpose"><b>当前行动目的</b>　${b.purpose}</p></div>
    <div class="cards">${b.rooms.map(([room,name,amount,foes,tip,story],i)=>{
      const taken=x.seals&(1<<i),current=!x.advanced&&nextRoom(x)===i;
      const state=x.advanced?'used':taken?'taken':current?'next':'';
      return `<section class="card ${state}"><div class="source">${order[i]}　${room}</div>
        <div class="roomArt" data-room="${i}">${relic(b,i)}</div>
        <div class="row"><h2>${name}</h2><span class="amount">${x.inherited?'承继':x.advanced?'已用':count(x,b,i)+' / '+amount}</span></div>
        <p>${taken?story:tip}</p><div class="meta"><span class="jade">${foes}</span><small>${x.inherited?'免补领':taken?'已过关':'首胜 × '+amount}</small></div>
        <div class="roomPurpose"><b>${x.inherited?'旧卷':'印记'}</b>　${taken?b.clues[i]:b.rooms[i][6]}</div></section>`;
    }).join('')}</div>
    <div class="row ledger"><div><h2>${b.realm} · ${b.gift}</h2><small>${threshold(b.level)}　→　${realmLabel(b.level+1)}</small></div>
    <div class="instructions"><p>${hint}</p><p class="jade">${x.advanced?'突破效果已生效':b.bonus}</p></div>
    ${btn('realmRules','开门规则')}${go}</div>`;
  for(const el of main.querySelectorAll('[data-room]'))
    el.style.backgroundImage=`url("${floors[books.indexOf(b)][Number(el.dataset.room)]}")`;
  main.querySelector('[data-clock]').textContent=gateStatus(g,b);
}

// Reuse the practice camera, artwork, rig and attack timing. The outer
// expedition owns all input, simulation steps, pauses and persistence.
export class RealmView{
  constructor(c,assets,g){
    this.c=c;this.g=g;
    c.canvas.width=1440;c.canvas.height=810;
    this.stage=c.canvas.parentElement.querySelector('.realmScene');
    mountScene(this.stage,floors[g.book][g.room],!!g.book);
    this.resize();
  }
  resize(){this.rect=this.c.canvas.getBoundingClientRect()}
  aim(mouse){
    const r=this.rect;
    return aimAt(this.g,{x:(mouse[0]-r.left)*1440/r.width,y:(mouse[1]-r.top)*810/r.height});
  }
  draw(){
    const f=frame(this.g);
    panScene(this.stage,f);paint(this.c,this.g,f);
  }
  hud(host){
    const g=this.g,p=g.p,b=g.boss,t=g.time,book=g.rule;
    const status=g.ward>t?'护劲':g.tailwind>t?'踏风':p.counterUntil>t?'可反击':'入关后不限时';
    const action=b?.plan,flag=action?.kind==='rush'&&action.sweep!=null?(action.sweep?'绷旗 · 快扫':'垂旗 · 慢刺'):'';
    const phase=g.flag?'护旗 · 引撞石、斩背扣或弹末击':g.book&&g.phase===2&&g.armored?
      '炉甲裂痕 '+g.cracks+' / 2':flag||book.phases[g.phase];
    const title=b?b.name+' · '+Math.ceil(b.hp/b.maxHp*100)+'%':'余敌 '+g.foes.filter(e=>!e.dead).length;
    const hint=g.until>t?g.focusText:b?phase:book.rooms[g.room][3];
    const cool=(name,cd)=>cd>0?cd.toFixed(1)+'s':name;
    const deck='左键 出剑　右键 '+cool('弹反',p.guardCD)+'　Shift '+cool('闪避',p.dashCD)+
      ['q','e'].map(k=>'　'+k.toUpperCase()+' '+cool(skillFor(p.weapon,k).name,p.cooldown[k])).join('')+
      '　1–'+(g.gear[5]<0?'3':'4')+' 换剑　Esc 暂停';
    const hp=Math.ceil(p.hp),key=[title,hint,status,deck,hp,p.maxHP,p.weapon.name,b?.hp].join('|');
    if(host.hudText===key)return;
    host.hudText=key;
    host.q('.objective b').textContent=title;host.q('.objective small').textContent=hint;
    if(b){
      host.q('.objective .hp').hidden=false;
      host.q('.objective .hp i').style.width=100*b.hp/b.maxHp+'%';
    }
    host.q('.player .row2').textContent=p.weapon.name+'　'+hp+' / '+Math.ceil(p.maxHP);
    host.q('.player .hp i').style.width=100*p.hp/p.maxHP+'%';
    host.q('.player small').textContent=status;host.q('.info').textContent=deck;
  }
}
