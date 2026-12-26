'use strict';
(async()=>{
  const $=id=>document.getElementById(id),R=Riverside;
  const images={},screen=$('screen'),ctx=screen.getContext('2d',{alpha:false});
  const game=R.makePlay(),v=game.v;
  let paint,tab='',serial=-1,last=0,target=null,mute=false,audio=null,tryShot='call',lastChoice=null;
  let baseConfig=R.suit(2),readNotice='';
  const buttons=()=>[...$('replies').querySelectorAll('button')];
  const add=(parent,tag,txt='',css='')=>{const e=document.createElement(tag);if(css)e.className=css;e.textContent=txt;parent.append(e);return e};
  function action(root,name,fn,css='action'){
    const b=add(root,'button',name,css);b.type='button';b.onclick=fn;return b;
  }
  function tone(f=392,a=.045){
    if(mute||!window.AudioContext||document.hidden)return;
    try{
      if(!audio){if(!navigator.userActivation?.hasBeenActive)return;audio=new AudioContext()}
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const t=audio.currentTime;
      for(const [mult,gain,delay] of [[1,a,0],[2.001,a*.22,0],[1.5,a*.5,.083]]){
        const osc=audio.createOscillator(),vol=audio.createGain();osc.type='sine';osc.frequency.value=f*mult;
        vol.gain.setValueAtTime(0,t+delay);vol.gain.linearRampToValueAtTime(gain,t+delay+.013);
        vol.gain.exponentialRampToValueAtTime(.0001,t+delay+.61);osc.connect(vol).connect(audio.destination);
        osc.start(t+delay);osc.stop(t+delay+.66);
      }
    }catch{mute=true}
  }
  function draw(){
    if(tab==='costume'){
      const key=tryShot,proxy={...v,key,node:R.story[key],age:key==='opening'?.11:2,lit:1,hover:-1,finish:'',reduced:false,prev:null};
      paint(ctx,proxy);
    }else paint(ctx,v);
  }
  function sync(){
    if(serial!==v.serial){
      const s=v.node;serial=v.serial;const stamp=v.serial;
      $('spoken').textContent=[s.who,s.text,s.warning?(v.watched?'有人注视':'无人注视'):'',...(v.status||[])].filter(Boolean).join('。');
      $('next').hidden=!!s.choices;$('replies').replaceChildren();
      $('help').textContent=s.end?'选择下一步':s.choices?`按数字键 1 至 ${s.choices.length} 选择回答`:
        v.key==='opening'||v.key==='out'?'点击画面跳过转场':'点击画面或按空格继续　·　按住 Ctrl 快进已读对白';
      R.buttonRects(v).forEach(({x,y,w,h},i)=>{
        const b=action($('replies'),'',e=>{
          if(e.detail>0&&lastChoice!==b)return;
          prize(i,stamp);lastChoice=null;
        },'');
        b.setAttribute('aria-label',(i+1)+'　'+s.choices[i][0]);
        Object.assign(b.style,{left:x/16+'%',top:y/9+'%',width:w/16+'%',height:h/9+'%'});
        b.onpointerdown=()=>{lastChoice=b};
        b.onfocus=b.onpointermove=()=>{v.hover=i};
        b.onblur=b.onpointerleave=()=>{if(v.hover===i)v.hover=-1};
      });
    }
    buttons().forEach((b,i)=>{b.disabled=v.age<.27||!!(v.node.choices[i][2]&&v.lock>0)});
  }
  function prize(i,stamp){const prev=v.serial;game.choose(i,stamp);if(prev!==v.serial){tone(330);sync();draw()}}
  function next(){if(v.panel)return;const k=v.key;game.advance();if(v.key!==k)tone(294,.023);sync();draw()}
  function automatic(){v.auto=!v.auto;v.gate=0;$('auto').setAttribute('aria-pressed',String(v.auto));$('auto').querySelector('span').textContent=v.auto?'自动中':'自动'}
  function setCostume(config,clear=true){if(clear)readNotice='';game.equip(config);draw();refreshWardrobe()}
  const looks=[],weapons=[],fields=[],cameras=[];
  function refreshWardrobe(){
    const p=v.config;
    looks.forEach((b,i)=>b.setAttribute('aria-pressed',String(p.pieces.every(q=>q===i))));
    weapons.forEach((b,i)=>b.setAttribute('aria-pressed',String(p.weapon===i)));
    fields.forEach((select,i)=>{select.value=String(p.pieces[i])});
    cameras.forEach(([id,b])=>b.setAttribute('aria-pressed',String(tryShot===id)));
    if($('feedback'))$('feedback').textContent=readNotice||'仅在本页试穿。普通画卷可读取装备和幻化，文件留在本机，关闭页面后清空。';
  }
  function wardrobe(root){
    looks.length=weapons.length=fields.length=cameras.length=0;
    const shotRoot=add(root,'div','','row');shotRoot.style.gridTemplateColumns='repeat(3,1fr)';
    for(const [key,caption] of [['call','肩背'],['give','递物'],['opening','全身']]){
      const b=action(shotRoot,caption,()=>{tryShot=key;draw();refreshWardrobe()},'');cameras.push([key,b]);
    }
    add(root,'h3','行装');const grid=add(root,'div','','skins');
    R.names.forEach((name,i)=>{
      const b=action(grid,i?name:'卸下',()=>setCostume(R.suit(i,v.config.weapon)),'');looks.push(b);
    });
    add(root,'h3','兵器');const arms=add(root,'div','','row');
    R.blades.forEach(({name},i)=>weapons.push(action(arms,name,()=>setCostume({...v.config,weapon:i,glamour:false}),'') ));
    add(root,'h3','分件试穿');const all=add(root,'div','','slots');
    R.slotNames.forEach((name,i)=>{
      const label=add(all,'label',name),select=add(label,'select');fields.push(select);
      R.names.forEach((_,j)=>{const option=add(select,'option',R.pieceLabel(j,i));option.value=j});
      select.onchange=()=>{const pieces=v.config.pieces.slice();pieces[i]=+select.value;
        if(i===2)tryShot='give';else if(i===3||i===4)tryShot='opening';else tryShot='call';
        setCostume({...v.config,pieces,glamour:i===5?!!pieces[5]:v.config.glamour});
      };
    });
    const foot=add(root,'div','','tail'),file=add(foot,'input');file.type='file';file.accept='.json,application/json';file.hidden=true;
    const show=add(root,'p','','note');show.id='feedback';show.setAttribute('aria-live','polite');
    file.onchange=async()=>{
      const f=file.files?.[0];if(!f)return;file.value='';
      try{
        if(f.size>16*1024*1024)throw Error();
        const cfg=R.fromScroll(JSON.parse((await f.text()).replace(/^\uFEFF/,'')));
        if(tab!=='costume'||!file.isConnected)return;
        baseConfig=cfg;readNotice='已按这份普通画卷的穿戴和幻化更新外观。';tryShot='call';setCostume(cfg,false);
      }catch{show.textContent='无法读取这份行装。请选择普通画卷导出的第 5 至 8 版 JSON 文件。'}
    };
    action(foot,'读取普通画卷',()=>file.click());action(foot,'恢复行装',()=>setCostume(baseConfig));action(foot,'继续对话',closePanel,'action primary');
    refreshWardrobe();
  }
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
    toggle('提示音',!mute,on=>{mute=!on;if(on)tone()});toggle('减少动态',v.reduced,on=>{v.reduced=on;draw()});
    add(root,'h3','键鼠操作');add(root,'p','单击画面或按空格补全当前句，再按一次继续。遇到选择时，用鼠标或数字键作答。');
    add(root,'p','A 切换自动，L 回看，C 试穿，Esc 返回。按住 Ctrl 跳过读过的对白。');
    add(root,'p','这是独立演出稿。行装、乡评和所得只在本次预览显示，随时可以关闭窗口。','note');
    const foot=add(root,'div','','tail');action(foot,'从头再看',()=>{game.enter('opening');closePanel()});action(foot,'继续对话',closePanel,'action primary');
  }
  function openPanel(id){
    if(v.panel)return;
    v.fast=false;v.hover=-1;tab=id;v.panel=true;target=document.activeElement;
    $('veil').hidden=false;$('bar').inert=$('next').inert=$('replies').inert=true;
    $('content').replaceChildren();$('content').scrollTop=0;
    $('panelTitle').textContent={costume:'行装入画',history:'前言往语',menu:'展卷设置'}[id];
    if(tab==='costume')tryShot='call';({costume:wardrobe,history,menu:settings})[id]($('content'));
    $('close').focus({preventScroll:true});draw();
  }
  function closePanel(){
    tab='';v.panel=false;last=0;$('veil').hidden=true;$('bar').inert=$('next').inert=$('replies').inert=false;
    if(target?.isConnected&&target!==document.body)target.focus({preventScroll:true});
    sync();draw();
  }
  function keys(e){
    if(e.altKey||e.metaKey)return;
    if(v.panel){
      if(e.key==='Escape'){e.preventDefault();closePanel()}
      else if(e.key==='Tab'){
        const controls=[...$('panel').querySelectorAll('button,select,input:not([hidden])')].filter(b=>!b.disabled);
        const first=controls[0],end=controls[controls.length-1];
        if(e.shiftKey&&e.target===first){e.preventDefault();end.focus()}else if(!e.shiftKey&&e.target===end){e.preventDefault();first.focus()}
      }
      return;
    }
    if(e.key==='Control'){v.fast=true;return}
    if(e.ctrlKey)return;
    if(e.key===' '||e.key==='Enter'){
      if(e.repeat){e.preventDefault();return}
      if(e.target.closest?.('#replies button,#bar button')&&e.target.matches(':focus-visible'))return;
      e.preventDefault();next();return;
    }
    if(e.repeat)return;
    if(/^[123]$/.test(e.key)){e.preventDefault();prize(+e.key-1,serial)}
    if(e.key==='Escape')openPanel('menu');
    else if(e.code==='KeyC')openPanel('costume');else if(e.code==='KeyL')openPanel('history');else if(e.code==='KeyA')automatic();
  }
  function tick(now){
    if(!document.hidden&&!v.panel&&(!last||now-last>=1000/60-.5)){
      const dt=last?Math.min(.079,(now-last)*.001):0;last=now;game.update(dt);sync();draw();
    }
    requestAnimationFrame(tick);
  }
  await Promise.all([...Object.entries(PICTURES).map(async([id,url])=>{const image=new Image();image.src=url;await image.decode();images[id]=image}),document.fonts.load('32px ScrollBrush').catch(()=>{})]);
  paint=R.stage(images,FRAMES);v.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('next').onclick=next;$('close').onclick=closePanel;$('auto').onclick=automatic;
  for(const id of ['menu','history','costume'])$(id).onclick=()=>openPanel(id);
  $('veil').onclick=e=>{if(e.target===$('veil'))closePanel()};
  document.addEventListener('keydown',keys);document.addEventListener('keyup',e=>{if(e.key==='Control')v.fast=false});
  window.addEventListener('blur',()=>{v.fast=false;lastChoice=null;last=0});
  document.addEventListener('visibilitychange',()=>{last=0;v.fast=false});
  sync();draw();$('loading').hidden=true;requestAnimationFrame(tick);
})().catch(e=>{document.getElementById('loading').textContent='画卷未能展开，请用电脑版 Chrome 或 Edge 重新打开。';console.error(e)});
