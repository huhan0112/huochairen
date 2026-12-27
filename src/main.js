import buildings from '../art/chronicle-buildings.png';
import {prepareTownArt} from './chronicle/streets.js';
import {crossing} from './chronicle/ink.js';
import {newSaga} from './chronicle/state.js';
import {threshold} from './chronicle/realms.js';
import {init,GameLoop} from 'kontra';
import {Wanderings} from './jianghu/field.js';
import {loadBook} from './jianghu/atlas.js';
import {JourneyUI} from './jianghu/journey.js';
import {closeups,loadStory} from './jianghu/dialogue/screen.js';
import {loadLandscape,drawFerry} from './landscape.js';
import {Passage,landmarkKey} from './passage.js';
import {volumeAt,barrier} from './realms/journey.js';
import {need} from './growth.js';
import {ferryTour} from './tide-tour.js';
import {Expedition} from './expedition.js';
import {skillKey,collectSkill,clearCombatInput} from './skills.js';
import {Game,NEUTRAL} from './game.js';
import {SWORDS,FORMS} from './weapons.js';
import {DEPTH,STEP,AIM_LIFT,CAMERA_LIFT,WIDE_ZOOM,atan2,hypot,clamp} from './math.js';
import {loadArt} from './paint.js';
import {Renderer,viewport} from './render.js';
import {Land} from './world.js';
import {Paper} from './ground.js';
import {AudioBus} from './sound.js';

import {Ceremony,loadShards,progress} from './attune.js';
import {Archive,restore,snapshot,NAMES} from './archive.js';
import {newScroll,injuryName} from './scroll-record.js';
import {decision,download,lifeText} from './scroll-ui.js';
import {resetArt} from './weapon-art.js';
import {TRIAL_HERBS} from './medicine.js';
import {example} from './seal/trial.js';
import {gallery,prepare} from './gallery.js';
import {fieldTouch} from './field-touch.js';
import {drawFind,drawSwap} from './find.js';
import {HERB} from './seal/loot.js';
import {interruptOutfit,drawOutfit} from './chronicle/wardrobe.js';
import {FieldKit} from './field-kit.js';
import {tourData} from './wardrobe-tour.js';
import {mapleRoad,atShrine,waymark,nearest} from './maple-road.js';
import {createTutorial,restoreTutorial,updateTutorial,markTutorial,skipTutorial} from './tutorial.js';
import {hudGoal} from './mainline.js';

function bootLoading(){
  const root=document.getElementById('inkbound-loading');
  if(!root)return {step(){},done(){},fail(){}};
  const bar=root.querySelector('progress'),status=root.querySelector('.loading-status'),retry=root.querySelector('button');
  let count=0;
  const step=label=>{
    count=Math.min(7,count+1);
    if(bar)bar.value=count;
    if(status)status.textContent=(count===7?'\u5c71\u6cb3\u5df2\u7ecf\u5c55\u5f00 \u00b7 \u6b63\u5728\u843d\u7b14':'\u6b63\u5728\u51c6\u5907'+label+' \u00b7 '+count+' / 7');
  };
  const done=()=>{if(bar)bar.value=7;root.hidden=true};
  const fail=error=>{
    if(status)status.textContent='\u753b\u5377\u672a\u80fd\u5c55\u5f00\uff0c\u8bf7\u91cd\u65b0\u5c1d\u8bd5';
    if(retry){retry.hidden=false;retry.onclick=()=>location.reload()}
    root.removeAttribute('hidden');
    console.error('Inkbound boot failed',error);
  };
  return {step,done,fail};
}

async function boot(){
  const {canvas,context}=init('scroll');
  const loading=bootLoading();
  const q=new URLSearchParams(location.search),manual=q.has('probe');
  const sound=new AudioBus();
  const resources=[
    ['\u5c71\u91ce\u7b14\u58a8',()=>loadArt()],['\u4fee\u884c\u788e\u7247',()=>loadShards()],['\u5c71\u6cb3\u98ce\u666f',()=>loadLandscape()],
    ['\u5267\u60c5\u63d2\u753b',()=>loadStory()],['\u5b57\u4f53\u4e0e\u753b\u9762',()=>prepare()],['\u6c5f\u6e56\u624b\u518c',()=>loadBook(closeups)],
    ['\u57ce\u9547\u753b\u7a3f',()=>prepareTownArt(buildings)]
  ];
  let art,shards,landscape,storyArt;
  try{
    [art,shards,landscape,storyArt]=await Promise.all(resources.map(([label,load])=>Promise.resolve().then(load).then(value=>{loading.step(label);return value})));
  }catch(error){loading.fail(error);throw error}
  art.landscape=landscape;art.drawFerry=drawFerry;
  let g=null,renderer=null,ceremony=null,passageFilm=null,pendingInspection=null;
  let interrupted=false,revision=0,retry=0;
  let keys=new Set(),mx=null,my=null,left=false,skill=null,pause=false;
  let click=false,guard=false,evade=null,sword=null,heldCard=-1,lastSave=0,numbers=true;
  let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let storage=null;
  try{storage=window.localStorage}catch{}
  const book=new Archive(storage,{preview:!!document.querySelector('meta[name="inkbound-preview"]')});
  let shakeScale=1;
  const tracking=()=>!!(g&&(g.passage.focus||g.passage.guide(g)));
  const road=mapleRoad(sound,save,settings=>{
    if(settings){
      reduced=g.fx.reduced=settings.reduced;shakeScale=g.fx.shakeScale=settings.shakeScale;
      numbers=g.feedback.visible=settings.numbers;if(!numbers)g.feedback.numbers.length=0;
    }
    flush();renderer.prevTime=g.time;
    canvas.inert=false;canvas.style.cursor='crosshair';
    sound.pause(pause||document.hidden||interrupted);draw();
  });
  const expedition=new Expedition({sound,save,leave({ascended,fromBag,entered}){
    if(entered||ascended)pause=false;
    flush();renderer.prevTime=g.time;canvas.inert=false;canvas.style.cursor='crosshair';
    sound.pause(pause||document.hidden||interrupted);
    if(ascended)beginChoice();
    else if(fromBag){browse('bag');return}
    draw();
  }});
  function openBook(type,fromBag=false,reference=false){
    if(!g||interrupted||road.active||expedition.active||ceremony||g.p.down)return;
    if(g.p.action?.kind==='herb'&&type!=='map')return menu.toast('收药后再进入秘境');
    if(type==='map'&&g.saga?.log.has('spool')){
      markTutorial(g.tutorial,'map');updateTutorial(g);
    }
    flush();menu.dismiss();save();canvas.inert=true;touch?.update(false,false,false,false);
    expedition.open(g,art,type,{fromBag,reference,paused:pause,guest:book.slot===null,shrine:()=>browse()});
  }
  road.openMaterials=()=>openBook(g.run.level>=30?'forge':g.run.level>=20?'wind':'goods',true);
  function browse(type=null,reward){
    if(!g||interrupted||road.active||expedition.active||ceremony||g.p.down||pause&&!type)return;
    if(!type&&!atShrine(g))return;
    if(!type&&g.p.action?.kind==='herb')return menu.toast('收药后再进入丹枫谷');
    if(type==='bag'&&g.saga?.log.has('spool')){
      markTutorial(g.tutorial,'bag');updateTutorial(g);
    }
    flush();menu.dismiss();save();canvas.inert=true;
    touch?.update(false,false,false,false);
    road.enter(g,art,{type,reward,numbers,where:pause?'暂停':'山野',guest:book.slot===null});
  }
  const menu=gallery(book,play,sound,preview);
  loading.done();
  const journey=new JourneyUI({game:()=>g,save,flush,draw,sound,toast:(...args)=>menu.toast(...args),
    cross(info){passageFilm={...info,time:0};sound.play('rise');flush();draw()},
    resource(id){
      if(id==='workshop')browse('bag',{workshop:true});
      else if(id==='medicine')browse('bag',{id:'item-'+HERB.id});
      else openBook(id,false,true);
    },
    inspect(reward){
      if(g.run.choices)pendingInspection=reward;
      else browse('bag',reward);
    },
    images:storyArt&&{...storyArt,garden:art.garden,scenery:landscape.story},blocked:()=>blocked||interrupted,
    battle(site){
      if(g.p.down||g.run.choices||pause||interrupted||!g.jianghu||g.jianghu.done(site))return;
      if(g.p.action?.kind==='herb')return menu.toast('收药后再迎战');
      flush();menu.dismiss();canvas.inert=true;
      expedition.openGuard(g,art,site,{fromBag:false,guest:book.slot===null,paused:false});
    }
  });
  function fieldAction(){
    const j=g.jianghu,p=j?.focus;
    if(g.saga&&j?.isStoryPoint(p))return {kind:'event',label:p.name==='打开驿匣'?'开匣':p.site.actor?'交谈':'互动'};
    const gate=g.passage.nearbyRealm(g);
    if(gate)return {kind:gate.kind,label:'入关'};
    if(g.passage.atGate(g))return {kind:'gate',label:'入渡'};
    if(atShrine(g))return {kind:'maple',label:'触印'};
    return p?{kind:'event',label:p.site.actor?'交谈':'互动'}:null;
  }
  function interact(){
    if(pause||ceremony||g.p.down)return false;
    g.jianghu?.refresh(g);
    const target=fieldAction();
    if(!target)return false;
    if(target.kind==='event')return journey.interact();
    if(target.kind==='maple')browse();else openBook(target.kind);
    return true;
  }
  const touch=fieldTouch(command=>{
    if(!g||interrupted||pause||ceremony||road.active||expedition.active||journey.active||g.p.down)return;
    sound.unlock();
    if(command==='interact'){interact();return}
    else if(command==='ledger')return journey.openLedger();
    else if(command==='map')return openBook('map');
    else if(command==='shrine')g.passage.toggleGuide(g);
    else if(command==='leave')return back(false);
    else if(command==='bag')return browse('bag');
    else if(command==='skip-tutorial'){
      if(skipTutorial(g.tutorial)){save('tutorial/skip');menu.toast('已跳过新手引路 · 以后可按 L 查看下一步');}
    }
    else if(command==='guard')guard=true;
    else if(command==='sword'){
      const i=SWORDS.indexOf(g.p.weapon);
      sword=(i+1)%(g.travel.quickSword()?4:3);
    }else evade=command;
    draw();
  });
  function showPad(){
    if(!touch)return;
    const show=!!g&&!road.active&&!expedition.active&&!journey.active&&!ceremony&&!passageFilm&&!pause&&!interrupted&&!g.p.down;
    touch.update(show,show&&fieldAction()?.label,tracking(),!!g?.tutorial&&!g.tutorial.done,!!g?.jianghu,!!g?.saga);
  }
  // Only deterministic pigments are prepared. No game, RNG state, archive
  // write, live world or player clock is touched before a slot is chosen.
  let paper=null,freshSeed=null,warming=0;
  function seedFor(data){
    if(data)return data.seed;
    if(!freshSeed)freshSeed=q.get('seed')||Date.now()+'-'+Math.floor(Math.random()*1e9);
    return freshSeed;
  }
  function preview(data){
    if(g||interrupted)return;
    const seed=seedFor(data);
    cancelAnimationFrame(warming);
    const fill=()=>{
      if(g)return;
      const wide=!data||data.passage?.layout===2;
      if(paper?.land.seed!==seed||paper.land.atlas.wide!==wide)paper=new Paper(art,context,new Land(seed,wide));
      const {W,H,baseScale}=viewport();
      if(!paper.warm(data?.x||0,((data?.y||0)-CAMERA_LIFT)*DEPTH,W/baseScale/WIDE_ZOOM,H/baseScale/WIDE_ZOOM,null)){
        warming=requestAnimationFrame(fill);
      }
    };
    warming=requestAnimationFrame(fill);
  }
  const playSound=(...a)=>sound.play(...a);
  // Only the local profiling page requests timing. Never expose a slot,
  // its key or any part of the save payload to the sampler.
  const traceSaves=q.has('inspect')&&q.has('trace');
  let saveFailed=false,blocked=false,conflict=false;
  function save(receipt=''){
    if(!g||book.slot===null)return true;
    if(blocked||g.ended)return false;
    const at=traceSaves?performance.now():0;
    try{
      book.save(g,typeof receipt==='string'?receipt:'');lastSave=g.time;
      if(saveFailed)menu.toast('已恢复自动保存');
      saveFailed=false;
      return true;
    }catch(e){
      saveFailed=true;lastSave=g.time;
      conflict=!!e.message?.startsWith('其他窗口');
      if(conflict)queueMicrotask(()=>{if(!blocked&&g&&!g.ended)save.hold('画卷已在另一窗口改动',()=>{})});
      else if(!receipt)menu.toast('本地保存失败，请检查存储空间。Shift + Esc 可放弃未保存进度返回。',true);
      return false;
    }finally{
      if(traceSaves)window.dispatchEvent(new CustomEvent('inkbound:save',{
        detail:{at,cost:performance.now()-at,ok:!saveFailed}
      }));
    }
  }
  save.preserve=()=>{if(!book.preserve())menu.toast('副本未能保存，主卷仍可继续写入')};
  save.blocked=()=>blocked;
  save.hold=(label,retry,abandon=null,title='未写入 · 奖励尚未入袋')=>{
    if(blocked)return;
    blocked=true;flush();sound.pause(true);menu.dismiss();
    const resume=fn=>()=>{blocked=false;sound.pause(pause||document.hidden);fn()};
    const show=()=>{
      const actions=conflict?[]:[['重试保存',resume(retry),'primary']];
      if(book.raw&&g.scroll?.mode==='normal')actions.push(['导出上次有效画卷',()=>{
        download(NAMES[book.slot],book.raw);show();
      }]);
      // When the draft lives on the game itself, reload with writes still
      // fenced. Blur, visibilitychange and pagehide all attempt autosaves.
      const discard=conflict||!abandon?()=>location.reload():resume(abandon);
      actions.push([conflict?'载入最新画卷':'放弃本次结果',()=>decision('确认离开？','本次未写入的结果将丢失，已保存的进度不受影响。',[
        ['返回',show],['确认放弃',discard,'danger']],{locked:true}),'danger']);
      decision(conflict?'画卷已在另一窗口改动':title,label+'\n'+
        (conflict?'此页无法覆盖新记录。':'请检查存储空间。结果仅保留在当前窗口，强行关闭会丢失。'),actions,{locked:true});
    };
    show();
  };
  function checkpoint(receipt,label,title){
    if(!save(receipt))save.hold(label,()=>checkpoint(receipt,label,title),null,title);
  }
  function endScroll(){
    blocked=true;flush();sound.pause(true);
    const name=NAMES[book.slot];
    let d;
    try{d=book.end(g)}catch(e){
      const changed=e.message?.startsWith('其他窗口');
      decision('终局未写入',changed?'此槽已变化，不能覆盖另一份画卷。':'山野身亡，战斗已停止。请释放存储空间后重试。关闭窗口会丢失这次终局。',
        changed?[['载入最新画卷',()=>location.reload()]]:[['重试写入',endScroll,'primary']],{locked:true});
      return;
    }
    const leave=()=>{blocked=false;back(true)};
    decision('墨尽 · 此行已终',lifeText(name,d),[['回看生平',()=>decision('绝命画卷',lifeText(name,book.pending||d),[
      ['返回选卷',leave,'primary'],['导出生平',()=>{download(name+'-生平',JSON.stringify(book.pending||d));leave()}]],{locked:true})],
      ['返回选卷',leave,'primary']],{locked:true});
  }
  function play(i,file){
    if(interrupted)return false;
    flush();pause=false;saveFailed=blocked=conflict=false;
    const firstFormalScroll=i!==null&&!file.data&&!file.legacy&&!file.showcase&&!file.visit&&!file.ferry&&!file.jianghu;
    const legacyMainlineResume=i!==null&&!!file.data&&!file.data.saga&&!file.showcase&&!file.visit&&!file.ferry&&!file.jianghu;
    // A guest runs the very same overworld and challenge, without a slot.
    if(file.showcase)file={data:tourData(),raw:null,showcase:true};
    if(file.ferry)file={data:ferryTour(),raw:null,ferry:true};
    if(file.visit){
      const guest=new Game({seed:'Jade',quiet:true}),tree=nearest(guest);
      guest.run=example(1);guest.p.hp=guest.p.maxHP=guest.run.stats.life;
      guest.p.x=tree.x;guest.p.y=tree.y+335;guest.p.a=-Math.PI/2;guest.age=8;
      file={data:snapshot(guest),raw:null,visit:true};
    }
    const seed=seedFor(file.data);
    const next=file.data?restore(file.data,playSound):
      new Game({seed,sound:playSound,wide:true,quiet:!!file.jianghu||manual&&q.has('quiet')});
    next.tutorial=file.data?restoreTutorial(file.data,false):
      i!==null&&!file.showcase&&!file.visit&&!file.ferry&&!file.jianghu?createTutorial(true):createTutorial(false);
    if(file.jianghu){
      next.run=example(0);next.p.hp=next.p.maxHP=next.run.stats.life;
    }
    if(!next.travel)new FieldKit().attach(next);
    next.passage??=new Passage(next);
    if(i!==null){next.scroll??=newScroll(file.mode||'normal',file.data?1:2);next.saveScroll=save}
    else if(!file.showcase)next.travel.book.herbs=TRIAL_HERBS;
    resetArt(next.p);
    if(!next.travel.fitted)next.travel.restyle(next.p);
    if(!next.jianghu&&!file.visit&&!file.ferry&&!file.showcase){
      next.jianghu=new Wanderings(next,null,{demo:!!file.jianghu});
    }
    if(next.jianghu&&!file.jianghu&&!next.jianghu.demo){
      next.saga??=newSaga(next,!!file.data);
      next.jianghu.bindTowns(next);
    }
    next.showcase=!!file.showcase;next.touchControls=!!touch;
    if(file.visit||next.showcase){
      const tree={...nearest(next),kind:'maple'};
      next.passage.reveal(tree.x,tree.y);
      next.passage.focus=landmarkKey(tree);next.passage.known.set(next.passage.focus,tree);
    }
    next.openedAt=next.time;next.notedLevel=next.run.level;
    const view=new Renderer(context,art,next,paper,touch?.88:WIDE_ZOOM);
    cancelAnimationFrame(warming);paper=freshSeed=null;
    book.open(i,file.raw);
    if(i!==null&&(!file.data||file.legacy)){
      if(file.legacy)save.preserve();
      book.save(next,file.legacy?'upgrade/'+file.data.schema:'create');
    }
    g=next;renderer=view;g.fx.reduced=reduced;g.fx.shakeScale=shakeScale;
    g.feedback.visible=numbers;
    ceremony=pendingInspection=null;canvas.style.cursor='crosshair';
    sound.pause(false);
    if(g.run.choices)beginChoice();
    lastSave=g.time;draw();
    if(next.showcase)browse('bag');
    if(file.ferry)openBook('gate');
    if(file.jianghu)journey.openLedger(true);
    else if(firstFormalScroll||legacyMainlineResume){
      const goal=hudGoal(next);
      next.jianghu.message=(firstFormalScroll?'第一卷已展开':'主线已接续')+' · '+goal.step;
      if(firstFormalScroll&&!next.tutorial?.flags?.prologue){
        journey.openPrologue(read=>{if(read)journey.openLedger()});
      }else{
        journey.openLedger();
      }
    }
  }
  // Rebuild resource objects and captured frames only. Restarting the Game
  // here would lose queued choices, the current combo and unsaved world edits.
  function suspend(){
    journey.story.release();
    if(!interrupted){
      flush();sound.pause(true);cancelAnimationFrame(warming);
      if(g)save();
    }
    interrupted=true;revision++;clearTimeout(retry);
    menu.toast('正在恢复画面，战斗已暂停',true);
  }
  async function recover(){
    if(!interrupted||context.isContextLost?.())return;
    const id=++revision;
    try{
      const fresh=await Promise.all([loadArt(),loadShards()]);
      if(id!==revision||context.isContextLost?.())return;
      [art,shards]=fresh;art.landscape=landscape;art.drawFerry=drawFerry;paper=null;
      if(g){
        const {zoom,goalZoom}=renderer;
        renderer=new Renderer(context,art,g,null,zoom);
        renderer.goalZoom=goalZoom;renderer.prevTime=g.time;
        if(ceremony){
          ceremony.r=renderer;ceremony.shards=shards;ceremony.hover=-1;ceremony.capture();
        }
      }
      interrupted=false;flush();draw();
      if(!g)menu.show();
      sound.pause(!g||blocked||pause||document.hidden||expedition.active&&!expedition.fighting||road.active&&road.screen.scene!=='fight');
      menu.toast('画面已恢复');
    }catch(error){
      if(id!==revision)return;
      interrupted=true;console.warn('恢复画面失败',error);
      menu.toast('画面恢复中，战斗仍在暂停',true);
      retry=setTimeout(recover,1600);
    }
  }
  canvas.addEventListener('contextlost',suspend);
  canvas.addEventListener('contextrestored',recover);
  function back(force){
    if(!force&&!save())return;
    book.close();flush();g=renderer=ceremony=null;pause=false;showPad();
    sound.pause(true);menu.show();
    if(force)menu.toast('已返回画卷');
  }
  function beginChoice(){
    flush();
    ceremony=new Ceremony(renderer,shards);
    canvas.style.cursor='default';
    sound.play('rise');
    checkpoint('offer/'+g.stats.downs+'/'+g.run.level,'成长碎片已确定，等待写入');
  }
  function choose(i){
    if(ceremony?.choose(i)){
      canvas.style.cursor='default';heldCard=-1;click=false;
      checkpoint('choice/'+g.stats.downs+'/'+g.run.history.length,'已选定本次成长，等待写入');
    }
  }
  function input(){
    const x=(touch?.x||0)+ +!!(keys.has('KeyD')||keys.has('ArrowRight'))-!!(keys.has('KeyA')||keys.has('ArrowLeft'));
    const y=(touch?.y||0)+ +!!(keys.has('KeyS')||keys.has('ArrowDown'))-!!(keys.has('KeyW')||keys.has('ArrowUp'));
    const l=hypot(x,y)||1;
    const focus=g.feedback.focusView(g);
    const ax=((mx-innerWidth*.5)/renderer.scale+focus.dx)/focus.zoom+g.cam.x-g.p.x;
    const ay=(((my-innerHeight*.5)/renderer.scale+focus.dy)/focus.zoom+AIM_LIFT)/DEPTH+g.cam.y-g.p.y;
    const aim=mx===null||hypot(ax,ay)<10?null:atan2(ay,ax);
    const result={mx:x/l,my:y/l,aim,fire:left||keys.has('KeyJ'),skill,evade,sword,click,guard,
      charge:keys.has('Space'),drink:keys.delete('dose')};
    guard=click=false;skill=evade=sword=null;
    return result;
  }
  function flush(){
    touch?.reset();keys.clear();left=guard=click=false;skill=evade=sword=mx=my=null;heldCard=-1;
    if(g)clearCombatInput(g.p);
  }
  function pointer(e){
    if(interrupted||road.active||expedition.active||journey.active)return;
    mx=e.clientX;my=e.clientY;
    if(ceremony){
      ceremony.hover=ceremony.at(mx,my);
      canvas.style.cursor=ceremony.hover>=0&&ceremony.ready()?'pointer':'default';
    }
  }
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointermove',pointer);
  canvas.addEventListener('pointerdown',e=>{
    if(passageFilm){passageFilm=null;flush();draw();return}
    if(interrupted||road.active||expedition.active||journey.active||performance.now()<journey.ignoreClickUntil)return;
    if(e.pointerType==='touch')canvas.setPointerCapture(e.pointerId);
    if(!g||pause)return;
    // Cancelled mouse pointerdown suppresses the compatibility events used
      // for pressing the second button while the first one is still held.
      if(e.pointerType!=='mouse')e.preventDefault();
      sound.unlock();pointer(e);
    if(ceremony){
      heldCard=e.button===0&&ceremony.ready()?ceremony.hover:-1;
      return;
    }
    if(e.button===0)left=click=true;
    if(e.button===2)guard=true;
  });
  // Chorded mouse buttons only fire pointerdown for the first button.
  canvas.addEventListener('mousedown',e=>{
    if(!g||interrupted||road.active||expedition.active||journey.active||pause||ceremony||performance.now()<journey.ignoreClickUntil)return;
    if(e.button===2&&(e.buttons&1)){e.preventDefault();pointer(e);guard=true}
    if(e.button===0&&(e.buttons&2)){pointer(e);left=click=true}
  });
  window.addEventListener('mouseup',e=>{if(e.button===0)left=false});
  window.addEventListener('pointerup',e=>{
    if(interrupted||road.active||expedition.active||journey.active||e.composedPath()[0]!==canvas&&e.pointerType==='touch')return;
    if(e.button!==0)return;
    left=false;
    if(ceremony&&heldCard>=0&&ceremony.at(e.clientX,e.clientY)===heldCard)choose(heldCard);
    heldCard=-1;
  });
  window.addEventListener('pointercancel',flush);
  window.addEventListener('blur',()=>{journey.story.release();flush();save();sound.pause(true)});
  window.addEventListener('focus',()=>sound.pause(blocked||interrupted||pause||expedition.active&&!expedition.fighting||road.active&&road.screen.scene!=='fight'));
  window.addEventListener('pagehide',e=>{save();if(!e.persisted)book.lock.free()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){journey.story.release();flush();save()}});
  window.addEventListener('keydown',e=>{
    if(interrupted||blocked||e.altKey||e.metaKey)return;
    if(e.ctrlKey&&!(journey.story.active&&e.key==='Control'))return;
    if(passageFilm){
      e.preventDefault();
      if(!e.repeat&&['Escape','Space','Enter','KeyF'].includes(e.code)){passageFilm=null;flush();draw()}
      return;
    }
    if(expedition.active){expedition.key(e);return}
    if(road.active){road.key(e);return}
    if(journey.active){journey.key(e);return}
    const k=e.code;
    if(g&&k==='Tab')e.preventDefault();
    if(e.repeat)return;
    if(!g){
      if(/^Digit[123]$/.test(k)||k==='Escape'){e.preventDefault();menu.key(k)}
      return;
    }
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault();
    if(k==='KeyT'&&!ceremony&&!pause){e.preventDefault();openBook('map');return}
    if(k==='Tab'||k==='KeyB'){e.preventDefault();browse('bag');return}
    sound.unlock();
    if(k==='Escape'){
      if(document.fullscreenElement){document.exitFullscreen().catch(()=>{});return}
      if(e.shiftKey&&saveFailed){decision('放弃未保存的进度？','将回到上次写入的画卷。',[['取消'],['放弃并返回',()=>back(true),'danger']]);return}
      back(false);return;
    }
    if(k==='KeyM'){sound.mute();return}
    if(k==='KeyL'&&!pause&&!ceremony&&!g.p.down&&g.jianghu){e.preventDefault();journey.openLedger();return}
    if(k==='KeyF'){
      if(interact()){e.preventDefault();return}
      if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
      else if(document.documentElement.requestFullscreen){
        document.documentElement.requestFullscreen().catch(()=>menu.toast('浏览器未允许全屏，可按 F11 切换'));
      }else menu.toast('浏览器未启用全屏，可按 F11 切换');
      return;
    }
    if(ceremony){
      if(k==='Space'){ceremony.skip();draw();return}
      if(/^Digit[123]$/.test(k))choose(Number(k[5])-1);
      return;
    }
    if(k==='BracketLeft'||k==='BracketRight'){
      shakeScale=g.fx.shakeScale=clamp(shakeScale+(k==='BracketLeft'?-.25:.25));
      if(!pause)menu.toast('镜头震动 '+Math.round(100*shakeScale)+'%'+(reduced?' · 减弱特效已生效':''));
      draw();return;
    }
    if(k==='KeyV'){g.fx.reduced=reduced=!reduced;draw();return}
    if(k==='KeyN'){
      g.feedback.visible=numbers=!numbers;
      if(!numbers)g.feedback.numbers.length=0;
      draw();return;
    }
    if(k==='KeyU'&&g.tutorial&&!g.tutorial.done){
      if(skipTutorial(g.tutorial)){save('tutorial/skip');menu.toast('已跳过新手引路 · 以后可按 L 查看下一步');}
      draw();return;
    }
    if(k==='KeyP'){pause=!pause;flush();sound.pause(pause);if(pause)save();draw();return}
    if(pause)return;
    keys.add(k);
    if(k==='ShiftLeft'||k==='ShiftRight')evade='dash';
    if(k==='KeyJ')click=true;
    if(k==='KeyR')keys.add('dose');
    if(skillKey(k))skill=collectSkill(skill,skillKey(k));
    if(k==='KeyG'){
      if(!g.passage.toggleGuide(g))menu.toast(g.passage.muted||g.passage.known.size?'已收起指引 · G 恢复':'尚未发现地标 · T 查看山河图');
      draw();
    }
    if(k==='Digit4'&&g.travel.quickSword())sword=3;
    if(/^Digit[1-9]$/.test(k)&&SWORDS[+k[5]-1])sword=+k[5]-1;
  });
  canvas.addEventListener('wheel',e=>{
    if(interrupted||road.active||expedition.active||journey.active||e.ctrlKey||e.metaKey||!g||pause||ceremony)return;
    e.preventDefault();renderer.setZoom(e.deltaY*(e.deltaMode===1?26:1));
  },{passive:false});
  window.addEventListener('keyup',e=>{
    keys.delete(e.code);
    if(e.key==='Control'&&journey.story.active)journey.story.play.v.fast=false;
  });
  window.addEventListener('resize',()=>{
    if(!g||interrupted)return;
    renderer.resize();if(expedition.active)expedition.resize();if(ceremony)ceremony.capture();draw();
  });
  function step(dt,controls=null){
    if(!g||blocked||road.active||interrupted||document.hidden)return;
    if(passageFilm){passageFilm.time+=dt;if(passageFilm.time>6)passageFilm=null;return}
    if(expedition.active){expedition.step(dt,controls);return}
    if(journey.active){journey.update(dt);return}
    if(pause)return;
    if(!ceremony&&g.run.choices){beginChoice();return}
    if(ceremony){
      const ready=ceremony.ready();
      if(ceremony.update(dt)){
        ceremony=null;
        canvas.style.cursor='crosshair';
        if(g.run.choices)beginChoice();
        else if(pendingInspection){
          const reward=pendingInspection;pendingInspection=null;
          browse('bag',reward);
        }
      }else if(!ready&&ceremony.ready()&&ceremony.hover>=0)canvas.style.cursor='pointer';
      return;
    }
    const before=g.stats.downs,finds=g.travel.book.fieldDrops,epoch=g.passage.epoch;
    const action=controls||input();
    g.tick(dt,action);
    interruptOutfit(g,action);
    const tutorialChanged=updateTutorial(g,action);
    if(tutorialChanged&&g.tutorial.done)menu.toast('引路已成 · 按 L 重读来信与下一步');
    if(g.ended){endScroll();return}
    if(blocked)return;
    const reborn=before!==g.stats.downs,reveal=g.jianghu?.unwritten;
    if(g.jianghu?.message){
      menu.toast(g.jianghu.message);g.jianghu.message='';
      if(!reveal&&!reborn)save();
    }
    // One snapshot covers both the fatal hit and anything uncovered that tick.
    if(reveal)g.jianghu.unwritten=null;
    if(reborn){
      checkpoint('rebirth/'+g.stats.downs,'最后一击　'+injuryName(g.lastInjury)+'。保存后原地满血复起，回归初境。'+
        (reveal?'本次发现的藏物将一同保存。':''),'重生尚未写入');
      if(blocked)return;
    }else if(reveal){
      checkpoint('reveal/'+reveal,'破岩与藏物记录等待写入');
      if(blocked)return;
    }
    if(!g.run.choices&&g.notedLevel!==g.run.level){
      g.notedLevel=g.run.level;
      if(g.run.level===5&&!g.saga?.world)menu.toast('丹枫谷初印已开 · T 查看山河图');
      if(g.run.level===10&&!g.passage.done&&!g.passage.hasFerry)menu.toast('凡身圆满 · T 打开山河图，循声寻渡');
      const b=volumeAt(g.run.level);
      if(b&&barrier(g.passage,g.run.level))menu.toast(threshold(b.level)+'已至 · T 打开山河图，寻找'+b.name);
    }
    if(g.passage.message){menu.toast(g.passage.message);g.passage.message=''}
    const full=barrier(g.passage,g.run.level)&&!g.run.choices&&g.run.xp>=need(g.run.level);
    if(full&&!g.notedCap){
      const b=volumeAt(g.run.level);
      if(b)menu.toast(g.passage.volumes[b.id].seals===7?'材料齐备 · Tab 行囊中突破'+b.realm:
        threshold(b.level)+'圆满 · 修为保留，按 T 寻找'+b.name);
      else menu.toast(g.passage.ready(g.run)?'材料齐备 · Tab 行囊中鸣钟开脉':'凡身圆满 · 修为保留，按 T 查看沉钟渡线索');
    }
    g.notedCap=full;
    if(!g.p.down&&g.travel.rest.size&&(action.mx||action.my||g.p.action||g.time-g.lastCombat<1.5))g.travel.advance(dt);
    if(g.run.choices)beginChoice();
    else if(!reborn&&!reveal&&(tutorialChanged||epoch!==g.passage.epoch||finds!==g.travel.book.fieldDrops||g.time-lastSave>=5))save();
  }
  function draw(){
    showPad();
    if(!g||road.active||interrupted)return;
    if(passageFilm){crossing(context,canvas.width,canvas.height,passageFilm.time,passageFilm.from,passageFilm.to,g.fx.reduced);return}
    if(expedition.active){expedition.paint();return}
    if(journey.story.active){journey.story.draw();return}
    if(ceremony)ceremony.draw();
    else {
      renderer.draw();
      if(journey.active)return;
      progress(context,g,pause,!!touch);
      if(!pause){
        waymark(context,g,!!g.passage.focus,!!touch);drawFind(context,g,!!touch);drawSwap(context,g,!!touch);
        journey.paint(context,g,renderer);drawOutfit(context,g,!!touch);
      }
    }
  }
  // High-refresh monitors can request several renders per 120 Hz tick.
  // A repeated frame contains no new animation, contacts or input.
  // A stalled display must not fast-forward an unseen half second of
  // attacks and input. Preserve fixed simulation ticks; drop stale debt
  // after 100 ms, including on resuming a throttled or suspended window.
  let changed=false,stepsThisFrame=0;
  const loop=GameLoop({fps:120,clearCanvas:false,context,
    update:dt=>{if(++stepsThisFrame<=12){step(dt);changed=true}},render:()=>{
      stepsThisFrame=0;
      if(changed&&(!pause||expedition.fighting))draw();
      changed=false;
    }
  });
  if(manual||q.has('inspect')){
    window.ink={journey,get expedition(){return expedition},get shrine(){return g&&nearest(g)},get valley(){return road.screen},get tracking(){return tracking()},forms:FORMS,get g(){return g},get renderer(){return renderer},get ceremony(){return ceremony},sound,input,loop,draw,
      step(n,controls=null,render=true){
        for(let i=0;i<n;i++)step(STEP,controls===null?null:{...NEUTRAL,...controls,skill:i===0?controls.skill:null,evade:i===0?controls.evade:null,guard:i===0&&controls.guard,click:i===0?controls.click:false});
        if(render)draw();
      },
      status:()=>g?{time:g.time,stats:g.stats,x:g.p.x,y:g.p.y,act:g.p.action?.kind,
        weapon:g.p.weapon.id,foes:g.foes.length,leaves:g.fx.particles.length,ground:renderer.ground.cache.size,hp:g.p.hp,
        level:g.run.level,xp:g.run.xp,choices:g.run.choices,attributes:g.run.stats,auto:false,skills:{...g.p.cooldown},pause,profile:road.active&&road.screen.scene==='bag'}:null
    };
  }
  if(manual&&!q.has('gallery')){menu.hide();play(null,{data:null,raw:null})}
  else menu.show();
  canvas.dataset.ready='1';
  if(!manual)loop.start();
}
boot().catch(e=>{console.error(e);throw e});
