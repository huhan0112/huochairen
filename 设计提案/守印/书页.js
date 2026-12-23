import alea from 'alea';
import {qualities,trials,field,collection,slots,settle,filled,pct,empty,dressed,LIMIT,goldMean,COOLDOWN,DROUGHT,MAX_CLEARS} from './掉落.js';
import {example} from './试炼.js';
import {bonus,amount,labels} from '../试装.js';
import {fmt} from '../../src/growth.js';
const $=id=>document.getElementById(id);
const qs=qualities;
const cssRank=q=>'style="color:'+qs[q].ink+'"';
export function icon(i,q=-1){
  return '<span class="medal '+(q<0?'empty':'')+'" style="--pos:'+((i%3)*50)+'% '+Math.floor(i/3)*100+'%;'+(q<0?'':'--tint:'+qs[q].ink+';--glint:'+qs[q].light)+'"><i class="art"></i></span>';
}
const stat=(i,q)=>labels[slots[i].stat]+' '+amount(slots[i].stat,slots[i].values[q]);
const n=v=>v.toLocaleString('zh-CN');
const on=(yes)=>' aria-pressed="'+yes+'"';
const choose=(k,d)=>trials.map((t,j)=>'<button data-'+k+'="'+j+'"'+on(j===d)+'>'+t.name+'</button>').join('');
function oddsRow(t){
  return t.odds.map((r,i)=>'<td '+cssRank(i)+'>'+pct(r)+'</td>').join('');
}
export function rewardTile(item){
  const {i,q,pity,force,source,before,upgrade}=item;
  const reason=pity?'传说保底':force?'补齐缺位':source==='首胜'?'首胜加赠':before<0?'新部位':upgrade?'品质提升':'同款入囊';
  return '<div>'+icon(i,q)+'<h3>'+slots[i].name+'</h3><p '+cssRank(q)+'>'+qs[q].name+' · '+stat(i,q)+'</p><em>'+reason+'</em></div>';
}
export class Book{
  constructor(state,refresh,notify){
    this.state=state;this.refresh=refresh;this.notify=notify;
    this.rng=alea('maple-ledger',Date.now());this.sim=collection();this.sampleTier=0;this.slot=0;
    $('folio').onclick=e=>this.command(e.target.closest('button'));
  }
  command(b){
    if(!b||b.disabled)return;
    const k=b.dataset,s=this.state;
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
    if('slot' in k){this.slot=+k.slot;this.show('bag',false)}
    if('gear' in k){
      const i=this.slot,q=+k.gear;if(!s.book.piles[i][q])return;
      const remove=s.gear[i]===q;s.gear[i]=remove?-1:q;
      this.notify((remove?'已卸下':'已穿戴')+' · '+slots[i].name);
      this.show('bag',false);this.refresh();
    }
    if('best' in k){
      const any=s.gear.some(q=>q>=0),all=s.book.best.every((q,i)=>s.gear[i]===q);
      s.gear=any&&all?empty():s.book.best.slice();
      this.show('bag',false);this.refresh();
    }
  }
  show(type,initial=true){
    const s=this.state;
    if(initial){
      this.sampleTier=s.d;
      if(type==='bag')this.slot=Math.max(0,s.book.best.findIndex(i=>i>=0));
      $('pages').querySelector('.paper').scrollTop=0;
    }
    $('pageName').textContent=type==='loot'?'掉落簿':'行囊';
    $('pageKicker').textContent='丹 枫 谷　 /　'+(type==='loot'?'枫 印 拾 遗':'行 旅 六 件');
    document.querySelectorAll('.tabs [data-show]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.show===type));
    const paper=$('folio');
    if(type==='loot'){
      paper.innerHTML='<div class="bookCols"><section><h3>每次守印，必得一件</h3>'+
        '<table class="ledger"><thead><tr><th>难度</th>'+qs.map((q,i)=>'<th><span class="legend" '+cssRank(i)+'><i></i>'+q.name+'</span></th>').join('')+
        '</tr></thead><tbody>'+trials.map((t,i)=>'<tr class="'+(i===s.d?'sel':'')+'"><td>'+t.name+' <small>Lv.'+t.level+'</small></td>'+oddsRow(t)+'</tr>').join('')+
        '</tbody></table><p>表中为基础概率。首次通关再送一件不同部位的白装，三档共用一次。</p>'+
        '<dl class="details"><dt>补缺</dt><dd>连续两次主奖励都是已有部位，下一件从缺少的部位中等概率抽取。不同品质可混穿成套。</dd>'+
        '<dt>传说</dt><dd>烬印最多 '+LIMIT+' 次必出传说，出金重计。金装集齐前不重复，换难度保留计数。</dd>'+
        '<dt>失守</dt><dd>失败不发装备，保留首胜和保底。守印不叠加野外掉落。</dd></dl>'+
        '<hr><h3>野外偶得 <small class="note">　拟定</small></h3>'+
        '<p style="margin-top:.5em">墨灵、狐影每只 '+pct(field[0].chance)+'，精英 '+pct(field[1].chance)+'。掉装后间隔 '+COOLDOWN+' 秒，累计战斗 '+(DROUGHT/60)+' 分钟未出，下一只精英必掉。野外规则尚未接入正式游戏。</p>'+
        '</section><section id="sim"></section></div>';
      this.updateSim();return;
    }
    const b=s.book,g=s.gear,slot=this.slot,item=slots[slot],count=filled(g),all=g.every((q,i)=>b.best[i]===q);
    const stats=dressed(example(s.d).stats,g),none=!filled(b.best);
    const pile=b.piles[slot];
    paper.innerHTML='<div class="bookCols"><section><div class="sub"><h3>行旅六件</h3><span>已拾得 '+filled(b.best)+' / 6　·　已穿戴 '+count+' / 6</span></div>'+
      '<div class="bagGrid">'+slots.map((piece,i)=>{
        const q=g[i]>=0?g[i]:b.best[i],amt=b.piles[i].reduce((x,y)=>x+y,0);
        return '<button data-slot="'+i+'"'+on(i===slot)+'>'+icon(i,q).replace('</span>',(g[i]>=0?'<span class="mark">已穿</span>':'')+'</span>')+
          '<b>'+piece.name+'</b><small>'+(q<0?'尚未拾得':qs[q].name+' · 共 '+amt+' 件')+'</small></button>';
      }).join('')+'</div><div class="sub"><button class="red" data-best '+(none?'disabled':'')+'>'+(all&&count?'全部卸下':'穿戴最优')+'</button><span>守印成功 '+b.total+' 次　·　烬印计数 '+b.dry+' / '+LIMIT+'</span></div>'+
      '<hr><p>同部位按品质叠放。沿用行旅外观，数值下场生效。关闭或刷新试玩页后重置。</p></section>'+
      '<section><div class="sub"><h3>'+item.name+'</h3><span>'+item.label+'</span></div><p style="margin-top:.35em">'+item.flavor+'</p>'+
      '<div class="gearRows">'+qs.map((q,j)=>'<div><span class="legend" '+cssRank(j)+'><i></i>'+q.name+'</span><span>'+stat(slot,j)+'</span><small>×'+pile[j]+'</small><button data-gear="'+j+'" '+(pile[j]?'':'disabled')+'>'+(g[slot]===j?'卸下':pile[j]?'穿戴':'未得')+'</button></div>').join('')+
      '</div><h3>行旅 · '+count+' / 6</h3><div class="sets">'+bonus.map(([num,k,v])=>'<div class="'+(count>=num?'on':'')+'">'+(count>=num?'◆':'◇')+' '+num+'件　'+labels[k]+amount(k,v)+'</div>').join('')+
      '</div><hr><div class="sub"><h3>入谷属性</h3><span>'+trials[s.d].level+' 级 · '+trials[s.d].name+'试客</span></div>'+
      '<div class="statsGrid">'+[['life','生命'],['power','物攻'],['speed','攻速'],['crit','暴击'],['armor','防御']].map(([k,title])=>'<div><small>'+title+'</small><b>'+fmt(stats[k])+(['speed','crit'].includes(k)?'%':'')+'</b></div>').join('')+
      '</div><p style="margin-top:.8em">素铁剑沿用青溪招式。战斗时换回原剑，素铁剑的物攻和对应套装加成随之卸下。</p></section></div>';
  }
  updateSim(){
    const b=this.sim,d=this.sampleTier,last=this.recent;
    document.querySelectorAll('.ledger tbody tr').forEach((row,i)=>row.classList.toggle('sel',i===d));
    $('sim').innerHTML='<div class="sub"><h3>模拟掉落</h3><span>不计入行囊</span></div>'+
      '<div class="switches">'+choose('sample',d)+'</div><p>每次模拟代表一次成功守印，首胜赠礼和保底均按实战规则结算。</p>'+
      '<div class="buttons"><button class="red" data-roll="1">一次</button><button class="red" data-roll="10">十次</button><button class="red" data-roll="1000">千次</button><button data-reset-sim>重置</button></div>'+
      '<div class="sub"><span>共 '+n(b.total)+' 次　·　加赠 '+b.gifts+' 件</span><span>烬印计数 '+b.dry+' / '+LIMIT+'</span></div>'+
      '<div class="simTotals">'+qs.map((q,j)=>'<div '+cssRank(j)+'><b>'+n(b.earned[j])+'</b><small>'+q.name+'</small></div>').join('')+
      '</div><hr><div class="sub"><h3>已得部位</h3><span>'+filled(b.best)+' / 6　·　补缺 '+b.forced+' 次</span></div>'+
      '<div class="icons">'+b.best.map((q,i)=>icon(i,q)).join('')+'</div><div class="note">展示各部位最高品质。传说保底已生效 '+b.rarePity+' 次。</div>'+
      '<div class="simList"><b>'+(last?'最近一次':'从零开始收集')+'</b>'+(last?last.map(x=>'<span '+cssRank(x.q)+'>'+qs[x.q].name+' · '+slots[x.i].name+(x.pity?'（保底）':x.force?'（补缺）':x.source==='首胜'?'（首胜）':'')+'</span>').join('　'):'首次通关可得两件，最晚第 '+MAX_CLEARS+' 次集齐六个部位。')+'</div>'+
      '<p style="margin-top:.6em">'+(this.resultNote||'只打烬印时，计入保底，平均约 '+goldMean().toFixed(1)+' 次通关获得一件传说。')+'</p>';
  }
}
