import layout from './screen.html';
import css from './screen.css';
import {roadFrames,reeds,encounterFrames} from './frames.js';
import {definition,plateFor} from '../atlas.js';
import {portraits} from '../hero-portrait.js';
import {stage} from './paint.js';
import {roadPlay} from './road-play.js';
import {encounterPlay} from './encounter-play.js';
import {doctor} from './doctor.js';
import {injured} from './injured.js';
import {villager} from './villager.js';
import {controls} from './controls.js';

const scenes=new Map([doctor,injured,villager].map(s=>[s.kind,{script:s,frames:encounterFrames(s)}]));
scenes.set('road',{frames:roadFrames});
export const closeups=new Set([...scenes.values()].flatMap(scene=>Object.values(scene.frames)));
export async function loadStory(strict=false){
  if(typeof INK_STORY==='undefined')return null;
  const images={};
  try{
    await Promise.all(['land',...Object.keys(portraits).map(p=>'hero_'+p)].map(async key=>{
      if(!INK_STORY[key])throw Error('缺少插画 '+key);
      const image=new Image();image.src=INK_STORY[key];await image.decode();images[key]=image;
    }));
    return images;
  }catch(e){
    if(strict)throw e;
    console.warn('插画未能载入，本次使用普通事件面板。',e);
    return null;
  }
}

function createStage(images,scene){
  const frames={...reeds,fern:['garden',800,815,454,420],rocks:['garden',411,24,419,357]},pics={...images};
  for(const [name,id] of Object.entries(scene.frames)){
    const pic=plateFor(id),rect=definition(id)?.rect;
    if(!pic||pic.width!==rect?.[2]||pic.height!==rect?.[3])return null;
    pics[name]=pic;frames[name]=[name,0,0,pic.width,pic.height];
  }
  return stage(pics,frames,scene.script);
}

// The field's own clock and keyboard router drive this view. All DOM handlers
// belong to the transient shadow tree, including the history and settings.
export class StoryScreen{
  constructor({images,sound,send,blocked}){
    Object.assign(this,{images,sound,send,blocked});
    this.read=new WeakMap();
  }
  get active(){return !!this.play}
  get paused(){return this.active&&(this.play.v.panel||document.hidden||!document.hasFocus()||this.blocked())}
  show(meeting){
    const scene=scenes.get(meeting.s.kind);
    if(!scene||!this.images?.garden||!this.images.land||
      Object.keys(portraits).some(p=>!this.images['hero_'+p]))return false;
    const paint=createStage(this.images,scene);
    if(!paint)return false;
    const host=document.createElement('section');host.id='jianghu-story';
    const root=host.attachShadow({mode:'open'});
    root.innerHTML='<style>'+css+'</style>'+layout;
    root.getElementById('screenplay').setAttribute('aria-label','画中行 · '+meeting.model.event);
    const ctx=root.getElementById('screen').getContext('2d',{alpha:false});
    if(!ctx)return false;
    const seen=this.read.get(meeting.j)||new Set();this.read.set(meeting.j,seen);
    const play=scene.script?encounterPlay(scene.script,meeting,this.send,seen):roadPlay(meeting,this.send,seen);
    play.v.reduced=!!meeting.g.fx.reduced;
    this.play=play;this.host=host;this.previous=document.activeElement;
    const sound=this.sound;
    this.ui=controls(root,play,{
      draw:()=>this.draw(true),tone:(f=392)=>sound.play('mote',f/392),
      muted:()=>sound.muted,setMuted:on=>{if(sound.muted!==on)sound.mute()},
      leave:()=>this.send('cancel')
    });
    this.paint=()=>paint(ctx,play.v);
    this.last=-1;
    host.oncontextmenu=e=>e.preventDefault();
    host.addEventListener('click',e=>{
      if(this.blocked()||document.hidden||!document.hasFocus())e.stopImmediatePropagation();
    },true);
    document.body.append(host);
    root.getElementById('screenplay').focus({preventScroll:true});
    this.draw(true);
    return true;
  }
  key(e){if(!this.blocked())this.ui.keys(e)}
  release(){this.ui?.release()}
  draw(force=false){
    if(!this.active)return;
    const v=this.play.v;
    if(!force&&(this.paused||v.time-this.last<1/60-.0001&&v.serial===this.serial))return;
    this.last=v.time;this.serial=v.serial;
    this.ui.sync();this.paint();
  }
  hide(){
    if(!this.active)return;
    this.release();this.host.remove();
    this.host=this.ui=this.play=this.paint=null;
    if(this.previous?.isConnected)this.previous.focus({preventScroll:true});
    this.previous=null;
  }
}
