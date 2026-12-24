// The id is the save key. Display names, art and tuning can change independently.
// Legacy gear-i-q maps to the first series, even after a future catalogue expansion.
export const SERIES=['行旅','山灵傩面','墨门机关'];
export const SCHOOL=[
  {name:'回锋',desc:'直剑截流起手可额外转向 60 毫秒。'},
  {name:'惊鸿',desc:'极限闪避后的反击时限从 0.85 秒延长至 1.25 秒。'},
  {name:'破甲',desc:'命中积累的破势值提高 30%。'}
];
export const LOOKS=[
  ['青竹','青篾笠 竹影短褐 青绦缠腕 白绑行靴 空心竹玉 青穗素锋','竹影移上衣角，青穗拂过浅滩。'],
  ['丹枫','烟棕笠 枫纹短袍 铜沿玄腕 赤绳乌靴 琥珀枫佩 守印素铁剑','古枫下拾起一片红叶，把它缝进了行装。'],
  ['暮燕','衔风笠 暮燕分襟袍 掠影银腕 飞翎靴 紫晶燕佩 回燕剑','银燕收翅处，藏着半线晚霞。'],
  ['云鹤','照日笠 云鹤长衣 金云护腕 踏云靴 鹤归金璧 凌霄剑','云脚织金，白鹤引路。'],
  ['月兔','望月兔面 月白短褂 红结布腕 踏雪履 弦月佩 玉弦剑','月钩系着红线，跑过雪地不留痕。'],
  ['苍狼','沧浪狼面 霜鬃肩衣 双扣革腕 越涧靴 狼牙坠 霜牙剑','远处传来长嗥，肩头的霜毛逆风立起。'],
  ['灵鹿','听泉鹿面 流霞披帛 镂银护腕 点梅履 幽谷银铃 鹿鸣剑','长角挑起紫藤，银铃应着山泉。'],
  ['醒狮','点睛狮首 醒狮短甲 镇岳金腕 踩桩靴 绣球金铃 吞日剑','鼓收三响，狮子一跃上高台。'],
  ['纸鸢','折羽巾 纸鸢翼衣 牵线缠腕 轻竹履 风筝坠 竹节剑','细竹撑开两片纸翼，等一阵顺风。'],
  ['潮轮','观潮镜巾 汲水轮甲 碧浪机腕 分水靴 潮轮佩 澄江剑','轮中一泓碧水，离开江岸也不停转。'],
  ['悬丝','雉翎戏冠 牵机短衣 紫铜节腕 云头履 提线坠 断续剑','丝线只消一颤，两柄悬刃便随之俯仰。'],
  ['天仪','司辰冠 浑天仪甲 日曜金腕 逐日靴 星轨坠 曜阳剑','环中刻着星宿，转满一周又见朝阳。']
];
export const CATALOGUE=LOOKS.flatMap(([look,words,flavor],row)=>{
  const series=Math.floor(row/4),q=row%4,prefix=['gear','mask','mohist'][series];
  return words.split(' ').map((name,i)=>Object.freeze({
    id:prefix+'-'+i+'-'+q,series,i,q,style:row+1,look,name,flavor
  }));
});
const table=new Map(CATALOGUE.map(v=>[v.id,v]));
export const byId=id=>table.get(id);
export const piece=(series,q,i)=>Number.isInteger(series)&&series>=0&&series<3&&Number.isInteger(q)&&q>=0&&q<4&&Number.isInteger(i)&&i>=0&&i<6?CATALOGUE[(series*4+q)*6+i]:undefined;
