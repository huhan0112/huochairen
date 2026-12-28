import {InkLine,writeLine} from '../ink-line.js';
import {gestureArt} from '../chronicle/gesture.js';
import style from './event-panel.css';
import {definition,drawSprite,paintSprite} from './atlas.js';
import {gearIcon,materialIcon,crystalIcon} from '../catalogue-icons.js';
import {byId} from '../catalogue.js';
import {qualities} from '../seal/loot.js';

const eyes={
  unseen:['无人目击','此刻无人看见你的动作。'],
  watched:['有人注视','附近有人看得见你。'],
  exposed:['已被目击','有人亲眼看见了这次行动。']
};
const phases={talk:'交谈',choice:'抉择',warning:'慎行',result:'见闻'};
const write=(node,value)=>{if(node.textContent!==(value||''))node.textContent=value||''};
const focus=button=>button?.focus({preventScroll:true});
// The thread is part of the page, never a line drawn to a hidden map site.
const flight=`<svg class="flight" viewBox="0 0 1000 310" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="wingInk" x1="0" x2=".66" y2="1">
      <stop stop-color="#0e3835"/><stop offset="1" stop-color="#41655a"/>
    </linearGradient>
    <g id="wing">
      <path d="M0 -8 Q32 -55 94 -42 Q72 -28 73 -3 L36 13 0 7Z" fill="url(#wingInk)" stroke="#503923" stroke-width="2"/>
      <path d="M7 -9 Q40 -44 86 -40 Q48 -29 52 -4 L16 4Z" fill="#edcc8e"/>
      <path d="M12 -9 Q30 -31 65 -34 Q40 -21 41 -6 L17 0Z" fill="#ac3924"/>
      <path d="M52 -6 L37 11 M60 -8 L50 5 M67 -12 L62 1 M76 -27 Q32 -12 5 6" stroke="#e1be77" stroke-width="2" fill="none"/>
      <circle cx="32" cy="-15" r="7" fill="#fff1bd"/><circle cx="32" cy="-15" r="4" fill="#183f3c"/>
      <path d="M3 5 Q12 41 50 77 Q24 68 1 46 L-2 9Z" fill="#a63321" stroke="#724326" stroke-width="2"/>
      <path d="M4 13 Q20 52 43 71 L17 53Z" fill="#fbda88"/>
    </g>
  </defs>
  <path class="thread" d="M-8 81 C185 157 201 23 359 78 S620 146 729 81 S879 14 897 82" fill="none" stroke="#a53320" stroke-width="2.1"/>
  <g transform="translate(828 54) rotate(18) scale(.66)">
    <g class="swallow">
      <use href="#wing"/><use href="#wing" transform="scale(-1 1)"/>
      <path d="M0 -43 L12 -21 5 30 0 49 -6 29 -12 -21Z" fill="#f4da95" stroke="#663b20" stroke-width="2"/>
      <path d="M0 -39 L6 -14 0 19 -6 -14Z" fill="#a13224"/>
      <path d="M-82 -39 Q0 6 82 -39 M0 -41 V47" stroke="#594227" fill="none" stroke-width="1.4"/>
      <circle cy="-8" r="6" fill="#d69943" stroke="#f3d594" stroke-width="2"/>
    </g>
  </g>
  <path d="M896 82 q10 16 20 7 m-20 -7 q-5 19 4 26" stroke="#a53320" stroke-width="2.6" fill="none"/>
</svg>`;

function rewardCard(item){
  const card=document.createElement('li'),gear=item.kind==='gear'&&byId(item.id);
  card.dataset.item=item.id;
  const art=document.createElement('span');
  art.className='token';
  if(gear)art.innerHTML=gearIcon(gear.series,gear.q,gear.i);
  else if(item.kind==='herb')art.innerHTML=materialIcon();
  else if(item.kind==='crystal')art.innerHTML=crystalIcon;
  else if(item.kind==='stamp'||item.kind==='rubbing'){
    // The two map materials need a shape of their own. A text-only badge made
    // a chest look as if it had granted another title, especially beside gear.
    const mark=document.createElement('span');mark.className='materialSeal '+item.kind;
    mark.setAttribute('aria-hidden','true');
    const glyph=document.createElement('b');glyph.textContent=item.kind==='stamp'?'印':'拓';
    const caption=document.createElement('i');caption.textContent=item.kind==='stamp'?'金印':'残拓';
    mark.append(glyph,caption);art.append(mark);
  }else{
    const print=document.createElement('canvas');print.width=print.height=112;
    paint(print,'item-11');art.append(print);
  }
  const title=document.createElement('span'),amount=document.createElement('strong');
  title.textContent=item.name;amount.textContent='×'+item.count;
  if(gear){
    const rank=qualities[gear.q],note=document.createElement('small');
    note.textContent=[rank.name,item.note].filter(Boolean).join(' · ');
    note.style.color=rank.ink;title.append(note);
  }
  card.append(art,title,amount);
  return card;
}

// Paint only when the frame changes. The HTML handles the final display size,
// so a moving observer changes two small stamps, not the entire paper panel.
function paint(canvas,id,portrait=false){
  const key=(portrait?'face:':'')+(id||'');
  if(canvas.dataset.frame===key)return;
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  c.clearRect(0,0,w,h);
  let ok=false;
  if(portrait&&id){
    const actor=definition(id);
    const idle=(actor?.actorId||actor?.actor||id.split('-')[0])+'-idle';
    const f=definition(idle);
    if(f?.portrait){
      const [x,y,size]=f.portrait;
      ok=drawSprite(c,idle,0,0,{pivot:[x-f.rect[0],y-f.rect[1]],scale:w/size});
    }
  }
  if(!ok&&id)ok=paintSprite(c,id,0,0,w,h);
  canvas.hidden=!ok;
  canvas.dataset.frame=ok||!id?key:'';
}

// A modal view over the running field. It never reads or modifies game state.
// The owner resolves actions and supplies the witness state at commit time.
export class EventPanel{
  constructor({choose,blocked=()=>false,reduced=()=>false}){
    this.blocked=blocked;this.reduced=reduced;
    this.choose=choose;
    this.host=document.createElement('section');
    this.host.id='jianghu-event';this.host.hidden=true;
    this.root=this.host.attachShadow({mode:'open'});
    this.root.innerHTML='<style>'+style+'</style>'+
      '<section class="scene" role="dialog" aria-modal="true" aria-labelledby="event-title" aria-describedby="story" tabindex="-1">'+
        flight+'<header><span class="seal">偶遇</span><div><h1 id="event-title"></h1><div class="place"></div></div></header>'+
        '<div class="witness" role="status" aria-live="polite" aria-atomic="true" hidden>'+
          '<canvas width="126" height="126" aria-hidden="true"></canvas><div><b></b><div></div></div></div>'+
        '<section class="sheet">'+
          '<canvas class="paper" width="1491" height="566" aria-hidden="true"></canvas>'+
          '<div class="art"><canvas class="figure" width="384" height="384" aria-hidden="true"></canvas>'+
            '<canvas class="badge" width="110" height="110" aria-hidden="true"></canvas><div class="gesture" hidden></div></div>'+
          '<div class="copy"><h2></h2><p id="story"></p>'+
            '<ul class="rewards" aria-hidden="true" hidden></ul>'+
            '<div class="comparison" hidden><span></span><b></b><strong></strong></div>'+
            '<div class="aside"><canvas width="76" height="76" aria-hidden="true"></canvas><strong></strong><span></span></div></div>'+
          '<nav aria-label="可选行动"></nav><button class="complete" type="button" aria-keyshortcuts="Space Enter F"><kbd>空格</kbd> <span>显示整句</span></button>'+
        '</section>'+
        '<button class="back" data-do="cancel" type="button"><kbd>Esc</kbd> <span>离开</span></button>'+
      '</section>';
    document.body.append(this.host);
    const q=s=>this.root.querySelector(s);
    this.scene=q('.scene');this.nav=q('nav');this.heading=q('h1');this.place=q('.place');
    this.witness=q('.witness');this.eye=q('.witness canvas');this.eyeTitle=q('.witness b');this.eyeNote=q('.witness div div');
    this.figure=q('.figure');this.art=q('.art');this.badge=q('.badge');this.caption=q('h2');
    this.story=q('#story');this.aside=q('.aside');this.asideEye=q('.aside canvas');
    this.rewards=q('.rewards');this.comparison=q('.comparison');this.seal=q('.seal');
    this.asideTitle=q('.aside strong');this.asideText=q('.aside span');this.back=q('.back');
    this.gesture=q('.gesture');this.complete=q('.complete');
    this.complete.onclick=()=>this.finishLine();
    this.back.onclick=()=>this.dispatch('cancel');
    this.host.addEventListener('click',e=>{if(this.blocked()||document.hidden||!document.hasFocus())e.stopImmediatePropagation()},true);
    this.buttons=[];this.revision=0;
    this.host.addEventListener('contextmenu',e=>e.preventDefault());
  }
  get active(){return !this.host.hidden}
  update(dt){
    if(!this.active||this.blocked()||document.hidden||!document.hasFocus()||this.paused)return;
    this.guard=Math.max(0,this.guard-dt);
    if(this.line.tick(dt,this.reduced()))this.renderText();
    if(this.stroke<1){
      this.stroke=Math.min(1,this.stroke+dt*1.32);
      this.gesture.style.setProperty('--draw',String(1-this.stroke));
    }
  }
  renderText(){
    this.write();
    this.complete.hidden=this.line.done&&!this.paused;
    this.scene.dataset.line=this.line.done?'done':'writing';
  }
  finishLine(){
    if(this.paused){this.setPaused(false);return true}
    if(!this.line.finish())return false;
    this.guard=.18;this.renderText();
    if(!this.root.activeElement||this.root.activeElement===this.complete)focus(this.buttons.find(b=>!b.disabled&&!b.hidden)||this.back);
    return true;
  }
  setPaused(on){
    this.paused=on;this.scene.classList.toggle('suspended',on);
    write(this.complete.querySelector('span'),on?'继续阅读':'显示整句');
    this.complete.hidden=!on&&this.line.done;
    this.nav.inert=on;
  }
  button(i){
    if(!this.buttons[i]){
      const b=document.createElement('button');b.type='button';
      b.innerHTML='<canvas width="730" height="172" aria-hidden="true"></canvas>'+
        '<kbd></kbd><span><b></b><small></small></span>';
      b.onpointerdown=()=>{b.pressed=this.revision};
      b.onclick=e=>{
        if(e.detail&&b.pressed!==this.revision)return;
        this.activate(i);
      };
      this.buttons.push(b);this.nav.append(b);
    }
    return this.buttons[i];
  }
  show(model){
    const fresh=!this.active,phase=model.phase,actions=model.actions||[];
    const signature=JSON.stringify([phase,model.event,model.place,model.who,model.title,model.body,
      model.aside,model.actor,model.icon,model.status,model.witness,model.bloom,model.items,model.comparison,model.seal,model.gesture,model.read,actions]);
    if(!fresh&&signature===this.signature)return;
    this.signature=signature;
    const state=eyes[model.witness]?model.witness:'';
    const witness=eyes[state];
    const ids=actions.map(a=>a.id).join('|');
    const changed=fresh||phase!==this.phase||this.ids!==ids||model.event!==this.event;
    const updated=changed||this.state!==state;
    if(fresh){
      this.previous=document.activeElement;
      this.host.hidden=false;this.eventTitle=model.event||model.title||'江湖见闻';
      paint(this.root.querySelector('.paper'),'paper');
    }
    if(updated)this.revision++;
    this.phase=phase;this.state=state;this.actions=actions;this.ids=ids;this.event=model.event;
    this.scene.dataset.phase=phase;this.scene.dataset.eye=state;
    this.scene.classList.toggle('bloom',!!model.bloom);
    write(this.seal,model.seal||'偶遇');
    write(this.heading,model.event||this.eventTitle);
    write(this.place,model.place||phases[phase]);
    write(this.caption,phase==='talk'&&model.who?model.who:model.title||model.who||phases[phase]);
    const still=model.reduced||this.reduced();
    const words=model.body||'';
    const resetLine=changed||this.line?.text!==words;
    if(resetLine){
      this.line=new InkLine(words);
      if(still||model.items?.length&&!model.chronicle)this.line.finish();
      this.write=writeLine(this.story,this.line);
      this.guard=0;this.setPaused(false);this.renderText();
      this.scene.classList.toggle('read',!!model.read);
      this.stroke=still?1:0;
      this.gesture.hidden=!model.gesture;
      if(model.gesture){
        this.gesture.innerHTML=gestureArt(model.gesture);
        this.gesture.style.setProperty('--draw',String(1-this.stroke));
      }
    }
    // The original sentence remains the accessible description of the dialog.
    this.scene.classList.toggle('chronicle',!!model.chronicle);
    this.scene.classList.toggle('prologue',!!model.prologue);
    this.scene.classList.toggle('still',!!still);
    this.story.classList.toggle('transcript',!!model.items?.length&&!model.chronicle);
    this.rewards.hidden=!model.items?.length;
    this.rewards.replaceChildren(...(model.items||[]).map(rewardCard));
    const diff=model.comparison,bar=this.comparison;
    bar.hidden=!diff;
    if(diff){
      bar.dataset.tone=diff.delta>0?'gain':diff.delta<0?'loss':'same';
      write(bar.querySelector('span'),'当前 · '+diff.current);
      write(bar.querySelector('b'),'单件'+diff.label+(diff.delta?' '+diff.before+' →':' '+diff.after));
      write(bar.querySelector('strong'),diff.delta?diff.after+(diff.delta>0?' ↑':' ↓'):'持平');
    }
    this.aside.classList.toggle('secondary',!!diff);
    write(this.back.querySelector('span'),model.prologue?'跳过引子':phase==='warning'?'收手':phase==='result'?'合卷':'离开');
    this.witness.hidden=!witness;
    if(witness){
      paint(this.eye,state);
      write(this.eyeTitle,witness[0]);write(this.eyeNote,witness[1]);
    }
    const stamp=(phase==='warning'||phase==='result')&&state;
    const face=!stamp&&!!model.actor&&(phase==='talk'||!model.icon);
    const sprite=stamp||(face?model.actor:model.icon)||model.status;
    this.art.classList.toggle('portrait',face);
    paint(this.figure,sprite,face);
    paint(this.badge,face?model.status:null);
    this.art.hidden=this.figure.hidden&&this.gesture.hidden;
    this.gesture.classList.toggle('solo',this.figure.hidden);
    this.scene.classList.toggle('plain',this.art.hidden);
    const risk=phase==='choice'&&witness;
    this.aside.hidden=!model.aside&&!risk;
    paint(this.asideEye,risk?state:null);
    write(this.asideTitle,risk?witness[0]:'');
    write(this.asideText,model.aside||(risk?witness[1]:''));
    if(changed)this.story.parentNode.scrollTop=0;
    // A refreshed sight line invalidates an in-flight pointer press. Keep
    // the safe action immediately available during the brief rearm delay.
    if(updated){
      clearTimeout(this.timer);
      this.locked=phase==='warning'&&actions.some(a=>a.danger);
      if(this.locked)this.timer=setTimeout(()=>{
        this.locked=false;this.refreshButtons();
      },420);
    }
    this.refreshButtons();
    if(changed||this.locked&&updated||this.root.activeElement?.disabled){
      const safe=this.buttons.find((b,i)=>!b.hidden&&!b.disabled&&!actions[i]?.danger);
      focus(safe||this.back);
    }
  }
  refreshButtons(){
    if(!this.active)return;
    const a=this.actions;
    for(let i=0;i<Math.max(this.buttons.length,a.length);i++){
      const b=this.button(i),action=a[i];b.hidden=!action;
      if(!action)continue;
      b.dataset.do=action.id;
      const quiet=!action.danger&&(action.id==='cancel'||action.id==='leave')&&(a.length>=3||a[0].id==='inspect');
      b.className=quiet?'quiet':action.danger?'danger':'';
      b.disabled=!!(action.disabled||action.danger&&this.locked);
      b.setAttribute('aria-keyshortcuts',String(i+1));
      paint(b.querySelector('canvas'),quiet?null:action.danger?'red':'jade');
      write(b.querySelector('kbd'),String(i+1));write(b.querySelector('b'),action.label);
      const note=b.querySelector('small');note.hidden=!action.note;write(note,action.note);
    }
  }
  activate(i){
    const action=this.actions[i];
    if(!this.active||!action||action.disabled||action.danger&&this.locked||this.buttons[i].disabled)return;
    this.dispatch(action.id);
  }
  dispatch(id){
    if(!this.active||this.sending||this.blocked()||document.hidden||!document.hasFocus())return;
    if(this.paused&&id!=='cancel')return;
    this.sending=true;
    try{this.choose(id)}finally{this.sending=false}
  }
  key(e){
    if(!this.active||e.ctrlKey||e.altKey||e.metaKey)return;
    const code=e.code;
    e.preventDefault();
    if(e.repeat||e.isComposing||this.blocked()||document.hidden||!document.hasFocus())return;
    if(code==='KeyP'){this.setPaused(!this.paused);return}
    if(this.paused){if(['Enter','KeyF','Space','Escape'].includes(code))this.setPaused(false);return}
    if(['Enter','NumpadEnter','Space','KeyF'].includes(code)&&(this.finishLine()||this.guard>0||code==='KeyF'))return;
    if(code==='Escape'){this.dispatch('cancel');return}
    if(/^(Digit|Numpad)[1-9]$/.test(code)){this.activate(+code.slice(-1)-1);return}
    const candidates=this.buttons.filter(b=>!b.hidden&&!b.disabled);
    candidates.push(this.back);
    const index=candidates.indexOf(this.root.activeElement);
    if(code==='Enter'||code==='NumpadEnter'||code==='Space'){
      if(index>=0)candidates[index].click();
      return;
    }
    const delta=code==='Tab'?(e.shiftKey?-1:1):
      code==='ArrowDown'||code==='ArrowRight'?1:code==='ArrowUp'||code==='ArrowLeft'?-1:0;
    if(delta)focus(candidates[(Math.max(0,index)+delta+candidates.length)%candidates.length]);
  }
  hide(){
    if(!this.active)return;
    clearTimeout(this.timer);this.revision++;
    this.host.hidden=true;this.actions=[];this.paused=false;this.line=this.write=null;
    if(this.previous?.isConnected)focus(this.previous);
    this.previous=null;
  }
}
