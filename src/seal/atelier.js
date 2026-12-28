import {copyBook} from './loot.js';
// The catalogue shares the room's live actor. Looking at a locked item
// changes neither the underlying inventory nor what the field will wear.
import {CATALOGUE,byId,piece,LOOKS,SERIES} from '../catalogue.js';
import {gearIcon,crystalIcon as crystal} from '../catalogue-icons.js';
import {labels as stats,amount} from '../equipment.js';
import {owned,unlocked,qualities,slots,collection,addPiece} from './loot.js';
import {WISH_RATE,SALVAGE,COST,setWish,salvageInfo,salvage,singleInfo,salvageOne,exchangeInfo,exchange} from '../workshop.js';
import {applyGlamour,unpainted,rowIds} from '../glamour.js';
import {root} from './root.js';
const $=id=>root.getElementById(id);
const labels=['头饰','衣袍','护腕','战靴','佩饰','武器'];
const on=v=>' aria-pressed="'+!!v+'"';
const off=v=>v?' disabled':'';
const icon=x=>gearIcon(x.series,x.q,x.i);
const n=v=>v.toLocaleString('zh-CN');
const rate=Math.round(WISH_RATE*100)+'%';

// A separate, disposable book inside the full-outfit tour gives the player
// an actual missing design to redeem. No real scroll can enter this mode.
function sampleBook(){
  const b=collection();
  for(const q of [0,1,2,3])for(let i=0;i<6;i++){
    if(q===3&&i===0)continue;
    const count=i===2?[3,4,3,2][q]:1;
    addPiece(b,piece(2,q,i),count);b.fieldDrops+=count;
  }
  return b;
}

export class Atelier{
  constructor(room){
    this.room=room;this.state=room.state;this.active=false;
    const tab=this.tab=document.createElement('button');
    tab.id='atelierTab';tab.title='图鉴、祈愿、分解、兑换与幻化（C）';
    tab.setAttribute('aria-keyshortcuts','C');tab.innerHTML='图鉴工坊 <kbd>C</kbd>';
    tab.onclick=()=>this.toggle();
    $('pages').querySelector('.tabs').prepend(tab);
    $('room').insertAdjacentHTML('beforeend','<section id="collectionBook" aria-label="行装图鉴" hidden></section><section id="inkDesk" aria-label="行装工坊" hidden></section>');
    $('folio').insertAdjacentHTML('beforeend','<dialog id="trade" aria-labelledby="tradeTitle" aria-describedby="tradeText"></dialog>');
    $('trade').oncancel=e=>{e.preventDefault();this.cancel()};
  }
  dispose(){
    this.cancel();this.tab.remove();$('pageKicker').hidden=false;
    $('pages').classList.remove('reading');
  }
  get book(){return this.sample||this.state.book}
  get loadout(){return this.sample?{gear:[]}:this.state}
  get chosen(){return piece(this.s,this.q,this.i)}
  get skin(){return this.book.glamour?.slice()??unpainted()}
  toggle(id){
    if(this.pending)return;
    const r=this.room,show=this.active=!this.active;
    if(show){
      const first=byId(id)||byId(r.focusItem);
      const b=this.state.book;
      this.s=first?.series??(b.wish>=0?b.wish:this.state.series[1]);
      this.q=first?.q??Math.max(0,this.state.gear[1]);
      this.i=first?.i??0;this.whole=false;this.actual=false;
      r.render(false,false);
      this.heading=$('pageName').textContent;
    }else this.sample=null;
    $('pages').classList.toggle('reading',show);
    $('room').classList.remove('detail');
    $('pageKicker').hidden=show;
    $('pageName').textContent=show?'图鉴':this.heading;
    this.tab.innerHTML=(show?'返回行囊':'图鉴工坊')+' <kbd>C</kbd>';
    for(const el of [$('room').querySelector('.wardrobe'),$('fitting')])el.hidden=show;
    for(const el of [$('collectionBook'),$('inkDesk')])el.hidden=!show;
    if(show){
      this.footer=$('folio').querySelector('.keys').innerHTML;
      $('folio').querySelector('.keys').innerHTML='<span><kbd>A</kbd> <kbd>D</kbd> 换系列</span><span><kbd>方向键</kbd> 选行装</span><span><kbd>Enter</kbd> 幻化 / 兑换</span><span><kbd>X</kbd> 分解</span><span><kbd>Tab</kbd> 回行囊</span>';
      this.paint();
    }else{
      $('folio').querySelector('.keys').innerHTML=this.footer;
      r.collect();r.render();r.focusEntry();
    }
  }
  paint(focus){
    const b=this.book,x=this.chosen,s=this.s,q=this.q;
    const all=CATALOGUE.filter(y=>unlocked(b,y)),found=all.filter(y=>y.series===s);
    const chosen=owned(b,x),known=unlocked(b,x),want=b.wish===s;
    const ids=this.skin,row=rowIds(x),missing=row.filter(id=>!unlocked(b,byId(id))).length;
    const already=ids[x.i]===x.id,rowOn=row.every((id,i)=>ids[i]===id);
    const one=singleInfo(b,x.id,this.loadout),bulk=salvageInfo(b);
    const fee=COST[q],buy=exchangeInfo(b,x.id);
    const trait=slots[this.i].stat,statLine=stats[trait]+' '+amount(trait,slots[this.i].values[q]);
    const stat=qualities[q];
    const flipped=this.whole?row:ids.slice();if(!this.actual)flipped[this.i]=x.id;
    const {gear,series,travel}=this.state;
    this.room.model.wear(gear,this.room.weapon,series,flipped);
    $('modelTag').innerHTML=this.actual?'<b>当前外观</b><small>'+(ids.some(Boolean)?'已幻化':'原装')+'</small>':'<b>'+x.look+' · '+(this.whole?'全套':labels[this.i])+'</b><small>'+((this.whole?rowOn:already)?'已幻化':'试穿中')+'</small>';
    $('sockets').innerHTML=ids.map((id,i)=>{
      const real=id?byId(id):gear[i]>=0?piece(series[i],gear[i],i):null;
      const title=labels[i]+' · '+(id?'幻化中':'原装')+(real?' · '+real.name:'');
      return '<button data-view-slot="'+i+'" title="'+title+'" aria-label="'+title+'" class="socket '+(id?'disguised':'')+'"'+on(i===this.i)+'>'+(real?icon(real):this.room.icon(i))+'<small>'+(id?'幻 · ':'')+labels[i]+'</small></button>';
    }).join('');
    $('roomNote').textContent=this.sample?'试做材料仅供体验 · 退出即还原':travel?.guest?'临时游历 · 不写入画卷':travel?'已收录 '+all.length+' / 72 件':'独立守印 · 本次有效';
    $('collectionBook').innerHTML=`
      <div class="codexTop"><h3>行装收录</h3><span>${all.length} / 72</span></div>
      <nav class="codexTabs" aria-label="切换系列">${SERIES.map((name,j)=>'<button data-series="'+j+'"'+on(j===s)+'>'+name+'</button>').join('')}</nav>
      <div class="codexRows">${[0,1,2,3].map(rank=>{
        const cells=CATALOGUE.filter(y=>y.series===s&&y.q===rank);
        const count=cells.filter(y=>unlocked(b,y)).length;
        return '<div class="codexRow" style="--q:'+qualities[rank].ink+'"><button data-look-row="'+rank+'" title="试穿整套'+cells[0].look+'"'+on(rank===q&&this.whole)+'><b>'+cells[0].look+'</b><small>'+qualities[rank].name+'</small><small>'+count+'/6</small></button>'+
          cells.map(y=>{
            const c=owned(b,y),w=ids[y.i]===y.id,seen=unlocked(b,y);
            const label=y.name+' · '+stats[slots[y.i].stat]+' '+amount(slots[y.i].stat,slots[y.i].values[y.q])+' · '+(c?'持有 '+c+' 件':seen?'仅存外观':'未收录')+(w?' · 幻化中':'');
            return '<button data-design="'+y.id+'" title="'+label+'" aria-label="'+label+'" class="design '+(seen?'':'unknown')+'"'+on(y.id===x.id)+'>'+icon(y)+(w?'<em>幻</em>':'')+(c>1?'<small>×'+n(c)+'</small>':'')+'</button>';
          }).join('')+'</div>';
      }).join('')}</div>
      <div class="codexBottom"><span>${SERIES[s]}　${found.length} / 24</span><button data-whole${on(this.whole)}>${this.whole?'试穿单件':'试穿整套'} ↗</button></div>
      <div class="votive"><div><b>${b.wish<0?'未祈愿':'祈愿 · '+SERIES[b.wish]}</b><small>${b.wish<0?'三系等概率':rate+' 掉装来自该系'}　·　品质不变</small></div>
      <button data-wish class="outlined" aria-pressed="${want}">${want?'取消祈愿':'祈愿本系'}</button></div>`;
    $('inkDesk').innerHTML=`
      <div class="deskBalance"><span>${crystal}墨晶 <b>${n(b.crystals)}</b></span>${travel?.showcase?'<button data-sample title="用单独的试做材料体验分解与兑换">'+ (this.sample?'结束试做':'试做分解')+' ↗</button>':''}</div>
      <div class="itemLead">${icon(x)}<div><h3>${x.name}</h3><div class="identity" style="color:${stat.ink}">${stat.name} · ${labels[this.i]} · ${chosen?'持有 '+n(chosen)+' 件':known?'仅存外观':'未收录'}</div></div></div>
      <p class="inkStory"><b>${statLine}</b>　${x.flavor}</p>
      <div class="deskGroup"><div class="deskTitle"><h4>幻化</h4><button data-unpaint${off(!ids.some(Boolean))}>全部还原</button></div>
        <p>${this.i===5?'保留原有剑型与招式，只换剑身配色。':'保留原有属性与专长，只换行装外观。'}</p>
        <div class="designActions"><button data-paint class="outlined"${off(!known)}>${already?'还原本件':'幻化此件'}</button><button data-paint-row class="outlined"${off(missing||rowOn)}>${missing?'缺 '+missing+' 件成套':rowOn?'已幻化整套':'幻化整套'}</button></div>
      </div>
      <div class="deskGroup"><div class="deskTitle"><h4>炼墨</h4><span>本品分解 +${SALVAGE[q]}</span></div>
        ${chosen?`<p>${one.ok?chosen===1?'最后一件，分解后仍可幻化。':'每次分解一件，保留已穿戴的装备。':one.message}</p>
        <button data-distill class="outlined wide"${off(!one.ok)}>分解一件${one.ok?'　+'+n(one.crystals)+' 墨晶':''}</button>`:
        `<p>${buy.ok?'兑换后收入行囊，可穿戴或幻化。':buy.message}</p>
        <button data-buy class="red wide"${off(!buy.ok)}>兑换此件　${fee} 墨晶</button>`}
        <button class="allSurplus" data-salvage${off(!bulk.ok)}>${bulk.ok?'全部重复件　'+n(bulk.count)+' 件　→　+'+n(bulk.crystals)+' 墨晶':'暂时没有重复件'}</button>
      </div>`;
    if(this.sample&&x.id===piece(2,3,0).id){
      $('inkDesk').querySelector('.inkStory').textContent=chosen?'试做结束后，回到原来的行装和墨晶。':buy.ok?'墨晶已齐。兑换司辰冠后，可幻化整套。':'先点「全部重复件」，再兑换司辰冠。';
    }
    if(focus)$('collectionBook').querySelector('[data-design][aria-pressed=true]')?.focus({preventScroll:true});
  }
  changeSeries(s){
    this.s=s;this.actual=false;this.paint(true);
  }
  apply(ids,msg){
    applyGlamour(this.book,ids);
    this.whole=false;this.actual=true;this.changed(msg);
  }
  changed(message){
    const saved=this.sample||this.room.refresh(true)!==false;
    this.paint();
    this.room.notify(saved?message:'未能保存，已还原原先的外观和祈愿');
  }
  confirm(mode,x=this.chosen){
    if(this.pending)return;
    const b=this.book,isBuy=mode==='buy',id=mode==='all'?undefined:x.id;
    const info=isBuy?exchangeInfo(b,id):mode==='one'?singleInfo(b,id,this.loadout):salvageInfo(b);
    if(!info.ok){this.room.notify(info.message);return}
    const dlg=$('trade');
    const delta=(isBuy?-1:1)*info.crystals;
    const title=isBuy?'兑换'+x.name:mode==='all'?'分解全部重复件':'分解'+x.name;
    const line=isBuy?'收入行囊一件，解锁此外观。不会自动穿戴。':mode==='all'?
      '分解 '+n(info.count)+' 件重复装备，每款至少保留一件。':
      (owned(b,x)===1?'这是最后一件，分解后无法穿戴，仍可幻化。':'分解 1 件，保留 '+n(owned(b,x)-1)+' 件。');
    this.pending={mode,b,id};
    const heading=mode==='all'?title:`<span class="tradeItem">${icon(x)}<span>${title}<small>${qualities[x.q].name} · ${labels[x.i]} · ${x.look}</small></span></span>`;
    dlg.innerHTML='<h3 id="tradeTitle">'+heading+'</h3><p id="tradeText">'+line+'</p><div class="tradeSum">'+crystal+'墨晶　'+n(b.crystals)+'　→　'+n(b.crystals+delta)+'</div><div class="tradeBtns"><button data-no>取消</button><button data-yes class="red">'+(isBuy?'确认兑换':'确认分解')+'</button></div>';
    dlg.showModal();dlg.querySelector('[data-no]').focus({preventScroll:true});
  }
  cancel(){
    if(!this.pending)return;
    this.pending=null;$('trade').close();
  }
  accept(){
    if(!this.pending)return;
    const {b,id,mode}=this.pending;
    this.cancel();if(b!==this.book)return;
    const draft=copyBook(b);
    const info=mode==='buy'?exchange(draft,id):mode==='one'?salvageOne(draft,id,this.loadout):salvage(draft);
    if(!info.ok)return this.room.notify(info.message);
    // A failed storage write must undo both inventory and crystal changes.
    // Keep the book object itself stable for the field and the open room.
    const previous={...b};
    Object.assign(b,draft);
    let saved=false;
    try{saved=!!this.sample||this.room.refresh(true)!==false}
    finally{if(!saved)Object.assign(b,previous)}
    if(this.active)this.paint();
    else if(saved){
      // Stay in the same bag/filter. Removing the last copy may select another
      // stack, which must not mark that new selection as read.
      this.room.collect();
      const stillHere=owned(b,byId(id))>0;
      this.room.render(stillHere,false);
      if(!$('room').classList.contains('detail'))this.room.focusEntry();
    }
    this.room.notify(saved?info.message:'保存失败，行装与墨晶均未变动，请重试');
  }
  command(k){
    if(this.pending){
      if('yes'in k)this.accept();
      else if('no'in k)this.cancel();
      return;
    }
    const x=this.chosen,b=this.book;
    if(['sample','design','lookRow','whole','viewSlot'].some(a=>a in k))this.actual=false;
    if('sample'in k&&this.state.travel?.showcase){
      this.sample=this.sample?null:sampleBook();this.s=2;this.q=3;this.i=0;this.whole=!!this.sample;this.actual=!this.sample;
      this.paint();return;
    }
    if('series'in k)return this.changeSeries(+k.series);
    if('design'in k){
      const y=byId(k.design);this.i=y.i;this.q=y.q;this.whole=false;
    }else if('lookRow'in k){this.q=+k.lookRow;this.whole=true}
    else if('whole'in k)this.whole=!this.whole;
    else if('viewSlot'in k){
      this.i=+k.viewSlot;this.whole=false;
      const at=byId(this.skin[this.i]);
      if(at){this.s=at.series;this.q=at.q}
    }else if('wish'in k){
      const r=setWish(b,b.wish===this.s?-1:this.s);return this.changed(r.message);
    }else if('paint'in k&&unlocked(b,x)){
      const ids=this.skin;ids[x.i]=ids[x.i]===x.id?null:x.id;
      return this.apply(ids,ids[x.i]?'已幻化 · '+x.name:'已还原 · '+labels[x.i]);
    }else if('paintRow'in k&&rowIds(x).every(id=>unlocked(b,byId(id))))return this.apply(rowIds(x),'整套幻化 · '+x.look);
    else if('unpaint'in k)return this.apply(unpainted(),'已还原全部外观');
    else if('buy'in k)return this.confirm('buy');
    else if('salvage'in k)return this.confirm('all');
    else if('distill'in k)return this.confirm('one');
    this.paint();
  }
  key(k){
    if(this.pending){
      if(k==='Escape')this.cancel();
      else if(k==='Tab')$('trade').querySelector(root.activeElement?.hasAttribute('data-no')?'[data-yes]':'[data-no]').focus();
      else if(k==='Enter'||k==='Space'){
        if(root.activeElement?.hasAttribute('data-yes'))this.accept();else this.cancel();
      }
      return true;
    }
    if(['Escape','Tab','KeyC','KeyB'].includes(k))this.toggle();
    else if(k==='KeyA'||k==='KeyD')this.changeSeries((this.s+(k==='KeyA'?2:1))%3);
    else if(k==='KeyX')this.confirm('all');
    else if(k==='KeyW')this.command({wish:''});
    else if(k==='Enter')this.command(unlocked(this.book,this.chosen)?{paint:''}:{buy:''});
    else if(k.startsWith('Arrow')){
      this.i=(this.i+6+(k==='ArrowRight'?1:k==='ArrowLeft'?-1:0))%6;
      this.q=(this.q+4+(k==='ArrowDown'?1:k==='ArrowUp'?-1:0))%4;
      this.whole=this.actual=false;this.paint(true);
    }else return false;
    return true;
  }
}
