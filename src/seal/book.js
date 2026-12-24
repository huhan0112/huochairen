import alea from 'alea';
import {gearIcon} from '../catalogue-icons.js';
import {slotRect} from '../attire.js';
import {qualities,trials,field,collection,slots,settle,filled,pct,LIMIT,goldMean,COOLDOWN,DROUGHT,DUPLICATES,MAX_CLEARS,empty,plainSeries,bestOutfit} from './loot.js';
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
export function rewardTile(item,index){
  const {i,q,pity,force,source,before,upgrade,name,series,duplicate}=item;
  const reason=pity?'传说保底':force?'补齐缺位':source==='首胜'?'首胜加赠':before<0?'新部位':upgrade?'品质提升':duplicate?'同款入囊':'新款入囊';
  return `<div><button data-try-item="${index}" aria-label="查看${qs[q].name}${name}">${gearIcon(series,q,i)}<b>${name}</b><span ${cssRank(q)}>${qs[q].name} · ${stat(i,q)}</span><em>${reason}</em></button></div>`;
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
  return `<hr><div class="sub"><h3>本卷守印</h3><span>通关 ${n(b.total)} 次</span></div>
    <p style="margin-top:.5em">已得 ${filled(b.best)} / 6 部位　·　${next}<br>烬印保底进度 ${b.dry} / ${LIMIT}</p>`;
}
export class Book{
  constructor(state,refresh,notify){
    this.state=state;this.refresh=refresh;this.notify=notify;
    this.rng=alea('maple-ledger',Date.now());this.sim=collection();this.sampleTier=0;
    this.room=new FittingRoom(state,refresh,notify,icon);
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
    if('resetSim' in k){this.sim=collection();this.recent=null;this.resultNote='';this.updateSim()}
  }
  show(type,reward){
    this.room.close();
    const s=this.state,pages=$('pages');
    this.sampleTier=s.d;
    pages.querySelector('.paper').scrollTop=0;
    const back=pages.querySelector('[data-home]');
    if(back)back.firstChild.nodeValue=`返回${s.travel?.where??'谷口'} `;
    $('pageName').textContent=type==='loot'?'掉落簿':'行囊';
    $('pageKicker').textContent=type==='loot'?'丹 枫 谷　 /　枫 印 拾 遗':(s.travel?.level??trials[s.d].level)+' 级';
    pages.querySelector('header').setAttribute('aria-label',type==='loot'?'掉落簿':'侠客与行囊');
    pages.querySelectorAll('.tabs [data-show]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.show===type));
    const paper=$('folio');
    if(type==='loot'){
      paper.innerHTML='<div class="bookCols"><section><h3>每次守印，必得一件</h3>'+
        '<table class="ledger"><thead><tr><th>难度</th>'+qs.map((q,i)=>'<th><span class="legend" '+cssRank(i)+'><i></i>'+q.name+'</span></th>').join('')+
        '</tr></thead><tbody>'+trials.map((t,i)=>'<tr class="'+(i===s.d?'sel':'')+'"><td>'+t.name+' <small>Lv.'+t.level+'</small></td>'+oddsRow(t)+'</tr>').join('')+
        '</tbody></table><p>表中为基础概率。首次通关再送一件不同部位的白装，三档共用一次。</p>'+
        '<dl class="details"><dt>补缺</dt><dd>连续两次主奖励都是已有部位，下一件从缺少的部位中等概率抽取。三系等概率，可混穿成套。同系三件激活专长，三比三取衣服所属系列。</dd>'+
        '<dt>传说</dt><dd>烬印最多 '+LIMIT+' 次必出传说，出金重计。金装优先补齐缺金的部位，换难度保留计数。</dd>'+
        '<dt>失守</dt><dd>失败不发装备，保留首胜和保底。'+(s.travel?'':'守印不叠加野外掉落。')+'</dd></dl>'+
        (s.travel?progress(s.book):'')+'<hr><h3>野外偶得'+(s.travel?' · '+s.book.fieldDrops+' 件':'')+'</h3>'+
        '<p style="margin-top:.5em">普通敌人每次折算 '+pct(field[0].chance)+'，精英 '+pct(field[1].chance)+'。敌人越强，合并的掉落机会越多，单只至多一件。掉装后间隔 '+COOLDOWN+' 秒，累计战斗 '+(DROUGHT/60)+' 分钟未出，下一只精英必掉。守印不计入野外战斗。每次守印获胜或野外掉装附赠枫露草一株。</p>'+(s.travel?wildProgress(s.book):'')+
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
      '<div class="switches">'+choose('sample',d)+'</div><p>每次模拟代表一次成功守印，首胜赠礼和保底均按实战规则结算。</p>'+
      '<div class="buttons"><button class="red" data-roll="1">一次</button><button class="red" data-roll="10">十次</button><button class="red" data-roll="1000">千次</button><button data-reset-sim>重置</button></div>'+
      '<div class="sub"><span>共 '+n(b.total)+' 次　·　加赠 '+b.gifts+' 件</span><span>烬印计数 '+b.dry+' / '+LIMIT+'</span></div>'+
      '<div class="simTotals">'+qs.map((q,j)=>'<div '+cssRank(j)+'><b>'+n(b.earned[j])+'</b><small>'+q.name+'</small></div>').join('')+
      '</div><hr><div class="sub"><h3>已得部位</h3><span>'+filled(b.best)+' / 6　·　补缺 '+b.forced+' 次</span></div>'+
      '<div class="icons">'+b.best.map((q,i)=>q<0?icon(i):gearIcon(series[i],q,i)).join('')+'</div><div class="note">展示各部位最高品质。传说保底已生效 '+b.rarePity+' 次。</div>'+
      '<div class="simList"><b>'+(last?'最近一次':'从零开始收集')+'</b>'+(last?last.map(x=>'<span '+cssRank(x.q)+'>'+qs[x.q].name+' · '+x.name+(x.pity?'（保底）':x.force?'（补缺）':x.source==='首胜'?'（首胜）':'')+'</span>').join('　'):'首次通关可得两件，最晚第 '+MAX_CLEARS+' 次集齐六个部位。')+'</div>'+
      '<p style="margin-top:.6em">'+(this.resultNote||'只打烬印时，计入保底，平均约 '+goldMean().toFixed(1)+' 次通关获得一件传说。')+'</p>';
  }
}
