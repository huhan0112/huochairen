// A single room for field, gate and reward. A selection changes only the
// comparison. The field receives one atomic loadout on confirmation.
import {gearIcon,materialIcon} from '../catalogue-icons.js';
import {piece,SERIES,SCHOOL,LOOKS} from '../catalogue.js';
import {dressAppearance,appearance} from '../glamour.js';
import {Atelier} from './atelier.js';
import {inventory,bagPage} from '../inventory.js';
import {weaponIcon} from './armory-icons.js';
import {SWORDS} from '../weapons.js';
import {Portrait} from '../portrait.js';
import {dressFigure} from '../travel-portrait.js';
import paper from '../../art/moon-paper.png';
import {fmt} from '../growth.js';
import {player,bonus,amount,labels,unit} from '../equipment.js';
import {example} from './trial.js';
import {slots,qualities as ranks,empty,dressed,filled,plainSeries,schoolOf,owned,bestOutfit,HERB,FIND_SECONDS} from './loot.js';
import {root} from './root.js';
import {showReturnDemo} from '../return-demo.js';

const $=id=>root.getElementById(id);
const fields=[['life','生命'],['power','物攻'],['speed','攻速'],['crit','暴击'],['armor','防御']];
const disabled=when=>when?' disabled':'';
const selected=when=>` aria-pressed="${when}"`;
const flag=(before,after)=>after>before?'gain':after<before?'loss':'';
const comparison=(a,b,format=fmt)=>a===b?format(b):
  `${format(a)} → <strong class="${flag(a,b)}">${format(b)} ${b>a?'↑':'↓'}</strong>`;
const freshSeal='<em class="fresh">新</em>';
const backdrop=new Image();backdrop.src=paper;

class Model {
  constructor(canvas,reduced){
    this.canvas=canvas;this.c=canvas.getContext('2d',{willReadFrequently:true});
    this.motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
    this.reduced=this.motionQuery.matches;
    this.weak=!!reduced;
    this.onMotion=()=>{
      this.stop();this.reduced=this.motionQuery.matches;this.gesture=null;
      this.paint();this.run();
    };
    this.motionQuery.addEventListener('change',this.onMotion);
    canvas.onclick=()=>this.perform();
    this.time=0;this.frame=0;
    this.observer=new ResizeObserver(()=>this.size());this.observer.observe(canvas);
    canvas.oncontextlost=()=>this.stop();
    canvas.oncontextrestored=()=>this.size();
    this.onVisibility=()=>document.hidden?this.stop():this.run();
    document.addEventListener('visibilitychange',this.onVisibility);
    backdrop.decode().then(()=>{if(this.canvas){this.paper=null;this.paint()}},()=>{});
    this.size();
  }
  size(){
    const el=this.canvas;if(!el?.isConnected||!el.clientWidth||!el.clientHeight)return;
    const dpr=Math.min(2,Math.max(1.55,devicePixelRatio||1),1500/Math.max(el.clientWidth,el.clientHeight));
    el.width=Math.round(el.clientWidth*dpr);el.height=Math.round(el.clientHeight*dpr);
    this.scale=Math.min(el.width/780,el.height/721);
    this.paper=null;
    const motion=this.actor?.motion;
    this.actor=new Portrait(this.scale,dressFigure);
    if(motion)this.actor.motion=motion;
    this.paint();this.run();
  }
  perform(){
    if(!this.reduced&&this.actor&&this.hero)this.actor.perform(this.time);
  }
  wear(gear,sword,series,ids){
    const key=gear.join('/')+'|'+series.join('/')+'|'+sword+'|'+(ids?.join('/')??'');
    if(this.current===key)return;
    this.current=key;
    const {visible,styles}=appearance(gear,series,ids);
    this.hero=player(visible.map((q,i)=>i===5?gear[i]>=0:q>=0),sword);
    dressAppearance(this.hero,gear,series,ids);
    this.hero.school=schoolOf(gear,series);
    if(gear[5]>=0)this.hero.weapon={...this.hero.weapon,name:piece(series[5],gear[5],5).name};
    this.canvas.setAttribute('aria-label','侠客 · '+this.hero.weapon.name+' · '+
      (visible.slice(0,5).map((q,i)=>q<0?'':piece(styles[i],q,i).name).filter(Boolean).join('、')||'未穿戴防具'));
    this.paint();this.run();
  }
  paint(){
    if(!this.hero||!this.actor||!this.canvas?.isConnected||this.c.isContextLost?.())return;
    const {c,canvas:{width:w,height:h},scale:s}=this;
    const x=w/2-836*s,y=(h-721*s)/2-47*s;
    // Only the figure and its reflection move. Scale the paper and fade its
    // upper wash once per backing-store size, including after context loss.
    if(!this.paper&&backdrop.naturalWidth){
      const sheet=this.paper=document.createElement('canvas');
      sheet.width=w;sheet.height=h;
      const b=sheet.getContext('2d',{willReadFrequently:true});
      b.setTransform(s,0,0,s,x,y);b.imageSmoothingQuality='high';
      b.drawImage(backdrop,0,0);
      const wash=b.createLinearGradient(0,455,0,634);
      wash.addColorStop(0,'#faf1df91');wash.addColorStop(1,'#faf1df00');
      b.fillStyle=wash;b.fillRect(0,0,backdrop.naturalWidth,634);
    }
    c.resetTransform();c.clearRect(0,0,w,h);
    if(this.paper)c.drawImage(this.paper,0,0);
    c.save();c.setTransform(s,0,0,s,x,y);
    this.actor.draw(c,this.hero,this.time,.72,this.reduced,true,this.weak);
    const button=$('perform');
    const name=this.actor.performanceName(this.hero);
    if(button&&this.gesture!==name){
      this.gesture=name;button.hidden=this.reduced;
      button.innerHTML='<i aria-hidden="true">▷</i> '+name;
      button.title='演示待机动作 · '+name+'（空格）';
      this.canvas.title=this.reduced?'已跟随系统减弱动态效果':button.title;
    }
    c.restore();
  }
  run(){
    if(this.suspended||this.frame||document.hidden||!this.canvas?.isConnected||this.c.isContextLost?.()||this.reduced)return;
    this.frame=requestAnimationFrame(now=>{
      this.frame=0;
      // Keep the next deadline on its original clock, so a 90/144 Hz
      // display doesn't round the 60 Hz target down to every other frame.
      const step=1000/60;
      if(this.next==null||now+.75>=this.next){
        this.time+=this.last==null?0:Math.min(.05,(now-this.last)/1000);
        this.next=(this.next==null||now-this.next>=step?now:this.next)+step;
        this.last=now;this.paint();
      }
      this.run();
    });
  }
  stop(){cancelAnimationFrame(this.frame);this.frame=0;this.last=this.next=null}
  close(){
    this.stop();this.observer.disconnect();document.removeEventListener('visibilitychange',this.onVisibility);
    this.motionQuery.removeEventListener('change',this.onMotion);
    this.canvas.onclick=this.canvas.oncontextlost=this.canvas.oncontextrestored=null;
    this.canvas=this.actor=this.c=this.paper=null;
  }
}


const stacked=matchMedia('(max-aspect-ratio:11/10), (max-width:675px) and (min-height:500px)');
const PAGE=20,COLS=5, filters={all:'全部',gear:'防具饰物',weapon:'武器',item:'道具'};
const orders={slot:'部位',rank:'品质',count:'数量'};
const classOf=w=>w.dual?'双刀':w.twoHanded?'重剑':'直剑';
const escape=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const socketNames=['头饰','衣袍','护腕','战靴','佩饰','武器'];
const slotLabel=i=>socketNames[i];
const summary=e=>e.kind==='weapon'?classOf(SWORDS[e.s]):e.kind==='item'?'道具':slotLabel(e.i);
const rankName=e=>e.kind==='item'?'草药':e.q<0?'随身':ranks[e.q].name;
const num=n=>n>9999?(n/10000).toFixed(n>=1000000?0:1)+'万':n;
const pageKey=(obj,k,d)=>{const a=Object.keys(obj);return a[(a.indexOf(k)+d+a.length)%a.length]};
const seriesCount=(gear,styles,s)=>gear.filter((q,i)=>q>=0&&styles[i]===s).length;
const tiedSchools=(gear,styles)=>gear.every(q=>q>=0)&&new Set(styles).size===2&&seriesCount(gear,styles,styles[1])===3;
function schoolPreview(s,gear,series,compared,styles,school,futureSchool){
  const demo='<button data-return-demo aria-haspopup="dialog" aria-keyshortcuts="H">看回锋对照 <kbd>H</kbd></button>';
  if(s==null)return '';
  const from=seriesCount(gear,series,s),to=seriesCount(compared,styles,s);
  const active=school===s,next=futureSchool===s;
  const state=active!==next?next?'<strong class="gain">将激活</strong>':'<strong class="loss">将失效</strong>':
    next?'已生效':to<3?`差 ${3-to} 件`:'未生效';
  const progress=from===to?`${from} 件`:`${from} → <strong class="${flag(from,to)}">${to} 件</strong>`;
  const tie=tiedSchools(gear,series),willTie=tiedSchools(compared,styles);
  const rule=willTie?`${tie?'':'换后 '}3∶3，衣袍优先取「${SCHOOL[futureSchool].name}」。`:
    tie?`当前 3∶3，衣装优先取「${SCHOOL[school].name}」。`:'';
  return `<div class="passive">
    <div class="schoolLine"><strong${next?' class="on"':''}>${SERIES[s]} · ${SCHOOL[s].name}</strong>
      <span>${progress} · ${state}</span></div>
    <p>${rule?`<b>${rule}</b>`:''}${SCHOOL[s].desc}${s===0||school===0&&futureSchool!==0?demo:''}</p></div>`;
}
const icons=['M12 20C8 17 2 13 2 8.5A5.2 5.2 0 0 1 12 6a5.2 5.2 0 0 1 10 2.5C22 13 16 17 12 20ZM3 11h5l2-3 3 6 2-3h6',
  'M3 3l5 2 12 13-2 2L5 8ZM16 21l5-5M21 3l-5 2-4 5m-2 3-6 6m-1-3 5 5',
  'M3 10h13c5 0 4-7 0-6-1 0-2 1-2 2 M1 14h17c5 0 4 7 0 6-1 0-2-1-2-2M5 18h6M6 6h4',
  'M12 1l2 8 6-5-4 7 7 1-7 2 4 6-6-4-2 7-2-7-6 4 4-6-7-2 7-1-4-7 6 5Z',
  'M12 2l9 3v6c0 5-5 9-9 11-4-2-9-6-9-11V5ZM12 5v13'];
const glyph=i=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[i]}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
export class FittingRoom {
  constructor(state,refresh,notify,icon,getArt){
    this.getArt=getArt;
    this.state=state;this.refresh=refresh;this.notify=notify;this.icon=icon;
  }
  get opened(){return !!this.model}
  get weapon(){return this.state.travel?.sword??this.state.sword??0}
  open(folio,reward){
    const {travel,d}=this.state;
    this.base=travel?.base??example(d).stats;
    if(travel?.showcase===true){
      this.look=7;
      const bar=$('pageKicker');
      $('pageName').textContent='试穿';
      bar.classList.add('lookNav');
      bar.innerHTML='<button data-look="-1" aria-label="上一套" aria-keyshortcuts="A" title="上一套（A）">‹</button><b id="lookName" aria-live="polite"></b><button data-look="1" aria-label="下一套" aria-keyshortcuts="D" title="下一套（D）">›</button>';
      bar.onclick=event=>{
        const btn=event.target.closest('button[data-look]');
        if(btn)this.changeLook(+btn.dataset.look);
      };
    }
    this.filter='all';this.family=-1;this.slot=-1;this.page=0;this.order='slot';this.focusItem=null;
    folio.innerHTML=`<div class="room" id="room">
      <section class="mirror" aria-label="当前穿戴">
        <div class="portrait"><canvas id="figure" role="img"></canvas>
          <div id="sockets"></div><span id="modelTag"></span><button id="perform" hidden data-perform aria-keyshortcuts="Space"></button></div>
        <div id="statsGrid" class="statsGrid" aria-live="polite"></div>
      </section>
      <section class="wardrobe" aria-label="随身物品">
        <div class="pocketTop"><h3>随身物品</h3><span id="bagTotal"></span></div>
        <div class="pocketBar"><nav id="filters" aria-label="物品分类"></nav><button data-sort id="sort" aria-label="更换排序"></button></div>
        <div id="pockets" class="bagGrid" role="group" aria-label="背包格"></div>
        <div class="pagination" id="pagination"></div>
        <div class="bulk"><button data-best title="穿上每个部位已获得的最高品质装备">一键穿戴</button><i></i><button data-clear>全部卸下</button><i></i><button data-forge id="forgeJump">分解 / 兑换</button></div>
      </section>
      <section class="fitting" id="fitting" aria-label="物品详情" aria-live="polite"></section>
      </div><footer class="roomFoot"><div class="keys"><span><kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> 选物品</span><span><kbd>Q</kbd> <kbd>E</kbd> 分类</span><span><kbd>R</kbd> 系列</span><span><kbd>Enter</kbd> 穿脱 / 使用</span><span><kbd>Tab</kbd> 返回</span></div><span id="roomNote"></span></footer>`;
    if(travel?.showcase)folio.querySelector('.keys').insertAdjacentHTML('afterbegin','<span><kbd>A</kbd> <kbd>D</kbd> 换整套</span>');
    this.model=new Model($('figure'),travel?.reduced);
    this.atelier=new Atelier(this);
    // A selection made on a wide screen must not hide the grid on rotation.
    this.reflow=()=>{if(this.model)this.atelier.active?this.atelier.paint():this.render(!!this.closeDemo,false)};
    if(stacked.addEventListener)stacked.addEventListener('change',this.reflow);
    else stacked.addListener(this.reflow);
    this.collect();
    const requested=reward?.id?this.all.find(e=>e.id===reward.id):null;
    const drop=travel?.kit?.find,age=travel?.field?.time-drop?.when;
    const recent=age>=0&&age<FIND_SECONDS?this.all.find(e=>e.fresh&&e.id===drop.id):null;
    const first=requested??recent??this.all.find(e=>e.fresh)??
      this.all.find(e=>e.i===(travel?.showcase?0:5)&&e.worn)??this.all.find(e=>e.worn);
    // Only the explicit reward shortcut opens details and calls inspect().
    this.locate(first);this.render(!!requested);
    if(reward?.workshop){this.atelier.toggle();return}
    if(!matchMedia('(pointer:coarse)').matches&&!stacked.matches)this.focusEntry();
  }
  close(){
    if(!this.model)return;
    this.closeDemo?.();
    if(stacked.removeEventListener)stacked.removeEventListener('change',this.reflow);
    else stacked.removeListener(this.reflow);
    const bar=$('pageKicker');bar.onclick=null;bar.classList.remove('lookNav');bar.replaceChildren();
    this.atelier.dispose();this.atelier=null;
    this.model.close();this.model=this.base=this.all=this.showing=null;$('folio').replaceChildren();
  }
  collect(){
    const {book,gear,series}=this.state;
    this.all=inventory({book,gear,series,sword:this.weapon});
    if(this.state.travel?.showcase)for(const e of this.all)e.fresh=false;
  }
  inspect(e){
    if(!e?.fresh)return;
    const {book}=this.state;
    book.unseen.delete(e.id);
    if(this.refresh(true)===false){book.unseen.add(e.id);return}
    e.fresh=false;
  }
  entries(){return bagPage(this.all,{page:this.page,size:PAGE,slot:this.slot,series:this.family,filter:this.filter,order:this.order})}
  locate(entry){
    this.page=0;
    const list=bagPage(this.all,{slot:this.slot,series:this.family,filter:this.filter,order:this.order,size:Math.max(1,this.all.length)}).items;
    const index=list.findIndex(e=>e.id===entry?.id);
    this.focusItem=(list[Math.max(0,index)]??null)?.id;this.page=Math.floor(Math.max(0,index)/PAGE);
  }
  focusEntry(){
    const b=$('pockets').querySelector('[aria-pressed=true]')||$('filters').querySelector('[aria-pressed=true]');
    b?.focus({preventScroll:true});
  }
  artwork(e){
    if(e.kind==='weapon')return weaponIcon(e.s);
    if(e.kind==='item')return materialIcon();
    return gearIcon(e.series,e.q,e.i);
  }
  changeLook(delta){
    if(this.state.travel?.showcase!==true)return;
    const row=(this.look+delta+LOOKS.length)%LOOKS.length;
    // The temporary twelve-look carousel always shows the requested outfit.
    // Formal scrolls never enter this path or lose their cosmetic overrides.
    if(this.state.book.glamour)delete this.state.book.glamour;
    const s=Math.floor(row/4),q=row%4;
    const pieces=plainSeries().map((_,i)=>piece(s,q,i));
    if(!pieces.every(x=>owned(this.state.book,x)))return;
    this.family=this.slot=-1;this.filter='all';
    const focus=this.all.find(e=>e.id===this.focusItem)?.i??1;
    this.locate(pieces[focus<0?1:focus]);
    this.commit({gear:pieces.map(x=>x.q),series:pieces.map(x=>x.series)});
  }
  cycleSeries(){
    this.family=(this.family+2)%(SERIES.length+1)-1;
    if(this.filter==='item')this.filter='all';
    this.page=0;this.focusItem=null;this.render();
  }
  key(k){
    if(k==='Space'&&!this.atelier.pending&&!root.activeElement?.hasAttribute('data-return-demo')){this.model.perform();return true}
    if(this.atelier.active||this.atelier.pending)return this.atelier.key(k);
    if(k==='KeyH'){
      const demo=$('fitting').querySelector('[data-return-demo]');
      if(demo?.getClientRects().length){demo.click();return true}
    }
    if(k==='KeyC'){this.atelier.toggle();return true}
    if(this.state.travel?.showcase&&(k==='KeyA'||k==='KeyD')){
      this.changeLook(k==='KeyA'?-1:1);this.focusEntry();return true;
    }
    if(k==='KeyR'){this.cycleSeries();this.focusEntry();return true}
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
    this.filter=filter;this.family=-1;this.slot=-1;this.page=0;this.focusItem=null;this.render();
  }
  changePage(delta){
    const p=Math.min(this.pages-1,Math.max(0,this.page+delta));
    if(this.page!==p){this.page=p;this.focusItem=null;this.render()}
  }
  apply(){
    const e=this.showing.find(x=>x.id===this.focusItem);
    if(!e||e.kind==='weapon'&&e.worn)return;
    if(e.kind==='item'){
      if(e.id!=='item-'+HERB.id)return;
      this.state.travel?.useHerb(amount=>{
        this.collect();this.render(stacked.matches&&this.state.book.herbs>0);
        this.notify('服用枫露草 · 生命 +'+fmt(amount));
      });
      return;
    }
    const gear=this.state.gear.slice(),series=this.state.series.slice();
    if(e.kind==='weapon'){
      gear[5]=-1;series[5]=0;
    }else{
      if(!owned(this.state.book,e))return;
      series[e.i]=e.worn?0:e.series;
      gear[e.i]=e.worn?-1:e.q;
    }
    this.commit({gear,series,sword:e.kind==='weapon'?e.s:this.weapon},(e.worn?'已卸下':'已装备')+' · '+e.name);
  }
  commit({gear,series,sword=this.weapon},msg){
    const state=this.state,old={gear:state.gear,series:state.series,sword:this.weapon};
    const from=schoolOf(old.gear,old.series),to=schoolOf(gear,series);
    const unread=new Set(state.book.unseen);
    for(const e of this.all)if(e.fresh&&gear[e.i]===e.q&&series[e.i]===e.series&&(!e.worn||e.id===this.focusItem))
      this.state.book.unseen.delete(e.id);
    Object.assign(state,{gear,series,sword});if(state.travel)state.travel.sword=sword;
    if(this.refresh()===false){
      Object.assign(state,old);if(state.travel)state.travel.sword=old.sword;
      state.book.unseen=unread;this.notify('保存失败，已保留原装备。请重试。');return;
    }
    this.collect();this.render();
    if(!msg)return;
    if(from!==to){
      if(from>=0)msg+=' · '+SCHOOL[from].name+'失效';
      if(to>=0)msg+=' · 激活'+SCHOOL[to].name+'，'+SCHOOL[to].desc;
    }
    this.notify(msg);
  }
  command(btn){
    const k=btn.dataset,byKey=btn.matches(':focus-visible');
    if('perform'in k)return this.model.perform();
    if(this.atelier.active||this.atelier.pending)return this.atelier.command(k);
    if('returnDemo'in k){
      if(this.closeDemo)return;
      const art=this.getArt?.();
      if(!art)return this.notify('画卷正在展开，请稍后再看。');
      const model=this.model;model.suspended=true;model.stop();
      this.closeDemo=showReturnDemo(btn,art,model.reduced||model.weak,()=>{
        this.closeDemo=null;model.suspended=false;model.run();
        if(!btn.isConnected&&this.opened){
          const next=$('fitting').querySelector('[data-return-demo]');
          if(next)next.focus();else this.focusEntry();
        }
      });
      return;
    }
    if('breakOne'in k){
      const e=this.showing.find(x=>x.id===this.focusItem&&x.kind==='gear');
      if(e&&!this.state.travel?.showcase)this.atelier.confirm('one',e);
      return;
    }
    if('forge'in k)return this.atelier.toggle(this.focusItem);
    if('slot'in k){
      const slot=+k.slot;
      if(this.slot===slot){this.changeFilter('all');return}
      this.slot=slot;this.filter='all';this.family=-1;
      this.locate(this.all.find(e=>e.i===slot&&e.worn));
      this.render(this.entries().total>0,false);
    }else if('entry'in k){this.focusItem=k.entry;this.render(true)}
    else if('fresh'in k){
      const e=this.all.find(x=>x.fresh);if(!e)return;
      this.slot=this.family=-1;this.filter='all';
      this.locate(e);this.render(true);
    }
    else if('list'in k){this.render(false)}
    else if('resetSlot'in k)this.changeFilter('all');
    else if('filter'in k)this.changeFilter(k.filter);
    else if('family'in k)this.cycleSeries();
    else if('sort'in k){this.order=pageKey(orders,this.order,1);this.locate(this.all.find(e=>e.id===this.focusItem));this.render()}
    else if('page'in k)this.changePage(+k.page);
    else if('apply'in k)this.apply();
    else if('best'in k)this.commit(this.best,this.family<0?'已穿戴各部位最高品质装备':'已穿戴'+SERIES[this.family]+'系列');
    else if('clear'in k)this.commit({gear:empty(),series:plainSeries()},'已卸下行装');
    if(byKey&&!stacked.matches)this.focusEntry();
  }
  render(showDetail=false,preview=showDetail){
    const {book,gear,series,travel}=this.state;
    if(travel?.showcase===true){
      const at=gear[1]>=0?1:gear.findIndex(q=>q>=0);
      if(at>=0)this.look=series[at]*4+gear[at];
      const uniform=gear.every((q,i)=>q>=0&&series[i]*4+q===this.look);
      $('lookName').textContent=(uniform?LOOKS[this.look][0]:at>=0?'混搭':'便装')+' · '+(this.look+1)+' / '+LOOKS.length;
    }
    const result=this.entries();
    this.page=result.page;this.pages=result.pages;this.showing=result.items;
    const e=result.items.find(row=>row.id===this.focusItem)??result.items[0];
    this.focusItem=e?.id;
    // Default focus and paging do not count as reading a drop. Keep the
    // seal on the first detail view, even after clearing the grid badge.
    const fresh=e?.fresh;
    if(preview)this.inspect(e);
    const next=gear.slice(),styles=series.slice(),check=preview&&e&&!e.worn&&e.kind!=='item';
    if(check){next[e.i]=e.q;styles[e.i]=e.series??0}
    const blade=check&&e.kind==='weapon'?e.s:this.weapon;
    this.model.wear(next,blade,styles,book.glamour);
    const hero=this.model.hero;
    const sword=hero.weapon;
    const room=$('room');room.classList.toggle('detail',showDetail&&stacked.matches);
    $('modelTag').innerHTML=`<b>${sword.name}</b><small>${classOf(sword)}${check?' · 预览':''}${book.glamour?' · 幻化':''}</small>`;
    const active=e?.i??this.slot;
    if($('fitting').dataset.entry!==e?.id)$('fitting').scrollTop=0;
    $('fitting').dataset.entry=e?.id??'';
    $('sockets').innerHTML=slots.map((slot,i)=>{
      const worn=this.all.find(row=>row.i===i&&row.worn),on=i===active;
      const label=slotLabel(i),title=label+' · '+(worn?worn.name:'未穿戴')+(book.glamour?.[i]?' · 已幻化':'');
      return `<button id="slot-${i}" data-slot="${i}" title="${title}" aria-label="${title}"${selected(on)} class="socket ${worn?'occupied':'vacant'}">
        ${worn?this.artwork(worn):this.icon(i)}<small>${book.glamour?.[i]?'幻 · ':''}${label}</small></button>`;
    }).join('');
    const now=dressed(this.base,gear);
    if(preview&&e?.worn&&e.kind==='gear')next[e.i]=-1;
    const after=dressed(this.base,next);
    $('statsGrid').innerHTML=fields.map(([name,title],i)=>{
      const val=now[name],to=after[name],hp=travel?.hp??now.life;
      const shown=i===0?fmt(Math.min(to,hp))+' / '+fmt(to):fmt(to)+unit(name);
      const hint=i===0?'生命 / 生命上限':i===2?'角色攻速，招式另乘武器速度':i===3?'溢出暴击率 '+fmt(after.overflow)+'% · 转化物攻 +'+fmt(after.overflow*11.5/3):i===4?'减伤 '+fmt(100*to/(100+to))+'%':title;
      return `<div class="${flag(val,to)}" title="${hint}"><div>${glyph(i)}${title}</div><b>${shown}${to!==val?to>val?'↑':'↓':''}</b></div>`;
    }).join('');
    const pending=this.all.filter(x=>x.fresh).length;
    $('bagTotal').innerHTML=(pending?`<button data-fresh title="查看下一件新装备">新 ${pending} ›</button>`:'')+result.total+' 格  /  '+result.count+' 件';
    $('filters').innerHTML=Object.entries(filters).map(([id,label])=>`<button data-filter="${id}"${selected(this.slot<0&&this.filter===id)}>${label}</button>`).join('');
    $('sort').innerHTML=`<span aria-hidden="true">⇅</span> ${orders[this.order]}`;
    $('pockets').innerHTML=Array.from({length:PAGE},(_,i)=>{
      const row=result.items[i];if(!row)return '<span class="vacancy" aria-hidden="true"><i></i></span>';
      const label=escape(row.name)+' · '+(row.kind==='gear'?SERIES[row.series]+' · ':'')+rankName(row)+' · '+row.count+' 件'+(row.worn?' · 已装备':'')+(row.fresh?' · 新获得':'');
      return `<button data-entry="${row.id}" data-gear="${row.q}" title="${label}" aria-label="${label}"${selected(row===e)}>
         ${this.artwork(row)}${row.worn?'<em class="worn">装</em>':''}${row.fresh?freshSeal:''}${row.count>1?'<b class="stack">×'+num(row.count)+'</b>':''}</button>`;
    }).join('')+(!result.total?`<div class="noItems">${this.slot>=0?'尚未获得'+slotLabel(this.slot):this.family>=0?'尚无'+SERIES[this.family]+'装备':this.filter==='all'?'行囊为空':'尚无'+filters[this.filter]}</div>`:'');
    $('pagination').innerHTML=`<div>${this.slot<0?'':'<button class="unfilter" data-reset-slot>'+slotLabel(this.slot)+' ×</button>'}<button data-family class="family" title="切换装备系列（R）" aria-label="切换装备系列，当前${SERIES[this.family]??'全部系列'}">${SERIES[this.family]??'全部系列'} ⟳</button></div>
      <div><button data-page="-1" aria-label="上一页"${disabled(!this.page)}>‹</button>${this.page+1} / ${this.pages}<button data-page="1" aria-label="下一页"${disabled(this.page+1>=this.pages)}>›</button></div>`;
    this.best=bestOutfit(book,gear,series,this.family);
    const best=room.querySelector('[data-best]');
    best.disabled=gear.every((q,i)=>q===this.best.gear[i]&&series[i]===this.best.series[i]);
    best.textContent=this.family<0?'一键穿戴':'穿戴本系列';
    best.title=this.family<0?'穿上每个部位已获得的最高品质装备，同品质保留当前款':'选用本系列各部位的最高品质装备，缺少的部位保留现装';
    room.querySelector('[data-clear]').disabled=!filled(gear);
    $('roomNote').textContent=travel?.guest?'临时游历 · 不写入画卷':travel?'守印 '+book.total+' 次　·　山野拾得 '+book.fieldDrops+' 件':'独立守印 · 本次有效';
    const extra=this.all.reduce((n,x)=>n+(x.kind==='gear'?x.count-1:0),0);
    $('forgeJump').title=(extra?'重复装备 '+num(extra)+' 件 · ':'')+'墨晶 '+num(book.crystals);
    this.detail(e,now,fresh);
  }

  detail(e,before,fresh){
    const {gear,series,travel}=this.state,area=$('fitting');
    const back='<button data-list>‹ '+(this.slot<0?'返回背包':'同部位装备')+'</button>';
    if(!e){
      const title=this.slot>=0?slotLabel(this.slot):SERIES[this.family]??filters[this.filter];
      area.innerHTML=back+`<div class="emptyInfo"><h3>${title}</h3>
        <p>在山野交锋或丹枫谷守印后，获得的物品会自动收入行囊。</p>
        <button data-filter="all">查看全部</button></div>`;return;
    }
    if(e.kind==='item'){
      const missing=travel?before.life-travel.hp:0;
      const reason=travel?.herbReason?.();
      const heal=reason||(!travel?'回到山野后可用':missing>0?
        `生命 ${comparison(travel.hp,Math.min(before.life,travel.hp+HERB.heal))}`:'生命已满');
      area.innerHTML=back+`<div class="itemLead">${this.artwork(e)}<div><h3>${escape(e.name)}</h3>
        <div class="identity">草药 · 持有 ${e.count} 株</div></div></div>
        <p class="flavor">${escape(e.description)}守印、开箱、山野掉落及委托可得。</p><div class="pieceBonus"><span>恢复生命</span><b>+${HERB.heal}</b></div>
        <div class="decision"><div class="delta">${heal}</div>
        <div class="fitActions"><span>每次一株 · 冷却 18 秒</span><button class="red" id="apply" data-apply${disabled(missing<=0||!!reason)}>服用</button></div></div>`;return;
    }
    const {q,i,worn}=e,isWeapon=e.kind==='weapon',gearItem=slots[i];
    const weapon=isWeapon?SWORDS[e.s]:null;
    const compared=gear.slice();compared[i]=worn&&!isWeapon?-1:q;
    const styles=series.slice();styles[i]=e.series??0;
    const school=schoolOf(gear,series),futureSchool=schoolOf(compared,styles);
    const target=dressed(this.base,compared),count=filled(gear),after=filled(compared);
    const action=worn?isWeapon?'使用中':'卸下':isWeapon?'换用':gear[i]>=0?'替换':'穿戴';
    // Compare the real loadout across all pages, even under a cosmetic skin.
    const current=this.all.find(x=>x.i===i&&x.worn);
    const next=worn?(i===5?this.all.find(x=>x.kind==='weapon'&&x.s===this.weapon):null):e;
    const line=(label,x)=>{
      const chosen=x?.id===e.id,tag=chosen?'h3':'b',rank=ranks[x?.q];
      return `<div class="compareLine${chosen?' chosen':''}"><span>${label}</span>
        <${tag}>${x?escape(x.name):'未穿戴'}${chosen&&fresh?freshSeal:''}</${tag}>
        ${x?`<small style="color:${rank?.ink??'#365f53'};background:${rank?.paper??'#e2ebe1'}">${rankName(x)}</small>`:''}</div>`;
    };
    const itemTitle=`<div class="itemLead compareLead">${this.artwork(e)}<div class="compareNames">
      ${line('当前',current)}${worn&&isWeapon?'':line(worn?'卸下后':'将换上',next)}</div></div>`;
    const notes=['顺势截流，进退从容。','双手持长柄，蓄势重劈。','左右双刀交替，近身连斩。'];
    const from=gear[5]>=0?SWORDS[0]:SWORDS[this.weapon],to=compared[5]>=0?SWORDS[0]:weapon??SWORDS[this.weapon];
    const bladeFields=[['power','攻击倍率'],['speed','出招速度'],['length','刃长']];
    const weaponStats=`<div class="bladeData">${bladeFields.map(([k,title])=>
      `<div><span>${title}</span><b>${comparison(from[k],to[k],v=>k==='length'?String(v):'×'+fmt(v))}${k==='length'&&to.dual?' × 2':''}</b></div>`).join('')}</div>`;
    const pieceValue=rank=>rank<0?0:gearItem.values[rank];
    const row=isWeapon?weaponStats:`<div class="pieceBonus"><span>${labels[gearItem.stat]}</span><b>${comparison(pieceValue(gear[i]),pieceValue(compared[i]),value=>amount(gearItem.stat,value))}${gear[i]===compared[i]?'<small class="unchanged">持平</small>':''}</b></div>`;
    // A permanent weapon has no series, but replacing a dropped sword can break one.
    const passive=schoolPreview(isWeapon?current?.series??(e.s===0?0:null):e.series,gear,series,compared,styles,school,futureSchool);
    const uniform=count===6&&gear.every((v,j)=>v===gear[0]&&series[j]===series[0]);
    const setName=uniform?piece(series[0],gear[0],0).look+' · 成套':count&&gear.every((v,j)=>v<0||series[j]===series[gear.findIndex(q=>q>=0)])?'同系行装':count?'混搭行装':'行装加成';
    const sets=`<div class="setInfo"><div><h4>${setName}</h4><span>${count} / 6</span></div>${bonus.map(([n,k,v])=>{
      const on=count>=n,then=after>=n;
      return `<div class="setLine ${on===then?on?'on':'':then?'gain':'loss'}"><i>${on?'◆':'◇'}</i><span>${n} 件</span><span>${labels[k]} ${amount(k,v)}</span><em>${on===then?on?'生效':'未齐':then?'将激活':'卸下失效'}</em></div>`
    }).join('')}</div>`;
    const diffs=fields.filter(([key])=>before[key]!==target[key]).map(([key,title])=>
      `<span>${title} ${comparison(before[key],target[key],v=>fmt(v)+unit(key))}</span>`);
    if(worn&&!isWeapon&&after<count&&bonus.some(([n])=>n===count))diffs.push('<span class="loss">失去'+count+'件加成</span>');
    if(i===5&&!isWeapon)for(const [k,title] of bladeFields)if(from[k]!==to[k])
      diffs.push(`<span>${title} ${comparison(from[k],to[k],v=>k==='length'?String(v):'×'+fmt(v))}</span>`);
    if(school!==futureSchool){
      const lost=school<0?'无专长':`<strong class="loss">${SCHOOL[school].name}将失效</strong>`;
      const gained=futureSchool<0?'无专长':`<strong class="gain">将激活${SCHOOL[futureSchool].name}</strong>`;
      diffs.push(`<span class="schoolChange">${lost} → ${gained}</span>`);
    }
    const activeSchool=school>=0?' · '+SCHOOL[school].name:'';
    const tip=worn&&isWeapon?'按 1–3 切换武器'+activeSchool:diffs.length?diffs.join(' '):
      (isWeapon?'行装加成不变':'属性不变')+activeSchool;
    const body=isWeapon?`<div class="weaponNote"><h4>${['单手直剑','双手重剑','双持弯刀'][e.s]}</h4><p>${['截流、断水、掠影与归燕可更早收剑，转为格挡或闪避。','长刃横扫，落星从高处劈下。出招较慢，留好收势的距离。','双飞先左后右，两刀各有一次命中机会。断水用左刀回切。'][e.s]}</p></div>`:sets;
    const canBreak=!isWeapon&&!travel?.showcase&&(!worn||e.count>1);
    const actionNote=isWeapon?summary(e)+' · 快捷键 '+(e.s+1):canBreak?summary(e)+' ×'+num(e.count):worn?'卸下后保留在行囊':summary(e)+' · 持有 '+e.count+' 件';
    area.innerHTML=back+itemTitle+`<p class="flavor">${isWeapon?notes[e.s]:e.flavor}</p>`+row+passive+body+
      `<div class="decision"><div class="delta">${tip}</div><div class="fitActions"><span>${actionNote}</span>
       ${canBreak?`<button class="breakOne" data-break-one aria-label="分解一件${escape(e.name)}">分解一件</button>`:''}
       <button id="apply" class="red" data-apply${disabled(isWeapon&&worn)}>${action}</button></div></div>`;
  }
}
