// Only a confirmed choice is passed back to the game. A fitting, the full-costume
// illustration and the independent drop simulator never mint an item.
import {Portrait} from '../../src/portrait.js';
import {dressFigure} from '../../src/travel-portrait.js';
import paper from '../../art/moon-paper.png';
import {fmt} from '../../src/growth.js';
import {player,bonus,amount,labels,unit} from '../试装.js';
import {example} from './试炼.js';
import {slots,qualities as ranks,trials,empty,dressed,filled,LIMIT} from './掉落.js';
import {root} from './页面.js';

const $=id=>root.getElementById(id);
const fields=[['life','生命'],['power','物攻'],['speed','攻速'],['crit','暴击'],['armor','防御']];
const disabled=when=>when?' disabled':'';
const selected=when=>` aria-pressed="${when}"`;
const flag=(before,after)=>after>before?'gain':after<before?'loss':'';
const backdrop=new Image();backdrop.src=paper;

class Model {
  constructor(canvas){
    this.canvas=canvas;this.c=canvas.getContext('2d',{willReadFrequently:true});
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.time=0;this.playUntil=0;this.frame=0;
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
    const dpr=Math.min(2,devicePixelRatio||1);
    el.width=Math.round(el.clientWidth*dpr);el.height=Math.round(el.clientHeight*dpr);
    this.scale=Math.min(el.width/755,el.height/783);
    // Glaze only the paper behind the actor. Fade the wash before the waterline
    // so the scarf, sword edge, ink mountains and reflection keep their contrast.
    this.wash=this.c.createLinearGradient(0,455,0,634);
    this.wash.addColorStop(0,'#faf1df91');this.wash.addColorStop(1,'#faf1df00');
    this.actor=new Portrait(this.scale,dressFigure);this.paint();this.run();
  }
  wear(gear,sword=0){
    this.hero=player(gear.map(q=>q>=0),sword);
    this.canvas.setAttribute('aria-label',`侠客试衣，${slots.filter((_,i)=>i!==5&&gear[i]>=0).map(x=>x.name).concat(this.hero.weapon.name).join('、')}`);
    this.paint();this.run();
  }
  lift(){
    const t=this.time%14.5;
    if(t>=3.57&&t<7.65&&(!this.reduced||this.playUntil>this.time))return;
    this.time=3.57;this.playUntil=8.1;this.last=0;this.run();
  }
  paint(){
    if(!this.hero||!this.actor||!this.canvas?.isConnected||this.c.isContextLost?.())return;
    const {c,canvas:{width:w,height:h},scale:s}=this;
    c.resetTransform();c.clearRect(0,0,w,h);c.save();
    c.translate(w/2-836*s,(h-783*s)/2-12*s);c.scale(s,s);
    if(backdrop.naturalWidth){
      c.drawImage(backdrop,0,0);c.fillStyle=this.wash;c.fillRect(0,0,backdrop.naturalWidth,634);
    }
    this.actor.draw(c,this.hero,this.time,.65,this.reduced&&this.time>=this.playUntil,true);
    c.restore();
  }
  run(){
    if(this.frame||document.hidden||!this.canvas?.isConnected||this.c.isContextLost?.()||this.reduced&&this.time>=this.playUntil)return;
    this.frame=requestAnimationFrame(now=>{
      this.frame=0;
      if(!this.last||now-this.last>=1000/60-1){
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

export class FittingRoom {
  constructor(state,refresh,notify,icon){
    this.state=state;this.refresh=refresh;this.notify=notify;this.icon=icon;
  }
  get opened(){return !!this.model}
  open(folio,reward){
    const {book,d,travel}=this.state;
    this.base=travel?.base??example(d).stats;
    const heading=travel?`游历 · ${travel.level} 级`:`${trials[d].name} · ${trials[d].level} 级`;
    folio.innerHTML=`<div class="room" id="room">
      <section class="mirror"><div class="sub"><h3>侠客</h3><span>${heading}</span></div>
        <div class="portrait"><canvas id="figure" role="img"></canvas><span id="modelTag"></span></div>
        <div class="modelTools"><button data-lift><kbd>R</kbd> 试剑</button><i></i><button data-full>看全套</button><button data-list>返回六件</button></div>
      </section>
      <section class="wardrobe"><div class="sub"><h3>行旅六件</h3><span id="wardCount"></span></div>
        <div id="pockets" class="bagGrid"></div>
        <div class="bulk"><button data-best>穿戴最优</button><button data-clear>全部卸下</button><span>已拾得 ${filled(book.best)} / 6</span></div>
        <div class="setInfo" id="setInfo"></div>
      </section>
      <section class="fitting" id="fitting"></section></div>
      <footer class="roomFoot"><span>守印成功 ${book.total} 次　·　<span id="roomNote"></span></span><span><kbd>←</kbd> <kbd>→</kbd> 选部位　 <kbd>Esc</kbd> 返回${travel?.where??'谷口'}</span></footer>`;
    this.detail(!!reward);
    this.model=new Model($('figure'));
    const i=reward?.i??Math.max(0,book.best.findIndex(q=>q>=0));
    this.select(i,reward?.q??this.state.gear[i]);
  }
  close(){
    if(!this.opened)return;
    this.model.close();this.model=this.base=null;$('folio').replaceChildren();
  }
  detail(yes){
    $('room').classList.toggle('detail',yes);
    if(matchMedia('(max-width:690px)').matches)$('pages').querySelector('.paper').scrollTop=0;
  }
  select(slot,q=this.state.book.best[slot]){
    this.slot=slot;this.rank=q;this.original=this.full=false;this.render();
  }
  key(k){
    if(k==='KeyR')this.model.lift();
    else if(k==='ArrowRight'||k==='ArrowLeft'){
      this.select((this.slot+(k==='ArrowRight'?1:5))%6);
      $(`slot-${this.slot}`).focus({preventScroll:true});
    }else return false;
    return true;
  }
  command(button){
    const k=button.dataset,s=this.state,i=this.slot,q=this.rank,gear=s.gear;
    const focus=button===root.activeElement&&button.matches(':focus-visible')?button.id:'';
    if('lift' in k)return this.model.lift();
    if('list' in k){this.detail(false);this.select(i,gear[i])}
    else if('slot' in k){this.detail(true);this.select(+k.slot)}
    else if('gear' in k){
      if(!s.book.piles[i][+k.gear])return;
      this.select(i,+k.gear);
    }else if('full' in k){this.full=!this.full;this.original=false;this.render()}
    else if('compare' in k){this.original=!this.original;this.full=false;this.render()}
    else if('cancel' in k)this.select(i,gear[i]);
    else if('remove' in k&&gear[i]>=0)this.select(i,-1);
    else if('apply' in k){
      if(q===gear[i]||q>=0&&!s.book.piles[i][q])return;
      gear[i]=q;this.select(i,q);this.refresh();
      this.notify((q<0?'已卸下':'已穿戴')+' · '+slots[i].name);
    }else if('best' in k||'clear' in k){
      const clear='clear' in k;
      s.gear=clear?empty():s.book.best.slice();
      this.select(i,s.gear[i]);this.refresh();this.notify(clear?'已卸下行旅装':'已穿戴各部位最高品质');
    }
    if(focus)($(focus)||$(`slot-${i}`))?.focus({preventScroll:true});
  }
  render(){
    const {book:b,gear:g,travel}=this.state,i=this.slot,q=this.rank,item=slots[i],worn=g[i];
    const next=g.slice();next[i]=q;
    const changing=q!==worn,count=filled(g),after=filled(next),removing=changing&&q<0;
    const shown=this.full?Array(6).fill(0):this.original?g:next;
    this.model.wear(shown,travel?.sword);
    const tag=$('modelTag');
    tag.textContent=this.full?'全套图鉴 · 仅看外观':this.original?'当前穿戴':changing?(removing?'试卸':'试穿')+' · '+item.name:'佩剑 · '+this.model.hero.weapon.name;
    tag.classList.toggle('trying',changing&&!this.original&&!this.full);
    const look=$('room').querySelector('.modelTools [data-full]');look.textContent=this.full?'返回试衣':'看全套';look.setAttribute('aria-pressed',this.full);
    $('wardCount').textContent=`已穿戴 ${count} / 6`;
    $('roomNote').textContent=!travel?'刷新试玩页后重置':travel.kit?.fitted===false&&!count?
      '首次穿戴将替换试装外观':`烬印保底 ${b.dry} / ${LIMIT}`;
    $('pockets').innerHTML=slots.map((piece,j)=>{
      const rank=g[j]>=0?g[j]:b.best[j],amt=b.piles[j].reduce((x,y)=>x+y,0);
      const mark=g[j]>=0?'<span class="mark">已穿</span>':'';
      return `<button id="slot-${j}" data-slot="${j}"${selected(i===j)}>${this.icon(j,rank).replace('</span>',mark+'</span>')}
        <b>${piece.name}</b><small>${rank<0?'未拾得':ranks[rank].name+' · 共'+amt}</small></button>`;
    }).join('');
    const best=$('room').querySelector('[data-best]');
    best.disabled=g.every((v,j)=>v===b.best[j]);
    $('room').querySelector('[data-clear]').disabled=!count;
    $('setInfo').innerHTML=`<div class="sub"><h3>套装效果</h3><span>${after===count?'不同品质可混穿':`穿戴 ${count} → ${after} 件`}</span></div>`+
      `<div class="sets">${bonus.map(([n,k,v])=>{
        const on=count>=n,active=after>=n;
        return `<div class="${on===active?on?'on':'':flag(+on,+active)}">${active?'◆':'◇'} ${n}件　${labels[k]} ${amount(k,v)}${on!==active?active?' ↑':' ↓':''}</div>`;
      }).join('')}</div>`;
    const before=dressed(this.base,g),target=dressed(this.base,next);
    const rows=ranks.map((rank,j)=>{
      const n=b.piles[i][j];
      return `<button id="rank-${j}" data-gear="${j}"${selected(q===j)}${disabled(!n)}>
        <span class="legend" style="color:${rank.ink}"><i></i>${rank.name}</span><span>${labels[item.stat]} ${amount(item.stat,item.values[j])}</span>
        <small>×${n}</small><em>${worn===j?'已穿':!n?'未得':q===j?'试穿中':'试穿'}</em></button>`;
    }).join('');
    const stats=fields.map(([key,title])=>{
      const was=before[key],v=target[key],u=unit(key);
      return `<div class="${flag(was,v)}"><small>${title}</small><b>${fmt(was)}${u}</b>${was===v?'':`<strong>→ ${fmt(v)}${u}</strong>`}</div>`;
    }).join('');
    const intent=removing?'确认卸下':worn<0?'确认穿戴':'确认换装';
    const action=changing?`<button data-cancel>取消</button><button id="compare" data-compare>${this.original?'看试穿':'看原装'}</button><button id="apply" class="red" data-apply>${intent}</button>`:
      worn>=0?'<button id="remove" class="remove" data-remove>试着卸下</button>':b.best[i]>=0?`<button data-gear="${b.best[i]}">试穿最高品质</button>`:'<span>守印成功后有机会拾得</span>';
    const help=changing&&count!==after&&Math.max(count,after)>=3?`${removing?'卸下将失去':'穿上将激活'}${Math.max(count,after)}件效果，已计入对比。`:
      i===5&&b.best[5]>=0?(travel?'按 1–3 切换佩剑，按 4 换回素铁剑。':'素铁剑沿用青溪招式。战中换剑会暂时卸下它的物攻和套装加成。'):
      changing?(travel?'确认后生效，返回时保留穿戴。':'确认后带入下一场守印。'):b.best[i]<0?'尚未拾得此部位。':'点选已拾得的品质试穿。';
    $('fitting').innerHTML=`<div class="sub"><h3>${item.name}</h3><span>${item.label}</span></div>
      <p class="flavor">${item.flavor}</p><div class="gearRows">${rows}</div>
      <div class="sub"><h3>${travel?'侠客属性':'入谷属性'}</h3><span>${changing?removing?'当前 → 卸下后':'当前 → 试穿后':'当前穿戴'}</span></div>
      <div class="statsGrid" aria-live="polite">${stats}</div><p class="fitNote">${help}</p>
      <div class="fitActions">${this.full?'<button data-full>返回试衣</button><span>图鉴不改变穿戴</span>':action}</div>`;
  }
}
