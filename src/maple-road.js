import {threshold} from './chronicle/realms.js';
import {fmtTime,distance,compassAngle,titleOf,landmarkKey} from './passage.js';
import {volumeFor,opened,secondsLeft} from './realms/journey.js';
import {DEPTH,dist} from './math.js';
import {baseOf,REACH} from './field-kit.js';
import {nearbyShrines} from './maple-shrine.js';
import {createSeal} from './seal/controller.js';
import {commitSeal} from './settlement.js';
import {bagDrink,doseProblem} from './medicine.js';
import {resetArt} from './weapon-art.js';
import {outfitIds} from './glamour.js';
import {showOutfit} from './chronicle/wardrobe.js';
import {useRoot} from './seal/root.js';
import page from './seal/screen.html';
import css from './seal/screen.css';

export const nearest=g=>nearbyShrines(g.land,g.p.x,g.p.y)[0];
export const atShrine=g=>dist(g.p,nearest(g))<=REACH;

// A single lazily mounted overlay. No iframe, duplicate game clock, storage
// namespace or postMessage bridge. The caller keeps the field Game alive.
export function mapleRoad(sound,save,leave){
  let el,api,field,beforeOutfit,savedSkin,savedWish;
  function rememberLook(){
    savedSkin=field.travel.book.glamour?.slice();savedWish=field.travel.book.wish;
  }
  const host={sound,get active(){return !!el&&!el.hidden},get blocked(){return !!save.blocked?.()},
    enter(g,art,{type,reward,numbers,where,guest}){
      field=g;g.outfitNotice=null;beforeOutfit=outfitIds(g.travel);rememberLook();
      if(!el){
        el=document.createElement('section');el.id='maple';el.setAttribute('aria-label','丹枫谷与行囊');
        el.style.cssText='position:fixed;inset:0;z-index:12';
        const shadow=el.attachShadow({mode:'open'});useRoot(shadow);
        const style=document.createElement('style');
        style.textContent=css.replace(':root{',':host{').replace('body,html,main{','main{').replace('body{','main{')+
          'canvas{display:block} #page{height:100%} #gate nav{row-gap:.8em;flex-wrap:wrap} #gate .ranks button:disabled{opacity:.67}'+
          '@media(max-width:470px){#gate nav{font-size:clamp(13px,3.8vw,16px);gap:.5em}#gate .ranks button small{letter-spacing:0}}';
        shadow.innerHTML=page.slice(page.indexOf('<main'),page.indexOf('</main>')+7);
        shadow.prepend(style);document.body.append(el);host.art=art;
        api=createSeal(host);
      }
      el.hidden=false;
      const kit=g.travel;
      api.enter({kit,field:g,world:g.saga?.world,passage:g.passage,showcase:!!g.showcase,level:g.run.level,base:baseOf(g.run),run:g.run.snapshot(),look:g.p.look,
        hp:g.p.hp,herbReason:()=>doseProblem(g,true),useHerb(after){
          return bagDrink(g,n=>{this.hp=g.p.hp;after?.(n)});
        },sword:kit.sword,id:type?null:nearest(g).id,where,numbers,guest,reduced:g.fx.reduced,shakeScale:g.fx.shakeScale},type,reward);
    },
    key:e=>api.key(e),
    get screen(){return api},
    equip(gear,t,series){
      const {travel:kit,p,run}=field;
      // A new grip can add pose fields and move foot locks in place. Stage
      // them on a draft so a failed write leaves the live actor untouched.
      const before={...kit},draft={...p},stats=run.stats,blade=kit.book.quickBlade;
      for(const k of ['plantL','plantR','unwrap'])if(p[k])draft[k]={...p[k]};
      let saved=false;
      try{
        field.p=draft;kit.equip(field,gear,t.sword,series);saved=save();
      }finally{
        field.p=p;
        if(!saved){Object.assign(kit,before);kit.book.quickBlade=blade;run.stats=stats}
      }
      if(!saved)return false;
      Object.assign(p,draft);rememberLook();
      t.look=p.look;t.hp=p.hp;return true;
    },
    archiveKit(t){
      field.travel.restyle(field.p);t.look=field.p.look;
      if(save()){rememberLook();return true}
      const b=field.travel.book;
      if(savedSkin)b.glamour=savedSkin.slice();else delete b.glamour;
      b.wish=savedWish;field.travel.restyle(field.p);t.look=field.p.look;
      return false;
    },
    remember(d){if(field.travel.lastTier!==d){field.travel.lastTier=d;save()}},
    start(){resetArt(field.p)},
    won(t,game,retry,abandon){
      if(commitSeal(game,t,save))return true;
      save.hold('丹枫谷 · '+game.rule.name+'　行装 '+game.reward.length+' 件、枫露草与树木休整尚未写入。',retry,abandon);
      return false;
    },
    leave(finished,settings){
      el.hidden=true;
      showOutfit(field,beforeOutfit);
      if(finished)field.p.immune=Math.max(field.p.immune,1.25);
      if(field.jianghu?.towns){
        field.jianghu.change();field.jianghu.refresh(field);
        if(finished&&field.travel.book.total===1&&field.jianghu.towns.main?.id==='mapleSeal')
          field.jianghu.message='枫下村 · 陆伯正等你带回那半声钟';
      }
      field=null;leave(settings);
    }
  };
  return host;
}

// A brush mark near the top edge is enough to follow a tree. Distance and
// arrow use the same foreshortening as the world. No persistent minimap.
export function waymark(c,g,tracking,touch=false){
  const p=g.p;if(p.down)return;
  const pass=g.passage,tree=nearbyShrines(g.land,p.x,p.y)[0];
  const gate=pass?.gate,here=pass?.nearbyRealm(g,525)||(gate&&distance(p,gate)<525?gate:dist(p,tree)<525?tree:null);
  const manual=tracking&&pass?.focusSite();
  const candidate=pass?.guide(g);
  const hintSite=!g.saga||pass?.requestedGuide===candidate?.kind||g.jianghu?.towns?.main===candidate?.kind?candidate:null;
  if(g.jianghu?.isStoryPoint(g.jianghu.focus))return;
  const interact=here&&distance(p,here)<=(here.kind==='bell'||volumeFor(here.kind)?150:REACH);
  const aim=interact?here:manual||hintSite||(!g.saga&&!pass?.hidden&&here);
  if(!aim)return;
  const bell=aim.kind==='bell',book=volumeFor(aim.kind),near=dist(p,aim)<=(bell||book?150:REACH);
  const x=book&&pass.volumes[book.id];
  const rest=bell||book?0:g.travel.remaining(aim.id);
  const found=pass?.known.has(aim.kind?landmarkKey(aim):'maple:'+aim.id);
  const heading=found?Math.atan2(aim.y-p.y,aim.x-p.x):compassAngle(pass.bearing(p,aim));
  const angle=Math.atan2(Math.sin(heading)*DEPTH,Math.cos(heading));
  const steps=found?Math.ceil(dist(aim,p)/10):0;
  const hint=near&&book?(x.advanced?'已悟'+book.gift:g.run.level<book.level?threshold(book.level)+'开启':x.seals===7?'查看材料':
    (opened(x)?'入关 ':'开门 ')+fmtTime(secondsLeft(x))):near?(bell?(pass.done?'已开脉':g.run.level<10?'凡身圆满开启':pass.stage===3?'查看材料':pass.open?'入渡 '+fmtTime(pass.remaining):'开渡 '+fmtTime(pass.remaining)):
    rest?'歇印 '+Math.ceil(rest)+' 秒':g.run.level<5?'凡身初成开启':'触印'):pass.direction(p,aim)+(found?' · '+steps+' 步':' · 未探明');
  const key=near?'F':'G',w=c.canvas.width,h=c.canvas.height;
  const s=Math.min(w/348,Math.max(w/1750,Math.min(h/765,1.7),.84));
  const size=near?1.07:1,unit=s*size;
  c.save();c.resetTransform();c.translate(w*.5,Math.max(31*unit,h*.056));c.scale(unit,unit);
  c.textAlign='center';c.textBaseline='middle';c.font='16px KaiTi,SimSun,serif';
  const hw=(touch?78:95)+c.measureText(hint).width/2;
  const fade=c.createLinearGradient(-hw-24,0,hw+24,0);
  fade.addColorStop(0,'#14221e00');fade.addColorStop(.14,'#14221ede');fade.addColorStop(.86,'#14221ede');fade.addColorStop(1,'#14221e00');
  c.fillStyle=fade;c.beginPath();c.moveTo(-hw-24,-15);c.lineTo(10,-19);c.lineTo(hw+22,-16);c.lineTo(hw+25,13);c.lineTo(3,18);c.lineTo(-hw-25,16);c.fill();
  c.strokeStyle='#fad49785';c.lineWidth=.85;
  c.beginPath();c.moveTo(-hw,17);c.quadraticCurveTo(12,20,hw,14);c.stroke();
  c.save();c.translate(-hw+22,0);c.fillStyle='#efbb74';
  if(!near){c.rotate(angle);c.beginPath();c.moveTo(12,0);c.lineTo(-8,-7);c.lineTo(-4,0);c.lineTo(-8,7);c.fill()}
  else {c.rotate(Math.PI/4);c.strokeStyle='#efbe7d';c.strokeRect(-6,-6,12,12);c.fillRect(-3.5,-3.5,7,7)}
  c.restore();
  c.textAlign='left';c.fillStyle='#ffe5ae';c.font='20px "Maple Ink",KaiTi,serif';c.fillText(book?.name||(bell?'沉钟渡':near?'古枫印':'丹枫谷'),-hw+42,1);
  if(!touch){
    c.strokeStyle='#d7caaaab';c.strokeRect(-hw+117,-9.7,19,19);c.textAlign='center';
    c.font='bold 14px Georgia,serif';c.fillStyle='#fff9e6';c.fillText(key,-hw+126.5,.8);
  }
  c.textAlign='left';c.font='16px KaiTi,SimSun,serif';c.fillText(hint,-hw+(touch?112:145),1);
  // Keep an explicit map pin intact when level ten is reached. Let the
  // player see the material bearing even while following that earlier pin.
  if(hintSite&&(hintSite.kind==='bell'||volumeFor(hintSite.kind))&&landmarkKey(hintSite)!==landmarkKey(aim)){
    c.textAlign='center';c.fillStyle='#112e2ce8';c.fillRect(-102,23,204,26);
    const guide=volumeFor(hintSite.kind);
    const next=guide?guide.realm:pass.stage<3?['断桥','潮眼','守钟人'][pass.stage]:'';
    c.fillStyle='#ffdf9f';c.fillText(titleOf(hintSite)+' · '+pass.direction(p,hintSite)+' · '+next,0,36,192);
  }
  c.restore();
}
