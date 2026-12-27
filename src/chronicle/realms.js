// A Journey still owns local combat progression. Cross-world rank is derived
// from the number of completed scrolls, never from the area being revisited.
export const WORLDS=['小千界','中千界','大千界','神界'];
export const SCROLLS=['山河卷','万象卷','星海卷','天阙卷'];
const ranks='一二三四五六七八九十';
const definitions=[
  ['mortal','行卷凡身','纸鸢初渡','先站稳脚跟。出剑、踏勘与助人，都能让画卷回应你。','一根断线，牵着两个回不了家的人。','线'],
  ['ink','入墨','沉钟开渡','钟声在体内有了回音，血脉才留得住画里的墨。','到沉钟镇找渡工江迟，看看是谁在空船上留下了脚印。','墨'],
  ['breath','引气','断风取印','白缨随风而动。你照着它呼吸，脉中的墨便能流到足尖。','到断风崖的背旗前，听燕回说完旧事。','气'],
  ['listen','听风','烬炉铸印','炉火淬骨，气行周身，风过旧物的轻响也能沿骨传来。','回炉桥镇找阿砧，把风印和炉心放到一起。','风'],
  ['mountain','观山','五域回声','把远近不同的回声叠在一起，散落的山脊就接成了路。','去山脚猎户营，辨认旧路上的脚印。','山'],
  ['seal','结印','五域回声','看清路的来去，才能用风定向、用炉火把它留在纸上。','向山河城的铸印匠借一方空印，留下百家的名字。','印'],
  ['heart','照心','五域回声','印能留住道路，走过它的人却各记得一件不同的事。','去山河城听书，找出说书人漏掉的那一句。','心'],
  ['delusion','斩妄','墨灾现世','人证和旧物彼此印证，你终于认出了多出来的墨线。','斩断假影，取回被它遮住的三段往事。','妄'],
  ['truth','归真','天门九问','幻象散去，卷心留下的每道笔迹都出自你自己的选择。','回到山河台，亲口回答曾经走过的九道难题。','真'],
  ['break','破界','小千终局','认得自己的笔迹，便能分清画里的路与画外的门。','护住最后一程。门开之后，旧卷仍有人等你。','界'],
  ['creator','开天','诸界共生','走出一界容易，让它在无人执笔时依然生长才难。','让这一卷自己写出下一页。','天']
];
export const REALMS=definitions.map(([id,name,chapter,principle,insight,seal],i)=>
  Object.freeze({id,name,chapter,principle,insight,seal,start:i*10+1,end:i*10+10}));
const bounded=n=>Number.isFinite(n)?Math.min(100,Math.max(1,Math.floor(n))):1;
export const worldOf=g=>g?.saga?.world??0;
export const globalLevel=g=>worldOf(g)*100+bounded(g?.run?.level);
export const realmAt=(level,world=0)=>REALMS[world?Math.min(REALMS.length-1,Math.floor((bounded(level)-1)/10)+1):Math.floor((bounded(level)-1)/10)];
export const realmRank=(level,world=0)=>realmAt(level,world).id==='mortal'?'':ranks[(bounded(level)-1)%10]+'重';
export function realmLabel(level,world=0){
  const index=typeof world==='string'?Math.max(0,WORLDS.indexOf(world)):world;
  const prefix=index||typeof world==='string'&&world?WORLDS[index]+' · ':'';
  return prefix+realmAt(level,index).name+realmRank(level,index);
}
export const heroRealm=g=>realmLabel(g.run.level,worldOf(g));
export const realmPrinciple=(level,world=0)=>realmAt(level,world).principle;
export const realmChapter=level=>realmAt(level).chapter;
export const isBoundaryLevel=level=>Number.isInteger(level)&&level>1&&level<=100&&level%10===1;
export const nextRealmLabel=(level,world=0)=>level>=100&&world<3?realmLabel(1,world+1):realmLabel(Math.min(100,Math.ceil(bounded(level)/10)*10+1),world);
// The first ten steps have no visible ranks. Two named thresholds keep the
// early gates understandable even though both belong to the mortal span.
export const threshold=n=>n===5?'凡身初成':n===10?'凡身圆满':realmLabel(n);
export const milestone=(level,world=0)=>world||level>10?realmLabel(level,world):level>=10?'凡身圆满':level>=5?'凡身初成':'行卷凡身';
export function growthHint(g){
  const n=g.run.level,w=worldOf(g);
  if(!w&&n<5)return '初印还需凝聚 '+(5-n)+' 枚碎片';
  if(!w&&n<10)return '开渡还需凝聚 '+(10-n)+' 枚碎片';
  if(n===100)return w===3?'天阙卷圆满':'准备飞升';
  return (n%10===0?'突破可入':'下一重 · ')+realmLabel(n+1,w);
}

