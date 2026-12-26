import {Practice,subjects,experiments,experimentNotes,lesson} from './session.js';
import {loadArt} from '../paint.js';
import {SealView,loadStage} from '../seal/stage.js';
import {STEP,DEPTH,AIM_LIFT} from '../math.js';
import {skillKey,collectSkill,skillFor,skillPhase,clearCombatInput} from '../skills.js';
import {SWORDS} from '../weapons.js';
import {title as moveNames} from '../seal/duel.js';
import css from './room.css';
import alea from 'alea';
const $=id=>document.getElementById(id);
const canvas=$('scroll'),ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
canvas.setAttribute('aria-label','练剑场。左键挥剑，Q 突击，E 解围，方向键移动，Shift 闪避，右键弹反。');
const sheet=document.createElement('style');sheet.textContent=css;document.head.append(sheet);
const list=(k,label,options)=>'<label>'+label+' <select id="'+k+'">'+options.map((x,i)=>'<option value="'+i+'">'+x+'</option>').join('')+'</select></label>';
const trials='<label>试样 <select id="sample"><optgroup label="对照 · 无正式专长">'+
  experiments.map((x,i)=>(i===3?'</optgroup><optgroup label="三件专长">':'')+'<option value="'+i+'">'+x+'</option>').join('')+
  '</optgroup></select></label>';
const ui=document.createElement('main');
ui.innerHTML='<header><h1>练剑场<small>隔离试招　·　不读写画卷</small></h1><nav>'+
  list('subject','对手',subjects)+list('sword','武器',SWORDS.map((x,i)=>x.name+' · '+['直剑','重剑','双刀'][i]))+
  trials+list('rate','攻速',['原值','100%','250%'])+
  '<button id="reset">重置</button></nav><div id="hint"></div></header>'+
  '<output id="veil">展卷中…</output>'+
  '<footer><strong id="count"></strong><section id="response"></section>'+
  '<section id="help">WASD 移动　左键 / J 挥剑　右键 弹反　Shift 闪避　1–3 换刃　Q / E 招式　Z 慢放　P 暂停　. 逐帧　R 重置</section>'+
  '<div class="actions"><button id="sip" title="试服枫露草，只用练习库存">试服</button><button id="slow">慢放</button><button id="still">暂停</button></div>'+
  '<aside><button id="guard" aria-label="弹剑格挡">弹</button><button id="roll">滚</button><button id="dash">冲</button></aside></footer><div id="pad" hidden></div>';
document.body.append(ui);
const coarse=matchMedia('(pointer:coarse)').matches;
let art,stage,g,view,previous=0,debt=0,left=false,click=false,skill=null,slow=false,pause=false;
let aim=null,evade=null,sword=null,touch=null,pointer=null,dx=0,dy=0,guard=false;
let reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const keys=new Set();
function clear(){
  left=click=guard=false;skill=aim=evade=sword=touch=pointer=null;keys.clear();dx=dy=debt=previous=0;$('pad').hidden=true;
  if(g){
    clearCombatInput(g.p);g.p.swap=null;
    $('sword').value=String(SWORDS.indexOf(g.p.weapon));
  }
}
function play(){
  if(!art||!stage)return;
  Math.random=alea('maple-drill',+$('subject').value);
  const group=+$('sample').value;
  g=new Practice({kind:+$('subject').value,group,style:group===2?2:1,
    weapon:+$('sword').value,speed:[0,100,250][+$('rate').value],reduced});
  view=new SealView(ctx,art,g,stage);pause=false;clear();draw();
}
function draw(){
  if(!view)return;
  view.draw();
  const p=g.p,m=g.practice,live=g.foes.find(e=>!e.dead&&e.move);
  const ahead=g.mark?'万枫落 · 离开原处':g.crack?(g.crack.spent?'':'分叉地裂 · 侧闪避震'):
    live?.move.reverse?'回身扫 · 绕后或弹剑':live?moveNames[live.move.kind]:'';
  const count=[p.weapon.name+(p.swap&&p.swap!==p.weapon?' → '+p.swap.name:''),m.last,'命中 '+m.hits,
    '盾挡 '+m.blocks,'停顿 '+m.stop+' ms','受击 '+g.stats.hurt,'气血 '+Math.ceil(p.hp)+' / '+p.maxHP].join('　');
  if($('count').textContent!==count)$('count').textContent=count;
  const s=g.stats;
  $('response').textContent='架剑 '+m.guards+'　弹剑 '+s.parries+'　极闪 '+s.perfect+'　反击 '+s.counters+'　破势 '+s.breaks+'　处决 '+s.executions;
  const text=m.kind===7?lesson(g,coarse):ahead?'起势　·　'+ahead:experimentNotes[m.group];
  const set=k=>skillFor(p.weapon,k);
  const tip=g.lastSkill&&g.time-g.lastSkill.at<1.65?g.lastSkill.cut:null;
  $('hint').textContent=m.kind===7||ahead?text:tip?tip.name+'　·　'+tip.hint:m.group&&g.time<3.3?text:
    'Q '+set('q').name+'　'+set('q').hint+'　　 E '+set('e').name+'　'+set('e').hint;
  $('hint').classList.toggle('danger',m.kind===7?text.startsWith('现在'):!!ahead);
  $('guard').setAttribute('aria-pressed',p.action?.kind==='guard');
  $('guard').classList.toggle('cool',p.guardCD>0&&p.action?.kind!=='guard');
  $('slow').setAttribute('aria-pressed',slow);
  $('still').textContent=pause?'继续':'暂停';$('slow').textContent=slow?'¼ 倍速':'慢放';
  $('veil').hidden=!pause&&g.status==='fighting';
  const inspect=pause&&!coarse&&g.status==='fighting';
  $('veil').classList.toggle('review',inspect);
  const phase=inspect&&skillPhase(p.action);
  const stroke=inspect&&m.stroke;
  let sample='暂歇　·　场内第 '+Math.round(g.time/STEP)+' 帧';
  if(stroke){
    const [first,second]=stroke.hits;
    const contact=stroke.last?'第 '+stroke.last+' 帧'+(stroke.blocked?'盾挡':'命中'):'尚未触敌';
    const count=stroke.twin?'两段命中 '+first+' / '+second:'命中 '+first+' 次';
    sample=stroke.name+' · '+(phase||'已结束')+'　招内第 '+stroke.frame+' 帧　'+count+'　'+contact;
  }
  $('veil').textContent=g.status==='lost'?'本轮结束　·　重置再试':coarse?'暂歇　·　点继续':
    sample+'\n句号键单步　'+(phase?'Shift + 句号键看下一阶段或命中　':'')+'P 继续';
}
function controls(){
  const down=(a,b)=>Number(keys.has(a)||keys.has(b));
  let x=dx+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),y=dy+down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
  const n=Math.max(1,Math.hypot(x,y));
  let dir=null;
  if(aim){
    const f=g.feedback.focusView(g);
    const ax=((aim[0]-innerWidth/2)/view.scale+f.dx)/f.zoom+g.cam.x-g.p.x;
    const ay=(((aim[1]-innerHeight/2)/view.scale+f.dy)/f.zoom+AIM_LIFT)/DEPTH+g.cam.y-g.p.y;
    dir=Math.atan2(ay,ax);
  }
  const result={mx:x/n,my:y/n,fire:left||keys.has('KeyJ'),skill,click,aim:dir,evade,sword,guard,
    charge:keys.has('Space'),drink:keys.delete('dose')};
  guard=click=false;skill=evade=sword=null;return result;
}
function tick(ts){
  if(g&&!document.hidden&&!pause&&g.status==='fighting'){
    if(previous)debt+=Math.min(.095,(ts-previous)*.001)*(slow?.25:1);
    if(debt>=STEP){
      while(debt>=STEP){g.step(controls());debt-=STEP}
      draw();
    }
  }
  previous=ts;requestAnimationFrame(tick);
}
function toggle(){if(g?.status==='lost')return play();clear();pause=!pause;draw()}
$('rate').onchange=$('sample').onchange=play;
$('subject').onchange=play;
$('sword').onchange=()=>sword=+$('sword').value;
$('slow').onclick=()=>{slow=!slow;draw()};
$('still').onclick=toggle;$('reset').onclick=play;
const ready=()=>!pause&&g?.status==='fighting'&&!document.hidden;
$('sip').onclick=()=>{if(ready())keys.add('dose')};
function defend(k){
  if(!ready())return;
  if(k==='guard')guard=true;
  else evade=k;
}
for(const k of ['guard','roll','dash']){
  $(k).onpointerdown=e=>{e.preventDefault();defend(k)};
  $(k).onclick=e=>{if(!e.detail)defend(k)};
}
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const k=e.code;
  if(e.target.matches?.('select')&&k.startsWith('Arrow'))return;
  if(k==='Space'||k.startsWith('Arrow'))e.preventDefault();
  if(e.repeat)return;
  if(k==='KeyP'||k==='Escape')return toggle();
  if(k==='Period'&&pause&&g?.status==='fighting'&&!document.hidden){
    e.preventDefault();
    // Only advance the active move. Do not replay held keys or a buffered
    // command from before pause. A hit stop still takes its normal ticks.
    g.reviewStep(e.shiftKey);draw();return;
  }
  if(k==='KeyR')return play();
  if(k==='KeyV'){reduced=!reduced;if(g)g.fx.reduced=reduced;return draw()}
  if(k==='KeyZ')return $('slow').click();
  if(/^Digit[123]$/.test(k)){sword=+k[5]-1;$('sword').value=String(sword)}
  if(!ready())return;
  keys.add(k);
  if(skillKey(k))skill=collectSkill(skill,skillKey(k));
  if(k==='KeyJ')click=true;
  if(k.startsWith('Shift'))evade='dash';
});
addEventListener('keyup',e=>keys.delete(e.code));
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{
  if(!ready()||e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);
  if(e.pointerType!=='mouse'&&e.clientX<innerWidth*.43&&!touch){
    touch={id:e.pointerId,x:e.clientX,y:e.clientY};
    const pad=$('pad');pad.hidden=false;pad.style.left=touch.x+'px';pad.style.top=touch.y+'px';
  }else{pointer=e.pointerId;left=click=true;aim=[e.clientX,e.clientY]}
};
// A mouse pressing the right button while already holding the left button sends
// mousedown without another pointerdown. Catch that chord exactly once.
canvas.onmousedown=e=>{
  if(e.button===2){
    e.preventDefault();aim=[e.clientX,e.clientY];defend('guard');
  }
};
canvas.onauxclick=e=>e.preventDefault();
canvas.onmouseup=e=>{if(e.button===0)left=false};
canvas.onpointermove=e=>{
  if(e.pointerId===touch?.id){
    const x=e.clientX-touch.x,y=e.clientY-touch.y,n=Math.max(34,Math.hypot(x,y));dx=x/n;dy=y/n;
  }else if(e.pointerType==='mouse'||pointer===e.pointerId)aim=[e.clientX,e.clientY];
};
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{
  if(e.pointerId===touch?.id){touch=null;dx=dy=0;$('pad').hidden=true}
  if(pointer===e.pointerId){left=false;pointer=null}
};
addEventListener('resize',()=>{view?.resize();draw()});
const suspend=()=>{clear();if(g){pause=true;draw()}};
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
addEventListener('blur',suspend);
canvas.oncontextlost=e=>{e.preventDefault();suspend()};
canvas.oncontextrestored=()=>{view?.resize();draw()};
Promise.all([loadArt(),loadStage()]).then(result=>{
  [art,stage]=result;play();canvas.dataset.ready='1';requestAnimationFrame(tick);
}).catch(e=>{$('veil').textContent='素材未能载入，请重新打开';console.error(e)});
