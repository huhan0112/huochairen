// A single room for field, gate and reward. A selection changes only the
// comparison. The field receives one atomic loadout on confirmation.
import {dressParts,partFor} from '../attire.js';
import {inventory,bagPage} from '../inventory.js';
import {weaponIcon} from './armory-icons.js';
import {SWORDS} from '../weapons.js';
import {Portrait} from '../portrait.js';
import {dressFigure} from '../travel-portrait.js';
import paper from '../../art/moon-paper.png';
import {fmt} from '../growth.js';
import {player,bonus,amount,labels,unit} from '../equipment.js';
import {example} from './trial.js';
import {slots,qualities as ranks,trials,empty,dressed,filled} from './loot.js';
import {root} from './root.js';

const $=id=>root.getElementById(id);
const fields=[['life','生命'],['power','物攻'],['speed','攻速'],['crit','暴击'],['armor','防御']];
const disabled=when=>when?' disabled':'';
const selected=when=>` aria-pressed="${when}"`;
const flag=(before,after)=>after>before?'gain':after<before?'loss':'';
const backdrop=new Image();backdrop.src=paper;

class Model {
  constructor(canvas,reduced){
    this.canvas=canvas;this.c=canvas.getContext('2d',{willReadFrequently:true});
    this.reduced=reduced??matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.time=0;this.frame=0;
    this.observer=new ResizeObserver(()=>this.size());this.observer.observe(canvas);
    canvas.oncontextlost=()=>this.stop();
    canvas.oncontextrestored=()=>this.size();
    this.onVisibility=()=>document.hidden?this.stop():this.run();
    document.addEventListener('visibilitychange',this.onVisibility);
    backdrop.decode().then(()=>this.paint(),()=>{});
    this.size();
  }
  size(){
    const el=this.canvas;if(!el?.isConnected||!el.clientWidth||!el.clientHeight)return;
    const dpr=Math.min(2,Math.max(1.55,devicePixelRatio||1),1500/Math.max(el.clientWidth,el.clientHeight));
    el.width=Math.round(el.clientWidth*dpr);el.height=Math.round(el.clientHeight*dpr);
    this.scale=Math.min(el.width/780,el.height/721);
    // Glaze only the paper behind the actor. Fade the wash before the waterline
    // so the scarf, sword edge, ink mountains and reflection keep their contrast.
    this.wash=this.c.createLinearGradient(0,455,0,634);
    this.wash.addColorStop(0,'#faf1df91');this.wash.addColorStop(1,'#faf1df00');
    this.actor=new Portrait(this.scale,dressFigure);this.paint();this.run();
  }
  wear(gear,sword,starter){
    const key=gear.join('/')+'|'+sword+'|'+starter;
    if(this.current===key)return;
    this.current=key;
    this.hero=player(gear.map((q,i)=>q>=0||starter&&i<5),sword);
    dressParts(this.hero,gear);
    this.canvas.setAttribute('aria-label','侠客 · '+this.hero.weapon.name+' · '+
      (starter?'行旅便装':slots.filter((_,i)=>i!==5&&gear[i]>=0).map(x=>x.name).join('、')||'未穿戴防具'));
    this.paint();this.run();
  }
  paint(){
    if(!this.hero||!this.actor||!this.canvas?.isConnected||this.c.isContextLost?.())return;
    const {c,canvas:{width:w,height:h},scale:s}=this;
    c.resetTransform();c.clearRect(0,0,w,h);c.save();
    c.translate(w/2-836*s,(h-721*s)/2-47*s);c.scale(s,s);
    if(backdrop.naturalWidth){
      c.drawImage(backdrop,0,0);c.fillStyle=this.wash;c.fillRect(0,0,backdrop.naturalWidth,634);
    }
    this.actor.draw(c,this.hero,this.time,.72,this.reduced,true);
    c.restore();
  }
  run(){
    if(this.frame||document.hidden||!this.canvas?.isConnected||this.c.isContextLost?.()||this.reduced)return;
    this.frame=requestAnimationFrame(now=>{
      this.frame=0;
      if(!this.last||now-this.last>=1000/36-1){
        this.time+=this.last?Math.min(.08,(now-this.last)/1000):0;
        this.last=now;this.paint();
      }
      this.run();
    });
  }
  stop(){cancelAnimationFrame(this.frame);this.frame=this.last=0}
  close(){
    this.stop();this.observer.disconnect();document.removeEventListener('visibilitychange',this.onVisibility);
    this.canvas.oncontextlost=this.canvas.oncontextrestored=null;
    this.canvas=this.actor=this.c=this.wash=null;
  }
}


const stacked=matchMedia('(max-aspect-ratio:11/10), (max-width:675px) and (min-height:500px)');
const PAGE=20,COLS=5, filters={all:'全部',gear:'防具饰物',weapon:'武器',item:'道具'};
const orders={slot:'部位',rank:'品质',count:'数量'};
const classOf=w=>w.dual?'双刀':w.twoHanded?'重剑':'直剑';
const escape=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const slotLabel=i=>i===5?'武器':slots[i].label;
const summary=e=>e.kind==='weapon'?classOf(SWORDS[e.s]):e.kind==='item'?'道具':slotLabel(e.i);
const rankName=e=>e.q<0?'随身':ranks[e.q].name;
const num=n=>n>9999?(n/10000).toFixed(n>=1000000?0:1)+'万':n;
const pageKey=(obj,k,d)=>{const a=Object.keys(obj);return a[(a.indexOf(k)+d+a.length)%a.length]};
const icons=['M12 20C8 17 2 13 2 8.5A5.2 5.2 0 0 1 12 6a5.2 5.2 0 0 1 10 2.5C22 13 16 17 12 20ZM3 11h5l2-3 3 6 2-3h6',
  'M3 3l5 2 12 13-2 2L5 8ZM16 21l5-5M21 3l-5 2-4 5m-2 3-6 6m-1-3 5 5',
  'M3 10h13c5 0 4-7 0-6-1 0-2 1-2 2 M1 14h17c5 0 4 7 0 6-1 0-2-1-2-2M5 18h6M6 6h4',
  'M12 1l2 8 6-5-4 7 7 1-7 2 4 6-6-4-2 7-2-7-6 4 4-6-7-2 7-1-4-7 6 5Z',
  'M12 2l9 3v6c0 5-5 9-9 11-4-2-9-6-9-11V5ZM12 5v13'];
const glyph=i=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[i]}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
export class FittingRoom {
  constructor(state,refresh,notify,icon){
    this.state=state;this.refresh=refresh;this.notify=notify;this.icon=icon;
  }
  get opened(){return !!this.model}
  get weapon(){return this.state.travel?.sword??this.state.sword??0}
  open(folio,reward){
    const {travel,d}=this.state;
    this.base=travel?.base??example(d).stats;
    this.filter='all';this.slot=-1;this.page=0;this.order='slot';this.focusItem=null;
    folio.innerHTML=`<div class="room" id="room">
      <section class="mirror" aria-label="当前穿戴">
        <div class="portrait"><canvas id="figure" role="img"></canvas>
          <div id="sockets"></div><span id="modelTag"></span></div>
        <div id="statsGrid" class="statsGrid" aria-live="polite"></div>
      </section>
      <section class="wardrobe" aria-label="随身物品">
        <div class="pocketTop"><h3>随身物品</h3><span id="bagTotal"></span></div>
        <div class="pocketBar"><nav id="filters" aria-label="物品分类"></nav><button data-sort id="sort" aria-label="更换排序"></button></div>
        <div id="pockets" class="bagGrid" role="group" aria-label="背包格"></div>
        <div class="pagination" id="pagination"></div>
        <div class="bulk"><button data-best title="穿上每个部位已获得的最高品质装备">一键穿戴</button><i></i><button data-clear>全部卸下</button></div>
      </section>
      <section class="fitting" id="fitting" aria-label="物品详情" aria-live="polite"></section>
      </div><footer class="roomFoot"><div class="keys"><span><kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> 选物品</span><span><kbd>Q</kbd> <kbd>E</kbd> 分类</span><span><kbd>Enter</kbd> 穿脱</span><span><kbd>Tab</kbd> 返回</span></div><span id="roomNote"></span></footer>`;
    this.model=new Model($('figure'),travel?.reduced);
    // A selection made on a wide screen must not hide the grid on rotation.
    this.reflow=()=>{if(this.model)this.render(false,false)};
    if(stacked.addEventListener)stacked.addEventListener('change',this.reflow);
    else stacked.addListener(this.reflow);
    this.collect();
    const first=reward?this.all.find(e=>e.i===reward.i&&e.q===reward.q):this.all.find(e=>e.i===5&&e.worn);
    this.locate(first);this.render(!!reward);
    if(!matchMedia('(pointer:coarse)').matches&&!stacked.matches)this.focusEntry();
  }
  close(){
    if(!this.model)return;
    if(stacked.removeEventListener)stacked.removeEventListener('change',this.reflow);
    else stacked.removeListener(this.reflow);
    this.model.close();this.model=this.base=this.all=this.showing=null;$('folio').replaceChildren();
  }
  collect(){
    const {book,gear}=this.state;
    this.all=inventory({book,gear,sword:this.weapon,items:book.items});
  }
  entries(){return bagPage(this.all,{page:this.page,size:PAGE,slot:this.slot,filter:this.filter,order:this.order})}
  locate(entry){
    this.page=0;
    const list=bagPage(this.all,{slot:this.slot,filter:this.filter,order:this.order,size:Math.max(1,this.all.length)}).items;
    const index=list.findIndex(e=>e.id===entry?.id);
    this.focusItem=(list[Math.max(0,index)]??null)?.id;this.page=Math.floor(Math.max(0,index)/PAGE);
  }
  focusEntry(){
    const b=$('pockets').querySelector('[aria-pressed=true]')||$('filters').querySelector('[aria-pressed=true]');
    b?.focus({preventScroll:true});
  }
  artwork(e){
    if(e.kind==='weapon')return weaponIcon(e.s);
    if(e.kind==='item')return '<span class="medal other" aria-hidden="true">物</span>';
    return this.icon(e.i,e.q,partFor(e.q));
  }
  key(k){
    if(k==='KeyQ'||k==='KeyE'){this.changeFilter(pageKey(filters,this.filter,k==='KeyQ'?-1:1));this.focusEntry();return true}
    if(k==='PageUp'||k==='PageDown'){this.changePage(k==='PageUp'?-1:1);this.focusEntry();return true}
    const dir={ArrowLeft:-1,ArrowRight:1,ArrowUp:-COLS,ArrowDown:COLS}[k];
    if(dir!==undefined){
      const pos=this.showing.findIndex(e=>e.id===this.focusItem);
      if(pos<0)return true;
      let at=pos+dir;
      if(at>=this.showing.length&&this.page+1<this.pages){const col=at%COLS;this.page++;this.focusItem=this.entries().items[col]?.id}
      else if(at<0&&this.page>0){this.page--;this.focusItem=this.entries().items[PAGE+at]?.id}
      else this.focusItem=this.showing[Math.max(0,Math.min(this.showing.length-1,at))].id;
      this.render(false,true);this.focusEntry();return true;
    }
    if(k==='Enter'&&(!root.activeElement?.closest?.('button')||root.activeElement?.hasAttribute('data-entry'))){
      this.apply();this.focusEntry();return true;
    }
    return false;
  }
  changeFilter(filter){
    this.filter=filter;this.slot=-1;this.page=0;this.focusItem=null;this.render();
  }
  changePage(delta){
    const p=Math.min(this.pages-1,Math.max(0,this.page+delta));
    if(this.page!==p){this.page=p;this.focusItem=null;this.render()}
  }
  apply(){
    const e=this.showing.find(x=>x.id===this.focusItem);
    if(!e||e.kind==='item'||e.kind==='weapon'&&e.worn)return;
    const gear=this.state.gear.slice();
    if(e.kind==='weapon'){
      this.state.sword=e.s;
      if(this.state.travel)this.state.travel.sword=e.s;
      gear[5]=-1;
    }else{
      if(!this.state.book.piles[e.i]?.[e.q])return;
      gear[e.i]=e.worn?-1:e.q;
    }
    this.commit(gear,(e.worn?'已卸下':'已装备')+' · '+e.name);
  }
  commit(gear,msg){
    this.state.gear=gear;this.refresh();this.collect();this.render();this.notify(msg);
  }
  command(btn){
    const k=btn.dataset,byKey=btn.matches(':focus-visible');
    if('slot'in k){
      const slot=+k.slot;
      if(this.slot===slot){this.changeFilter('all');return}
      this.slot=slot;this.filter='all';
      this.locate(this.all.find(e=>e.i===slot&&e.worn));
      this.render(this.entries().total>0,false);
    }else if('entry'in k){this.focusItem=k.entry;this.render(true)}
    else if('list'in k){this.render(false)}
    else if('resetSlot'in k)this.changeFilter('all');
    else if('filter'in k)this.changeFilter(k.filter);
    else if('sort'in k){this.order=pageKey(orders,this.order,1);this.locate(this.all.find(e=>e.id===this.focusItem));this.render()}
    else if('page'in k)this.changePage(+k.page);
    else if('apply'in k)this.apply();
    else if('best'in k)this.commit(this.state.book.best.slice(),'已穿戴各部位最高品质装备');
    else if('clear'in k)this.commit(empty(),'已卸下行装');
    if(byKey&&!stacked.matches)this.focusEntry();
  }
  render(showDetail=false,preview=showDetail){
    const {book,gear,travel}=this.state;
    const result=this.entries();
    this.page=result.page;this.pages=result.pages;this.showing=result.items;
    const e=result.items.find(row=>row.id===this.focusItem)??result.items[0];
    this.focusItem=e?.id;
    const next=gear.slice(),check=preview&&e&&!e.worn&&e.kind!=='item';
    if(check)next[e.i]=e.q;
    const blade=check&&e.kind==='weapon'?e.s:this.weapon;
    const starter=travel?.kit.fitted===false&&!next.some(x=>x>=0);
    this.model.wear(next,blade,starter);
    const hero=this.model.hero;
    const sword=hero.weapon;
    const room=$('room');room.classList.toggle('detail',showDetail&&stacked.matches);
    $('modelTag').innerHTML=`<b>${sword.name}</b><small>${classOf(sword)}${check?' · 预览':''}</small>`;
    const active=e?.i??this.slot;
    $('sockets').innerHTML=slots.map((slot,i)=>{
      const worn=this.all.find(row=>row.i===i&&row.worn),on=i===active;
      const label=slotLabel(i),title=label+' · '+(worn?worn.name:'未穿戴');
      return `<button id="slot-${i}" data-slot="${i}" title="${title}" aria-label="${title}"${selected(on)} class="socket ${worn?'occupied':'vacant'}">
        ${worn?this.artwork(worn):this.icon(i,-1)}<small>${label}</small></button>`;
    }).join('');
    const now=dressed(this.base,gear),after=dressed(this.base,next);
    $('statsGrid').innerHTML=fields.map(([name,title],i)=>{
      const val=now[name],to=after[name],hp=travel?.hp??now.life;
      const shown=i===0?fmt(Math.min(to,hp))+' / '+fmt(to):fmt(to)+unit(name);
      const hint=i===0?'生命 / 生命上限':i===2?'角色攻速，招式另乘武器速度':i===3?'溢出暴击率 '+fmt(after.overflow)+'% · 转化物攻 +'+fmt(after.overflow*11.5/3):i===4?'减伤 '+fmt(100*to/(100+to))+'%':title;
      return `<div class="${flag(val,to)}" title="${hint}"><div>${glyph(i)}${title}</div><b>${shown}${to!==val?to>val?'↑':'↓':''}</b></div>`;
    }).join('');
    $('bagTotal').textContent=result.total+' 格  /  '+result.count+' 件';
    $('filters').innerHTML=Object.entries(filters).map(([id,label])=>`<button data-filter="${id}"${selected(this.slot<0&&this.filter===id)}>${label}</button>`).join('');
    $('sort').innerHTML=`<span aria-hidden="true">⇅</span> ${orders[this.order]}`;
    $('pockets').innerHTML=Array.from({length:PAGE},(_,i)=>{
      const row=result.items[i];if(!row)return '<span class="vacancy" aria-hidden="true"><i></i></span>';
      const label=escape(row.name)+' · '+rankName(row)+' · '+row.count+' 件'+(row.worn?' · 已装备':'');
      return `<button data-entry="${row.id}" data-gear="${row.q}" title="${label}" aria-label="${label}"${selected(row===e)}>
         ${this.artwork(row)}${row.worn?'<em class="worn">装</em>':''}${row.count>1?'<b class="stack">×'+num(row.count)+'</b>':''}</button>`;
    }).join('')+(!result.total?`<div class="noItems">${this.slot>=0?'尚未获得'+slotLabel(this.slot):'尚无'+filters[this.filter]}</div>`:'');
    $('pagination').innerHTML=`<div>${this.slot<0?'每页 20 格':'<button class="unfilter" data-reset-slot>'+slotLabel(this.slot)+' ×</button>'}</div>
      <div><button data-page="-1" aria-label="上一页"${disabled(!this.page)}>‹</button>${this.page+1} / ${this.pages}<button data-page="1" aria-label="下一页"${disabled(this.page+1>=this.pages)}>›</button></div>`;
    room.querySelector('[data-best]').disabled=gear.every((v,i)=>v===book.best[i]);
    room.querySelector('[data-clear]').disabled=!filled(gear);
    $('roomNote').textContent=travel?.guest?'临时游历 · 不写入画卷':travel?'守印 '+book.total+' 次　·　山野拾得 '+book.fieldDrops+' 件':'独立守印 · 本次有效';
    this.detail(e,now);
  }

  detail(e,before){
    const {gear}=this.state,area=$('fitting');
    const back='<button data-list>‹ '+(this.slot<0?'返回背包':'同部位装备')+'</button>';
    if(!e||e.kind==='item'){
      area.innerHTML=back+`<div class="emptyInfo"><h3>${e?escape(e.name):this.slot>=0?slotLabel(this.slot):filters[this.filter]}</h3>
        <p>${e?escape(e.description||'随身携带')+' · 共 '+e.count+' 件':this.slot>=0?'山野交锋或丹枫谷守印后，可在这里查看获得的装备。':'获得的物品会自动收入行囊。'}</p>
        <button data-filter="all">查看全部</button></div>`;return;
    }
    const {q,i,worn}=e,isWeapon=e.kind==='weapon',gearItem=slots[i],rank=ranks[q];
    const weapon=isWeapon?SWORDS[e.s]:null;
    const compared=gear.slice();compared[i]=worn&&!isWeapon?-1:q;
    const target=dressed(this.base,compared),count=filled(gear),after=filled(compared);
    const action=worn?isWeapon?'使用中':'卸下':isWeapon?'换用':gear[i]>=0?'替换':'穿戴';
    const itemTitle=`<div class="itemLead">${this.artwork(e)}<div><h3>${e.name}</h3>
      <div class="identity"><span style="color:${rank?.ink||'#365f53'}">${rankName(e)}</span> ${summary(e)} · ${worn?'已装备':'持有 '+e.count+' 件'}</div></div></div>`;
    const notes=['顺势截流，进退从容。','双手持长柄，蓄势重劈。','左右双刀交替，近身连斩。'];
    const weaponStats=w=>`<div class="bladeData">
      <div><span>攻击倍率</span><b>× ${fmt(w.power)}</b></div>
      <div><span>出招速度</span><b>× ${fmt(w.speed)}</b></div>
      <div><span>刃长</span><b>${w.length}${w.dual?' × 2':''}</b></div></div>`;
    const row=isWeapon?weaponStats(weapon):`<div class="pieceBonus"><span>${labels[gearItem.stat]}</span><b>${amount(gearItem.stat,gearItem.values[q])}</b></div>`;
    const sets=`<div class="setInfo"><div><h4>行旅 · 六件</h4><span>${count} / 6</span></div>${bonus.map(([n,k,v])=>{
      const on=count>=n,then=after>=n;
      return `<div class="setLine ${on===then?on?'on':'':then?'gain':'loss'}"><i>${on?'◆':'◇'}</i><span>${n} 件</span><span>${labels[k]} ${amount(k,v)}</span><em>${on===then?on?'生效':'未齐':then?'将激活':'卸下失效'}</em></div>`
    }).join('')}</div>`;
    const diffs=fields.filter(([key])=>before[key]!==target[key]).map(([key,title])=>
      `<span class="${flag(before[key],target[key])}">${title} ${fmt(before[key])}${unit(key)} → ${fmt(target[key])}${unit(key)}</span>`);
    if(i===5&&(!worn||!isWeapon)){
      const current=gear[5]>=0?'素铁剑':SWORDS[this.weapon].name;
      const future=worn?SWORDS[this.weapon].name:e.name;
      if(current!==future)diffs.unshift('<span>'+current+' → '+future+'</span>');
    }
    const tip=worn&&isWeapon?'可在战斗中按 1–3 快速切换':diffs.length?(worn?'卸下后　':'')+diffs.join(' '):'同属性装备';
    const body=isWeapon?`<div class="weaponNote"><h4>${['单手直剑','双手重剑','双持弯刀'][e.s]}</h4><p>${['单手运剑，横斩、上挑与突刺衔接流畅。','长刃横扫，落星从高处劈下。出招较慢，留好收势的距离。','双飞先左后右，两刀各有一次命中机会。断水用左刀回切。'][e.s]}</p></div>`:sets;
    area.innerHTML=back+itemTitle+`<p class="flavor">${isWeapon?notes[e.s]:gearItem.flavor}</p>`+row+body+
      `<div class="decision"><div class="delta">${tip}</div><div class="fitActions"><span>${isWeapon?'快捷键　'+(e.s+1):worn?'卸下后保留在行囊':'穿戴前可查看变化'}</span>
       <button id="apply" class="red" data-apply${disabled(isWeapon&&worn)}>${action}</button></div></div>`;
  }
}
