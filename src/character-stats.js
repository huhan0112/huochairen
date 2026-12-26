import {fmt} from './growth.js';
import {BASIC_DAMAGE,CRITICAL_DAMAGE} from './field-balance.js';
import {SLOTS,equipped} from './outfit.js';
import {piece,byId} from './catalogue.js';
import {TRAVEL} from './drape.js';
import {min,max,clamp} from './math.js';
import {qualities} from './seal/loot.js';

export function characterData(g){
  const s=g.run.stats,p=g.p,w=p.weapon;
  const kit=g.travel?.fitted?g.travel:null;
  const blade=w.id==='plain'&&kit?.gear[5]>=0?piece(kit.series[5],kit.gear[5],5).name:w.name;
  const converted=s.overflow*11.5/3,points=s.crit+s.overflow;
  return {
    level:g.run.level,sword:blade,fraction:clamp(p.hp/p.maxHP),
    gear:SLOTS.map((slot,i)=>{
      const item=equipped(p,slot),skin=byId(g.travel?.book.glamour?.[i]);
      if(kit&&i<5){
        const q=kit.gear[i];
        return {key:slot.key,title:slot.label,value:q>=0?piece(kit.series[i],q,i).name:'空位',
          lines:[q>=0?qualities[q].name+' · '+(p.look?'已穿戴':'外观已隐藏'):'尚未穿戴',skin?'幻化 · '+skin.name:'点击打开行囊']};
      }
      return {key:slot.key,title:slot.label,value:i===5&&w.id==='plain'?blade:item?.name||'空位',lines:slot.key==='weapon'?
        ['长度　'+w.length,'攻击倍率　×'+fmt(w.power),'出招速度　×'+fmt(w.speed),g.travel?.quickSword()?'1–3 切换武器 · 4 行装剑':'战斗中按 1、2、3 切换武器']:
        p.look!==undefined?[item?'点击卸下':'点击穿上　'+TRAVEL[i],'仅改变外观，属性不变']:[item?.name||'已预留装备位置']};
    }),
    stats:[
      {title:'生命',value:fmt(p.hp)+' / '+fmt(p.maxHP),lines:['初始上限　100',(kit?'赤血与行装　+':'赤血碎片　+')+fmt(s.life-100),'已损失　'+fmt(p.maxHP-p.hp)]},
      {title:'物理攻击',value:fmt(s.power),lines:['初始攻击　100',(kit?'破军与行装　+':'破军碎片　+')+fmt(s.power-100-converted),'暴击转化　+'+fmt(converted),blade+' ×'+fmt(w.power)+'　普攻 ×'+fmt(BASIC_DAMAGE)]},
      {title:'攻击速度',value:fmt(s.speed)+'%',lines:['初始速度　100%',(kit?'流光与行装　+':'流光加成　+')+fmt(s.speed-100)+'%','超过 200% 后增益减半','最高 250%']},
      {title:'暴击率',value:fmt(s.crit)+'%',lines:['累计暴击率　'+fmt(points)+'%','溢出暴击率　'+fmt(s.overflow)+'%','转化物攻　+'+fmt(converted),'暴击伤害　×'+CRITICAL_DAMAGE]},
      {title:'防御力',value:fmt(s.armor),lines:[(kit?'玄武与行装　+':'玄武碎片　+')+fmt(s.armor),'伤害减免　'+fmt(100*s.armor/(100+s.armor))+'%','实际承伤　'+fmt(10000/(100+s.armor))+'%']}
    ]
  };
}
const rect=(x,y,w,h)=>({x:x-w/2,y:y-h/2,w,h});
export function inside(r,x,y){return x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h}

// Fit the character, both equipment columns and the complete attribute strip
// separately. Only the outer scenery may bleed beyond the screen.
export function profileLayout(w,h){
  const narrow=w/h<1.17,slots=[],cells=[];
  let s,top,deck,card,gutter,heading,nameY,nameScale;
  if(!narrow){
    s=min(h/941,w/1180);
    deck=h-141*s;top=(deck-800*s)*.5;
    card=144*s;gutter=min(w*.41,432*s+max(0,w-1672*s)*.062);
    heading=s*clamp((w/s-978)/694,.525,1.09);
    nameY=top+753*s;nameScale=s;
    const edges=[0,.266,.407,.566,.72,.863,1];
    const centers=[.155,.338,.486,.644,.79,.932];
    for(let i=0;i<6;i++)cells.push({x:w*edges[i],y:deck,w:w*(edges[i+1]-edges[i]),h:h-deck,cx:w*centers[i]});
  }else{
    const foot=min(h*.304,max(h*.223,w*.355));
    deck=h-foot;
    s=min(w/868,(deck-h*.052)/804);
    const free=max(0,deck-796*s);
    top=free*.73;
    card=min(w*.17,146*s);gutter=min(w*.39,max(w*.355,431*s));
    heading=min(w/622,max(.61*s,(top+133*s)/290));
    nameScale=min(w/559,max(s,foot/278));
    nameY=min(deck-nameScale*40,top+754*s+free*.119);
    for(let i=0;i<6;i++){
      const x=(i%3)*w/3,y=deck+(i<3?0:foot/2);
      cells.push({x,y,w:w/3,h:foot/2,cx:x+w/6});
    }
  }
  const span=clamp((gutter-card*.55-6*s)/(361*s),.54,1);
  for(let i=0;i<6;i++){
    const x=w/2+(i<3?-1:1)*gutter,y=top+(241+i%3*160)*s;
    slots.push(rect(x,y,card,card));
  }
  return {w,h,s,top,deck,slots,cells,heading,nameY,nameScale,narrow,span};
}
