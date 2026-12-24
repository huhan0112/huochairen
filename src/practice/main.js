import {Practice,subjects,experiments,experimentNotes} from './session.js';
import {loadArt} from '../paint.js';
import {SealView,loadStage} from '../seal/stage.js';
import {STEP,DEPTH,HERO_SCALE} from '../math.js';
import {SWORDS} from '../weapons.js';
import {title as moveNames} from '../seal/duel.js';
import css from './room.css';
import alea from 'alea';
const $=id=>document.getElementById(id);
const canvas=$('scroll'),ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
canvas.setAttribute('aria-label','练剑场。按住鼠标左键挥剑，方向键移动，按空格翻滚。');
const sheet=document.createElement('style');sheet.textContent=css;document.head.append(sheet);
const list=(k,label,options)=>'<label>'+label+' <select id="'+k+'">'+options.map((x,i)=>'<option value="'+i+'">'+x+'</option>').join('')+'</select></label>';
const ui=document.createElement('main');
ui.innerHTML='<header><h1>练剑场<small>隔离试招　·　不读写画卷</small></h1><nav>'+
  list('subject','对手',subjects)+list('sword','武器',SWORDS.map((x,i)=>x.name+' · '+['直剑','重剑','双刀'][i]))+
  list('sample','试样',experiments)+list('rate','攻速',['原值','100%','250%'])+
  '<button id="reset">重置</button></nav></header>'+
  '<div id="hint"></div><output id="veil">展卷中…</output>'+
  '<footer><strong id="count"></strong><section id="help">WASD 移动　左键挥剑　空格翻滚　Shift 冲刺　1–3 切换武器　V 弱动效　R 重置</section>'+
  '<div class="actions"><button id="auto">自动挥剑</button><button id="slow">慢放</button><button id="still">暂停</button></div></footer>'+
  '<aside><button id="roll">滚</button><button id="dash">冲</button></aside><div id="pad"></div>';
document.body.append(ui);
let art,stage,g,view,previous=0,debt=0,left=false,click=false,auto=false,slow=false,pause=false;
let aim=null,evade=null,sword=null,touch=null,pointer=null,dx=0,dy=0;
let reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const keys=new Set();
function clear(){
  left=click=false;aim=evade=sword=touch=pointer=null;keys.clear();dx=dy=debt=previous=0;$('pad').hidden=true;
}
function play(){
  if(!art||!stage)return;
  Math.random=alea('maple-drill',+$('subject').value);
  g=new Practice({kind:+$('subject').value,group:+$('sample').value,style:1,
    weapon:+$('sword').value,speed:[0,100,250][+$('rate').value],reduced});
  view=new SealView(ctx,art,g,stage);pause=false;clear();draw();
}
function draw(){
  if(!view)return;
  view.draw();
  const p=g.p,m=g.practice,live=g.foes.find(e=>!e.dead&&e.move);
  const ahead=g.mark?'万枫落':g.crack?'分叉地裂':live?moveNames[live.move.kind]:'';
  $('count').textContent=p.weapon.name+(p.swap&&p.swap!==p.weapon?' → '+p.swap.name:'')+
    '　'+m.last+'　命中 '+m.hits+'　盾挡 '+m.blocks+'　停顿 '+m.stop+' ms　受击 '+g.stats.hurt+'　气血 '+Math.ceil(p.hp)+' / '+p.maxHP;
  $('hint').textContent=ahead?'起势　·　'+ahead:experimentNotes[m.group];
  $('hint').classList.toggle('danger',!!ahead);
  $('auto').setAttribute('aria-pressed',auto);$('slow').setAttribute('aria-pressed',slow);
  $('still').textContent=pause?'继续':'暂停';$('slow').textContent=slow?'¼ 倍速':'慢放';
  $('veil').hidden=!pause&&g.status==='fighting';
  $('veil').textContent=g.status==='lost'?'本轮结束　·　重置再试':'暂歇　·　按 P 继续';
}
function controls(){
  const down=(a,b)=>Number(keys.has(a)||keys.has(b));
  let x=dx+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),y=dy+down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
  const n=Math.max(1,Math.hypot(x,y));
  let dir=null;
  if(aim){
    const f=g.feedback.focusView(g);
    const ax=((aim[0]-innerWidth/2)/view.scale+f.dx)/f.zoom+g.cam.x-g.p.x;
    const ay=(((aim[1]-innerHeight/2)/view.scale+f.dy)/f.zoom+37*HERO_SCALE)/DEPTH+g.cam.y-g.p.y;
    dir=Math.atan2(ay,ax);
  }
  const result={mx:x/n,my:y/n,fire:left,click,aim:dir,evade,sword,auto:!left&&(auto||keys.has('KeyJ'))};
  click=false;evade=sword=null;return result;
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
$('rate').onchange=$('subject').onchange=play;
$('sample').onchange=()=>{if(g){g.practice.group=+$('sample').value;draw()}};
$('sword').onchange=()=>sword=+$('sword').value;
$('auto').onclick=()=>{auto=!auto;draw()};$('slow').onclick=()=>{slow=!slow;draw()};
$('still').onclick=toggle;$('reset').onclick=play;
for(const k of ['roll','dash'])$(k).onpointerdown=e=>{e.preventDefault();evade=k};
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const k=e.code;
  if(e.target.matches('select')&&k.startsWith('Arrow'))return;
  if(k==='Space'||k.startsWith('Arrow'))e.preventDefault();
  if(e.repeat)return;
  if(k==='KeyP'||k==='Escape')return toggle();
  if(k==='KeyR')return play();
  if(k==='KeyV'){reduced=!reduced;if(g)g.fx.reduced=reduced;return draw()}
  if(k==='KeyE')return $('auto').click();
  if(k==='KeyQ')return $('slow').click();
  if(/^Digit[123]$/.test(k)){sword=+k[5]-1;$('sword').value=String(sword)}
  if(pause)return;
  keys.add(k);
  if(k==='Space')evade='roll';
  if(k.startsWith('Shift'))evade='dash';
});
addEventListener('keyup',e=>keys.delete(e.code));
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{
  if(e.button!==0||pause||!g)return;
  canvas.setPointerCapture(e.pointerId);
  if(e.pointerType!=='mouse'&&e.clientX<innerWidth*.43&&!touch){
    touch={id:e.pointerId,x:e.clientX,y:e.clientY};
    const pad=$('pad');pad.hidden=false;pad.style.left=touch.x+'px';pad.style.top=touch.y+'px';
  }else{pointer=e.pointerId;left=click=true;aim=[e.clientX,e.clientY]}
};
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
