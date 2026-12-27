// One read model for the HUD, book, chart and conversations. Looking at a
// destination never reveals it, accepts a task or rolls a reward.
import {bearing,distance,GOODS,fmtTime,landmarkKey} from './passage.js';
import {books,nextRoom} from './realms/scrolls.js';
import {opened,secondsLeft} from './realms/journey.js';
import {heroRealm,worldOf,threshold,realmLabel,realmPrinciple,WORLDS,SCROLLS} from './chronicle/realms.js';
import {CHAPTERS,table} from './chronicle/script.js';
import {newSaga,nextStory,deeds,closingScene,storyNow,fought,fullAt,patrolSize} from './chronicle/state.js';
export {patrolSize} from './chronicle/state.js';
export {REALMS,realmAt,realmLabel,realmRank,realmChapter,realmPrinciple,isBoundaryLevel,nextRealmLabel} from './chronicle/realms.js';
export {CHAPTERS} from './chronicle/script.js';
const stop=(chapter,step,detail,target,more={})=>({chapter:CHAPTERS[chapter],step,detail,target,...more});
export function knownTarget(g,target){
  if(!target||!g.passage?.seen?.(target.x,target.y))return false;
  return !['maple','bell','wind','forge'].includes(target.kind)||g.passage.known.has(landmarkKey(target));
}
export function directionOf(g,target){
  if(!target||!g.p)return '';
  const d=distance(g.p,target),dir=bearing(g.p,target),seen=knownTarget(g,target);
  const reach=target.kind==='maple'?135:['bell','wind','forge'].includes(target.kind)?150:target.part==='remember'?79:113;
  if(d<=reach)return target.size!=null?'已到':'已到 · F';
  return seen?dir+' · '+Math.ceil(d/10)+' 步':dir+'方';
}
export function arcName(g){return ['paper','myriad','stars','heaven'][worldOf(g)]}
function training(g,chapter,to,where,target){
  const s=g.saga,run=g.run;
  const progress=s?.patrol,unit=progress?.count||0,amount=progress?.size||patrolSize(run.level);
  const stage=run.level<to?(worldOf(g)?realmLabel(to,worldOf(g)):threshold(to)):'';
  const verb=stage?'修至'+stage:'蓄满修为';
  return stop(chapter,'护路 '+unit+' / '+amount+' · '+verb,'击退沿途的山野墨灵，完成一轮可得额外修为。'+where+'。',null,
    {training:true,afterTraining:target,tip:g.jianghu?.towns?.inTown(g.p)?'走出聚落，沿驿路寻找墨灵':'击退山野墨灵 · 每轮护路加赠修为'});
}
function gateGoal(g,key,board){
  const p=g.passage,r=g.run,b=books.find(v=>v.id===key),x=b&&p.volumes[b.id];
  const gate=p?.signs?.[key]||board?.anchors[key],name=b?.name||(key==='bell'?'沉钟渡':'丹枫谷');
  const level=b?.level||(key==='bell'?10:5),chapter=key==='bell'?'ferry':key;
  if(r.level<level)return training(g,chapter,level,'随后到'+name+'按 F',gate);
  if(key==='maple')return stop(chapter,'古枫下按 F · 入谷守印','击退守印墨灵，取回压在树根下的半声钟响。',gate);
  const room=b?nextRoom(x):p.stage;
  if(room===3){
    const detail=b?'把风与炉的来路写回卷里。':'让三片铜、两颗珠与钟舌一同回应心跳。';
    if(!fullAt(g,level))return training(g,chapter,level,'三物已齐，蓄满后按 Tab 突破');
    return stop(chapter,'Tab 行囊 · 突破'+realmLabel(level+1),detail+'三种信物已经集齐。');
  }
  const [phase,item,count]=b?b.rooms[room]:[GOODS[room].phase,GOODS[room].name,GOODS[room].n];
  const closed=b?x.elapsed>=0&&!opened(x):p.tide>=0&&!p.open;
  if(closed)return stop(chapter,name+' · '+fmtTime(b?secondsLeft(x):p.remaining)+' 后开门','先向附近居民问路或出门护路。已取的信物保留，入境后不再限时。',gate);
  const purpose=b?b.rooms[room][6]:GOODS[room].purpose;
  return stop(chapter,name+' · '+phase,purpose+' 到入口按 F，取回'+item+' × '+count+'。',gate,
    {tip:'入口按 F · '+item+' × '+count+'　'+(b?b.rooms[room][0]:GOODS[room].role)});
}
function trail(g,kind,board){
  const j=g.jianghu,letter=kind==='letter',zone=letter?'field':'forest';
  const root=j?.localRoutes?.find(p=>p.kind===zone&&j.stage(p))??
    (letter?null:j?.localRoutes?.find(p=>p.kind===zone&&j.done(p)&&j.hasLetter()))??
    board?.anchors[zone]??j?.localRoutes?.find(p=>p.kind===zone);
  const stage=root&&j?.stage?.(root)||0;
  const place=root&&j?.points?.find(p=>p.site.id===root.id&&p.part!=='herb'&&p.part!=='remember');
  const target=place||(root&&{...root,x:root.x+(letter&&stage?540:0),y:root.y+(!letter&&stage===1?258:0)});
  if(letter)return stop('paper',stage?'沿红线向东 · 收下家书':'芦花原 · 拾起纸鸢线头',stage?'西边也有药包。若先取药，可到芦花村向阿苇捎口信。':'沿风向找芦苇丛里的旧纸鸢，靠近按 F。',target,{tip:stage?'东边收信，或向西取药后再捎口信':'走近芦丛里的纸鸢，按 F 拾线'});
  const done=root&&j?.notes.has(root.id);
  const label=done?'营火旁 · 交付家书':stage===1?'到南边倒木拾取干枝':stage===2?'回到火堆添柴点火':'松风林 · 找借火人';
  return stop('fire',label,done?'把画着歪松的信递给行脚人。':'先替旅人点燃湿松针，他才看得清信上的画。',target);
}
export function chapterProgress(g){
  const s=g.saga??newSaga(g,true),j=g.jianghu,board=j?.towns,w=s.world;
  const next=g.saga?storyNow(g):nextStory(s,deeds(g));
  const site=id=>board?.site(id),platform=site('city.platform');
  if(next==='return')return stop(arcName(g),'回到'+WORLDS[w]+' · 界门','正在回访'+SCROLLS[s.visit]+'。可在台前按 F 返回当前画卷。',platform);
  if(next==='letter'||next==='fire')return trail(g,next,board);
  if(['maple','bell','wind','forge'].includes(next))return gateGoal(g,next,board);
  if(next==='break'){
    const n=s.open+10,last=closingScene(s,n),place=site(last.place);
    if(!fullAt(g,n))return training(g,last.chapter,n,'再找'+(place?.who||'故人')+'破境',place);
    return stop(last.chapter,'找'+(place?.who||'故人')+' · 突破'+realmLabel(n+1,w),realmPrinciple(n+1,w),place,{rise:true});
  }
  if(next==='ascend'||next==='ending'){
    const chapter=w?arcName(g):'finale';
    if(g.run.level<100)return training(g,chapter,100,'再去'+(platform?.who||'山河台')+'落印',platform);
    if(next==='ending')return stop('heaven','四界已圆 · 重访故人','天阙座前可回访旧卷。你的落款已写入江湖纪事。',platform,{ending:true});
    return stop(chapter,(platform?.who||'山河台')+' · 飞升'+WORLDS[w+1],'修为圆满。走到界门按 F，展开'+SCROLLS[w+1]+'。旧卷可以回访。',platform,{ascend:true});
  }
  const node=next,place=site(node.place),b=s.battle;
  const chapter=node.chapter,source=place?.label||'',who=place?.who?.split(' · ').at(-1)||'';
  const tracking=b?.id===node.id,done=fought(s,node);
  if(node.id==='spool'&&tracking&&done)return stop('paper','纸鸢下 · 打开驿匣','墨灵已经散去。靠近驿匣按 F，找回丢失的半句话。',place,
    {node,who,tip:s.opening===2?'按 F 开箱 · 取纸鸢翼衣与家书线索':'按 F 开箱 · 取回家书线索'});
  let step=node.id==='post'?'断鸢驿 · 找何七接信':node.id==='spool'?'驿门东侧 · 护住信筒':node.name;
  if(tracking&&node.fight&&!done)step='击退墨灵 '+b.count+' / '+node.fight+' · '+node.name;
  else if(tracking&&done)step='回到'+who+' · 领取谢礼';
  else if(!!source&&!['post','spool'].includes(node.id))step=source+' · '+(place.actor?who:node.name);
  const detail=tracking&&!done&&node.fight?'守在'+who+'附近，清除缠着红线的墨灵。':
    tracking&&done?'靠近原处按 F，听完回音再收下谢礼。':node.id==='post'?'驿卒追了一年，还是没能把这封信送出山。靠近他按 F。':
      node.id==='spool'?'到驿门东侧按 F，找回被墨灵叼走的半句话。':node.gate?node.name+'　'+node.line:node.name+'　'+(node.arc||CHAPTERS[chapter].reason);
  const tip=tracking&&!done&&node.fight?'击退头顶缠有红线的墨灵':tracking&&done?'回到印记旁按 F，收下谢礼':
    node.id==='post'?'靠近朱印下的驿卒，按 F 接住断线':node.id==='spool'?'靠近纸鸢下的木匣，按 F 护信':
    node.duel?'按 F 进入回忆 · 败退可再战':node.fight?'按 F 应约 · 击退 '+node.fight+' 只墨灵':'靠近朱印按 F · '+node.name;
  return stop(chapter,step,detail,place,{node,who,arc:node.arc,tip});
}
export const currentChapter=g=>chapterProgress(g).chapter;
export function hudGoal(g){
  const line=chapterProgress(g);
  const defending=!!line.node?.fight&&line.node.id===g.saga?.battle?.id&&!fought(g.saga,line.node)&&distance(g.p,line.target)<510;
  return {...line,chapter:line.arc||line.chapter.name,seal:line.chapter.seal,direction:defending?'迎战':directionOf(g,line.target),realm:heroRealm(g),principle:realmPrinciple(g.run.level,worldOf(g))};
}
export function nextGoals(g){
  const main=hudGoal(g),j=g.jianghu,b=g.saga?.battle,side=b&&table.get(b.id),goals=[];
  goals.push({text:'主线 · '+main.chapter+'　'+main.step+(main.direction?'　'+main.direction:''),detail:main.detail});
  if(side?.chapter==='side')goals.push({text:'委托 · '+side.name+'　'+b.count+' / '+side.fight,detail:directionOf(g,j.towns.site(side.place))+'，回到原处按 F'});
  else if(j?.returnReady?.(j.returnSite))goals.push({text:'旧约 · 回芦花原报平安',detail:'读纸鸢回音，再向东走一段找寻鸢人。'});
  if(!main.training&&g.run.level<100)goals.push({text:'修行 · '+main.realm,detail:'山野讨敌、开拓新路、完成委托都能积累修为。'});
  return goals;
}
export function postBattleGoal(g,b){
  const x=g.passage?.volumes?.[b?.id];if(!x||x.seals!==7)return null;
  if(g.saga&&g.jianghu?.towns){
    const goal=hudGoal(g);
    if(x.advanced)return goal;
    if(storyNow(g)!==b.id)return {...goal,detail:'三件信物已收入行囊，修为蓄满后可突破。'+goal.detail};
  }
  const full=fullAt(g,b.level);
  return {chapter:CHAPTERS[b.id].name,step:full?'行囊突破'+realmLabel(b.level+1):'护路蓄满修为，再到行囊突破',
    detail:b.id==='wind'?'破境后，回崖口的背旗前听燕回说完旧事，再带风印去炉桥。':'破境后，带炉心回炉桥镇找阿砧，让他把两印合在一起。'};
}
