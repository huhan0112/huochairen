import valley from '../art/valley-wide.png';
import portrait from '../art/valley-tall.png';
import brush from '../art/brush.woff2';
import css from './gallery.css';
import {NAMES} from './archive.js';
import {Journey} from './growth.js';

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
    <div class="ways"><button class="manage"></button><button class="jianghu" title="试游五地据点、野外奇遇和三类宝藏。临时画卷不写入存档。">江湖试游</button><button class="visit" title="30 级侠客，古枫旁起步。本次试游不写入画卷。">丹枫谷试游</button><button class="ferry" title="十级圆满，试闯沉钟渡。临时画卷不写入存档">沉钟渡试游</button><button class="showcase" title="60 级临时侠客，试穿十二套行装并实战，不写入画卷">行装试穿</button></div><div class="hint"></div></div>`;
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
    '<span>WASD 移动　左键挥剑　右键弹反　Shift 闪避　Q / E 武学</span><span>F 交互　L 见闻　T 山河图　Tab 行囊　Esc 存档返回</span>';
  const visit=root.querySelector('.visit');
  const showcase=root.querySelector('.showcase');
  const ferry=root.querySelector('.ferry');
  const jianghu=root.querySelector('.jianghu');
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
  let mode='pick',files=[],timer;
  function toast(msg,sticky=false){
    clearTimeout(timer);notice.hidden=false;notice.textContent=msg;
    if(!sticky)timer=setTimeout(()=>notice.hidden=true,3300);
  }
  function open(i){
    const item=files[i];
    if(!item||item.damaged||mode!=='pick')return;
    sound.unlock();
    try{
      notice.hidden=true;
      if(onPlay(i,item)===false){toast('正在恢复画面，请稍候再打开',true);return}
      root.hidden=true;
    }catch(e){toast('打开失败，请在管理档案中备份这份画卷');console.warn(e)}
  }
  function remove(i){
    mode='confirm';button.style.visibility='hidden';heading.textContent='删除档案';
    slots.innerHTML='<div class="dialog" role="alertdialog"><strong>删除「'+NAMES[i]+'」？</strong><p>等级、碎片、行囊与地图记录将永久清除。<br>其他画卷不受影响。</p><div class="actions"><button>取消</button><button class="danger">确认删除</button></div></div>';
    const [cancel,confirm]=slots.querySelectorAll('button');
    cancel.onclick=()=>show('manage');cancel.focus();
    confirm.onclick=()=>{
      try{book.remove(i,files[i].raw);toast('已删除「'+NAMES[i]+'」')}
      catch{toast('档案已变化，删除已取消')}
      show('manage');
    };
  }
  function backup(i){
    const a=document.createElement('a');
    a.download=(book.preview?'画中行-预览-':'画中行-')+NAMES[i]+'-'+new Date().toISOString().slice(0,10)+'.json';
    a.href=URL.createObjectURL(new Blob([files[i].raw],{type:'application/json'}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  }
  function load(i){
    const file=document.createElement('input');file.type='file';file.accept='.json';
    file.onchange=async()=>{
      const f=file.files[0];if(!f)return;
      try{
        if(f.size>5000000)throw Error();
        book.import(i,await f.text());
        toast('已导入「'+NAMES[i]+'」');
      }catch{toast('未导入，请检查备份文件和空位')}
      show('manage');
    };
    file.click();
  }
  function show(next='pick'){
    mode=next;root.hidden=false;button.style.visibility='visible';
    const manage=mode==='manage';jianghu.hidden=ferry.hidden=visit.hidden=showcase.hidden=manage;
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
    files.forEach(({data,damaged},i)=>{
      const row=document.createElement('div');
      const filled=!!data||damaged;
      row.className='slot'+(filled?' populated':'');
      const label=damaged?'档案异常，请先备份':data?new Journey(data.run).level+' 级　·　'+elapsed(data.elapsed)+(data.run.choices?'　待选碎片':''):'';
      const action=manage||damaged?'':'<span class="enter">'+(data?'继续':'新建')+'</span>';
      row.innerHTML='<button class="entry" data-slot="'+i+'"><span class="chap">'+digits[i]+'</span><span class="titles"><b>'+NAMES[i]+'</b>'+(label?'<small>'+label+'</small>':'')+'</span>'+action+'</button>';
      const entry=row.querySelector('.entry');
      entry.disabled=manage||!!damaged;entry.onclick=()=>open(i);
      if(!entry.disabled)entry.onpointerenter=entry.onfocus=()=>onPreview(data);
      function act(label,fn,danger=false){
        const b=document.createElement('button');b.className='act'+(danger?' danger':'');
        b.textContent=label;b.onclick=()=>fn(i);row.append(b);
      }
      if(manage){
        if(filled){act('导出',backup);act('删除',remove,true)}else act('导入',load);
      }
      slots.append(row);
    });
    if(!manage){
      const latest=files.filter(f=>f.data).sort((a,b)=>b.data.updated-a.data.updated)[0];
      if(latest||files.some(f=>!f.damaged))onPreview(latest?.data);
    }
  }
  function key(k){
    if(mode==='pick'&&/^Digit[123]$/.test(k))open(+k[5]-1);
    if(k==='Escape'&&mode!=='pick')show(mode==='confirm'?'manage':'pick');
  }
  button.onclick=()=>show(mode==='manage'?'pick':'manage');
  return {show,key,toast,dismiss(){clearTimeout(timer);notice.hidden=true},hide:()=>{root.hidden=true},visible:()=>!root.hidden};
}
