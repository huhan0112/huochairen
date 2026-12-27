// Each seal is a first-clear receipt. Quantities are derived, never incremented.
export const books=[
  {id:'wind',name:'断风崖',level:20,realm:'引气',boss:'燕回',title:'守崖将',line:'风有回时，枪无归路。',
   theme:'看背旗，破回马枪',purpose:'渡簿上的地名都被风吹走了，只剩半截白缨。循着它上崖，找回能为渡船指路的风印。',
   clues:['箭上的地名，正是渡簿里被刮掉的那一行。','枪鐏里卷着一张免验路引，落款是燕回。','背旗翻面，写着一百七十三个未过江的名字。'],
   gift:'踏风',bonus:'极限闪避后，移速提高 18%，可穿过杂兵。持续 1.2 秒，冷却 4 秒。',
   phases:['问路枪','回马枪','断旗阵'],rooms:[
    ['箭舍坪','裂风箭羽',2,'逐风弓手 × 2　横关校尉','站到校尉身后，借箭破架。先杀弓手，他便会改用连刺。','两截箭羽对在一起，末尾都指向双锋隘。','夺回写着地名的箭羽，查出谁封了山路。'],
    ['双锋隘','断旗枪鐏',1,'掠影刀客　追枪客','让两人冲撞，趁他们失衡反击。活下来的人会接过同伴的一招。','枪鐏里的路引只写了三个字。「放人过。」','夺回守路人夹住的枪鐏，拆开里面的密令。'],
    ['止马台','回风将印',1,'守崖将 · 燕回','绷旗快扫，垂旗慢刺。护旗时绕背斩扣、诱撞止马石或完美弹开末击。','燕回把旗插回山口。「这回，别让拿印的人替大家选路。」','问清燕回为何守旗，替困在渡口的旅人取回风印。']
   ]},
  {id:'forge',name:'烬炉关',level:30,realm:'听风',boss:'铸阙',title:'炉主',line:'经我三锤，方知骨重。',
   theme:'引泉水，碎炉心甲',purpose:'风印指出的路一夜就散。带它去冷炉深处，找出铸阙锁住炉门的原因，把旧路铸回山河。',
   clues:['炭灰底下，藏着一副小孩子的脚模。','铜钥上的水痕，和断桥铜片上的浪纹相连。','锁链最后一环没有焊死，里面勾着一根红线。'],
   gift:'淬骨',bonus:'极闪或完美弹反后，反击命中获得护劲。5 秒内抵消下次直击的 30%，冷却 12 秒。',
   phases:['落砧','开炉','淬火三锻'],rooms:[
    ['堆炭场','燎火砂',3,'投炭手 × 3','火种落地发白，立刻用普攻打回。远离余火，别让退路被封。','脚模底刻着「渡口」。火砂一亮，旁边现出一条干涸的水渠。','夺回火砂，照出通往炉心的暗渠。'],
    ['引泉渠','青泉铜钥',1,'锁炉使　镇砧卫','借铁砧截钩，引红盾过浅渠。重剑破盾或绕背也能打开缺口。','泉闸开了，炉里的铁链却响了。整座桥都拴在炉心上。','拿到铜钥，引泉水入炉，让铁甲冷裂。'],
    ['八方炉','地脉炉心',1,'炉主 · 铸阙','引第三锤砸中泉闸或水道，趁炉心发白击碎。干锤需两轮各击中一次。','铸阙松开锤柄。「当年他们让我铸锁。我偷偷给孩子留了个活扣。」','借泉水破开炉甲，熔掉封路的锁。']
   ]}
];
export const blank=()=>({seals:0,advanced:false});
export function normalize(x){
  const seals=[1,3,7].includes(x?.seals)?x.seals:0;
  return {seals,advanced:seals===7&&x?.advanced===true};
}
export const nextRoom=x=>[0,1,3,7].indexOf(x.seals);
export function settle(x,room){
  if(room!==nextRoom(x)||room<0||room>2||x.advanced)return false;
  x.seals|=1<<room;
  return true;
}
export function ascend(x){
  if(x.seals!==7||x.advanced)return false;
  x.advanced=true;return true;
}
export function count(x,book,i){
  return !x.advanced&&(x.seals&(1<<i))?book.rooms[i][2]:0;
}
// Entry windows use elapsed active-world seconds. Closing never interrupts a room.
export function windowAt(elapsed){
  const t=Math.floor(Math.max(0,elapsed))%900;
  return {open:t<300,left:t<300?300-t:900-t};
}
