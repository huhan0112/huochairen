import {Expedition} from '../../expedition.js';
import {Game} from '../../game.js';
import {FieldKit} from '../../field-kit.js';
import {Journey} from '../../growth.js';
import {example} from '../../seal/trial.js';
import {AudioBus} from '../../sound.js';
import {STEP} from '../../math.js';
import {loadArt} from '../../paint.js';
import {loadBook} from '../../jianghu/atlas.js';
import {GUARDS,rankName} from '../../jianghu/routes.js';
import {realmLabel} from '../../chronicle/realms.js';
import painting from '../../../art/jianghu/bamboo-intro.jpg';
import brush from '../../../art/brush.woff2';

const $=id=>document.getElementById(id);
const hall=$('hall'),start=$('start'),sound=new AudioBus();
const levels={2:6,3:13,4:22};
let rank=2,variant='a',art,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let previous=0,elapsed=0,frame=0;

// A temporary hero uses the existing sample's growth cards at the matching
// guard level. Without a scroll, GuardTrial borrows only virtual medicine.
function visitor(){
  const g=new Game({seed:'Bamboo',quiet:true,sound:(...args)=>sound.play(...args)});
  g.run=new Journey({history:example(1).history.slice(0,levels[rank]-1)});
  new FieldKit().attach(g);
  g.p.hp=g.p.maxHP=g.run.stats.life;
  g.fx.reduced=reduced;g.fx.shakeScale=reduced?0:1;
  return g;
}

class Duel extends Expedition{
  dialog(...args){
    super.dialog(...args);
    const leave=this.q('.dialog [data-do="leave"]');
    if(leave)leave.textContent='重选据点';
    if(this.scene==='paused'){
      const options=document.createElement('div');
      options.className='actions';
      options.innerHTML='<button class="plain" data-do="mute"></button><button class="plain" data-do="motion"></button>';
      const buttons=this.q('.dialog .actions');
      buttons.before(options);this.labels();
    }
  }
  labels(){
    if(this.scene!=='paused')return;
    const mute=this.q('[data-do="mute"]'),motion=this.q('[data-do="motion"]');
    mute.textContent='静音 '+(sound.muted?'开':'关')+'　M';
    motion.textContent='弱动效 '+(reduced?'开':'关')+'　V';
    mute.setAttribute('aria-pressed',sound.muted);
    motion.setAttribute('aria-pressed',reduced);
  }
  act(id){
    if(id==='motion')return motion();
    if(id==='mute')return mute();
    super.act(id);
  }
  finishGuard(){
    if(this.game.status!=='won')return super.finishGuard();
    // Deliberately stop before the overworld's chest and promotion ledger.
    this.scene='won';
    const {rule,stats}=this.game;
    this.dialog('剑止雨歇','<p>已胜过青竹剑客与随行守卫。</p><p>弹反 '+stats.parries+' 次　·　闪避 '+stats.dashes+
      ' 次　·　命中 '+stats.hits+' 次</p><p>本次切磋不结算奖励。</p>',
      '<button class="primary" data-do="leave">重选据点</button>',rule.name+'　／　'+rankName(this.guardSite.rank));
  }
}
const duel=new Duel({sound,save:()=>true,leave(){
  cancelAnimationFrame(frame);sound.pause(true);hall.hidden=false;
  refresh();start.focus({preventScroll:true});
}});
duel.host.setAttribute('aria-label','青竹剑客试剑');

function refresh(){
  for(const b of hall.querySelectorAll('[data-site]'))b.setAttribute('aria-pressed',b.dataset.site===variant);
  for(const b of hall.querySelectorAll('[data-rank]'))b.setAttribute('aria-pressed',+b.dataset.rank===rank);
  $('match').textContent='试用侠客 '+realmLabel(levels[rank])+'　·　剑客一人，守卫'+(variant==='a'?'一':'两')+'人';
  $('mute').setAttribute('aria-pressed',sound.muted);
  $('reduced').setAttribute('aria-pressed',reduced);
  duel.labels();
}
function mute(){sound.mute();refresh()}
function motion(){
  reduced=!reduced;
  for(const g of [duel.field,duel.game])if(g){
    g.fx.reduced=reduced;g.fx.shakeScale=reduced?0:1;
  }
  refresh();
}

// Run the same 120 Hz step as the field. A hidden tab or blocking modal
// never accumulates combat time or buffered clicks on return.
function update(now){
  if(!duel.active)return;
  const dt=Math.max(0,Math.min(.1,(now-previous)/1000));
  previous=now;
  if(document.hidden||!duel.fighting&&duel.scene!=='intro')elapsed=0;
  else{
    elapsed+=dt;
    while(elapsed>=STEP){
      elapsed-=STEP;
      duel.step(STEP);
      if(!duel.fighting&&duel.scene!=='intro'){elapsed=0;break}
    }
    if(duel.fighting)duel.paint();
  }
  if(duel.active)frame=requestAnimationFrame(update);
}
function begin(){
  if(!art||duel.active)return;
  const site={kind:'guard',id:'bamboo:'+variant,zone:'bamboo',variant,rank,tier:variant==='a'?3:4};
  hall.hidden=true;
  duel.openGuard(visitor(),art,site,{fromBag:false,guest:true,paused:false});
  const leave=duel.q('[data-do="leave"]');
  if(leave)leave.textContent='重选据点';
  previous=performance.now();elapsed=0;
  frame=requestAnimationFrame(update);
}
$('mural').src=painting;
const face=new FontFace('BambooInk','url('+brush+')');
document.fonts.add(face);face.load().catch(()=>{});
$('sites').innerHTML=['a','b'].map((s,i)=>'<button data-site="'+s+'">'+GUARDS.bamboo[i]+'</button>').join('');
$('ranks').innerHTML=[2,3,4].map(n=>'<button data-rank="'+n+'">'+rankName(n)+'</button>').join('');
hall.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b||b.disabled||duel.active)return;
  // After a pointer selection Enter starts the duel. Keyboard users keep
  // native focus so Space and Enter still operate the focused choice.
  if(e.detail)b.blur();
  if(b.dataset.site)variant=b.dataset.site;
  else if(b.dataset.rank)rank=+b.dataset.rank;
  else if(b.id==='mute')return mute();
  else if(b.id==='reduced')return motion();
  else if(b===start)return begin();
  refresh();
});
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==='KeyM'||e.code==='KeyV'){
    if(!e.repeat)(e.code==='KeyM'?mute:motion)();
    return;
  }
  if(duel.active){
    if(e.repeat&&e.code==='Enter'){e.preventDefault();return}
    if(e.code==='Enter')e.preventDefault();
    duel.key(e);
  }else if(e.code==='Enter'&&(e.repeat||!e.target.closest('button'))){
    e.preventDefault();if(!e.repeat)begin();
  }
});
window.addEventListener('resize',()=>{if(duel.active)duel.resize()});
document.addEventListener('visibilitychange',()=>{previous=performance.now();elapsed=0});
refresh();
Promise.all([loadArt(),loadBook()]).then(([assets])=>{
  art=assets;start.innerHTML='开始试剑<kbd>Enter</kbd>';start.disabled=false;
}).catch(error=>{
  console.error(error);start.textContent='画卷加载失败';
  $('note').textContent='请重新打开完整的青竹试剑离线页。';
});
