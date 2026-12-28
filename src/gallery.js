import {InkLine,writeLine} from './ink-line.js';
import {realmLabel} from './chronicle/realms.js';
import valley from '../art/valley-wide.png';
import portrait from '../art/valley-tall.png';
import brush from '../art/brush.woff2';
import css from './gallery.css';
import {NAMES} from './archive.js';
import {Journey} from './growth.js';
import {decision,download,lifeText} from './scroll-ui.js';
import {modeName} from './scroll-record.js';

export async function prepare(){
  const style=document.createElement('style');style.textContent=css;document.head.append(style);
  const f=new FontFace('Scroll Brush','url('+brush+')');
  document.fonts.add(f);
  await f.load().catch(()=>{});
}
const digits=['壹','贰','叁'];
const pen='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 7a3 3 0 0 1 3-3h15v14H6a3 3 0 0 0 0 6M3 7v13M7 4v14M11 9h7m-7 4h5M5 21h16"/></svg>';
const elapsed=n=>[Math.floor(n/3600),Math.floor(n/60)%60,Math.floor(n)%60].map(i=>String(i).padStart(2,'0')).join(':');
export function gallery(book,onPlay,sound,onPreview){
  const root=document.createElement('section');
  root.id='gallery';
  // Two separate paintings share the same cliff. Crop only the edges, never stretch the figure.
  root.innerHTML=`<picture class="valley"><source media="(max-aspect-ratio: 21/20)" srcset="${portrait}"><img alt="" src="${valley}"></picture>
    <div id="leaves"></div><div class="sheet">
    <i class="roller top"></i><i class="roller bottom"></i>
    <h1>画中行<span class="seal">侠<br>客</span></h1>
    <div class="rule">选择画卷</div><div class="slots"></div>
    <div class="ways"><button class="manage"></button><button class="drawer-toggle" type="button" aria-expanded="false">试游与试穿</button>
      <div class="trial-actions" hidden><button class="jianghu" title="试游五地据点、野外奇遇和三类宝藏。临时画卷不写入存档。">江湖试游</button><button class="visit" title="引气十重侠客，古枫旁起步。本次试游不写入画卷。">丹枫谷试游</button><button class="ferry" title="凡身圆满，试闯沉钟渡。临时画卷不写入画卷。">沉钟渡试游</button><button class="showcase" title="结印十重临时侠客，试穿十二套行装并实战，不写入画卷">行装试穿</button></div></div><div class="hint"></div></div>`;
  const leaves=root.querySelector('#leaves');
  for(let i=0;i<16;i++){
    const leaf=document.createElement('i');
    leaf.style.cssText='left:'+((i*37)%97)+'%;animation-delay:-'+(i*1.53)+'s;animation-duration:'+(11+i%5*1.4)+'s;opacity:'+(i%4+1)*.18;
    leaves.append(leaf);
  }
  const hint=root.querySelector('.hint'),heading=root.querySelector('.rule');
  const slots=root.querySelector('.slots'),button=root.querySelector('.manage');
  const shortcuts=matchMedia('(pointer:coarse)').matches?
    '<span>左侧移动　·　按住挥剑　·　点「弹」格挡</span><span>寻枫可追踪古枫　·　点归卷保存返回</span>':
    '<span>WASD 移动　左键挥剑　右键弹反　Shift 闪避　Q / E 武学</span><span>空格 蓄势（落日）　R 服药　F 交互　L 见闻　T 山河图</span><span>Tab 行囊　P 暂停　Esc 存档返回</span>';
  const visit=root.querySelector('.visit');
  const showcase=root.querySelector('.showcase');
  const ferry=root.querySelector('.ferry');
  const jianghu=root.querySelector('.jianghu');
  const drawerToggle=root.querySelector('.drawer-toggle');
  const trialActions=root.querySelector('.trial-actions');
  drawerToggle.onclick=()=>{
    const open=trialActions.hidden;
    trialActions.hidden=!open;
    drawerToggle.setAttribute('aria-expanded',String(open));
    drawerToggle.textContent=open?'收起试游与试穿':'试游与试穿';
  };
  jianghu.onclick=()=>{
    if(mode!=='pick')return;
    sound.unlock();
    if(onPlay(null,{raw:null,data:null,jianghu:true})!==false)root.hidden=true;
  };
  ferry.onclick=()=>{
    if(mode!=='pick')return;
    sound.unlock();
    if(onPlay(null,{data:null,raw:null,ferry:true})!==false)root.hidden=true;
  };
  showcase.onclick=()=>{
    if(mode!=='pick')return;
    sound.unlock();
    if(onPlay(null,{raw:null,showcase:true})!==false)root.hidden=true;
  };
  visit.onclick=()=>{
    if(mode!=='pick')return;
    sound.unlock();
    if(onPlay(null,{data:null,raw:null,visit:true})===false)return;
    root.hidden=true;toast(matchMedia('(pointer:coarse)').matches?'向上推摇杆，靠近古枫触印 · 试游不存档':'丹枫谷试游 · 沿路向北按 F 触印，本次不存档');
  };
  const notice=document.createElement('div');
  notice.id='notice';notice.hidden=true;notice.setAttribute('role','status');
  document.body.append(root,notice);
  let mode='pick',files=[],timer,caption=null;
  function message(text){
    clearTimeout(timer);
    const line=new InkLine(text,.031);
    notice.hidden=false;caption={line,render:writeLine(notice,line),linger:2.65};
  }
  function tick(dt,still){
    if(!caption||notice.hidden||!document.hasFocus())return;
    if(caption.line.tick(dt,still))caption.render();
    if(caption.line.done&&(caption.linger-=dt)<=0){notice.hidden=true;caption=null}
  }
  function toast(msg,sticky=false){
    clearTimeout(timer);caption=null;notice.hidden=false;notice.removeAttribute('aria-label');notice.textContent=msg;
    if(!sticky)timer=setTimeout(()=>notice.hidden=true,3300);
  }
  const summary=d=>d?`${realmLabel(new Journey(d.run).level,d.saga?.world)}　·　沉钟渡 ${Math.min(3,d.passage?.stage||0)} / 3　·　第 ${d.schema} 版\n${new Date(d.updated).toLocaleString('zh-CN')}`:'空位';
  let busy=false;
  async function locked(i,fn){
    if(busy)return;
    busy=true;root.inert=true;
    try{
      await book.acquire(i);
      if(await fn()!==true)book.close();
    }catch(e){
      book.close();toast(e.message?.startsWith('其他窗口')?e.message:'未能写入，请检查剩余空间和画卷状态',true);
      show(mode==='pick'?'pick':'manage');
    }finally{root.inert=false;busy=false}
  }
  function open(i,quick=false){
    const item=files[i];
    if(!item||item.damaged||mode!=='pick'||busy)return;
    sound.unlock();
    if(item.ended)return decision('回看生平',lifeText(NAMES[i],item.ended),[['返回选卷'],['导出生平',()=>backup(i)]]);
    const play=mode=>locked(i,()=>{
      notice.hidden=true;
      if(onPlay(i,{...item,mode})===false){toast('正在恢复画面，请稍候再打开',true);return false}
      root.hidden=true;return true;
    });
    if(item.legacy){
      const count=item.data.kit?.stacks?.length??item.data.kit?.gear?.filter(n=>n>=0).length??0;
      return decision('升级旧版画卷',`${NAMES[i]}　·　行装 ${count} 种\n${summary(item.data)}\n升级为普通卷，原件保留在旧版。两版进度各自保存。`,
        [['取消'],['升级并继续',()=>play('normal'),'primary']]);
    }
    if(item.data||quick)return play(item.data?.scroll?.mode??'normal');
    const ordinary=()=>play('normal');
    const warn=()=>decision('立下绝命卷','山野身亡后，此人不可再续。副本落败仍可重试。\n仅保留生平，不能导出续玩备份。',[
      ['返回普通画卷',()=>open(i)],['我已了解，立下绝命卷',()=>play('permadeath'),'danger']]);
    decision('新建 · '+NAMES[i],'普通画卷可重生并保留行装和地图。\n绝命画卷在山野身亡后永久结束。',[
      ['普通画卷',ordinary,'primary'],['绝命画卷',warn,'danger'],['取消']]);
  }
  function remove(i){
    mode='confirm';button.style.visibility='hidden';heading.textContent='删除档案';
    slots.innerHTML='<div class="dialog" role="alertdialog"><strong>删除「'+NAMES[i]+'」？</strong><p>境界、碎片、行囊与地图记录将永久清除。<br>其他画卷不受影响。</p><div class="actions"><button>取消</button><button class="danger">确认删除</button></div></div>';
    const [cancel,confirm]=slots.querySelectorAll('button');
    cancel.onclick=()=>show('manage');cancel.focus();
    slots.querySelector('p').textContent='清空当前画卷后方可复用。旧版来源与已有普通备份仍会保留。';
    confirm.onclick=()=>locked(i,()=>{book.remove(i,files[i].raw);toast('已清空「'+NAMES[i]+'」');show('manage')});
  }
  function backup(i){
    if(files[i].data?.scroll?.mode==='permadeath')return;
    download((book.preview?'预览-':'')+NAMES[i]+(files[i].ended?'-生平':''),files[i].raw);
  }
  function recover(i){
    const b=book.backup(i);if(!b)return show('manage');
    const empty=files.findIndex(f=>f.raw===null);
    const actions=[['返回'],['导出副本',()=>download(NAMES[i]+'-副本',b.raw)]];
    if(empty>=0)actions.push(['恢复至'+NAMES[empty],()=>locked(empty,()=>{
      book.import(empty,b.raw);show('manage');toast('已恢复到空位，原画卷保持不变');
    }),'primary']);
    decision('普通画卷副本',`当前　${files[i].damaged?'无法辨读':files[i].ended?'已终':summary(files[i].data)}\n副本　${summary(b.data)}\n`+
      (empty>=0?'仅可恢复到空位':'暂无空位，可先导出副本'),actions);
  }
  function load(i){
    const file=document.createElement('input');file.type='file';file.accept='.json';
    file.onchange=async()=>{
      const f=file.files[0];if(!f)return;
      try{
        if(f.size>5000000)throw Error();
        const text=await f.text();
        await locked(i,()=>{book.import(i,text);toast('已导入「'+NAMES[i]+'」')});
      }catch{toast('未导入，请检查备份文件和空位')}
      show('manage');
    };
    file.click();
  }
  function show(next='pick'){
    mode=next;root.hidden=false;button.style.visibility='visible';
    const manage=mode==='manage';trialActions.hidden=true;drawerToggle.hidden=manage;drawerToggle.setAttribute('aria-expanded','false');drawerToggle.textContent='试游与试穿';
    jianghu.hidden=ferry.hidden=visit.hidden=showcase.hidden=manage;
    heading.textContent=book.preview?(manage?'管理预览档案':'预览画卷 · 独立存档'):(manage?'管理档案':'选择画卷');
    slots.innerHTML='';
    button.innerHTML=manage?'返回画卷':pen+'管理档案';
    hint.innerHTML=manage?'仅可导入空位　·　删除前建议导出备份':shortcuts;
    try{files=NAMES.map((_,i)=>book.read(i))}
    catch{
      mode='locked';jianghu.hidden=ferry.hidden=visit.hidden=showcase.hidden=true;heading.textContent='本地存储不可用';button.style.visibility='hidden';
      slots.innerHTML='<div class="dialog"><p>浏览器禁止了本地存储。<br>请允许保存本地数据，或仅体验本局。</p><div class="actions"><button>重新读取</button><button>临时游玩</button></div></div>';
      const [retry,guest]=slots.querySelectorAll('button');
      retry.onclick=()=>show();guest.onclick=()=>{sound.unlock();onPlay(null,{data:null,raw:null});root.hidden=true};
      return;
    }
    files.forEach(({data,damaged,ended,legacy},i)=>{
      const row=document.createElement('div');
      const filled=!!data||damaged||!!ended,hard=ended||data?.scroll?.mode==='permadeath';
      row.className='slot'+(filled?' populated':'')+(hard?' hard':'')+(manage?' managing':'');
      const line=data?.saga?' · 主线进行中':data?' · 待接入主线':'';
      const label=damaged?'档案异常，请先备份':ended?'绝命画卷 · 已终':data?(legacy?'旧卷':modeName(data.scroll.mode))+' · '+realmLabel(new Journey(data.run).level,data.saga?.world)+line+' · '+elapsed(data.elapsed)+(data.run.choices?' 待选':''):'';
      const action=manage||damaged?'':'<span class="enter">'+(ended?'生平':legacy?'升级':data?'继续主线':'开始第一卷')+'</span>';
      row.innerHTML='<button class="entry" data-slot="'+i+'"><span class="chap">'+digits[i]+'</span><span class="titles"><b>'+NAMES[i]+'</b>'+(label?'<small>'+label+'</small>':'')+'</span>'+action+'</button>';
      const entry=row.querySelector('.entry');
      entry.disabled=manage||!!damaged;entry.onclick=()=>open(i);
      if(!entry.disabled)entry.onpointerenter=entry.onfocus=()=>onPreview(data);
      function act(label,fn,danger=false){
        const b=document.createElement('button');b.className='act'+(danger?' danger':'');
        b.textContent=label;b.onclick=()=>fn(i);row.append(b);
      }
      if(manage){
        if(book.backup(i))act('副本',recover);
        if(filled){if(!hard||ended)act(ended?'生平':'导出',backup);act('清空',remove,true)}else act('导入',load);
      }
      slots.append(row);
    });
    if(!manage){
      const latest=files.filter(f=>f.data).sort((a,b)=>b.data.updated-a.data.updated)[0];
      if(latest||files.some(f=>!f.damaged))onPreview(latest?.data);
    }
  }
  function key(k){
    if(mode==='pick'&&/^Digit[123]$/.test(k))open(+k[5]-1,true);
    if(k==='Escape'&&mode!=='pick')show(mode==='confirm'?'manage':'pick');
  }
  button.onclick=()=>show(mode==='manage'?'pick':'manage');
  return {show,key,toast,message,tick,dismiss(){clearTimeout(timer);caption=null;notice.hidden=true},hide:()=>{root.hidden=true},visible:()=>!root.hidden};
}
