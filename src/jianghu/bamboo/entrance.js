import painting from '../../../art/jianghu/bamboo-intro.jpg';
import {clamp} from '../../math.js';
import {GUARDS,rankName,title} from '../routes.js';
import {bambooPhase} from '../bamboo-art.js';
import {bambooPose} from './pose.js';
import {paintBamboo} from './costume.js';
import {oval} from '../../paint.js';

const lines={2:'借过。剑要到了。',3:'剑还没收，你就近身了？',4:'你看的是我的手，还是我的脚？'};

export function isBambooGuard(site){
  return site?.kind==='guard'&&site.zone==='bamboo'&&(site.variant==='a'||site.variant==='b')&&
    Number.isInteger(site.rank)&&site.rank>=2&&site.rank<=4;
}

// In battle the opponent's body is the tell. Only explain a specific
// sequence afterwards, and only when the swordsman dealt the last blow.
export function bambooHint(waves){
  const b=waves.boss;
  if(b.dead)return '留意短刀，借石柱侧绕';
  if(!waves.alert)return '靠近据点，留意守卫';
  const hint=b.rank===4?'第'+'一二三'[(b.formPhase||bambooPhase(b))-1]+'段':b.rank===3?'留意收剑':'看准脚步';
  return b.skillName+'　·　'+hint;
}

const lessons={
  straight:'等剑客后脚蹬地，向旁一闪。趁他弓步未收，回身出剑。',
  first:'第一剑近身时按右键弹反，能打断后招。若只避开，别急着贴身。',
  reply:'肘往回收，剑尖没落，还有一刺。等第二剑近身再按右键弹反。',
  feint:'只抬腕，脚跟没动，那是虚招。等后脚蹬地再闪避。'
};
export function bambooLesson(game){
  const b=game.waves.boss;
  if(game.lastInjury!=='pounce')return '守卫的短刀已到身前。借石柱隔开对手，先解近身之围。';
  return lessons[b.move?.bamboo??b.landing?.bamboo]||lessons.straight;
}

// Only the fourth rank wears the broken hat. Keep the other title cards
// inside the empty landscape at the left, even in an ultrawide window.
export function bambooEntrance(host,site,btn){
  const full=site.rank===4;
  host.el.innerHTML='<div class="movie bambooIntro"><div class="bambooFrame'+(full?'':' bambooMist')+'">'+
    '<img alt="'+(full?'青竹剑客在雨中压低斗笠，踏水持剑':'雨中的竹林与远山')+'" draggable="false">'+
    '<div class="bambooTitle"><div>'+title(site)+'　／　'+GUARDS.bamboo[3]+'</div>'+
    '<h2>'+GUARDS.bamboo[2]+'<span class="seal">'+rankName(site.rank)+'</span></h2>'+
    '<p>「'+lines[site.rank]+'」</p></div><div id="ink"></div>'+
    '<div class="filmTools">'+btn('leave','返回山野')+btn('hold','P　暂停')+btn('skip','空格　跳过 ›',true)+'</div></div></div>';
  const art=host.q('.bambooFrame img'),ink=host.q('#ink');
  if(!full){
    // A still from the real rig keeps the second and third ranks free of
    // the fourth rank's hat. No combat simulation runs behind this card.
    const plate=document.createElement('canvas');
    plate.width=1440;plate.height=810;plate.setAttribute('aria-hidden','true');
    art.after(plate);
    const c=plate.getContext('2d'),paired=site.rank===3;
    c.translate(1090,619);c.scale(4.25,4.25);
    oval(c,-12,1,62,4,'#213c3526');
    const pose=bambooPose(paired?{move:'first',stage:'rest',u:.78}:{stage:'wind',u:.12});
    paintBamboo(c,pose,{rank:site.rank});
  }
  let elapsed=0,ready=false;
  art.src=painting;
  // Decoding may finish after the player skipped or left. Only the caller's
  // active scene advances this clock and is allowed to start a battle.
  Promise.resolve(art.decode?.()).catch(()=>{art.hidden=true}).then(()=>{ready=true});
  host.sound.play('cloth');
  advance(0);
  return advance;
  function advance(dt){
    if(ready)elapsed+=dt;
    const still=host.field.fx.reduced,duration=full?4.2:3.2;
    ink.style.opacity=still?0:Math.max(clamp(1-elapsed/.32),clamp(1-(duration-elapsed)/.32));
    return elapsed>=duration;
  }
}
