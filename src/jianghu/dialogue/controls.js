import {buttonRects} from './paint.js';

// Scoped to one screenplay. The host drives time, audio, drawing and teardown.
export function controls(root,game,{draw,tone,muted,setMuted,leave,resetTime=()=>{}}){
  const $=id=>root.getElementById(id),v=game.v;
  let serial=-1,target=null,lastChoice=null;
  const buttons=()=>[...$('replies').querySelectorAll('button')];
  const add=(parent,tag,txt='',css='')=>{const e=document.createElement(tag);if(css)e.className=css;e.textContent=txt;parent.append(e);return e};
  function action(root,name,fn,css='action'){
    const b=add(root,'button',name,css);b.type='button';b.onclick=fn;return b;
  }
  function sync(){
    if(serial!==v.serial){
      const s=v.node;serial=v.serial;const stamp=v.serial;
      $('screenplay').toggleAttribute('data-end',!!s.end);
      $('spoken').textContent=[s.who,s.text,s.warning?(v.watched?'有人注视':'无人注视'):'',...(v.status||[]),s.aside].filter(Boolean).join('。');
      $('next').hidden=!!s.choices;$('replies').replaceChildren();
      $('help').textContent=s.end?'选择下一步':s.choices?(s.choices.length===1?'按 1 结束交谈':`按数字键 1 至 ${s.choices.length} 选择回答`):
        v.key==='opening'||v.key==='out'?'点击画面跳过转场':'点击画面或按空格继续　·　按住 Ctrl 快进已读对白';
      if(leave)$('help').textContent+='　·　Esc '+(s.warning?'收手':s.end?'合卷':'离开');
      buttonRects(v).forEach(({x,y,w,h},i)=>{
        const b=action($('replies'),'',e=>{
          if(e.detail>0&&lastChoice!==b)return;
          prize(i,stamp);lastChoice=null;
        },'');
        const [label,,,,note]=s.choices[i];
        b.setAttribute('aria-label',[i+1,label,note].filter(Boolean).join('　'));
        Object.assign(b.style,{left:x/16+'%',top:y/9+'%',width:w/16+'%',height:h/9+'%'});
        b.onpointerdown=()=>{lastChoice=b};
        b.onfocus=b.onpointermove=()=>{v.hover=i};
        b.onblur=b.onpointerleave=()=>{if(v.hover===i)v.hover=-1};
      });
    }
    $('next').hidden=!!v.node.choices&&v.line.done&&v.receipt.done;
    $('next').setAttribute('aria-label',!v.line.done||!v.receipt.done?'显示整句':'继续对白');
    buttons().forEach((b,i)=>{
      const choice=v.node.choices[i];
      b.disabled=v.age<.27||!!choice[3]||!!(choice[2]&&v.lock>0);
    });
  }
  function prize(i,stamp){const prev=v.serial;game.choose(i,stamp);if(prev!==v.serial){tone(330);sync();draw()}}
  function next(){if(v.panel)return;const k=v.key;game.advance();if(v.key!==k)tone(294,.023);sync();draw()}
  function automatic(){v.auto=!v.auto;v.gate=0;$('auto').setAttribute('aria-pressed',String(v.auto));$('auto').querySelector('span').textContent=v.auto?'自动中':'自动'}
  function history(root){
    if(!v.log.length)add(root,'p','尚未开口。');
    for(const [who,words] of v.log){const el=add(root,'div','','speech');add(el,'b',who);add(el,'span',words)}
    root.scrollTop=root.scrollHeight;
  }
  function settings(root){
    add(root,'h3','对白速度');const row=add(root,'div','','row');
    for(const [speed,name] of [[.7,'舒缓'],[1,'常速'],[1.65,'轻快'],[1000,'整句']]){
      const b=action(row,name,()=>{v.speed=speed;[...row.children].forEach(x=>x.setAttribute('aria-pressed',String(x===b)))});
      b.setAttribute('aria-pressed',String(v.speed===speed));
    }
    const box=add(root,'div','','settings');
    const toggle=(text,checked,onChange)=>{const label=add(box,'label'),q=add(label,'input');q.type='checkbox';q.checked=checked;q.onchange=()=>onChange(q.checked);add(label,'span',text)};
    toggle(leave?'游戏声音':'提示音',!muted(),on=>{setMuted(!on);if(on)tone()});toggle('减少动态',v.reduced,on=>{v.reduced=on;draw()});
    add(root,'h3','键鼠操作');add(root,'p','单击画面或按空格补全当前句，再按一次继续。遇到选择时，用鼠标或数字键作答。');
    add(root,'p','A 切换自动，L 回看，按住 Ctrl 快进已读对白。'+(leave?'交谈中按 Esc 离开，已结算的结果保留。':'Esc 返回。'));
    if(!leave)add(root,'p','这是独立演出稿。乡评和所得只在本次预览显示，随时可以关闭窗口。','note');
    const foot=add(root,'div','','tail');
    if(leave)action(foot,'结束交谈',leave);
    else action(foot,'从头再看',()=>{game.enter('opening');closePanel()});
    action(foot,'继续对话',closePanel,'action primary');
  }
  function openPanel(id){
    if(v.panel)return;
    v.fast=false;v.hover=-1;v.panel=true;target=root.activeElement;
    $('veil').hidden=false;$('bar').inert=$('next').inert=$('replies').inert=true;
    $('content').replaceChildren();$('content').scrollTop=0;
    $('panelTitle').textContent={history:'前言往语',menu:'展卷设置'}[id];
    ({history,menu:settings})[id]($('content'));
    $('close').focus({preventScroll:true});draw();
  }
  function closePanel(){
    v.panel=false;resetTime();$('veil').hidden=true;$('bar').inert=$('next').inert=$('replies').inert=false;
    if(target?.isConnected&&target!==document.body)target.focus({preventScroll:true});
    sync();draw();
  }
  function keys(e){
    if(e.altKey||e.metaKey||e.isComposing)return;
    if(v.panel){
      if(e.key==='Escape'){e.preventDefault();if(!e.repeat)closePanel()}
      else if(e.key==='Tab'){
        const controls=[...$('panel').querySelectorAll('button,input:not([hidden])')].filter(b=>!b.disabled);
        const first=controls[0],end=controls[controls.length-1];
        if(e.shiftKey&&root.activeElement===first){e.preventDefault();end.focus()}else if(!e.shiftKey&&root.activeElement===end){e.preventDefault();first.focus()}
      }
      return;
    }
    if(e.key==='Control'){v.fast=true;return}
    if(e.ctrlKey)return;
    if(e.key==='Tab'){
      const items=[...$('screenplay').querySelectorAll('#next:not([hidden]),#replies button:enabled,#bar button')];
      const i=items.indexOf(root.activeElement);
      e.preventDefault();items[i<0?(e.shiftKey?items.length-1:0):(i+items.length+(e.shiftKey?-1:1))].focus();
      return;
    }
    if(e.key===' '||e.key==='Enter'||e.code==='KeyF'){
      if(e.repeat){e.preventDefault();return}
      if(e.code==='KeyF'){e.preventDefault();if(!v.line.done||!v.receipt.done)next();return}
      if(root.activeElement?.closest?.('#replies button,#bar button')&&root.activeElement.matches(':focus-visible'))return;
      e.preventDefault();next();return;
    }
    if(e.repeat)return;
    if(/^[1-9]$/.test(e.key)){e.preventDefault();prize(+e.key-1,serial)}
    if(e.key==='Escape'){e.preventDefault();if(leave)leave();else openPanel('menu')}
    else if(e.code==='KeyM')setMuted(!muted());
    else if(e.code==='KeyL')openPanel('history');else if(e.code==='KeyA')automatic();
  }
  $('next').onclick=next;$('close').onclick=closePanel;$('auto').onclick=automatic;
  for(const id of ['menu','history'])$(id).onclick=()=>openPanel(id);
  $('veil').onclick=e=>{if(e.target===$('veil'))closePanel()};
  if(leave)$('menu').title='声音、文字与结束交谈';
  function release(){lastChoice=null;v.fast=false;resetTime()}
  return {sync,keys,release};
}
