import {realmLabel} from '../chronicle/realms.js';
import alea from 'alea';
import {SERIES} from '../catalogue.js';
import {WISH_RATE} from '../workshop.js';
import {gearIcon} from '../catalogue-icons.js';
import {slotRect} from '../attire.js';
import {qualities,trials,field,collection,slots,settle,filled,pct,LIMIT,goldMean,COOLDOWN,DROUGHT,DUPLICATES,MAX_CLEARS,empty,plainSeries,bestOutfit,owned,pieceChange} from './loot.js';
import {FittingRoom} from './fitting.js';
import {amount,labels} from '../equipment.js';
import {root} from './root.js';
const $=id=>root.getElementById(id);
const qs=qualities;
const cssRank=q=>'style="color:'+qs[q].ink+'"';
function icon(i){
  const {x,y,cols,rows}=slotRect(i);
  return '<span class="medal empty" style="--pos:'+(x*100/(cols-1))+'% '+(y*100/(rows-1))+'%"><i class="art"></i></span>';
}
const stat=(i,q)=>labels[slots[i].stat]+' '+amount(slots[i].stat,slots[i].values[q]);
const n=v=>v.toLocaleString('zh-CN');
const on=(yes)=>' aria-pressed="'+yes+'"';
const choose=(k,d)=>trials.map((t,j)=>'<button data-'+k+'="'+j+'"'+on(j===d)+'>'+t.name+'</button>').join('');
function oddsRow(t){
  return t.odds.map((r,i)=>'<td '+cssRank(i)+'>'+pct(r)+'</td>').join('');
}
export function rewardTile(item,index,{book,gear,series:styles}){
  const {i,q,pity,force,source,before,upgrade,name,series,duplicate}=item;
  const reason=pity?'传说保底':force?'补齐缺位':source==='首胜'?'首胜加赠':duplicate?'同款入囊':before<0?'新部位':upgrade?'品质提升':'新款入囊';
  const present=owned(book,item)>0,worn=gear[i]===q&&styles[i]===series;
  const {delta,change}=pieceChange(item,gear);
  const effect=!present?'已分解':worn?'已穿戴':'单件 '+change;
  const tone=!present||worn||!delta?'same':delta>0?'gain':'loss';
  return `<div><button data-try-item="${index}" ${present?`aria-keyshortcuts="${index+1}"`:'disabled'}
    aria-label="${present?'查看':''}${qs[q].name}${name}，${stat(i,q)}，${effect}，${reason}">
    ${gearIcon(series,q,i)}<b>${name}</b><span ${cssRank(q)}>${qs[q].name} · ${stat(i,q)}</span>
    <small class="${tone}">${effect}</small><em>${reason}</em>
    ${present?`<span class="inspectGear"><kbd>${index+1}</kbd> 查看装备</span>`:''}</button></div>`;
}
// The real tally is read-only. Rolls below use an independent book and RNG.
function wildProgress(b){
  const wait=b.fieldDrops?Math.max(0,Math.ceil(COOLDOWN-b.fieldTime)):0;
  const label=wait?'掉落冷却还剩 '+wait+' 秒':b.fieldTime>=DROUGHT?'下一只野外精英必掉':'有效交战 '+Math.floor(b.fieldTime)+' / '+DROUGHT+' 秒';
  return '<p style="margin-top:.4em;color:var(--red)">'+label+'</p>';
}
function progress(b){
  const next=!b.total?'首胜可再得一件白装':filled(b.best)===6?`传说 ${b.best.filter(q=>q===3).length} / 6 部位`:
    b.repeat>=DUPLICATES?'下次必补未得部位':`连续重复 ${b.repeat} / ${DUPLICATES} 次`;
  return `<div class="folioCount"><strong>本卷守印 ${n(b.total)} 次</strong>　${filled(b.best)} / 6 部位　·　${next}<br>烬印保底 ${b.dry} / ${LIMIT}　·　墨晶 ${n(b.crystals)}</div>`;
}
export class Book{
  constructor(state,refresh,notify,getArt){
    this.state=state;this.refresh=refresh;this.notify=notify;
    this.rng=alea('maple-ledger',Date.now());this.sim=collection();this.sampleTier=0;
    this.room=new FittingRoom(state,refresh,notify,icon,getArt);
    $('folio').onclick=e=>this.command(e.target.closest('button'));
  }
  command(b){
    if(!b||b.disabled)return;
    const k=b.dataset;
    if(this.room.opened)return this.room.command(b);
    if('roll' in k){
      const log=[];
      for(let i=0;i<+k.roll;i++){
        const picks=settle(this.sim,this.sampleTier,this.rng);
        if(i>=k.roll-1)this.recent=picks;
        for(const x of picks)if(x.q===3)log.push(x);
      }
      const count=log.length;this.resultNote=count?'本次模拟获得 '+count+' 件传说，其中 '+log.filter(p=>p.pity).length+' 件来自保底。':'';
      this.updateSim();
    }
    if('sample' in k){this.sampleTier=+k.sample;this.updateSim()}
    if('resetSim' in k){this.sim=collection();this.sim.wish=this.state.book.wish;this.recent=null;this.resultNote='';this.updateSim()}
  }
  show(type,reward){
    this.room.close();
    const s=this.state,pages=$('pages');
    this.sampleTier=s.d;this.sim.wish=s.book.wish;
    pages.querySelector('.paper').scrollTop=0;
    const back=pages.querySelector('[data-home]');
    if(back)back.firstChild.nodeValue=`返回${s.travel?.where??'谷口'} `;
    $('pageName').textContent=type==='loot'?'掉落簿':'行囊';
    $('pageKicker').textContent=type==='loot'?'丹 枫 谷　 /　枫 印 拾 遗':realmLabel(s.travel?.level??trials[s.d].level,s.travel?.world);
    pages.querySelector('header').setAttribute('aria-label',type==='loot'?'掉落簿':'侠客与行囊');
    pages.querySelectorAll('.tabs [data-show]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.show===type));
    const paper=$('folio');
    if(type==='loot'){
      paper.innerHTML='<div class="bookCols"><section><h3>每次守印，必得一件</h3>'+
        '<table class="ledger"><thead><tr><th>难度</th>'+qs.map((q,i)=>'<th><span class="legend" '+cssRank(i)+'><i></i>'+q.name+'</span></th>').join('')+
        '</tr></thead><tbody>'+trials.map((t,i)=>'<tr class="'+(i===s.d?'sel':'')+'"><td>'+t.name+' <small>'+realmLabel(t.level)+'</small></td>'+oddsRow(t)+'</tr>').join('')+
        '</tbody></table><p>首胜加赠不同部位的普通行装，三档共用一次。</p>'+
        '<dl class="details"><dt>补缺</dt><dd>主奖励连续两次重复部位后，优先补齐空位。</dd>'+
        '<dt>祈愿</dt><dd>'+(s.book.wish<0?'三系均等':'已选'+SERIES[s.book.wish])+'。行囊的图鉴工坊可把目标系列占比从 1/3 提至 '+Math.round(100*WISH_RATE)+'%，适用于守印和野外，品质不变。</dd>'+
        '<dt>传说</dt><dd>烬印最多 '+LIMIT+' 胜必出，优先补缺金部位。出金重计，换档保留。</dd>'+
        '<dt>失守</dt><dd>不发装备，保留首胜和保底。</dd></dl>'+
        (s.travel?progress(s.book):'')+'<hr><h3>野外偶得'+(s.travel?' · '+s.book.fieldDrops+' 件':'')+'</h3>'+
        '<p style="margin-top:.5em">每次机会普通 '+pct(field[0].chance)+'、精英 '+pct(field[1].chance)+'。强敌合并多次机会，最多一件。掉装后冷却 '+COOLDOWN+' 秒，累计交战 '+(DROUGHT/60)+' 分钟未出则下只精英必掉。野外掉装或守印获胜另送枫露草一株。</p>'+(s.travel?wildProgress(s.book):'')+
        '</section><section id="sim"></section></div>';
      this.updateSim();return;
    }
    this.room.open(paper,reward);
  }
  updateSim(){
    const b=this.sim,d=this.sampleTier,last=this.recent;
    const {series}=bestOutfit(b,empty(),plainSeries());
    $('folio').querySelectorAll('.ledger tbody tr').forEach((row,i)=>row.classList.toggle('sel',i===d));
    $('sim').innerHTML='<div class="sub"><h3>模拟掉落</h3><span>不计入行囊</span></div>'+
      '<div class="switches">'+choose('sample',d)+'</div><p>每次模拟代表一次胜利，首胜、保底与祈愿按实战规则结算。</p>'+
      '<div class="buttons"><button class="red" data-roll="1">一次</button><button class="red" data-roll="10">十次</button><button class="red" data-roll="1000">千次</button><button data-reset-sim>重置</button></div>'+
      '<div class="sub"><span>共 '+n(b.total)+' 次　·　加赠 '+b.gifts+' 件</span><span>烬印计数 '+b.dry+' / '+LIMIT+'</span></div>'+
      '<div class="simTotals">'+qs.map((q,j)=>'<div '+cssRank(j)+'><b>'+n(b.earned[j])+'</b><small>'+q.name+'</small></div>').join('')+
      '</div><hr><div class="sub"><h3>已得部位</h3><span>'+filled(b.best)+' / 6　·　补缺 '+b.forced+' 次</span></div>'+
      '<div class="icons">'+b.best.map((q,i)=>q<0?icon(i):gearIcon(series[i],q,i)).join('')+'</div><div class="note">展示各部位最高品质。传说保底已生效 '+b.rarePity+' 次。</div>'+
      '<div class="simList"><b>'+(last?'最近一次':'从零开始收集')+'</b>'+(last?last.map(x=>'<span '+cssRank(x.q)+'>'+qs[x.q].name+' · '+x.name+(x.pity?'（保底）':x.force?'（补缺）':x.source==='首胜'?'（首胜）':'')+'</span>').join('　'):'首次通关可得两件，最晚第 '+MAX_CLEARS+' 次集齐六个部位。')+'</div>'+
      '<p style="margin-top:.6em">'+(this.resultNote||'只打烬印时，计入保底，平均约 '+goldMean().toFixed(1)+' 次通关获得一件传说。')+'</p>';
  }
}
