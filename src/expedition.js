import {loadGroup,decode} from './asset-loader.js';
import {loadBook} from './jianghu/atlas.js';
import {heroRealm,realmLabel,threshold,realmPrinciple} from './chronicle/realms.js';
import {postBattleGoal,hudGoal} from './mainline.js';
import {chartGuide,townBusiness} from './chronicle/guide.js';
import {pinErrand} from './jianghu/settlements.js';
import {table} from './chronicle/script.js';
import {mapleTrail,followChapter} from './tutorial.js';
import {enterMemory,finishMemory,carryMemory} from './chronicle/battle.js';
import style from './expedition.css';
import {GuardTrial} from './jianghu/guard-trial.js';
import {GuardView} from './jianghu/guard-stage.js';
import {bambooEntrance,bambooHint,bambooLesson,isBambooGuard} from './jianghu/bamboo/entrance.js';
import {regionName,rankName} from './jianghu/routes.js';
import {Chart} from './cartography.js';
import {tidePainting,tideLoot} from './landscape.js';
import {GOODS,distance,fmtTime,titleOf,rankOf,landmarkKey,CYCLE} from './passage.js';
import {challenge,completeRoom,TideTrial} from './tide-trial.js';
import {FerryView} from './tide-stage.js';
import {skillKey,collectSkill,skillHelp,clearCombatInput} from './skills.js';
import {need} from './growth.js';
import {commitTideBreak} from './settlement.js';
import {resetArt} from './weapon-art.js';
import {materialGuide} from './passage-guide.js';
import {DEPTH,AIM_LIFT} from './math.js';
import {area} from './ecology.js';
import {books} from './realms/scrolls.js';
import {admit} from './realms/challenge.js';
import {volumeFor,canBreak,breakthrough,opened,complete,secondsLeft} from './realms/journey.js';
import {realmImages,RealmView,realmLedger,realmProgress,returnNotice,displayRelics,gateStatus,introduction,portrait,relic} from './realms/field-view.js';

const compass='<svg class="north" viewBox="-41 -58 82 104"><circle cy="4" r="32" stroke="#696a52" fill="#f9f5e3aa"/><circle cy="4" r="26" stroke="#958768" stroke-dasharray="1 4" fill="none"/><path d="M0 -32L7 4 0 38 -7 4Z" fill="#263f3d"/><path d="M0 -32L7 4H-7Z" fill="#a63d22"/><path d="M-38 4L0 0 38 4 0 8Z" fill="#967a4f"/><text y="-37" font-family="KaiTi,serif" font-size="19" fill="#273a31" text-anchor="middle">北</text></svg>';
const art=(i)=>'<span class="icon" data-i="'+i+'"><img alt="'+GOODS[i].name+'" draggable="false"></span>';
const btn=(id,title,primary=false,disabled=false)=>'<button data-do="'+id+'" class="'+(primary?'primary':'plain')+'"'+(disabled?' disabled':'')+'>'+title+'</button>';
const nSteps=(a,b)=>Math.ceil(distance(a,b)/10)+' 步';
const note=['三片残铜合拢，断开的浪纹恰好接成一圈。','珠中封着一道白浪，两珠靠近时，浪尖转向彼此。','古铜钟舌系着未褪色的朱绳。轻轻提起，掌心仍有余震。'];
const cmd=(id,label,cls='')=>'<button class="'+cls+'" data-do="'+id+'">'+label+'</button>';
const guardHints={wolf:'伏身时横闪',ape:'举拳时退开',chief:'举盾时侧绕',scorpion:'翘尾时侧闪',bamboo:'蓄势时横闪'};
const notices=['绕到盾后，或用重剑破盾','侧身避箭，击破两处青色潮眼','横锤可弹反　·　震地要闪避'];

export class Expedition{
  constructor({sound,save,leave}){
    this.sound=sound;this.save=save;this.leave=leave;
    this.host=document.createElement('section');this.host.id='expedition';this.host.hidden=true;
    this.host.setAttribute('aria-label','山河图与境界突破');document.body.append(this.host);
    this.root=this.host.attachShadow({mode:'open'});
    this.root.innerHTML='<style>'+style+'</style><div id="main"></div>';
    this.el=this.root.querySelector('#main');
    this.el.addEventListener('click',e=>{
      const b=e.target.closest('button[data-do]');
      if(b&&!b.disabled){b.blur();this.act(b.dataset.do)}
    });
    this.keys=new Set();this.scene='away';this.clear();
    window.addEventListener('blur',()=>{if(this.active)this.blur('窗口失去焦点，已自动暂停。')});
    document.addEventListener('visibilitychange',()=>{if(this.active&&document.hidden)this.blur('页面转入后台，已自动暂停。')});
    window.addEventListener('keyup',e=>this.keys.delete(e.code));
    window.addEventListener('mouseup',e=>{if(e.button===0)this.left=false});
  }
  get active(){return !this.host.hidden}
  get fighting(){return this.scene==='battle'}
  get pass(){return this.field.passage}
  q(s){return this.el.querySelector(s)}
  clear(){this.keys.clear();this.guard=this.left=this.click=false;this.mouse=this.skill=this.evade=this.sword=null;if(this.game)clearCombatInput(this.game.p)}
  blur(reason){
    this.clear();if(this.fighting)this.pause(reason);
    if(this.scene==='intro')this.holdIntro(true);
  }
  holdIntro(held){
    this.introHeld=held;this.sound.pause(held);
    this.q('[data-do="skip"]').textContent=held?'已暂停 · 按空格迎战':'空格　跳过 ›';
    const hold=this.q('[data-do="hold"]');
    if(hold)hold.textContent=held?'P　继续':'P　暂停';
  }
  beginIntro(){
    this.clear();this.view=this.game=this.canvas=null;
    this.scene='intro';this.introHeld=false;this.sound.unlock();this.sound.pause(false);
  }
  prepareArt(id,entries,next){
    this.loadedArt??=new Set();
    if(this.loadedArt.has(id))return false;
    this.scene='loading';this.clear();this.sound.pause(true);this.host.inert=true;
    loadGroup('准备入关',entries).then(()=>{
      this.loadedArt.add(id);this.host.inert=false;
      if(this.active&&this.scene==='loading')next();
    });
    return true;
  }
  openGuard(g,assets,site,settings){
    this.field=g;this.assets=assets;this.options=settings;
    this.host.hidden=false;this.guardSite=site;this.entered=false;
    if(this.prepareArt('combat',[['守关人物',()=>loadBook(new Set(),'combat')]],()=>this.openGuard(g,assets,site,settings)))return;
    if(!isBambooGuard(site)){this.start(false);return}
    this.beginIntro();
    this.film=bambooEntrance(this,site,btn);
  }
  open(g,assets,type,settings){
    this.field=g;this.assets=assets;this.options=settings;this.guardSite=null;
    this.host.hidden=false;this.selected=this.pass.focus;
    this.homeView=null;this.game=null;this.view=null;this.entered=false;
    this.clear();this.sound.pause(true);
    if(type==='gate')this.selected=landmarkKey(this.pass.gate);
    this.atEntrance=!settings.fromBag&&!settings.reference&&volumeFor(type)?type:null;
    if(this.atEntrance)this.selected=landmarkKey(this.pass.gates[type]);
    this.show(type);
  }
  exit(ascended=false){
    this.visit?.leave();this.visit=null;this.atEntrance=null;this.realmTarget=this.film=null;
    if(this.guardSite){this.game?.recall?.();this.guardSite=null}
    this.chart?.destroy();this.chart=null;this.clear();
    this.host.hidden=true;this.scene='away';this.el.replaceChildren();
    if(this.entered)this.field.p.immune=Math.max(this.field.p.immune,1.25);
    if(this.field.jianghu?.towns){
      const j=this.field.jianghu;
      j.change();j.refresh(this.field);
      if(this.entered&&!ascended&&this.lastLetter)j.message=this.lastLetter;
    }
    this.lastLetter=this.battleLetter=null;
    this.view=this.game=this.canvas=this.timer=this.gauge=null;if(!ascended)this.save();
    this.leave({ascended,fromBag:this.options.fromBag,entered:this.entered});
    this.field=null;
  }
  pictures(){
    for(const im of this.el.querySelectorAll('.icon img:not([src])'))im.src=tideLoot;
    if(this.q('.token'))displayRelics(this.el);
  }
  show(type){
    const p=this.pass,g=this.field;
    const volume=volumeFor(type);
    if(volume&&this.prepareArt(type,realmImages(volume).map(url=>[volume.name,()=>decode(url)]),()=>this.show(type)))return;
    if(this.chart){
      this.homeView=[this.chart.x,this.chart.y,this.chart.zoom];
      this.chart.destroy();this.chart=null;
    }
    if(this.atEntrance!==type)this.atEntrance=null;
    this.scene=type;this.clear();this.sound.pause(true);
    this.game=this.view=this.canvas=this.timer=this.gauge=null;
    const title=volume?.name||(type==='map'?'山河图':type==='goods'?'开脉三物':'沉钟渡');
    const sub=type==='map'?'行卷':type==='goods'?'行囊':'秘境';
    const guide=type==='map'?chartGuide(g):null;
    const count=guide?guide.list.length:p.known.size;
    const gate=[...p.known.values()].find(s=>s.kind==='bell');
    const where=area(g.land,g.p.x,g.p.y).name;
    const foot=volume?'<span><kbd>Esc</kbd>返回　　<kbd>T</kbd>山河图</span><span>'+
      (this.atEntrance===type?'山门计时中':'查看材料时停表')+'　·　'+(this.options.guest?'本次试游不存档':'随当前角色存档')+'</span>':
      type==='map'?'<span><kbd>T</kbd>合卷　　滚轮缩放　·　拖动平移　·　空格回到自身　·　Home 总览</span><span>已发现 '+count+' 处地标　·　未探明处隐于云雾</span>':
      '<span><kbd>Esc</kbd>返回　　<kbd>T</kbd>山河图</span><span>'+(type==='gate'?(p.stage>=3?'三关已结算':p.tide<0?'凡身圆满首次开渡':this.options.paused?'山野暂停中':'渡口页面随潮汐走时'):'查看材料时潮汐暂停')+'　·　'+(this.options.guest?'本次试游不存档':'随当前角色存档')+'</span>';
    const tabs=cmd('map','山河图',type==='map'?'on':'')+cmd('goods','开脉材料',type==='goods'?'on':'')+
      (gate?cmd('gate','沉钟渡',type==='gate'?'on':''):'')+
      books.map(b=>cmd(b.id,b.name,b===volume?'on':'')).join('')+
      cmd('leave',this.options.fromBag?'返回行囊 ↩':'返回山野 ↩','back');
    this.el.innerHTML='<div class="sheet"><header><div class="flex"><h1>'+title+'</h1><span class="seal">'+sub+'</span><small>画 中 行　／　'+heroRealm(g)+'<br>'+where+'</small></div><div class="nav">'+tabs+'</div></header><main></main><footer>'+foot+'</footer></div>';
    const main=this.q('main');
    if(type==='map'){
      main.className='map';
      const {maple:tree,bell}=p.signs;
      const row=(s,level)=>'<span><i>'+titleOf(s)+'</i><b>'+p.direction(g.p,s)+'</b><small>'+
        (g.run.level<level?threshold(level)+'开放':s.kind==='bell'&&p.stage>=3||volumeFor(s.kind)&&complete(p.volumes[s.kind])?'已完成':
          p.known.has(landmarkKey(s))?nSteps(g.p,s):'未探明')+'</small></span>';
      const bearings='<div class="bearings" aria-label="相对侠客的方位">'+row(tree,5)+row(bell,10)+
        books.map(b=>row(p.signs[b.id],b.level)).join('')+'</div>';
      const modes=guide.goal?[['story','主线'],['towns','聚落'],['gates','副本'],['visits','委托'],['loot','寻宝']]:[];
      const layers=modes.length?'<div class="layers" role="group" aria-label="地图图层">'+modes.map(([id,title])=>cmd('layer:'+id,title)).join('')+'</div>':'';
      main.innerHTML='<div class="mapbox"><canvas aria-label="山河图，滚轮缩放，拖动平移"></canvas><div class="landmarks"></div><div class="place"><b>所在</b>　'+where+'　·　'+heroRealm(g)+layers+bearings+'</div>'+compass+'<div class="ruler"><b></b><span></span></div><div class="controls"><button data-do="overview" title="总览已探索区域（Home）" aria-label="总览已探索区域"><svg viewBox="0 0 24 24" width="64%" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15"/><path d="M6 16l5-8 3 5 1-2 3 5Z"/></svg></button><button data-do="plus" title="放大">＋</button><button data-do="center" title="回到侠客身边">◎</button><button data-do="minus" title="缩小">−</button></div></div><aside></aside>';
      this.chart=new Chart(this.q('.mapbox'),g,this.assets,key=>{
        if(key==='quest'){this.act('showQuest');return}
        if(key.startsWith('errand:')){this.act('see:'+key.slice(7));return}
        this.selected=key;this.sidebar();
      },guide);
      if(this.homeView)[this.chart.x,this.chart.y,this.chart.zoom]=this.homeView;
      else if(g.run.level>1&&p.pages.size>5)this.chart.zoom=.149;
      this.sidebar();
    }else if(volume)realmLedger(this,main,volume,btn);
    else if(type==='goods')this.goods(main);
    else this.gate(main);
    this.pictures();
  }
  sidebar(){
    const g=this.field,p=this.pass,near=area(g.land,g.p.x,g.p.y);
    const {goal,target,index,errands,resources,memory}=this.chart.guide;
    const layer=this.chart.layer,sites=this.chart.sites();
    for(const button of this.el.querySelectorAll('.layers button'))button.setAttribute('aria-pressed',String(button.dataset.do==='layer:'+layer));
    this.q('.bearings').hidden=!['gates','all'].includes(layer);
    const selected=index.get(this.selected),town=selected?.places?selected:null;
    const kind=selected?.kind,gate=kind==='bell';
    const shape=town?.zone||kind||near.type;
    const sheet=this.assets.landscape.parts[shape];
    const title=town?.name||(selected?titleOf(selected):near.name);
    const known=selected?(town?.scale||threshold(rankOf(selected)))+'　·　'+p.direction(g.p,selected)+'　·　'+nSteps(g.p,selected):'身在此处　·　以侠客为中心';
    const focused=town?g.jianghu.towns.pinned===town:!!selected&&p.focus===this.selected;
    let detail,buttons='';
    const volume=volumeFor(kind);
    if(town){
      const work=townBusiness(g,town);
      detail='<h3>'+town.residents.length+' 位居民　·　'+work.length+' 件委托</h3><p>'+town.description+'</p>'+
        (work.length?'<p class="jade">'+work.slice(0,2).map(v=>v.p.who+' · '+v.side.name).join('<br>')+'</p>':'');
    }else if(volume){
      detail='<h3>'+gateStatus(g,volume)+'</h3><p>'+volume.theme+'。首胜收集三关信物，圆满后突破'+volume.realm+'。</p>';
      buttons+=btn(kind,'查看三关与材料　↗');
    }else if(gate){
      detail='<h3>'+this.tideStatus()+'</h3><p>退潮五分钟，涨潮十分钟。入渡后可从容迎战，三关合得开脉所需。</p>';
      buttons+=btn('gate','查看渡口与材料　↗');
    }else if(selected){
      const seconds=g.travel.remaining(selected.id);
      detail='<h3>'+(seconds?'歇印 '+fmtTime(seconds):g.run.level>=5?'古枫可触印':'凡身初成可触印')+'</h3><p>走到古枫下按 F 入谷。守印获胜，带回装备和枫露草。</p>';
      if(distance(g.p,selected)<=135)buttons+=btn('shrine','前往古枫印　↗');
    }else{
      detail='<h3>山川入画</h3><p>'+(sites.length?'点选聚落查看居民委托。朱印指向已探明的主线地点。':'云雾下只知方位。走近聚落和山门，地标才会留在这幅画卷里。')+'</p>';
      if(p.rumour(g))buttons+=btn('listen',volumeFor(p.guideKind(g))?'听风辨向':g.run.level>=10&&p.stage<3?'循声寻渡':'听风寻枫',true);
      buttons+=btn(g.run.level>=30?'forge':g.run.level>=20?'wind':'goods',p.ready(g.run)?'材料齐备 · 去开脉':'查看进阶材料　↗');
    }
    if(selected)buttons+=btn(town?'followTown':'follow',focused?'取消追踪':'追踪此地　→',true);
    else if(!sites.length&&!p.rumour(g))buttons+=btn('center','回到侠客身边',true);
    const at=selected?sites.indexOf(selected)+1:0;
    const turn=sites.length?'<div class="pages">'+cmd('prev','‹')+'<span>'+(at?'地标 '+at+' / '+sites.length:'已发现 '+sites.length+' 处')+'</span>'+cmd('next','›')+'</div>':'';
    const panel=this.q('aside');
    const trail=mapleTrail(g)&&!g.tutorial?.flags.route;
    const locate=target&&this.selected!=='quest'&&!trail;
    const goalBox=goal?'<button class="mapGoalAside'+(trail?' mapleRoute':'')+'" type="button" data-do="'+(locate?'showQuest':'followQuest')+'"><b>主线　'+goal.chapter+'</b><strong>'+goal.step+'</strong><span>'+(goal.direction||'翻开手册')+(goal.target&&!target?' · 未探明':'')+'</span><small>'+(locate?'定位主线 ↗':trail?'追踪主线 · 记下丹枫谷去路 →':'继续主线 →')+'</small></button>':'';
    panel.scrollTop=0;
    if(layer==='visits'||layer==='loot'){
      const visits=layer==='visits',rows=visits?errands:resources;
      const cards=rows.map(row=>{
        const chosen=this.selected==='errand:'+row.id;
        const label=visits?(row.visit?'回访':'委托')+'　'+row.town:row.detail;
        const who=visits?'<small>'+row.who+' · '+row.direction+'</small>':'';
        const jump=visits&&row.target&&!chosen;
        return '<button class="mapRow'+(chosen?' chosen':'')+'" data-do="'+(jump?'see:':visits?'pinVisit:':'pinLoot:')+row.id+'"><small>'+label+'</small><b>'+row.name+'</b>'+who+'<em>'+(jump?'在图中查看 ↗':!visits&&row.selected?'取消追踪':'为我指路 →')+'</em></button>';
      }).join('');
      panel.innerHTML=goalBox+'<div class="eyebrow">'+(visits?'聚落委托与故人回访':'附近已探明的宝藏')+'</div><section class="mapList">'+(cards||'<p>'+(visits?'走进新的聚落，听听居民的托付。':'还没有发现待取的宝藏。去山野留意旧箱与守卫。')+'</p>')+'</section>';
      this.chart.selected=this.selected;this.chart.draw();
      return;
    }
    if(!selected&&layer==='story'){
      detail='<h3>这一程</h3><p>'+goal.detail+'</p>'+(memory?'<details class="memory"><summary>前情 · '+memory.name+'</summary><p>'+memory.detail+'</p></details>':'');
      buttons='';
    }
    panel.innerHTML=goalBox+'<div class="eyebrow">'+(selected?'发现地标':'当前地区')+'</div><h2>'+title+'</h2><div class="jade">'+known+'</div><canvas class="region"></canvas><div class="section">'+detail+'</div><div class="tail">'+turn+buttons+'</div>';
    const pic=panel.querySelector('canvas');
    if(volume){
      const image=new Image();image.className='region';image.alt=volume.boss;image.src=portrait(volume);pic.replaceWith(image);
    }else{
      const src=sheet?.[gate?1:0]||sheet||this.assets.landscape.parts.field[0];
      pic.width=src.width;pic.height=src.height;pic.getContext('2d').drawImage(src,0,0);
    }
    this.chart.selected=this.selected;this.chart.draw();
  }
  tideStatus(){
    const p=this.pass;
    if(p.done)return '已开脉';
    if(p.stage===3)return '三物齐备';
    if(this.field.run.level<10)return '凡身圆满开启';
    if(p.tide<0)return '发现渡口后开渡';
    return p.open?'退潮 · '+fmtTime(p.remaining)+' 后封渡':'涨潮 · '+fmtTime(p.remaining)+' 后开渡';
  }
  nearestGate(){
    const g=this.field,selected=this.pass.known.get(this.selected);
    if(selected?.kind==='bell')return selected;
    return [...this.pass.known.values()].filter(s=>s.kind==='bell').sort((a,b)=>distance(g.p,a)-distance(g.p,b))[0];
  }
  gate(main){
    const p=this.pass,g=this.field,gate=this.nearestGate(),near=gate&&distance(gate,g.p)<=150;
    const open=near&&p.canEnter(g),tier=g.run.level>=10;
    const label=p.stage>=3?'查看材料':!tier?'凡身圆满开启':!near?'追踪渡口':!p.open?'渡口已封':p.stage?'继续第'+(p.stage+1)+'关':'踏入渡口　→';
    const tip=p.stage>=3?(p.done?'开脉已成。':'三物已入行囊，凡身圆满、修为蓄满后可突破。'):!near?p.direction(g.p,gate)+'，距此 '+nSteps(g.p,gate)+'。到江岸铜钟旁按 F 入渡。':p.stage===2?'守钟人一战限服一株枫露草，服下即消耗，重试不返还。':'关门只拦后来人。境内不限时，战败可重试当前关。';
    main.innerHTML='<div class="hero"><div class="painting"><img alt="江潮退去，石阶直入钟腹"></div><aside><div class="eyebrow">入墨试炼　·　入场有时</div><h2>沉钟渡</h2><div class="verse">江潮一退，石阶直入钟腹。</div><div class="section"><h3>'+this.tideStatus()+'</h3><div class="gauge"><i style="left:'+maxZero(p.tide/CYCLE*100)+'%"></i></div><div class="row"><small>开渡 5 分钟</small><small>封渡 10 分钟</small></div></div><p>'+tip+'</p><div class="tail"><div class="actions">'+btn('rules','开渡规则')+btn(p.stage>=3?'goods':!near?'findBell':'enter',label,true,p.stage<3&&near&&!open||!tier&&p.stage<3)+'</div></div></aside></div>'+
      '<div class="sub"><h2>渡中三关</h2><span class="jade">每关固定给材料，离开也保留已结算的进度。</span></div><div class="stages">'+GOODS.map((m,i)=>'<div class="stage">'+art(i)+'<div><h3>'+['壹','贰','叁'][i]+'　'+m.phase+'</h3><p>'+m.note+'</p>'+cmd('goods',m.name+' × '+m.n+(p.stage>i?'　已取':'　↗'),'jade')+'</div></div>').join('')+'</div>';
    this.q('.painting img').src=tidePainting;
    this.q('.hero .verse').textContent=GOODS[p.stage]?.purpose||(p.done?'夜船已经复航。':'钟声合拢，白缨随水漂回旧码头。');
    this.timer=this.q('.hero .section h3');this.gauge=this.q('.gauge i');
    if(p.stage>=3)this.q('.hero .section').innerHTML='<h3>'+this.tideStatus()+'</h3>';
  }
  goods(main){
    main.className='shelf';
    const page=materialGuide(this.field,this.nearestGate());
    const cards=page.rows.map((m,i)=>{
      const taken=m.state==='taken',used=m.state==='used',current=m.state==='next';
      const count=used?'已用':taken?'已集齐':current?'缺 '+(m.n-m.count)+' 件':'待收集';
      return '<section class="card '+m.state+'"'+(current?' aria-current="step"':'')+'>'+
        '<div class="source">'+m.room+'</div><span class="phase">'+m.role+'</span>'+art(i)+
        '<div class="row"><h2>'+m.name+'</h2><span class="amount">'+(used?'已用':m.count+' / '+m.n)+'</span></div>'+
        '<p>'+(used||taken?note[i]:m.note)+'</p><div class="meta"><span class="jade">'+m.source+
        ' · 必得 '+m.n+'</span><small>'+count+'</small></div></section>';
    }).join('');
    main.innerHTML='<div class="meta overview"><h3>'+page.title+'</h3><span class="jade">'+page.rank+'</span></div>'+
      '<div class="cards">'+cards+'</div><div class="row ledger"><div><h2>鸣钟开脉</h2><small>凡身圆满　→　入墨一重</small></div>'+
      '<div class="instructions"><p>'+page.detail+'</p><p class="jade">'+page.time+'</p></div>'+
      btn(page.action,page.button,true)+'</div>';
  }
  dialog(title,body,buttons,kicker='沉钟渡　／　入墨试炼'){
    this.q('.shade')?.remove();
    this.el.insertAdjacentHTML('beforeend','<div class="shade"><div class="dialog" role="dialog" aria-modal="true"><div class="eyebrow">'+kicker+'</div><h2>'+title+'</h2>'+body+'<div class="actions">'+buttons+'</div></div></div>');
    this.pictures();
  }
  act(id){
    if(this.scene==='loading')return;
    const p=this.pass,g=this.field;
    if(g.p.action?.kind==='herb'&&['admit','enter','ascend','breakRealm'].includes(id)){
      this.dialog('正在收药','<p>先回山野完成服药动作，再进入秘境或突破。</p>',btn('field','回到山野',true),'画卷　／　枫露草');
      return;
    }
    if(this.guardSite){
      if(id==='retry'&&this.scene==='lost'){this.start(false);return}
      if(id==='record'&&this.scene==='unwritten'){this.finishGuard();return}
    }
    if(id==='leave'){this.exit();return}
    if(this.scene==='intro'){
      if(id==='skip')this.start(!!this.visit);
      else if(id==='hold'&&this.guardSite)this.holdIntro(!this.introHeld);
      return;
    }
    if(this.visit){
      if(id==='record'&&this.scene==='unwritten'){this.finishRealm();return}
      if(id==='retry'&&this.scene==='lost'){this.start(true);return}
      if(id==='nextRoom'&&this.scene==='won'&&this.visit.room<3){this.prepareRealm();return}
      if(id==='ledger'&&this.scene==='won'&&this.visit.room===3){
        const b=this.visit.book;this.visit.leave();this.visit=null;this.atEntrance=null;
        this.show(b.id);return;
      }
      if(id!=='pause'&&id!=='resume')return;
    }
    if(volumeFor(id)){this.show(id);return}
    const volume=volumeFor(this.scene);
    if(volume&&this.realmAction(id,volume))return;
    if(['map','goods','gate'].includes(id)){this.show(id);return}
    if(id==='field'||id==='listenBell'){
      if(id==='listenBell'){
        // A rumour restores the bearing while preserving any manual pin.
        p.muted='';p.hidden=false;
      }
      this.options.fromBag=false;this.exit();return;
    }
    if(id==='shrine'){this.options.fromBag=false;this.exit();this.options.shrine();return}
    if(id==='plus'||id==='minus'){this.chart.scale(id==='plus'?1.38:1/1.38);return}
    if(id==='overview'){this.chart.overview();return}
    if(this.scene==='map'&&id.includes(':')){
      const [verb,...parts]=id.split(':'),key=parts.join(':');
      const chart=this.chart,guide=chart.guide;
      if(verb==='layer'&&['story','towns','gates','visits','loot'].includes(key)){
        chart.layer=key;this.selected='';this.sidebar();return;
      }
      if(verb==='pinLoot'&&guide.resources.some(row=>row.id===key)){
        g.jianghu.track(key);this.options.fromBag=false;this.exit();return;
      }
      const row=guide.errands.find(row=>row.id===key);
      if(verb==='see'&&row?.target){
        this.selected='errand:'+key;chart.focus(row.target,.31);this.sidebar();
        this.q('.mapRow.chosen')?.scrollIntoView({block:'nearest'});return;
      }
      if(verb==='pinVisit'&&row&&pinErrand(g,table.get(key))){
        this.options.fromBag=false;this.exit();
      }
      return;
    }
    if(id==='followQuest'&&this.scene==='map'){
      const goal=this.chart.guide.goal;
      if(!goal||!followChapter(g))return;
      g.jianghu.message=(mapleTrail(g)?'追踪丹枫谷 · ':'主线 · ')+goal.step+(goal.direction?'　'+goal.direction:'');
      this.options.fromBag=false;this.exit();return;
    }
    if(id==='showQuest'){
      const target=this.chart.guide.target;
      if(target){this.selected='quest';this.chart.focus(target,.31);this.sidebar()}
      return;
    }
    if(id==='followTown'){
      const town=this.chart.guide.index.get(this.selected);
      if(!town?.places)return;
      g.jianghu.track(this.selected);this.options.fromBag=false;this.exit();return;
    }
    if(id==='center'){this.selected='';this.chart.focus(g.p,this.chart.homeZoom);this.sidebar();return}
    if(id==='listen'){this.dialog('听风辨向','<p>'+p.rumour(g)+'</p><p>这只是大致方向，走近后才能在图中看见地标。</p>',btn('dismiss','记下了',true),'山河图　／　问路');return}
    if(id==='next'||id==='prev'){
      const {key}=this.chart.guide,list=this.chart.sites();
      const index=list.findIndex(s=>key(s)===this.selected);
      const s=list[(id==='next'?index+1:index<=0?list.length-1:index-1)%list.length];
      if(s){this.selected=key(s);this.chart.focus(s,.19);this.sidebar()}
    }else if(id==='follow'||id==='findBell'){
      const gate=id==='findBell'?this.nearestGate():null;
      if(id==='findBell'&&!gate)return;
      const key=gate?landmarkKey(gate):this.selected;
      if(!p.pin(id==='follow'&&p.focus===key?'':key))return;
      this.options.fromBag=false;this.exit();
    }else if(id==='rules'){
      this.dialog('退潮开渡','<p>达到凡身圆满并发现渡口时，首次立即开放五分钟。其后每十五分钟一潮，开五分钟，封十分钟。</p><p>只计算在山野、渡口与渡内战斗的时间。暂停、地图、行囊、查看规则与离线均停表。退潮前一分钟会提醒你。</p><p>入渡后无需赶时间。战败可重试，离开后保留已过关卡，下次开放时从未过的关卡继续。</p>',btn('dismiss','明白了',true));
    }else if(id==='dismiss')this.q('.shade')?.remove();
    else if(id==='ascend'&&p.ready(g.run)){
      this.dialog('鸣钟开脉','<div class="summary">'+GOODS.map((m,i)=>'<div>'+art(i)+m.name+' × '+m.n+'</div>').join('')+'</div><p>'+realmPrinciple(11)+'消耗三种材料，踏入「入墨一重」。突破必成，额外 '+(g.run.xp-need(10))+' 点修为将继续保留。</p>',btn('dismiss','暂缓')+btn('confirm','确认突破',true),'凡身圆满　／　开脉');
    }else if(id==='confirm'&&p.ready(g.run)){
      if(commitTideBreak(g,this.save))this.exit(true);
      else this.save.hold('鸣钟开脉 · 修为、信物与成长选择尚未写入',()=>this.act('confirm'),()=>this.act('dismiss'));
    }
    else if(id==='enter'&&p.canEnter(g)){this.start(false)}
    else if(id==='retry'&&this.scene==='lost'||id==='nextRoom'&&this.scene==='won'&&p.stage<3){this.start(true)}
    else if(id==='pause')this.pause();
    else if(id==='resume'&&this.scene==='paused'&&!this.surfaceLost&&!document.hidden){this.scene='battle';this.q('.shade')?.remove();this.clear();this.sound.pause(false)}
  }
  realmAction(id,b){
    const g=this.field,heading=b.name+'　／　'+threshold(b.level);
    if(id==='admit'){
      this.visit=admit(g,b,(...a)=>this.sound.play(...a));
      if(this.visit){this.entered=true;this.options.fromBag=false;this.options.paused=false;this.prepareRealm()}
    }else if(id==='trackRealm'){
      if(this.pass.pin(landmarkKey(this.realmTarget))){this.options.fromBag=false;this.exit()}
    }else if(id==='realmRules'){
      this.dialog('山门有时','<p>达到对应境界并发现山门后，先开五分钟，再闭十分钟，循环往复。</p>'+
        '<p>山野、山门和关内交战时计时，暂停、看图、整理行囊和离线时停表。</p>'+
        '<p>入关后没有时限。失手可原关重试，离开后保留首胜信物，下次开门再续。每关以当前行装满血入场。</p>',
        btn('dismiss','明白了',true),heading);
    }else if(id==='breakRealm'&&canBreak(g,b)){
      this.dialog('突破'+b.realm,'<div class="summary">'+b.rooms.map((r,i)=>'<div>'+relic(b,i)+r[1]+' × '+r[2]+'</div>').join('')+
        '</div><p>'+realmPrinciple(b.level+1)+'消耗三种信物，踏入 '+realmLabel(b.level+1)+'，保留 '+(g.run.xp-need(b.level))+' 点额外修为。</p><p>'+b.gift+' · '+b.bonus+'</p>',
        btn('dismiss','暂缓')+btn('confirmRealm','确认突破',true),heading);
    }else if(id==='confirmRealm'&&canBreak(g,b)){
      if(breakthrough(g,b,this.save))this.exit(true);
      else this.save.hold(b.name+' · 修为、信物与成长选择尚未写入',()=>this.act('confirmRealm'),()=>this.act('dismiss'));
    }else return false;
    return true;
  }
  prepareRealm(){
    if(this.visit.room!==2){this.start(true);return}
    const b=this.visit.book;
    this.beginIntro();
    this.film=introduction(this,b,'<div class="filmTools">'+btn('leave','离开秘境')+btn('skip','空格　跳过 ›',true)+'</div>');
  }
  finishRealm(){
    const g=this.game,b=this.visit.book,[room,name,n,,tip,story]=b.rooms[g.room];
    const heading=b.name+'　／　'+room;
    if(g.status==='lost'){
      this.scene='lost';this.save();
      this.dialog(g.lastBlow?'败于'+g.lastBlow:'暂退一步',realmProgress(this)+'<p>'+tip+'</p>'+returnNotice(this),
        btn('leave','返回山野')+btn('retry','重试本关　F',true),heading);
    }else if(!this.visit.finish(g,this.save)){
      this.scene='unwritten';
      this.save.hold(b.name+' · '+room+'　'+name+' × '+n,()=>this.finishRealm(),()=>this.exit());
      this.dialog('信物尚未入卷',realmProgress(this)+'<p>本关胜利尚未保存。请检查存储空间或其他窗口。直接离开将放弃本关进度。</p>',
        btn('leave','放弃本关')+btn('record','重试写入　F',true),heading);
    }else{
      this.scene='won';
      const next=b.rooms[this.visit.room];
      this.lastLetter=(b.id==='wind'?'渡工江迟捎话 · ':'炉工阿砧捎话 · ')+(b.id==='wind'?
        ['箭上那一行，正是我丢的地名。','这枚枪鐏我认得，是燕回的。','渡簿上的名字回来了。去崖口听燕回说完。']:
        ['那副脚模，是当年过江的孩子留下的。','泉水到炉桥了。我在砧边等你。','街上有火光了。破境后把炉心带给我。'])[g.room];
      const after=postBattleGoal(this.field,b);
      const onward=next?'下一关 · '+next[0]+'　'+next[6]+(this.visit.room===2?' 首领战限服一株枫露草，重试不返还。':''):'';
      this.dialog(name+' × '+n,realmProgress(this)+'<p class="roomClue">'+b.clues[g.room]+'</p><p>'+story+'</p>'+
        (next?'<p class="mainlineAfter">'+onward+'</p>':'')+
        (after?'<p class="mainlineAfter"><b>'+after.chapter+' · '+after.step+'</b><br>'+after.detail+'</p>':''),
        btn('leave','返回山野')+(next?btn('nextRoom','继续闯关　F',true):btn('ledger','查看突破　F',true)),heading);
    }
  }
  start(continuing){
    const g=this.field,sound=(...a)=>this.sound.play(...a);
    const site=this.guardSite;
    const game=this.visit?this.visit.start():site?.node?enterMemory(g,site.node,sound):site?new GuardTrial(g,site,sound):continuing?new TideTrial(this.pass.stage,g,sound):challenge(g,sound);
    if(!game){if(site?.node)this.exit();return}
    const memory=game.memory;
    resetArt(g.p);
    this.film=null;
    this.chart?.destroy();this.chart=null;
    this.entered=true;this.options.fromBag=false;this.options.paused=false;this.game=game;this.scene='battle';this.clear();this.sound.unlock();this.sound.pause(false);
    const info=memory?'卷心回响　／　'+memory.caption:this.visit?game.rule.name+'　／　第 '+(game.room+1)+' 关':site?(site.kind==='raid'?'山路相逢':regionName(site.zone)+'　/　'+rankName(site.rank)):'沉钟渡　/　'+['壹','贰','叁'][game.index];
    const heading=memory?memory.node.name:this.visit?game.rule.rooms[game.room][0]:site?game.rule.name:GOODS[game.index].phase;
    const View=this.visit||memory?.volume?RealmView:memory?.tide?FerryView:site?GuardView:FerryView;
    this.el.innerHTML='<div class="arena"><canvas aria-label="'+heading+'战斗"></canvas><div class="hud"><div class="row"><div class="panel"><small>'+info+'</small><h3>'+heading+'</h3></div><div class="panel objective"><b></b><div class="hp" hidden><i></i></div><small></small></div><div class="panel player"><div class="row2"></div><div class="hp"><i></i></div><small></small>　'+cmd('pause','暂停')+'</div></div><div class="panel info">WASD 移动　左键挥剑　右键弹反　Shift 闪避　1–'+(game.gear[5]===-1?'3':'4')+' 换剑　Q 突击　E 解围</div></div></div>';
    const canvas=this.q('canvas');
    // Use a quiet subtitle outside the action. A new attempt has its own
    // timer. The letter is repeated in the receipt for players who missed it.
    this.battleLetter=null;
    if(!site){
      const el=document.createElement('div');
      el.className='battleLetter';el.hidden=true;el.setAttribute('role','status');
      el.textContent=this.visit?game.rule.clues[game.room]:GOODS[game.index].clue;
      canvas.parentElement.append(el);
      this.battleLetter={el,start:null};
    }
    if(isBambooGuard(site)){
      canvas.parentElement.classList.add('bambooArena');
      if(site.rank===4)this.q('.objective').classList.add('threeForms');
    }
    if(this.visit||memory?.volume){
      canvas.parentElement.classList.add('realmArena');
      canvas.insertAdjacentHTML('beforebegin','<div class="realmScene" aria-hidden="true"></div>');
    }
    this.canvas=canvas;this.view=new View(canvas.getContext('2d'),this.assets,game);
    canvas.oncontextmenu=e=>e.preventDefault();
    canvas.onmousemove=e=>{if(this.fighting)this.mouse=[e.clientX,e.clientY]};
    canvas.onmousedown=e=>{
      if(!this.fighting)return;
      e.preventDefault();this.mouse=[e.clientX,e.clientY];
      if(e.button===0)this.left=this.click=true;
      if(e.button===2)this.guard=true;
    };
    this.surfaceLost=false;
    const current=()=>this.canvas===canvas&&this.game===game;
    canvas.oncontextlost=()=>{
      if(!current())return;
      this.surfaceLost=true;
      if(this.fighting)this.pause();
      if(this.scene==='paused')this.pauseNotice('画面恢复中，战斗已暂停。');
    };
    canvas.oncontextrestored=()=>{
      if(!current())return;
      this.view=new View(canvas.getContext('2d'),this.assets,game);this.paint(true);
      this.surfaceLost=false;
      if(this.scene==='paused')this.pauseNotice('画面已恢复，按 P 继续挑战。');
    };
    this.hudText='';this.paint();
  }
  pauseNotice(reason){
    const message=this.q('.pauseReason');
    message.hidden=!reason;message.textContent=reason;
    this.q('[data-do="resume"]').disabled=this.surfaceLost;
  }
  pause(reason=''){
    if(!this.fighting)return;
    this.scene='paused';this.clear();this.sound.pause(true);
    const notice='<p class="pauseReason" role="status" hidden></p>';
    if(this.game.memory){
      const m=this.game.memory;
      this.dialog('暂歇片刻',notice+'<p>'+m.verse+'</p><p>'+m.hint+'</p><p>离开后可在原处重新迎战，已经得到的信物不受影响。</p>',btn('leave','回到原处')+btn('resume','继续挑战',true),m.node.name);
    }else if(this.visit){
      const b=this.visit.book,r=b.rooms[this.game.room];
      this.dialog('暂歇片刻',notice+realmProgress(this)+'<p>'+r[4]+'</p><p>'+skillHelp(this.game.p.weapon)+'</p>'+returnNotice(this),
        btn('leave','返回山野')+btn('resume','继续挑战',true),b.name+' · '+r[0]);
    }else if(this.guardSite){
      this.dialog('暂歇片刻',notice+'<p>侧绕石柱可以拉开距离。离开后守卫回防，下次可从头挑战。</p><p>'+skillHelp(this.game.p.weapon)+'</p>',btn('leave','返回山野')+btn('resume','继续挑战',true),this.game.rule.name);
    }else{
      this.dialog('暂歇片刻',notice+'<p>挑战不限时。退出后已结算的材料保留，未完成的一关须在下一次入场时重试。</p><p>左键挥剑　·　右键弹反　·　Shift 闪避</p><p>'+skillHelp(this.game.p.weapon)+'</p>',btn('leave','离开秘境')+btn('resume','继续挑战',true));
    }
    this.pauseNotice(reason);
  }
  key(e){
    if(this.scene==='loading')return;
    const k=e.code;
    if(k==='Tab'||k==='Space'||k.startsWith('Arrow'))e.preventDefault();
    if(e.repeat)return;
    if(k==='KeyM'){this.sound.mute();return}
    if(this.scene==='intro'){
      if(['Escape','Enter','Space','KeyF'].includes(k))this.act('skip');
      else if(k==='KeyP'&&this.guardSite)this.act('hold');
      return;
    }
    if(this.fighting){
      if(['Escape','KeyP','Tab'].includes(k))return this.pause();
      this.keys.add(k);
      if(skillKey(k))this.skill=collectSkill(this.skill,skillKey(k));
      if(k==='KeyJ')this.click=true;
      if(k==='KeyR')this.keys.add('dose');
      if(k==='ShiftLeft'||k==='ShiftRight')this.evade='dash';
      if(/^Digit[1234]$/.test(k))this.sword=Number(k[5])-1;
      return;
    }
    if(this.q('.shade')){
      if(this.visit&&this.scene!=='paused'){
        if(k==='Escape')this.exit();
        else if(k==='Enter'||k==='KeyF')this.act(this.scene==='lost'?'retry':this.scene==='unwritten'?'record':this.visit.room===3?'ledger':'nextRoom');
        return;
      }
      if(this.guardSite&&this.scene!=='paused'){
        if(k==='Escape')this.exit();
        else if(k==='Enter'||k==='KeyF')this.act(this.scene==='lost'?'retry':this.scene==='unwritten'?'record':'leave');
        return;
      }
      if(this.scene==='paused'&&['Escape','KeyP','Tab','Enter'].includes(k))this.act('resume');
      else if(this.scene==='won'||this.scene==='lost'){
        if(k==='Escape')this.exit();
        else if(k==='Enter'||k==='KeyF')this.act(this.scene==='lost'?'retry':this.pass.stage<3?'nextRoom':'goods');
      }else if(k==='Escape')this.act('dismiss');
      return;
    }
    if(k==='Escape'||k==='Tab'||k==='KeyT'&&this.scene==='map'){this.exit();return}
    if(k==='KeyT'){
      // A keyboard return is a fresh look from the hero. Clicking the map
      // tab instead preserves an intentional pan while comparing materials.
      this.homeView=null;this.selected='';this.show('map');return;
    }
    if(volumeFor(this.scene)&&(k==='KeyF'||k==='Enter')){
      const button=this.q('.ledger .primary:not(:disabled)');if(button)this.act(button.dataset.do);
      return;
    }
    if(k==='KeyF'&&this.scene==='goods'&&this.q('.ledger [data-do="enter"]')){
      this.act('enter');return;
    }
    if(k==='KeyF'&&this.scene==='gate'){
      if(this.pass.canEnter(this.field)&&this.nearestGate()?.id===this.pass.gate.id)this.act('enter');
      else if(this.pass.stage>=3)this.show('goods');
      return;
    }
    if(this.scene==='map'){
      if(k==='KeyF'&&this.chart.guide.goal){this.act('followQuest');return}
      if(k==='Home'){e.preventDefault();this.act('overview')}
      if(k==='Space')this.act('center');
      if(k==='Equal'||k==='NumpadAdd')this.act('plus');
      if(k==='Minus'||k==='NumpadSubtract')this.act('minus');
      if(k==='ArrowLeft'||k==='ArrowRight')this.act(k==='ArrowRight'?'next':'prev');
      if(k==='KeyG'&&this.selected)this.act('follow');
    }
  }
  input(){
    const down=(a,b)=>Number(this.keys.has(a)||this.keys.has(b));
    const x=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),y=down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
    const len=Math.hypot(x,y)||1,g=this.game;
    let aim=null;
    if(this.mouse&&(this.visit||g.memory?.volume))aim=this.view.aim(this.mouse);
    else if(this.mouse){
      const focus=g.feedback.focusView(g);
      const ax=((this.mouse[0]-innerWidth*.5)/this.view.scale+focus.dx)/focus.zoom+g.cam.x-g.p.x;
      const ay=(((this.mouse[1]-innerHeight*.5)/this.view.scale+focus.dy)/focus.zoom+AIM_LIFT)/DEPTH+g.cam.y-g.p.y;
      if(Math.hypot(ax,ay)>10)aim=Math.atan2(ay,ax);
    }
    const input={mx:x/len,my:y/len,aim,fire:this.left||this.keys.has('KeyJ'),skill:this.skill,click:this.click,guard:this.guard,sword:this.sword,evade:this.evade,
      charge:this.keys.has('Space'),drink:this.keys.delete('dose')};
    this.guard=this.click=false;this.skill=this.sword=this.evade=null;
    return input;
  }
  finishGuard(){
    const game=this.game,s=this.guardSite,j=this.field.jianghu;
    if(game.memory){
      const m=game.memory;
      if(game.status!=='won'){
        this.scene='lost';
        this.dialog('墨影未散','<p>'+m.hint+'</p><p>山野生命不变。可原地重试，或稍后再来。</p>',btn('leave','回到原处')+btn('retry','再战一次　F',true),m.node.name);
      }else if(!finishMemory(this.field,game,this.save)){
        this.scene='unwritten';
        this.save.hold(m.node.name+' · 回忆尚未写入',()=>this.finishGuard(),()=>this.exit());
      }else{
        this.scene='won';
        this.dialog('墨影散去','<p>'+m.verse+'</p><p>回到刚才的位置，按 F 读完这段往事并领取谢礼。</p>',btn('leave','回到原处　F',true),m.node.name);
      }
      return;
    }
    if(game.status!=='won'){
      this.scene='lost';
      const tip=isBambooGuard(s)?bambooLesson(game):'看准守卫起手，沿着石柱侧绕，再回身出剑。';
      this.dialog('暂退山野','<p>守卫已经回防。'+tip+'</p><p>山野生命不变。'+(game.supply?'已服用的枫露草不返还，冷却随身保留。':'试服不消耗行囊里的药。')+'</p>',btn('leave','返回山野')+btn('retry','再战一次',true),game.rule.name);
    }else if(!j.clear(this.field,s,this.save)){
      this.scene='unwritten';
      this.save.hold(game.rule.name+' · 清场记录与宝箱尚未写入',()=>this.finishGuard(),()=>this.exit());
      this.dialog('胜负暂未记下','<p>本地存储写入失败。重试写入后才会解锁宝箱，若直接离开需再次挑战。</p>',btn('leave','放弃本次胜利')+btn('record','重试写入',true),game.rule.name);
    }else{
      this.scene='won';
      const rising=s.kind!=='raid'&&s.rank<4?'<p>'+regionName(s.zone)+'的下一位首领将晋至'+rankName(s.rank+1)+'。</p>':'';
      this.dialog('前路已清','<p>返回山野，靠近原地的宝箱按 F 开启。离开后仍可回来领取。</p>'+rising,btn('leave','返回宝箱旁　F',true),game.rule.name+'　·　已得胜');
    }
  }
  step(dt,commands){
    if(this.scene==='intro'){
      if(!this.introHeld&&this.film(dt))this.act('skip');
      return;
    }
    if(this.atEntrance===this.scene&&!this.options.paused&&!this.q('.shade')){
      const b=volumeFor(this.scene),x=this.pass.volumes[b.id];
      if(x.elapsed<0||complete(x))return;
      const was=opened(x),before=Math.ceil(secondsLeft(x));
      this.pass.advance(dt);
      if(was!==opened(x)){this.show(b.id);this.save()}
      else if(before!==Math.ceil(secondsLeft(x))){
        const text=gateStatus(this.field,b);
        this.q('[data-clock]').textContent=text;
        const closed=this.q('[data-do="admit"]:disabled');if(closed)closed.textContent=text;
        if(Math.ceil(secondsLeft(x))%15===0)this.save();
      }
      return;
    }
    if(this.scene==='gate'&&this.pass.tide>=0&&this.pass.stage<3&&!this.el.lastElementChild?.classList.contains('shade')&&!this.options.paused){
      const p=this.pass,was=p.open,before=Math.ceil(p.remaining);
      p.advance(dt);
      if(was!==p.open){
        this.gate(this.q('main'));this.pictures();this.save();
      }else if(before!==Math.ceil(p.remaining)){
        this.timer.textContent=this.tideStatus();
        this.gauge.style.left=maxZero(p.tide/CYCLE*100)+'%';
        if(Math.ceil(p.remaining)%15===0)this.save();
      }
      return;
    }
    if(!this.fighting)return;
    const game=this.game;
    game.step(commands||this.input());
    const letter=this.battleLetter;
    if(letter){
      if(letter.start===null){
        const boss=this.visit?game.boss:game.waves.boss;
        const reached=boss?boss.hp<=boss.maxHp*.62:this.visit?
          game.foes.some(e=>e.dead||e.hp<=e.maxHp*.44):game.waves.remaining<[3,2,1][game.index];
        if(reached){letter.start=game.time;letter.el.hidden=false}
      }else if(game.time-letter.start>=3.8){letter.el.hidden=true;this.battleLetter=null}
    }
    if(this.visit)this.visit.sync();
    if(game.memory&&!game.p.down)carryMemory(game,this.field);
    if(!this.guardSite)this.pass.advance(dt);
    if(game.status==='fighting')return;
    this.paint();this.clear();this.sound.pause(true);
    if(this.visit){this.finishRealm();return}
    if(this.guardSite){this.finishGuard();return}
    this.finishTide();
  }
  finishTide(){
    const game=this.game,m=GOODS[game.index];
    if(game.status==='won'){
      if(!completeRoom(this.field,game,this.save)){
        this.scene='unwritten';
        this.save.hold('沉钟渡 · '+m.phase+'　'+m.name+' × '+m.n,()=>this.finishTide(),()=>this.exit());
        return;
      }
      this.scene='won';
      const next=GOODS[this.pass.stage];
      this.lastLetter=['沉钟渡 · 断桥已接，江心仍有逆流','沉钟渡 · 潮眼已定，去钟腹找守钟人','守钟人已上岸 · 到旧码头听他说完'][game.index];
      const goal=!next&&this.field.saga&&this.field.jianghu?.towns?hudGoal(this.field):null;
      const follow=next?'下一关 · '+next.phase+'　'+next.purpose+(this.pass.stage===2?' 本关限服一株枫露草，重试不返还。':''):
        '三物已齐。修为蓄满后在行囊鸣钟开脉。'+(goal&&!goal.step.includes('突破')?'下一步 · '+goal.step:'去沉钟镇找渡工江迟，查白缨的来历。');
      this.dialog(m.name+' × '+m.n,art(game.index)+'<p class="roomClue">'+m.clue+'</p><p>'+m.after+'</p><p class="mainlineAfter">'+follow+'</p>',
        btn('leave','返回山野')+(this.pass.stage<3?btn('nextRoom','继续闯关　→',true):btn('goods','查看开脉　→',true)),m.phase+'　·　已过关');
    }else{
      this.scene='lost';this.save();
      this.dialog('渡中失手','<p>'+m.note+'</p><p>已得到的材料仍在。重试本关不受涨潮影响，退出后需等开渡才能再进。</p>',btn('leave','返回山野')+btn('retry','重试本关　↻',true),m.phase+'　·　暂退');
    }
  }
  resize(){if(this.chart)this.chart.draw();if(this.view){this.view.resize();this.paint(true)}}
  paint(force=false){
    if(!this.view||!this.fighting&&!force)return;
    const g=this.game,w=g.waves,p=g.p,b=w.boss;
    this.view.draw();
    if(this.visit||g.memory?.volume){this.view.hud(this);return}
    const guard=g.memory?.tide?null:this.guardSite;
    const message=guard?(b.dead?'清理余敌':b.name)+'　·　余 '+w.remaining+' 人':g.index===0?'渡卫　'+w.remaining+' / 3':g.index===1?'潮眼　'+w.remaining+' / 2':'守钟人'+(b&&b.hp<=b.maxHp*.5?'　·　回响':'');
    const hint=isBambooGuard(guard)?bambooHint(w):
      guard?(!w.alert?'向北靠近，留意守卫':b?.move&&!b.dead?b.skillName+'　·　'+(guardHints[b.actor]||'看准起手再侧闪'):'绕过山石，回身出剑'):g.index===2&&b?.move?(b.move.kind==='quake'?'震地　·　抬锤时退开':'横锤　·　右键弹反'):notices[g.index];
    const hp=Math.ceil(p.hp),max=Math.ceil(p.maxHP);
    const id=[message,hint,hp,max,p.weapon.id,b?.hp].join('/');
    if(this.hudText===id)return;
    this.hudText=id;this.q('.objective b').textContent=message;
    this.q('.objective small').textContent=hint;
    if(b){this.q('.objective .hp').hidden=false;this.q('.objective .hp i').style.width=maxZero(100*b.hp/b.maxHp)+'%'}
    this.q('.player .row2').textContent=p.weapon.name+'　'+hp+' / '+max;
    this.q('.player .hp i').style.width=maxZero(100*p.hp/p.maxHP)+'%';
    this.q('.player small').textContent=guard?'P 暂停 · Esc 可暂退':'入渡后不限时';
  }

}
const maxZero=n=>Math.max(0,Math.min(100,n));
