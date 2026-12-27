import {bearing,distance,localFerry,localRealms} from '../passage.js';
import {nearbyShrines} from '../maple-shrine.js';
import {routes,interactionPoint} from './routes.js';
import {spawn} from '../spirits.js';
import {need} from '../growth.js';
import {table,errands,revisits} from '../chronicle/script.js';
import {storyNow,fought,closingScene} from '../chronicle/state.js';
import {bankStops} from '../chronicle/shore.js';

// Feet and streets are in unprojected field units. Scenery shares the world
// camera. Walking into a village does not enter a trial or reset the clock.
const places=[
  ['post','断鸢驿',0,'bamboo','信筒前','红线落在驿门前，替驿卒把信送过山。',[
    ['runner','驿卒 · 何七','wanderer',-105,8,'上个赶路人把鞋底磨穿了，回来时，驿门上的灯还没灭。'],
    ['merchant','货郎 · 宋五','merchant',262,-78,'书怕水，绳怕火。偏偏这一路，水火都多。'],
    ['spool','旧信筒','',169,146,'木匣里只剩一股松烟味。']]],
  ['reed','芦花村',0,'field','芦苇坡','纸鸢的另一头牵着家书，也牵着一味药。',[
    ['seeker','寻鸢人 · 阿苇','villager',-86,10,'爹总说，活扣打在小指上，想家的时候就扯一扯。'],
    ['granny','绣婆婆','healer',165,57,'小姑娘天天到芦丛里捡纸。她爹认得她画的松树。'],
    ['fisher','织网人','hermit',-261,157,'看那根红绳。线斜着走的时候，明天准有风。']]],
  ['pine','松风镇',1,'forest','营火坡','替行脚人添柴，听他讲起古枫下的小路。',[
    ['guide','引路人 · 顾松','wanderer',0,0,'先别急着过山，往营地走一趟。那堆火旁边的人认得歪松。'],
    ['healer','采药游医','healer',-270,41,'枫露草随身带。受伤后按 R 服药，先找个来得及站稳的地方。'],
    ['injured','负伤剑客','wounded',239,109,'回锋得先站稳。兵刃临身，再按右键。'],
    ['tea','茶棚掌柜','merchant',-451,-82,'雨前茶，得配松针煮。'],
    ['child','提灯童子','disciple',440,-49,'刚才那堆火，又照见两条路了。'],
    ['wood','负薪人','villager',-151,234,'露水打湿了树皮，干木头得从倒木底下找。']]],
  ['maple','枫下村',0,'maple','古枫印台','树根传来江上的钟声，三段叶脉已被墨蚀。',[
    ['keeper','守印人 · 陆伯','hermit',-92,0,'红叶往下落，水里的钟声却往上走。'],
    ['carver','刻叶人','disciple',193,67,'一片枫叶只写得下一个姓。'],
    ['girl','拾叶姑娘','villager',-274,161,'守印归来，记得先试穿行装。重复的装备可在工坊换墨晶。']]],
  ['bell','沉钟镇',1,'hills','旧码头','镇里的钟沉在江底。找铃匠和渡工问路。',[
    ['smith','旧铃匠 · 奚九','hermit',0,0,'小铃认得大钟。只要江上还有一声回音，它就能响。'],
    ['boat','渡工 · 江迟','wanderer',270,54,'当年那条船，一直没解缆。'],
    ['traveller','失路旅客','villager',-237,126,'要是船开了，劳驾喊我一声。'],
    ['trader','摆渡商人','broker',-441,-81,'打捞上来的旧铜片，都沾着一股纸味。'],
    ['watch','听潮人','disciple',440,-58,'涨潮封渡时，进了渡口的人仍能留在里面。'],
    ['porter','挑灯脚夫','merchant',117,224,'退潮就往江岸铜钟那头去，岸上有人守着。']]],
  ['forge','炉桥镇',1,'bowl','冷炉街','让风吹进炉膛，街上才会重新开张。',[
    ['smith','炉工 · 阿砧','wanderer',0,0,'干锤留白痕，水锤留裂缝。你问哪样能破甲？试试把炉主引到泉闸旁。'],
    ['guard','炉桥守卫','disciple',-272,76,'守门的人也会做梦。我梦里，身后那扇门开着。'],
    ['porter','搬运工','merchant',239,104,'从前天不亮就得起床搬炭。炉子冷了，人倒睡不着了。'],
    ['apprentice','失火学徒','villager',-440,-61,'新打的器物，得过一次江水才耐用。'],
    ['trader','工坊掌柜','broker',440,-66,'行囊里的工坊能用墨晶换装。喜欢哪一套，先定个心愿。'],
    ['wife','送饭人','healer',130,233,'锅里的火没灭，我就信他总有一天会回来吃饭。']]],
  ['lamp','纸灯驿',0,'bowl','三灯坡','路口三盏纸灯，各指一方。',[
    ['keeper','守灯人','disciple',-78,0,'这盏留给走到岔路口、还没想好往哪儿去的人。'],
    ['guest','夜归客','villager',190,65,'主灯点亮了，两边的小灯就好扶正了。']]],
  ['hunt','山脚猎户营',0,'hills','岩下兽径','足迹向北，一张颠倒的路牌藏在山背。',[
    ['elder','老猎户','hermit',-93,0,'脚印的深浅，看一眼便知道是谁家的孩子。'],
    ['archer','猎弓手','renegade',193,55,'弦一响就横走。顺着箭退，反而容易中。']]],
  ['city','山河城',2,'bamboo','山河台','城中存有旧路总图。往山河台，听五域回声。',[
    ['envoy','守卷司 · 闻迟','disciple',-165,91,'山河图上没有笔直的路。画它的人得等过河的船，也要绕过别人的家。'],
    ['platform','山河台','',0,-107,'四角各缺一道刻痕，正中有一线微光。'],
    ['lord','城主 · 关照','hermit',172,85,'天下有几条回家的路，我连一条都不敢轻易画掉。'],
    ['scribe','舆图师','wanderer',-376,-116,'有的地名写了三遍，每一遍都差一笔。'],
    ['smith','铸印匠','merchant',380,-99,'印是反着刻的。盖在纸上，才是正字。'],
    ['story','街头说书人','broker',-556,73,'客官留步。今天说的这一段，与你有关。'],
    ['healer','医馆药师','healer',551,75,'有人忘了自己的名字，还记得别人救过他的命。'],
    ['mother','撑伞的母亲','villager',-333,308,'这把伞破过三回。家里那小子一眼就能认出来。'],
    ['carpenter','木匠','wanderer',328,294,'房梁架在两端，中间才有立足之地。'],
    ['trader','商盟代表','broker',-689,305,'一条路通了，总要有人开间茶铺。'],
    ['guard','西门守城人','renegade',-750,-92,'城门认人，旧卷认你。飞升后到台前就能回家。'],
    ['inn','驿馆掌柜','merchant',691,319,'房钱记在故人名下，你住就是。'],
    ['keeper','星漏官','disciple',745,-88,'白天听钟，夜里看灯。旧卷的时辰只随脚步走。']]]
];
const names=[[],['系舟驿','同渡村','悬峰镇','落契村','百舸镇','百炉镇','会灯驿','飞鹤营','万象城'],
  ['逆行驿','旧汀村','听潮镇','霜叶村','悬河镇','星漏镇','昼夜驿','鲸骨营','无尽城'],
  ['落款驿','初笔村','栖羽镇','天根村','废墨镇','烟火镇','长明驿','缝天营','天阙']];
export const SETTLEMENTS=places.map(([id,name,size,zone,landmark,description,actors])=>({id,name,size,zone,landmark,description,
  scale:['小型聚落','中型城镇','大型城邦'][size],actors,residents:actors.filter(n=>n[2]).map(n=>n[1])}));
export const settlementForZone=zone=>SETTLEMENTS.find(s=>s.zone===zone)??null;
const sector=640*64;
export const worldOrigin=world=>({x:world*sector*16,y:world%2?-sector*8:0});
export function samePage(g,p){
  const s=g.saga;
  if(!s?.world)return true;
  const page=Math.max(0,Math.min(s.world,Math.round(p.x/(sector*16))));
  return page===s.visit;
}
const plus=(p,x=0,y=0)=>({x:Math.round(p.x+x),y:Math.round(p.y+y)});
const shapes=[
  [[0,-180,0,288],[277,-172,1,225]],
  [[-347,-223,1,315],[-22,-226,3,351],[334,-223,1,309],[-431,246,0,251],[426,248,2,261]],
  [[0,-340,5,476],[-422,-326,3,344],[425,-327,3,343],[-778,-290,1,332],[784,-296,2,349],[-556,189,1,258],[559,190,1,259],[0,455,4,410],[-392,547,0,287],[396,551,1,301]]
];
function homes(t){
  let list=shapes[t.size];
  if(t.id==='post')list=[[19,-122,0,270]];
  if(t.id==='forge')list=list.map(([x,y,k,w],i)=>[x,y,i===1?2:k,w]);
  if(t.id==='hunt')list=[[-64,-170,0,294]];
  return list.map(([x,y,k,w],i)=>({...plus(t,x,y),k,w,id:t.id+i,town:t.id}));
}
function cluster(land,o){
  const span=land.atlas.span,u=Math.round(o.x/span),v=Math.round(o.y/span),rows=[];
  for(let r=0;r<=4;r++){
    for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++)if(Math.max(Math.abs(a),Math.abs(b))===r){
      const cell=land.atlas.cell(u+a,v+b);
      rows.push(...routes(land,cell));
    }
    if(rows.some(s=>s.kind==='field')&&rows.some(s=>s.kind==='forest')&&r>=1)break;
  }
  rows.sort((a,b)=>distance(o,a)-distance(o,b));return rows;
}
// Choose between real banks and clearings. Never consume the combat or loot
// random streams, and never move an existing journal or shrine coordinate.
export function townPlan(land,world=0){
  const o=worldOrigin(world),list=cluster(land,o),route=k=>list.find(s=>s.kind===k);
  const tree={...nearbyShrines(land,o.x,o.y)[0],kind:'maple'},bell=localFerry(land,o.x,o.y),{wind,forge}=localRealms(land,o.x,o.y);
  const anchors={field:route('field'),forest:route('forest'),maple:tree,bell,wind,forge};
  const starts=[plus(o,244,-64),anchors.field||plus(o,3200,0),anchors.forest||plus(o,-3200,0),tree,bell,forge,
    plus(o,(tree.x+bell.x-2*o.x)*.5,(tree.y+bell.y-2*o.y)*.5),wind,plus(o,0,world?0:3610)];
  const towns=[],spots=new Map(),blocks=[];
  const near=[...list,...Object.values(anchors).filter(Boolean),plus(o,-214,38)];
  for(const [i,s] of SETTLEMENTS.entries()){
    const root=starts[i],size=s.size,r=[406,660,1040][size];let best=root,score=Infinity;
    if(i)for(let k=0;k<48;k++){
      const a=(i+world)*1.27+2.39996*k,d=i===8&&k===0?0:r+345+Math.floor(k/12)*280;
      const p=plus(root,Math.cos(a)*d,Math.sin(a)*d);
      const gap=Math.min(...towns.map(t=>distance(t,p)-t.r-r-255),...near.map(t=>distance(t,p)-r-208));
      const wet=Math.max(0,land.river(p.x,p.y)+220)*5;
      const cost=wet+Math.max(0,-gap)*30+k*11+d*.16;
      if(cost<score){best=p;score=cost}
    }
    const t={...s,...best,name:names[world][i]||s.name,r,places:[],buildings:[]};towns.push(t);
    t.buildings=homes(t);blocks.push(...t.buildings);
    for(const [role,who,actor,x,y,idle] of t.actors){
      const id=t.id+'.'+role;
      const q={...plus(t,x,y),id,kind:'resident',role,town:t.id,actor,who,idle,zone:t.zone,label:t.name};
      if(world&&role==='platform')q.who=['','万象门','观星台','天阙座'][world];
      if(world===2&&id==='city.envoy')q.who='报时人 · 阿衡';
      if(world===3&&id==='city.scribe')q.who='神座小吏';
      spots.set(id,q);t.places.push(q);
    }
  }
  const town=id=>towns.find(t=>t.id===id);
  function stop(id,p,who,label,zone='field'){
    spots.set(id,{...p,id,kind:'resident',actor:'',role:'trace',who,label,zone,idle:'地上浮着一层淡淡的墨迹。'});
  }
  stop('wind.flag',plus(wind,-344,202),'守崖背旗',world?'悬天隘':'断风崖','hills');
  const ferryTown=town('bell'),camp=town('hunt'),workshop=town('forge');
  stop('tidalStair',plus(ferryTown,887,-153),'退潮石阶','沉钟镇东','hills');
  stop('tidalLamp',plus(ferryTown,148,807),'泥滩孤灯','镇南泥滩','hills');
  stop('windPapers',plus(wind,-672,364),'烧焦的路引','崖下碑林','hills');
  stop('windQuiver',plus(camp,610,256),'半空的箭垛','猎户营东','hills');
  stop('windStone',plus(wind,-975,654),'双面石碑','崖下山道','hills');
  stop('forgeCart',plus(workshop,914,116),'断轴矿车','炉桥东口','bowl');
  stop('forgeDrain',plus(workshop,-551,738),'旧泉沟','炉桥西南','bowl');
  for(let i=0;i<3;i++){
    stop('vein'+i,plus(tree,[-590,-358,301][i],[737,475,273][i]),['谷口墨斑','枫径铜箔','印台裂缝'][i],'丹枫谷','maple');
    const t=town(['reed','pine','hunt'][i]);stop('rift'+i,plus(t,t.r+221,87),['芦花裂隙','松火裂隙','无字山崖'][i],t.name,t.zone);
  }
  const city=town('city');
  for(let i=0;i<9;i++)stop('verse'+i,plus(city,(i%3-1)*243,Math.floor(i/3)*154-90),'卷心第'+'一二三四五六七八九'[i]+'问',city.name);
  return {towns,spots,blocks,anchors,world};
}

const trace=p=>p.role==='trace';
const errandsByPlace=new Map();
for(const n of [...revisits,...errands]){
  if(!errandsByPlace.has(n.place))errandsByPlace.set(n.place,[]);
  errandsByPlace.get(n.place).push(n);
}
export function errandAt(g,s){
  if(!g.saga||g.saga.visit)return null;
  const log=g.saga.log;
  return errandsByPlace.get(s.id)?.find(n=>!log.has(n.id)&&(!n.requires||log.has(n.requires)))||null;
}
export function pinErrand(g,n){
  const m=g.jianghu.towns,p=n&&m.site(n.place);
  if(!p||errandAt(g,p)!==n)return null;
  g.jianghu.tracked=null;
  m.pinned={...p,errand:n.id,name:p.label+' · '+p.who.split(' · ').at(-1)};
  return m.pinned;
}
export const hours=t=>['晨市','日中','薄暮','灯夜'][Math.floor(t/150)%4];
export const placeLabel=s=>s.label+' · '+s.who;
export class Towns{
  constructor(g,world=g.saga.visit){
    Object.assign(this,townPlan(g.land,world));
    this.near=[];this.visible=[];this.active=null;this.pinned=null;this.nextSpawn=0;
  }
  inTown(p,pad=0){return this.towns.find(t=>Math.abs(p.x-t.x)<t.r+pad&&Math.abs(p.y-t.y)<t.r*.75+pad)}
  paved(e){
    const t=this.inTown(e,50);
    if(!t||e.animal)return false;
    return e.solid||Math.abs(e.y-t.y)<105||t.buildings.some(b=>Math.abs(b.x-e.x)<b.w*.5&&Math.abs(b.y-e.y)<126);
  }
  separate(p,r){
    for(const b of this.near){
      if(Math.abs(p.x-b.x)>b.w/2+r||Math.abs(p.y-b.y)>128+r)continue;
      const gate=b.k===4;
      const dx=p.x-b.x,dy=p.y-b.y+35;
      const x=gate?Math.abs(dx)-b.w*.30:dx;
      const w=(gate?.112:.385)*b.w+r,h=36+r;
      if(Math.abs(x)>=w||Math.abs(dy)>=h)continue;
      if(w-Math.abs(x)<h-Math.abs(dy))p.x+=(gate?Math.sign(dx):1)*(x<0?-1:1)*(w-Math.abs(x));
      else p.y+=(dy<0?-1:1)*(h-Math.abs(dy));
    }
  }
  site(id){return this.visible.find(s=>s.id===id)??this.spots.get(id)}
  collect(g,j){
    const next=storyNow(g),b=g.saga.battle,active=b&&table.get(b.id);
    // A threshold can be on a temporary trace (notably the ninth question).
    // Keep that actual interaction alive after its story has been settled.
    const main=next==='break'?closingScene(g.saga,g.saga.open+10):
      ['ascend','return','ending'].includes(next)?{place:'city.platform',name:next==='return'?'界门 · 返回新卷':next==='ascend'?'界门 · 飞升':'重访旧卷'}:next;
    this.main=main;this.active=active;this.visible=[];
    if(this.pinned?.errand&&g.saga.log.has(this.pinned.errand))this.pinned=null;
    this.near=this.blocks.filter(s=>Math.abs(g.p.x-s.x)<3700&&Math.abs(g.p.y-s.y)<3380);
    this.local=this.towns.filter(s=>Math.abs(g.p.x-s.x)<3950&&Math.abs(g.p.y-s.y)<3900);
    for(const s of [...this.spots.values(),...bankStops(g)]){
      if(Math.abs(s.x-g.p.x)>3100||Math.abs(s.y-g.p.y)>2800)continue;
      if(trace(s)&&main?.place!==s.id&&active?.place!==s.id&&s.id!=='wind.flag')continue;
      const point=interactionPoint(g.land,s);
      this.visible.push(point);
      // The opened courier chest stays in the landscape. Its interaction
      // ends with the receipt, so the next lesson has no competing prompt.
      if(!this.world&&s.id==='post.spool'&&(g.saga.skip>=2||g.saga.log.has('spool')))continue;
      const side=errandAt(g,s);
      const task=active?.place===s.id?active:main?.place===s.id?main:side&&!g.saga.log.has(side.id)?side:null;
      const chest=task?.id==='spool'&&fought(g.saga,task);
      j.points.push({id:s.id,x:point.x,y:point.y,site:point,part:'resident',name:chest?'打开驿匣':task?task.name:s.who,task});
    }
  }
  people(j){
    const t=j.clock+j.watchTime,actors=[];
    for(const s of this.visible){
      if(!s.actor)continue;
      const still=j.dialog?.id===s.id||j.focus?.id===s.id||s.actor==='wounded';
      const night=hours(t)==='灯夜',offset=s.x+s.y*.017;
      const route=still?null:{origin:s.x,frequency:night?.24:.4,offset,radius:night?7:28,vertical:false,at:t};
      actors.push({s,actor:s.actor,x:s.x,y:s.y,a:s.x%3?0:Math.PI,role:'speaker',route});
    }
    return actors;
  }
  safe(g){return !!this.inTown(g.p,-42)}
  update(g,dt){
    const s=g.saga,b=s.battle;
    if(!b||g.p.down||!g.started||g.ended||g.run.choices)return;
    const n=table.get(b.id);if(!n?.fight||fought(s,n))return;
    const point=this.site(n.place);if(!point||distance(g.p,point)>565||g.time<this.nextSpawn)return;
    let live=0;
    for(const e of g.foes)if(!e.dead&&!e.withdraw&&e.mission===b.id){
      if(distance(point,e)>810)e.withdraw=dt;else live++;
    }
    const cap=n.id==='spool'?2:Math.min(4,2+Math.floor(g.run.level/27));
    if(live>=Math.min(cap,n.fight-b.count))return;
    const i=b.count+live,a=1.23+3.67*i;
    const p=interactionPoint(g.land,plus(point,Math.cos(a)*196,Math.sin(a)*188));
    const kind=n.formation?.[i]??(n.id==='spool'?0:n.fight>5&&i===n.fight-1?2:[0,1,0,3,4,0][i%6]);
    const e=spawn(g,p.x,p.y,kind);e.mission=b.id;e.spawnLevel=g.run.level;
    if(n.id==='spool')e.strength*=.59;
    this.nextSpawn=g.time+.54;
  }
  defeat(g,e){
    const b=g.saga.battle,n=b&&table.get(b.id);
    if(!n?.fight||!e.dead||e.mission!==n.id||e.counted||fought(g.saga,n)||distance(e,this.site(n.place))>850)return 0;
    e.counted=true;b.count++;g.jianghu.change();
    g.jianghu.message=n.name+'　'+b.count+' / '+n.fight+(b.count===n.fight?(n.id==='spool'?' · 纸鸢下按 F 开箱':' · 回到原处按 F'):'');
    return Math.round(need(g.run.level)*(n.limit?.35:.18)/n.fight);
  }
}
export function settlementLedger(g){
  const board=g.jianghu?.towns;
  if(!board)return [];
  const notes=Array.from(g.jianghu.notes.values()),has=code=>notes.some(v=>v.code===code);
  return board.towns.map(t=>{
    const seen=g.passage.seen(t.x,t.y),r=distance(g.p,t),dir=bearing(g.p,t);
    const solved=t.places.filter(p=>errandsByPlace.get(p.id)?.some(n=>g.saga.log.has(n.id))).length;
    const visit=t.places.find(p=>errandAt(g,p)?.requires);
    let state=seen?(r<t.r?'身在此处':dir+' · '+Math.ceil(r/10)+' 步'):dir+'方 · 未访';
    if(!board.world&&seen){
      if(t.id==='reed'&&(has('letter')||g.saga.log.has('copy')))state+=' · 已得家书';
      if(t.id==='pine'&&has('fire'))state+=' · 松火已燃';
      if(t.id==='bell'&&g.passage.stage>=1)state+=g.passage.done?' · 夜船复航':' · 铜片归位';
      if(t.id==='forge'&&g.saga.log.has('join'))state+=' · 炉灯重明';
      if(visit)state+=' · 回访'+visit.who.split(' · ').at(-1);
      else if(solved)state+=' · 已帮 '+solved+' 人';
    }
    return {id:'town:'+t.id,name:t.name,icon:t.size===2?'item-11':t.size?'item-12':'item-10',selected:board.pinned===t,
      detail:state+'　'+t.scale+' · '+t.residents.length+' 位居民'};
  });
}
