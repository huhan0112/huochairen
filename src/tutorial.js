// The controls are taught at the story beat where the player can use them.
// A tutorial never owns a quest or makes an optional menu a prerequisite.
export const TUTORIAL_STEPS=[
  {id:'move',label:'走向何七',detail:'WASD 移动，走到朱印下的驿卒身边'},
  {id:'meet',label:'接住断线',detail:'按 F 交谈，用数字键或点击答复'},
  {id:'attack',label:'护住信筒',detail:'到纸鸢下按 F，护住信筒'},
  {id:'chest',label:'打开驿匣',detail:'走回纸鸢下，按 F 开箱取回家书线索'},
  {id:'bag',label:'查看行装',detail:'Tab 打开行囊，试穿刚拿到的行装'},
  {id:'map',label:'展开山河图',detail:'按 T 展开山河图，找出红线的去处'},
  {id:'route',label:'追踪丹枫谷',detail:'在山河图点「追踪丹枫谷」，先去芦花原'}
];
const blank=()=>({index:0,done:false,skipped:false,flags:{}});
const clampIndex=n=>Math.max(0,Math.min(TUTORIAL_STEPS.length,Number.isInteger(n)?n:0));
export function createTutorial(active=true){return {...blank(),done:!active}}
export function restoreTutorial(data,isNew=false){
  const source=data?.tutorial;if(!source)return createTutorial(isNew);
  const index=clampIndex(source.index),skipped=!!source.skipped;
  const flags={};for(const id of ['map','bag','attack','evade','route','arrived'])if(source.flags?.[id]===true)flags[id]=true;
  if(source.flags?.prologue===true)flags.prologue=true;
  const done=!!source.done||skipped||index===TUTORIAL_STEPS.length;
  // Old lesson 3 was a pre-combat bag visit. Rebuild unfinished lessons
  // from the receipts on the first field tick instead of trusting its number.
  const old=!done&&data.saga&&data.saga.opening!==2;
  return {index:old?0:index,done,skipped,flags};
}
export const tutorialSnapshot=state=>state?restoreTutorial({tutorial:state}):undefined;
export function completeTutorialStep(state,id){
  if(!state||state.done||TUTORIAL_STEPS[state.index]?.id!==id)return false;
  state.done=++state.index>=TUTORIAL_STEPS.length;return true;
}
export function markTutorial(state,flag){
  if(!state||state.done||state.flags?.[flag])return false;
  (state.flags??={})[flag]=true;return true;
}
export function skipTutorial(state){
  if(!state||state.done)return false;
  state.done=true;state.skipped=true;state.index=TUTORIAL_STEPS.length;return true;
}
export function updateTutorial(g){
  const state=g?.tutorial;if(!state||state.done)return false;
  const s=g.saga,j=g.jianghu,log=s?.log,stats=g.stats||{};
  const defended=!!log?.has('spool'),fighting=s?.battle?.id==='spool';
  if(fighting&&stats.strikes)markTutorial(state,'attack');
  if(fighting&&(stats.dashes||stats.rolls||stats.parries))markTutorial(state,'evade');
  if(j?.focus?.id==='post.runner')markTutorial(state,'arrived');
  const letter=j?.letter||log?.has('copy')||log?.has('wayfarer')||!!s?.skip||
    !!j?.localRoutes?.some(r=>r.kind==='field'&&(j.stage(r)||j.done(r)));
  const known={
    move:state.flags.arrived||log?.has('post')||s?.skip,
    meet:log?.has('post')||s?.skip,
    attack:defended||fighting&&s.battle.count===2||s?.skip,chest:defended||s?.skip,
    bag:state.flags.bag||state.flags.route||letter,
    map:state.flags.map||state.flags.route||letter,route:state.flags.route||letter
  };
  const before=state.index;
  while(!state.done){const id=TUTORIAL_STEPS[state.index]?.id;if(!known[id]||!completeTutorialStep(state,id))break}
  return before!==state.index;
}
export function lessonNow(g){
  const t=g.tutorial;
  if(!t||t.done)return null;
  const step=TUTORIAL_STEPS[t.index];
  if(step?.id==='attack'&&g.saga?.battle?.id==='spool')return null;
  if(step?.id==='bag'&&g.saga?.opening===2)return {...step,detail:'按 Tab 打开行囊，试穿纸鸢翼衣'};
  return step;
}
export const mapleTrail=g=>!!g.saga&&!g.saga.visit&&!g.saga.world&&
  (g.saga.log.has('spool')||g.saga.skip>=2)&&!g.saga.log.has('mapleSeal')&&g.saga.skip<8;
export function followChapter(g){
  const j=g.jianghu;
  if(!j?.towns||!g.saga)return false;
  j.tracked=null;j.towns.pinned=null;
  if(g.passage?.focus||g.passage?.requestedGuide||g.passage?.shelved)g.passage.pin('');
  if(mapleTrail(g)&&g.tutorial){
    g.tutorial.flags.route=true;g.tutorial.flags.map=true;
    updateTutorial(g);
  }
  return true;
}
export const tutorialProgress=state=>!state||state.done?'':'引路 '+Math.min(TUTORIAL_STEPS.length,state.index+1)+' / '+TUTORIAL_STEPS.length;
export const tutorialLabel=state=>!state||state.done?'':tutorialProgress(state)+'　'+TUTORIAL_STEPS[state.index].label+'　·　U 跳过';
export const tutorialDetail=state=>!state||state.done?'':TUTORIAL_STEPS[state.index]?.detail||'';
