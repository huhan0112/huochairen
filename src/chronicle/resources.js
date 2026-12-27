import {HERB} from '../seal/loot.js';
import {COST,SALVAGE,salvageInfo} from '../workshop.js';
import {GOODS} from '../passage.js';
import {books,nextRoom} from '../realms/scrolls.js';
import {realmLabel,threshold} from './realms.js';

// Read only the receipts. A guide entry never discovers a gate, buys an
// item, consumes a herb or rolls a chest. Superseded volumes stay readable.
export function resourceGuide(g,pages=[]){
  const b=g.travel.book,p=g.passage,x=salvageInfo(b),total=pages.reduce((n,v)=>n+v.rubbings,0);
  const stamps=pages.filter(v=>v.stamp).length;
  const rows=[
    {id:'workshop',name:'墨晶 × '+b.crystals,caption:'行囊 · 图鉴工坊',icon:'item-11',
      detail:'委托、宝箱或分解行装可得。各品质每件分解得 '+SALVAGE.join(' / ')+' 枚，兑换未拥有的款式需 '+COST.join(' / ')+' 枚。',
      reward:x.count?'重复行装 '+x.count+' 件，可换 '+x.crystals+' 枚。':'批量分解会为每款保留一件。',action:'去工坊'},
    {id:'medicine',name:HERB.name+' × '+b.herbs,caption:'山野按 R · 脱战可在行囊使用',icon:'item-2',
      detail:'守印、山野掉落、开箱和助人可得。每株恢复 '+HERB.heal+' 点生命，服药前受击会打断。',
      reward:'两次服药间隔 18 秒。首领战限一株，重试不返还。',action:'看行囊'}
  ];
  const trials=[{id:'goods',name:'沉钟渡',level:10,step:Math.min(3,p.stage),used:p.stage===4,
    parts:GOODS.map(v=>[v.phase,v.name,v.n]),gain:'鸣钟开脉'},...books.map(book=>{
    const v=p.volumes[book.id];
    return {...book,step:nextRoom(v),used:v.advanced,inherited:v.inherited,parts:book.rooms,gain:book.gift};
  })];
  for(const v of trials){
    const part=v.parts[v.step],next=realmLabel(v.level+1);
    const detail=v.inherited?'沿用旧卷突破，无需补领信物。':v.used?'三关已结算，突破时已用去三种信物。':
      part?'下一件　'+v.name+' · '+part[0]+'首胜取'+part[1]+' × '+part[2]+'。':'已集齐。修为蓄满后，在材料页确认突破。';
    rows.push({id:v.id,name:v.name+' · '+(v.inherited?'承继':v.used?'已用':v.step+' / 3'),
      caption:threshold(v.level)+' → '+next,icon:['item-12','item-4','item-6'][trials.indexOf(v)],
      detail,reward:v.used?'已得 · '+v.gain:'三物合用 · '+v.gain+'。消耗一次，溢出修为保留。',action:'看信物'});
  }
  rows.push({id:'pages',name:'残拓 '+total+' / 15　金印 '+stamps+' / 5',caption:'手册 · 地方小景',icon:'item-3',
    detail:'同一地的三片残拓拼成一景。青铜宝箱偶得，紫金可得。本地首次开出鎏金，先取金印。',
    reward:'已得金印后，鎏金也可补齐本地残拓。收藏常驻，无需消耗。',action:'看小景'});
  return rows;
}
