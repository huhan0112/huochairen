import {distance,landmarkKey} from '../passage.js';
import {hudGoal,knownTarget,directionOf} from '../mainline.js';
import {table,campaigns,CHAPTERS,actionText,choiceText,revisits,roadChapters} from './script.js';
import {present,lootFor} from './state.js';
import {growthHint,SCROLLS,WORLDS} from './realms.js';
import {byId} from '../catalogue.js';
import {errandAt,samePage} from '../jianghu/settlements.js';

// The chart consumes only discovered points. In particular an undiscovered
// destination must not change the bounds, point count or the initial zoom.
export function chartGuide(g){
  const m=g.jianghu?.towns;
  const marks=[...g.passage.known.values()].filter(p=>!m||samePage(g,p));
  const towns=m?.towns.filter(p=>g.passage.seen(p.x,p.y))||[];
  const list=[...marks,...towns].sort((a,b)=>distance(g.p,a)-distance(g.p,b));
  const key=p=>p.kind?landmarkKey(p):'town:'+p.id;
  const index=new Map(list.map(p=>[key(p),p]));
  const goal=m?hudGoal(g):null;
  const target=goal&&knownTarget(g,goal.target)?goal.target:null;
  const name=target?.who?.split(' · ').at(-1)||target?.name||goal?.step.split(' · ').at(-1);
  return {marks,towns,list,key,index,goal,target,name};
}

export function rewardHint(n,saga){
  if(!n)return '';
  const {itemId,herbs,crystals}=lootFor(n,null,saga);
  return [byId(itemId)?.name,crystals?'墨晶 × '+crystals:'',herbs?'枫露草 × '+herbs:''].filter(Boolean).join('　');
}
export function townBusiness(g,town){
  const out=[];
  for(const p of town.places){
    const side=errandAt(g,p);
    if(side&&!g.saga.log.has(side.id))out.push({p,side});
  }
  return out;
}

// Only show the current beat, remembered answers and places the traveller
// already knows. Reading ahead never reveals a later twist or grants a seal.
export function journalGuide(g){
  const goal=hudGoal(g),s=g.saga,w=s.world,m=g.jianghu.towns,rows=[];
  const chapter=goal.node?.chapter||Object.values(CHAPTERS).find(n=>n.name===goal.chapter)?.id;
  const all=campaigns[w],done=all.filter(n=>present(s,n));
  const recent=[...s.log].reverse().find(([id])=>table.get(id).chapter!=='side');
  const reward=rewardHint(goal.node,s),way=goal.direction?'　'+goal.direction:'';
  const story=goal.arc||goal.chapter;
  rows.push({id:'quest',name:goal.step,detail:goal.detail,icon:goal.node?.duel?'item-6':goal.node?.fight?'item-4':'item-10',
    caption:story+way,action:'继续主线',reward:reward?'谢礼　'+reward:''});
  const route=roadChapters[goal.node?.gate];
  const purpose=CHAPTERS[chapter]?.next;
  if(route)rows.push({id:'purpose',name:goal.node.arc+'　'+(route.indexOf(goal.node)+1)+' / '+route.length,caption:'沿途委托 · 可自由修行',
    detail:'沿路查证可获得修为与行装。达到入场境界可直接进关，已接的战斗仍能交付。',icon:'item-12',action:'循主线行路'});
  else if(purpose)rows.push({id:'purpose',name:purpose,caption:'章节目的 · 完成后开启',detail:CHAPTERS[chapter].reason,icon:'item-12',action:'循主线行路'});
  if(s.battle&&table.get(s.battle.id).chapter==='side'){
    const n=table.get(s.battle.id),p=m.site(n.place);
    rows.push({id:'errand',name:n.name,icon:'item-4',caption:'已接委托　'+directionOf(g,p),
      detail:p.label+' · '+p.who+'　击退 '+s.battle.count+' / '+n.fight+' 只墨灵。',action:'查看委托'});
  }
  if(!s.visit)for(const n of revisits){
    if(!s.log.has(n.requires)||s.log.has(n.id))continue;
    const p=m.site(n.place);
    rows.push({id:'visit:'+n.id,name:n.name,icon:'item-12',caption:'故人回访 · '+p.label+'　'+directionOf(g,p),
      detail:'找'+p.who+'，接续「'+table.get(n.requires).name+'」的约定。',action:'为我指路',selected:m.pinned?.errand===n.id});
  }
  if(recent){
    const [id,i]=recent,n=table.get(id);
    rows.push({id:'history',name:n.name,caption:'前情 · '+actionText(n,i),detail:choiceText(n,i),icon:'item-3',action:'回看纪事'});
  }else if(chapter)rows.push({id:'near',caption:'缘起',name:CHAPTERS[chapter].name,icon:'item-3',detail:CHAPTERS[chapter].reason,action:'附近见闻'});
  const hint=goal.node?.duel?'回忆中败退可再战，回到原处交谈才会交付谢礼。':
    g.run.level===100?'这一卷的修为已圆满，继续完成卷中的约定。':'行路探明新地、讨敌、帮居民办事都能积累修为。';
  rows.push({id:'settlements',name:goal.realm,caption:'修行 · '+growthHint(g),detail:hint,icon:'item-11',action:'寻访聚落'});
  return {rows,heading:WORLDS[s.visit]+' · '+SCROLLS[s.visit],title:story,count:'本卷行迹　'+done.length+' / '+all.length};
}
