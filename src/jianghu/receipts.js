// A receipt is the source of truth for the journal and for bonus herbs.
// Do not count these as equipment rolls, shrine runs or field kills.
import {TITLES,REGIONS} from './routes.js';
const rewards={
  returned:['完璧归赵','商人从包底摸出一包晒干的枫露草，郑重交给你。',1,1],
  kept:['无人回首','你收起了遗囊。风吹过车辙，半枚旧钱落在袋底。',5],
  exposed:['有人看见','路人记住了你拾走钱袋的身影。商人循着呼声转身。',5],
  medicine:['药香留袖','游医将新捣的药装进瓷瓶，叮嘱你别让伤处沾水。',2,1],
  bind:['以布裹伤','你把折断的剑鞘削作夹板。剑客把护身的小铜牌赠给了你。',9],
  aid:['一饭之恩','剑客服下枫露草，郑重抱拳，托你收好一枚行路令。',6,0,0,1],
  permit:['行商路引','你替他核清了货签。他盖好印，递来一张写着商路的路引。',7],
  home:['故乡在望','你指明了回家的方向。百姓临走将半枚玉扣压在你掌心。',9],
  copy:['剑上旧痕','两截剑痕恰能合成一招。你在残页背面补上了起手式。',4],
  insight:['松下一局','隐士将残图折成一只小舟。它在浅水中转身，船头指向群山。',8,1],
  herb:['断处寻药','你解开近处的线结，取下药包。旧纸鸢随风飞远。',1,1],
  letter:['一封家书','信封上画着一株斜松。松风林里，有人等这封信。',3],
  release:['纸鸢重飞','你放长断线，看纸鸢掠过芦花。',10],
  rub:['旧路题名','两张拓印拼成山形。你在卧石缺口抄到旧路名「云外关」。',11],
  fire:['借火人','青烟绕松，旅人伸手烤火。暖意驱散了行路的疲惫。',1,0,15],
  reply:['纸鸢飞过了山','行脚人用小指勾开活扣。信上只有一棵歪松，树下添了两个小人。他笑了，把信折好贴在心口。',3],
  return_aid:['替她留一味药','寻鸢人的手被鸢线勒出红痕。你留下枫露草，她把新线圈系在纸鸢尾端。',10,0,0,1],
  return_knot:['重新系好鸢线','你替寻鸢人把松脱的线圈打成活扣。她说，等风来时，这只纸鸢会先替你报平安。',10],
  lamps:['三盏长明','夜路重新亮起来。守灯人留下一株枫露草。',12,1],
  verse:['听雨成句','二声，一声，又三声。石上旧诗渐显「隔竹听山雨，空阶又一秋」。',4],
  passage:['让路之约','你放下剑，山贼收起拒马，交出一张过隘的路引。',7],
};
for(let i=1;i<=5;i++){
  const count=i===5?2:1,id=[0,1,2,9,6,8][i];
  rewards['loot'+i]=[TITLES[i],'锁扣落下，箱中藏着用旧绢包好的行旅补给。',id,count];
  rewards['bonus'+i]=['越阶 · '+TITLES[i],'箱内另有一层暗格，收获比寻常高出一档。',id,count];
}
export function receipt(code){
  if(!Object.prototype.hasOwnProperty.call(rewards,code))return null;
  const [name,story,item,herbs=0,heal=0,cost=0]=rewards[code];
  const detail=story+(herbs?' 枫露草 +'+herbs:cost?' 枫露草 −'+cost:heal?' 最多恢复 '+heal+' 点生命。':'');
  return {name,detail,icon:'item-'+item,herbs,heal,cost};
}
const check=v=>{if(!v)throw Error('江湖见闻记录不完整')};
const count=(n,cap=1e9)=>Number.isSafeInteger(n)&&n>=0&&n<=cap;
const finite=n=>Number.isFinite(n)&&Math.abs(n)<=1e10;
const tile='-?\\d{1,8},-?\\d{1,8}';
const id=new RegExp('^(?:road:home|(?:a|b|wild|story):'+tile+'|(?:small|large|rare):[1-9]\\d{0,8}|(?:cave|cache):'+tile+'#\\d{1,3}|letter:(?:reply|return))$');
const timings={small:180,large:1800,rare:3600};
const byKind={
  road:['returned','kept','exposed'],doctor:['medicine'],injured:['bind','aid'],trade:['permit'],
  villager:['home'],challenge:['copy'],rare:['insight'],raid:['passage'],
  field:['herb','letter','release','return_aid','return_knot'],hills:['rub'],forest:['fire'],bowl:['lamps'],bamboo:['verse']
};
export const validOutcome=(kind,code)=>kind==='forest'&&code==='reply'||
  Object.prototype.hasOwnProperty.call(byKind,kind)&&byKind[kind].includes(code);
function rows(list,n,limit=50000){
  check(Array.isArray(list)&&list.length<=limit);
  const keys=new Set();
  for(const row of list){
    check(Array.isArray(row)&&row.length===n&&typeof row[0]==='string'&&id.test(row[0])&&!keys.has(row[0]));
    keys.add(row[0]);
  }
  return keys;
}
export function checkJournal(v){
  check(v&&[1,2].includes(v.version)&&finite(v.clock)&&v.clock>=0);
  if(v.version===1)check([v.chests,v.social,v.clues,v.legacyCount].every(value=>value===undefined));
  else{
    rows(v.chests,2);rows(v.social,2);
    check(Array.isArray(v.clues)&&v.clues.length<=REGIONS.length);
  }
  for(const [k,limit] of Object.entries(timings)){
    const row=v.schedule?.[k];
    check(Array.isArray(row)&&row.length===2&&count(row[1],999999999)&&finite(row[0])&&row[0]>=v.clock-1&&row[0]<=v.clock+limit+1);
  }
  const cleared=rows(v.clears,3);
  for(const [key,zone,rank] of v.clears)check(/^(a|b|large):/.test(key)&&REGIONS.includes(zone)&&count(rank,4)&&rank>0);
  rows(v.progress,2);
  for(const [key,n] of v.progress)check(key.startsWith('story:')&&count(n,7)&&n>0);
  const hidden=rows(v.hidden,5);
  for(const [key,x,y,zone,tier] of v.hidden){
    check(/^(cache|cave):/.test(key)&&finite(x)&&finite(y)&&REGIONS.includes(zone)&&count(tier,5)&&tier>0);
  }
  rows(v.events,5,36);
  for(const [key,kind,x,y,zone] of v.events){
    const [type,no]=key.split(':');
    check(Object.prototype.hasOwnProperty.call(timings,type)&&+no<=v.schedule[type][1]&&finite(x)&&finite(y)&&REGIONS.includes(zone));
    check(type==='small'?['road','injured','trade','doctor','villager','challenge'].includes(kind):
      type==='large'?kind==='raid':kind==='rare');
  }
  rows(v.notes,3);
  if(v.version===2)check(count(v.legacyCount,v.notes.length));
  let herbs=0,letter=false,fire=false,replied=false;
  for(const [index,[key,kind,code]] of v.notes.entries()){
    const row=receipt(code),type=key.split(':')[0];
    check(row);
    // The fire may predate the letter. A reply needs both, and a return
    // must belong to the audited part of a v2 journal, never its legacy prefix.
    if(key==='letter:reply'){
      check(code==='reply'&&kind==='forest'&&letter&&fire);
      replied=true;
    }else if(key==='letter:return'){
      check(v.version===2&&index>=v.legacyCount&&replied&&kind==='field'&&
        (code==='return_aid'||code==='return_knot'));
    }else if(/^((bonus)|(loot))[1-5]$/.test(code)){
      check((type==='wild'&&kind==='wild')||(hidden.has(key)&&kind===type)||
        (cleared.has(key)&&kind===(type==='large'?'raid':'guard')));
    }else{
      check(code!=='reply'&&code!=='return_aid'&&code!=='return_knot'&&validOutcome(kind,code));
      check(type==='story'?REGIONS.includes(kind):type==='road'?kind==='road':
        type==='large'?kind==='raid':type==='rare'?kind==='rare':type==='small'&&!REGIONS.includes(kind)&&!['raid','rare'].includes(kind));
    }
    if(code==='letter'){check(!letter);letter=true}
    if(code==='fire')fire=true;
    herbs+=row.herbs;
  }
  return herbs;
}
