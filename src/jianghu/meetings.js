import {dist} from '../math.js';
import {STORIES,GUARDS,TITLES,isTreasure,isGuard,title,symbol,regionName,rankName} from './routes.js';
import {merchant,attitude,directions} from './reputation.js';
import {byId,piece} from '../catalogue.js';
import {owned,pieceChange} from '../seal/loot.js';
import {SWORDS} from '../weapons.js';
import {letterScene,letterClue} from './letter.js';

const act=(id,label,note='',more={})=>({id,label,note,...more});
const leave=act('cancel','离开');
const done=act('cancel','合卷');
const ask=act('ask','向商人问路','打听本地见闻');
const lines={
  road:['随身的钱袋不见了。','方才我把车停在这里歇脚。袋口有一道红线，钱凑不齐，孩子今年的束脩可就没了。'],
  doctor:['这味草，得趁露水没散。','我还缺一双手帮忙研药。你捣碎青叶，我来封瓶，余下的一包就留给你防身。'],
  injured:['那一剑，还是慢了。','劳烦借一株枫露草。若是行囊里没有，帮我把剑鞘劈开，绑稳伤处也好。'],
  trade:['驿路百里，有缘相会。','兵荒马乱，货签全叫风吹乱了。你若替我清点这几包绢帛，我便为你补一张路引。'],
  villager:['青石桥，该往哪头走？','桥那头是我的家。一路只顾躲避追兵，转过这片树林，反倒辨不出方向了。'],
  challenge:['你瞧，这半招该怎样收？','石上只留下回剑的痕迹，残页也缺了前半式。可愿与我对着剑痕推敲片刻？'],
  raid:['这条路，得留下点什么。','身后木垒传来三声刀响。你可以亮剑破阵，也可与领头人讲明利害，劝他们放行。'],
  rare:['这一步，你会落在哪里？','老者用树枝在地上画出一盘残棋。棋盘之外，两枚松子恰好堵住最后的气口。'],
  field:['线断在芦丛里。','一端系着药包，另一端连着写过字的旧纸鸢。线结已经松了，只能收一头。'],
  hills:['两碑夹一线天。','将两块碑各拓一半，拼出的山形会告诉你，旧路名藏在哪一边。'],
  forest:['松针已经湿透。','借我一捧干枝吧。南边那截倒木背阴，树皮下面应当还是干的。'],
  bowl:['这三盏灯，照的是回家的路。','先把中间的灯扶起来。若有山野游魂占了旧路，赶走它们；空着的灯座，劳你亲自去点。'],
  bamboo:['雨点敲在竹节上。','二节，一节，三节。按这个次序，到每根空竹旁按 F 叩响它。走错了，就从第一声再来。']
};
const solo={
  doctor:['medicine','帮忙研药','获枫露草 1 株'],
  trade:['permit','清点货物','获行商路引'],
  villager:['home','指点归途','获旧信物'],
  challenge:['copy','补全剑式','记下残页'],
  rare:['insight','落子盘外','获残图与药草']
};
const states={road:'merchant-1',doctor:'doctor-1',injured:'wounded-idle',villager:'folk-1',raid:'bandit-1'};
const cancel=(id,phase)=>id==='cancel'||id==='leave'||phase==='gone';
export class Meeting{
  constructor(g,point,save=()=>true){
    this.g=g;this.j=g.jianghu;this.p=point;this.s=point.site;this.save=save;
    this.id=this.s.id;this.j.dialog=this;this.phase='talk';this.witness=null;this.closed=false;
    this.actions=[];this.start();
  }
  set(phase,titleText,body,actions,options={}){
    const s=this.s,[,actor,who,status]=STORIES[s.kind]||[];
    this.phase=phase;this.actions=actions;
    this.model={phase,event:title(s),place:regionName(s.zone),who,status,actor:states[s.kind]||(actor?actor+'-idle':null),
      title:titleText,body:phase==='talk'&&who?titleText+' '+body:body,actions,icon:symbol(s),witness:this.witness,...options};
    return this.model;
  }
  start(){
    const {s,j,p}=this,part=p.part;
    if(part==='deliver'&&j.hasLetter())return this.offerLetter();
    if(j.done(s))return this.summary(j.notes.get(s.id).code,true);
    if(isGuard(s)&&!j.clears.has(s.id)&&s.kind!=='raid'){
      const rule=GUARDS[s.zone],rank=j.rank(s);
      return this.set('choice',rankName(rank)+' · '+rule[2],'守卫拦在宝箱前。留意「'+rule[3]+'」的起手，等守卫出招后，绕到侧后方出剑。',[act('enter','迎战','清场后回到宝箱旁'),leave],
        {icon:'rank-'+rank,aside:'本场限服一株枫露草，服下即消耗，重试不返还。挑战不限时。'});
    }
    if(isTreasure(s)&&(s.kind!=='raid'||j.clears.has(s.id))){
      return this.set('choice',TITLES[s.tier],s.kind==='cache'||s.kind==='cave'?'碎石下露出一只沾着泥土的箱子。锁扣已经锈松。':
        j.clears.has(s.id)?'守卫已经散去。箱中物仍在，随时可取。':'草叶被风吹开，露出一只无人看管的旧箱。',[act('open','打开宝箱','收入行囊'),leave],{icon:'chest-'+s.tier+'-closed',seal:'拾遗'});
    }
    if(s.kind==='road')this.witness=j.witnessed(this.g);
    const [heading,body]=lines[s.kind];
    let a,b=body;
    if(solo[s.kind]){
      const [id,label,note]=solo[s.kind];a=[act(id,label,note),leave];
    }else switch(s.kind){
      case 'road':a=[act('consider','查看遗囊'),leave];break;
      case 'injured':a=[act('aid','取药相助','耗枫露草 1 株',{disabled:!this.g.travel.book.herbs}),act('bind','以布裹伤','不耗药草'),leave];break;
      case 'raid':a=[act('enter','拔剑破阵','迎战三人'),act('passage','以理劝退','取路引，不开箱'),leave];break;
      case 'field':
        if(part==='herb'){b='药包就在脚下。解开线结，远处的纸鸢就会随风而去。';a=[act('herb','取下药包','获枫露草 1 株'),leave]}
        else if(part==='letter'){b=j.letter?'这只纸鸢没有署名。让它乘风再飞一回吧。':'纸鸢摇摇晃晃，尾端系着一封画了斜松的家书。';a=[act(j.letter?'release':'letter',j.letter?'放飞纸鸢':'替人收信'),leave]}
        else a=[act('unravel','拾起线头','可以折返'),leave];
        break;
      case 'hills':a=[part==='rub'?act('rub','缺口题名'):act('rubbing',part==='left'?'拓西碑':'拓东碑'),leave];break;
      case 'forest':
        if(part==='wood'){b='剥开老树皮，里面果然藏着一把干枝。';a=[act('wood','取一捧干枝'),leave]}
        else if(part==='fire'){b='火星在松针之间游走。行脚人搓着双手，抬眼望向你。';a=[act('fire','添柴点火','恢复至多 15 点生命'),leave]}
        else a=[act('fetch','答应寻柴'),leave];break;
      case 'bowl':
        if(part==='lamps'){b='路上已是一片灯火。守灯人在主灯旁等你。';a=[act('lamps','收下谢礼'),leave]}
        else a=[act('light',part==='begin'?'扶起主灯':p.name),leave];break;
      case 'bamboo':a=[part==='listen'?act('cancel','记住了'):act('tap','叩响'+p.name),leave];break;
    }
    if(merchant(s))a.splice(a.length-1,0,ask);
    return this.set('talk',heading,b,a,{icon:p.icon});
  }
  close(){
    this.closed=true;if(this.j.dialog===this)this.j.dialog=null;
    if(this.j.bloom?.id===this.id)this.j.bloom=null;
    return {closed:true};
  }
  refresh(){
    if(this.closed||this.s.kind!=='road'||this.phase==='result')return false;
    const w=this.j.witnessed(this.g);
    if(w===this.witness)return false;
    this.witness=w;this.model={...this.model,witness:w};
    if(this.phase==='warning')this.warning();
    return true;
  }
  warning(){
    const watched=this.witness==='watched';
    return this.set('warning','把遗囊收入怀中？',watched?'有人正望着你。此刻若将钱袋据为己有，便会被认出。':'眼下无人注视。再等一会儿，路人也许会回头。',
      [act('take','仍要私取','记下此刻的目击结果',{danger:true}),act('cancel','收手','不留下记录')],
      {aside:'以按下确认时的视线为准。收手后仍可回来。'});
  }
  offerLetter(ask=false){
    const page=(ask?letterClue:letterScene)(this.j,this.s,this.g.travel.book.herbs>0);
    if(!page)return this.close();
    return this.set('talk',page.title,page.body,page.actions,{icon:'item-3',seal:'家书',aside:page.aside});
  }
  summary(code,again=false){
    const key=code==='reply'?'letter:reply':this.id,result=this.j.describe(key,code,again);
    const witness=code==='exposed'?'exposed':code==='kept'?'unseen':null;
    const letter=code==='fire'&&this.j.hasLetter();
    const chest=this.j.chests.get(key),actions=letter?[act('offer','取出家书','给他看信封上的斜松')]:merchant(this.s)?[ask]:[];
    if(code==='letter'&&this.j.hasLetter()&&this.j.letterHearth(this.g)){
      actions.push(act('follow_letter','去找借火人','指路至松风林'));
    }
    if(code==='letter'&&again&&this.j.notes.has('letter:reply')){
      return this.set('talk','「他用小指解的，对不对？」','寻鸢人没等你答，就把新线也打了个圈。风一来，第二只纸鸢便从她掌心飞了出去。',[done],
        {seal:'回音',icon:'item-10',aside:'家书已送达。按 L 在「江湖纪事」回看。'});
    }
    const gear=!again&&byId(chest?.itemId),kit=this.g.travel;
    let comparison;
    if(gear&&owned(kit.book,gear)){
      const i=gear.i,worn=piece(kit.series[i],kit.gear[i],i);
      const current=worn?.name??(i===5?SWORDS[kit.sword].name:'未穿戴');
      comparison={current,...pieceChange(gear,kit.gear)};
      actions.push(act('inspect','查看装备','行囊中试穿'));
    }
    const aside=code==='letter'?(this.j.demo?'按 L，去「江湖试游」选「借火人」。':'到松风林替行脚人添柴，再把信交给他。'):
      code==='reply'?'下次经过芦花原，记得告诉寻鸢人。':
      again?isTreasure(this.s)&&code!=='passage'?'已取 · 原物已入行囊，本次不再结算。':'此事已记入江湖纪事，本次不再结算。':
      chest?.crystals?'墨晶可在工坊兑换行装。按 L 查看地方小景。':letter?'怀中的家书正等着交给他。':'合卷后按 L，可在「江湖纪事」回看。';
    return this.set('result',result.name,result.detail,[...actions,done],
      {icon:result.icon,actor:null,witness,items:result.items,comparison,seal:chest?(again?'已取':'拾遗'):null,
        aside:result.complete?'此地已收齐。'+aside:aside,bloom:!!chest&&!again&&!this.g.fx.reduced});
  }
  askRoad(answer=directions(this.j,this.g,this.s)){
    const {clue,body}=answer;
    if(clue&&!this.j.hear(this.g,this.s,clue,this.save))return this.failure(()=>this.askRoad(answer));
    const word=attitude(this.j.standing.get(this.s.zone)||0);
    return this.set('result',regionName(this.s.zone)+' · '+word,body,
      this.j.done(this.s)?[done]:[act('resume','接着交谈'),leave],
      {actor:null,witness:null,icon:'item-7',aside:clue?'已记在 L 的「地方小景」。方位以问路时为准。':'问路不改变原来的约定。'});
  }
  next(n,body){
    if(!this.j.advance(this.g,this.s,n,this.save))return this.failure(()=>this.next(n,body));
    this.j.tracked=n?this.s:null;
    return this.set('result',this.p.name,body,[done],{witness:null,aside:'按 L 可查看方位与进度。'});
  }
  failure(retry){
    this.retry=retry;
    return this.set('result','暂未写入画卷','本次没有领取奖励或消耗物品。请检查本地存储后重试。',[act('retry','重试保存'),done],{witness:null});
  }
  settle(id){
    if(!this.j.settle(this.g,this.s,id,this.save))return this.failure(()=>this.settle(id));
    this.g.sound(isTreasure(this.s)?'gong':'mote');
    return this.summary(id);
  }
  choose(id){
    if(this.closed)return {closed:true};
    if(cancel(id,this.phase))return this.close();
    if(!this.actions.some(a=>a.id===id&&!a.disabled))return this.model;
    const {s,j,g,p}=this;
    if(g.p.down||dist(g.p,p)>(isGuard(s)?160:125))return this.close();
    if(id==='retry'&&this.retry){const fn=this.retry;this.retry=null;return fn()}
    if(this.refresh()&&id==='take')return this.model;
    switch(id){
      case 'ask':return this.askRoad();
      case 'resume':return this.start();
      case 'consider':return this.set('choice','袋口一道红线','钱袋压在破车旁，封口还系着红线。商人正低头沿车辙寻找。',
        [act('returned','归还失主','获枫露草 1 株'),act('risk','私下收起','先看周围动静'),leave]);
      case 'risk':return this.warning();
      case 'take':id=this.witness==='watched'?'exposed':'kept';break;
      case 'enter':this.close();return {battle:s};
      case 'offer':return this.offerLetter();
      case 'read_knot':return this.offerLetter(true);
      case 'follow_letter':{
        const hearth=j.letterHearth(g);
        if(!hearth)return this.model;
        j.tracked=hearth;return this.close();
      }
      case 'inspect':{
        const reward=byId(j.chests.get(s.id)?.itemId);
        if(!reward||!owned(g.travel.book,reward))return this.model;
        this.close();return {reward};
      }
      case 'open':id=j.loot(s);break;
      case 'unravel':return this.next(1,'西边近处是药包，向东沿字纸走到尽头是家书。取一端，另一端就会随风而去。');
      case 'rubbing':{
        const n=j.stage(s)|(p.part==='left'?1:2);
        return this.next(n,n===3?'两张拓印合拢，缺口朝南。两碑正中的南侧，有一方卧石。':'拓下半张山形。再到另一块碑旁拓下余下的半张。');
      }
      case 'fetch':return this.next(1,'营火正南，倒木旁有干枝。靠近后按 F 取柴。');
      case 'wood':return this.next(2,'将干枝送回北边的火堆，添柴点火。');
      case 'light':{
        if(p.part==='begin'){
          const model=this.next(1,'左右两盏灯还未点亮。先赶走带灯标的游魂，再扶起余灯，最后回到主灯旁。');
          if(j.stage(s)===1)j.markLamps(g,s);
          return model;
        }
        const n=j.stage(s)|(p.part==='lamp2'?2:4);
        return this.next(n,n===7?'旧路的三盏灯都已亮起，回主灯旁见守灯人。':'另一侧的灯还在等你。');
      }
      case 'tap':{
        const n=j.stage(s),tone=Number(p.part.slice(-1));
        if([2,1,3][n]!==tone)return this.next(0,'雨声乱了。再来一回，二节、一节、三节。');
        if(n<2)return this.next(n+1,n?'第二声落下。最后，叩响东边的三节竹。':'第一声落下。再叩西边的一节竹。');
        id='verse';break;
      }
    }
    return this.settle(id);
  }
}
