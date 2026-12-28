import {gestureFor} from './gesture.js';
import {CHAPTERS,table,nextVisit,actionText,choiceText,nine} from './script.js';
import {visitLine,streetReply} from './visits.js';
import {approachLine} from './approaches.js';
import {available,storyNow,targetCount,fought,takeCommission,awardStory,lootFor,confirmRise,closingScene,readyToCross} from './state.js';
import {heroRealm,realmLabel,realmAt,WORLDS,SCROLLS} from './realms.js';
import {hudGoal,directionOf} from '../mainline.js';
import {errandAt,hours,pinErrand} from '../jianghu/settlements.js';
import {byId,piece} from '../catalogue.js';
import {pieceChange,owned} from '../seal/loot.js';
import {describeTreasure} from '../jianghu/treasure.js';
import {distance} from '../passage.js';
import {transfer} from './travel.js';

const action=(id,label,note='')=>({id,label,note});
const leave=action('cancel','合卷');
const labels=['晨雾未散，已经有人在等你。','日头转到正中，街上传来脚步声。','屋檐接住了最后一线霞光。','守夜人挑亮灯芯，门前多了几枚夜行的脚印。'];
const icon=n=>n.place.startsWith('verse')?'item-11':n.fight?'item-4':n.duel?'item-6':n.chapter==='paper'?'item-10':n.chapter==='ferry'?'item-12':'item-3';
export function chronicleHistory(g){
  const s=g.saga;
  const history=[...s.log].reverse().map(([id,i])=>{
    const node=table.get(id),ch=CHAPTERS[node.chapter];
    return {id,icon:icon(node),name:(node.arc||ch?.name||'委托')+' · '+node.name,detail:actionText(node,i)+'　'+choiceText(node,i)};
  });
  if(s.skip)history.push({id:'old',name:'前卷旧事',icon:'item-10',detail:'已沿用旧卷的信物与行迹。旧事不补发物品，仍可回去看望故人。'});
  return history;
}
function memory(g,id){
  const i=nine.findIndex(n=>n.id===id);if(i<0)return '';
  const s=g.saga,j=g.jianghu,p=g.passage;
  return [s.log.has('copy')?'当年你取了药，又让阿苇把画写在你手上。':j.notes.has('letter:return')?'你曾折返芦花原，给了阿苇一个回音。':'你在芦花原收下了一封无名信。',
    s.log.get('wayfarer')?'那夜你向行脚人问路，歪松就画在掌心。':'行脚人把一片红叶塞进你手里。',
    s.log.get('side5')===1?'你曾把一片刻着姓的叶子夹在手册里。':'枫树上的第十七个姓，是你亲手刻的。',
    s.log.get('side6')===1?'船上的旅人认得你给他的灯。':'你见过不肯先上船的人。',
    p.volumes.wind.inherited?'你继承了前卷的风印，没见过燕回松手的那一刻。':s.log.get('windSeal')?'你把背旗留给了渡口的人。':'你答应过燕回，把路让给后来人。',
    p.volumes.forge.inherited?'炉印从前卷传来，炉里的那条锁还留着活扣。':'铸阙留下的活扣，正好能套进你的小指。',
    s.log.get('path60-4')?'你把印的正中留给了下一位行路人。':'山河印上，百家的笔画挤成了一团。',
    g.stats.downs?'你已经历过 '+g.stats.downs+' 次墨散重生。':'药师曾问过你，什么样的伤口才值得留下。',
    j.notes.get('letter:return')?.code==='return_knot'?'你曾亲手把线系回阿苇的小指。':'一根从卷首就跟着你的红线，终于回到这里。'][i]+'\n';
}
function echo(g,s){
  const reply=streetReply(g,s.id);
  if(reply)return reply;
  if(s.id==='city.platform'&&g.saga.world>g.saga.visit)return '你离开后，路一直开着。灯也替你留着。';
  const last=[...g.saga.log].reverse().find(([id])=>{const n=table.get(id);return n.place===s.id&&(n.world||0)===g.saga.visit});
  return last?choiceText(table.get(last[0]),last[1]):s.idle;
}
export class ChronicleMeeting{
  constructor(g,point,save=()=>true){
    this.g=g;this.j=g.jianghu;this.p=point;this.s=point.site;this.id=this.s.id;this.save=save;
    this.j.dialog=this;this.closed=false;this.retry=null;this.phase='talk';this.start();
  }
  show(title,body,actions,extra={}){
    this.phase=extra.phase||'talk';this.actions=actions;
    this.model={phase:this.phase,event:title,title,body,place:this.s.label+'　／　'+hours(this.j.clock),
      who:this.s.who,actor:this.s.actor?this.s.actor+'-idle':null,icon:'item-11',seal:'行记',chronicle:true,actions,
      gesture:gestureFor(this.node,this.phase),read:extra.seal==='回访'&&!this.node&&[...this.g.saga.log.keys()].some(id=>table.get(id)?.place===this.id),
      ...extra};
    return this.model;
  }
  refresh(){return false}
  close(){this.closed=true;this.retry=null;if(this.j.dialog===this)this.j.dialog=null;return {closed:true}}
  failure(fn){
    this.retry=fn;
    return this.show('未能落笔','画卷没有写入。刚才的选择和物品都未生效。',[action('retry','重试保存'),leave],{phase:'result'});
  }
  start(){
    const g=this.g,s=g.saga,main=storyNow(g),battle=s.battle&&table.get(s.battle.id);
    const side=errandAt(g,this.s),hub=this.id==='city.platform',goal=hudGoal(g);
    const n=battle?.place===this.id?battle:main?.place===this.id?main:side&&available(g,side)?side:null;
    this.node=n;this.rise=goal.rise&&goal.target?.id===this.id;
    if(this.rise){
      const rank=s.open+11,r=realmAt(rank,s.world),last=closingScene(s,rank-1);
      return this.show('破境 · '+r.name,r.principle+'\n你已走过「'+last.name+'」。'+r.insight,
        [action('rise','确认破境',heroRealm(g)+' → '+realmLabel(rank,s.world)),action('cancel','暂缓')],{seal:'破境',who:'修为圆满',aside:'留存溢出的修为。破境后自选一枚成长碎片。'});
    }
    if(n){
      const accepted=battle===n,done=fought(s,n),busy=battle&&!accepted&&targetCount(n);
      const options=[];
      if(busy)options.push(action('locate','先赴旧约',battle.name));
      else if(!done){
        if(!accepted)options.push(action('take',n.duel?n.act:'接下委托',n.duel?'迎战 · 败退可重试':'守在此处 · 击退 '+n.fight+' 只墨灵'));
        else if(n.duel)options.push(action('duel',n.act,'再次迎战'));
        else options.push(action('cancel','继续迎战','已击退 '+s.battle.count+' / '+n.fight));
      }else{
        for(let i=0;i<3;i++)if(actionText(n,i))options.push(action('answer'+i,actionText(n,i)));
      }
      if(n.ask&&!accepted)options.push(action('ask','再问一句'));
      if(hub&&s.world&&!s.battle)options.push(action('pages','回访旧卷'));
      const x=lootFor(n,null,s),gift=byId(x.itemId),hint=[gift?.name,x.crystals?'墨晶 × '+x.crystals:'',x.herbs?'枫露草 × '+x.herbs:''].filter(Boolean).join('　');
      const chest=accepted&&done&&n.id==='spool';
      const body=busy?'你还答应过另一件事。'+battle.name+'还没了结。':chest?
        '铜扣「咔哒」一声弹开。何七擦去盖上的墨。「还好，信没破。'+(gift?'匣子里这份行装，你带上吧。':'这些东西，留着路上用吧。')+'」':
        accepted&&done?'最后一缕墨影消散了。'+(n.duel?'一段真正的往事留在原地。':'藏在下面的字迹一点点浮了出来。'):memory(g,n.id)+(n.gate?approachLine(n,s.log):visitLine(n,s.log));
      return this.show(chest?'驿门藏匣':n.name,body,options,{seal:n.requires?'回访':n.chapter==='side'?'委托':'主线',icon:chest?'chest-2-closed':icon(n),
        place:(n.arc||CHAPTERS[n.chapter]?.name||'地方委托')+'　／　'+this.s.label,
        aside:busy?'按 L 查看旧约的方位。':hint?'谢礼　'+hint:CHAPTERS[n.chapter]?.reason});
    }
    const options=[];
    if(hub&&readyToCross(g))options.push(action('ascend','展开'+SCROLLS[s.world+1],'飞升'+WORLDS[s.world+1]));
    if(hub&&s.world&&!s.battle)options.push(action('pages','往来四界','回访已开启的画卷'));
    if(this.s.town&&!s.battle&&this.destinations().length)options.push(action('travel','借驿道赶路','前往已发现的聚落'));
    if(!hub||!options.length)options.push(action('hint','问问前路',goal.chapter));
    const end=hub&&goal.ending;
    return this.show(end?'寰宇落笔 · 尾声':this.s.who,echo(g,this.s),options,{seal:end?'终章':'回访',aside:labels[Math.floor(this.j.clock/150)%4]});
  }
  destinations(){return this.j.towns.towns.filter(t=>t.id!==this.s.town&&this.g.passage.seen(t.x,t.y))}
  choose(id){
    const g=this.g,s=g.saga,n=this.node;
    if(this.closed||id==='cancel'||id==='leave'||g.p.down||g.ended||distance(this.p,g.p)>128)return this.close();
    if(!this.actions.some(a=>a.id===id))return this.model;
    if(id==='retry'&&this.retry){const fn=this.retry;this.retry=null;return fn()}
    if(id==='back')return this.start();
    if(id==='followUp'){
      const pin=pinErrand(g,nextVisit.get(n?.id));
      if(pin)this.j.message='回访 · '+pin.name+'　'+directionOf(g,pin);
      return this.close();
    }
    if(id==='inspect'&&this.reward&&owned(g.travel.book,this.reward))return {...this.close(),reward:this.reward};
    if(id==='ask')return this.show(n.name,n.ask,[action('back','接着说')],{seal:'追问',icon:icon(n)});
    if(id==='hint'||id==='locate'){
      const goal=hudGoal(g),b=id==='locate'&&table.get(s.battle?.id),t=b&&this.j.towns.site(b.place);
      return this.show('前路',b?b.name+'　'+t.label+' · '+directionOf(g,t):goal.step+'　'+goal.direction+'\n'+goal.detail,[leave],{seal:'问路',aside:'按 L 查看下一步。'});
    }
    if(id==='take'||id==='duel'){
      if(!available(g,n))return this.close();
      if(!s.battle&&!takeCommission(g,n,this.save))return this.failure(()=>this.redo(id));
      if(g.saga.battle?.id!==n.id)return this.close();
      if(n.duel)return {...this.close(),battle:{kind:'memory',id:'memory:'+n.id,node:n}};
      g.started=true;g.p.immune=Math.max(1.25,g.p.immune);
      g.jianghu.message=n.name+' · 注意缠着红线的墨灵';return this.close();
    }
    if(id.startsWith('answer'))return this.award(+id.slice(6));
    if(id==='rise'){
      if(!confirmRise(g,this.save))return this.failure(()=>this.redo(id));
      return this.close();
    }
    if(id==='ascend')return this.show('飞升 · '+WORLDS[s.world+1],'天门已开。山河印会留下你走过的每一重。新卷从入墨一重开始，行装、突破所得和旧日记忆随你同行。',
      [action('cross','踏过界门',SCROLLS[s.world]+' → '+SCROLLS[s.world+1]),action('cancel','再留一会')],{seal:'飞升',aside:'飞升后，在新卷的界门按 F 可回到这里。'});
    if(id==='pages')return this.show('四界往来','旧卷仍保有你当初的选择。回访不会重新结算任务。',
      WORLDS.flatMap((name,i)=>i<=s.world&&i!==s.visit?[action('page'+i,name,SCROLLS[i])]:[]).concat(action('back','返回')),{seal:'界门'});
    if(id==='travel')return this.show('驿道','借一程快马。驿卒只送你去亲自走过的地方。',this.destinations().map(t=>action('road'+t.id,t.name,directionOf(g,t))).concat(action('back','返回')),{seal:'驿路'});
    if(id==='cross'||id.startsWith('page')||id.startsWith('road')){
      const t=id.startsWith('road')?this.destinations().find(t=>t.id===id.slice(4)):null;
      const world=id==='cross'?s.world+1:t?s.visit:+id.slice(4);
      if(!transfer(g,world,this.save,t))return this.failure(()=>this.redo(id));
      return {...this.close(),cross:t?null:{from:SCROLLS[s.visit],to:WORLDS[world]+' · '+SCROLLS[world]}};
    }
    return this.model;
  }
  redo(id){this.actions=[action(id,'')];return this.choose(id)}
  award(i){
    const {g,node:n}=this;
    if(!available(g,n)||!fought(g.saga,n))return this.close();
    const row=awardStory(g,n,i,this.save);
    if(!row)return this.failure(()=>this.award(i));
    const kit=g.travel,x=this.reward=byId(row.itemId),actions=[],goal=hudGoal(g);
    const items=describeTreasure({...row,reason:'none',tier:1,zone:'field',source:'wild'}).items;
    let comparison;
    if(x){
      const old=piece(kit.series[x.i],kit.gear[x.i],x.i);
      comparison={current:old?.name||'未穿戴',...pieceChange(x,kit.gear)};
      actions.push(action('inspect','查看装备',g.run.choices?'先选碎片，再试穿':'试穿后再决定'));
    }
    const follow=nextVisit.get(n.id),place=follow&&this.j.towns.site(follow.place);
    if(place)actions.push(action('followUp','去找'+place.who.split(' · ').pop(),place.label+' · '+directionOf(g,place)));
    actions.push(action('cancel',g.run.choices?'领悟碎片':'继续行路'));
    if(!g.fx.reduced){g.fx.ring(this.p.x,this.p.y,8,145,'#f6c77f',.78);this.j.bloom={id:this.id,at:g.time}}
    g.sound(x?'gong':'mote');
    return this.show(n.id==='spool'?'驿匣已开 · 护信有功':n.name,choiceText(n,i),actions,{phase:'result',title:row.xp?'修为 +'+row.xp:'已记入画卷',
      seal:n.chapter==='side'?'谢礼':'落印',icon:icon(n),actor:null,items,comparison,bloom:!g.fx.reduced,
      aside:place?'回访　'+follow.name+' · '+place.label+'的'+place.who.split(' · ').pop():
        '下一步　'+goal.step+(goal.direction?' · '+goal.direction:'')});
  }
}
