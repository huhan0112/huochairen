// Each of the 99 choices is stored as a compact pair. Recompute stats on load,
// so fractional bonuses cannot drift across repeated saves or be applied twice.
export const MAX_LEVEL=100;
// Fewer reinforcements and real exploration breaks. Existing archives keep
// their exact XP and thresholds. Only damage-confirmed kills give points.
export const XP=[2,7,29];
const encounterXP=[3,8,32],veteranXP=[3,9,36];
export function killXP(level,kind){
  return (level<10?XP:level<30?encounterXP:veteranXP)[kind];
}
export const RANKS=[
  {name:'普通',mult:1,hue:'#edf1dc'},
  {name:'稀有',mult:1.5,hue:'#88dcff'},
  {name:'史诗',mult:2,hue:'#dfacff'},
  {name:'传说',mult:3,hue:'#ffca63'}
];
export const GIFTS=[
  {id:'life',name:'赤血',label:'生命上限',base:15,hue:'#ff5e57'},
  {id:'power',name:'破军',label:'物理攻击',base:10,hue:'#ffa356'},
  {id:'speed',name:'流光',label:'攻击速度',base:6,hue:'#69deff'},
  {id:'crit',name:'天机',label:'暴击率',base:3,hue:'#ffda5b'},
  {id:'armor',name:'玄武',label:'防御力',base:6,hue:'#6de9b0'}
];
export function oldCost(l){
  if(l>=MAX_LEVEL)return 0;
  const x=l-30;
  const early=l-1;
  return x<0?Math.round(12+5*early+.30*early*early):Math.round(550+34*x+.77*x*x);
}
// Seconds per level, interpolated inside authored segments. Rank thresholds
// use a calibrated expected XP rate. No XP is granted for elapsed time.
const minutes=[[10,10],
  [15,18],[20,29],[25,43],[30,60],[35,85],[40,120],[50,210],[60,330],[70,480],[80,690],[90,960],[100,1320]];
const first=[20,30,40,50,84,88,92,96,100];
export function seconds(l){
  if(l<10)return first[l-1];
  const i=minutes.findIndex(([k])=>k>l);
  if(i<0)return 0;
  const [start,a]=minutes[i-1],[end,b]=minutes[i];
  const mean=60*(b-a)/(end-start);
  const slope=start===10?2:start===15||start===20||start===25?8:start===30?20:start===35?24:mean*.022;
  return mean+slope*(l-start+.5-(end-start)/2);
}
export function need(l){
  if(l>=100)return 0;
  const rate=l<10?[8.6,11.5,11.75,12,12.1,12.2,12.35,12.5,12.65][l-1]:
    l<20?14.15+.19*(l-10):l<30?16.85+.21*(l-20):l<40?20.5+.21*(l-30):22.8+.393*(l-40);
  return Math.round(rate*seconds(l));
}
export function tier(r){return r<.55?0:r<.80?1:r<.95?2:3}
export function offer(stats,random=Math.random){
  const pool=[0,1,2,3,4].filter(k=>k!==2||stats.speed<250);
  return Array.from({length:3},()=>[pool.splice(Math.floor(random()*pool.length),1)[0],tier(random())]);
}
const round=x=>Math.round(x*1e6)/1e6;
export function baseStats(){
  return {life:100,power:100,speed:100,crit:5,armor:0,overflow:0};
}
export function apply(stats,[k,r]){
  const a={...stats},gift=GIFTS[k],d=gift.base*RANKS[r].mult;
  if(k===3){
    const excess=Math.max(0,a.crit+d-100);
    a.crit=Math.min(100,a.crit+d);
    a.overflow+=excess;
    // A full overflow gift always beats the same-rarity attack by 15%.
    a.power=round(a.power+excess*11.5/3);
  }else if(k===2){
    const start=Math.min(d,Math.max(0,200-a.speed));
    a.speed=Math.min(250,a.speed+start+(d-start)*.5);
  }else a[gift.id]+=d;
  return a;
}
export const fmt=n=>String(Math.round(n*100)/100);
export function preview(stats,card){
  const next=apply(stats,card);
  const gift=GIFTS[card[0]],id=gift.id;
  const diff=next[id]-stats[id],extra=next.power-stats.power;
  const pct=id==='speed'||id==='crit'?'%':'';
  const value=gift.label+' +'+fmt(diff)+pct;
  if(id==='crit'&&extra>0){
    return diff? [value,'溢出转物攻 +'+fmt(extra)]:
      ['物理攻击 +'+fmt(extra),'满暴击转化 · 额外 15%'];
  }
  const suffix=id==='speed'&&next.speed>200?'  ·  递减':'';
  return [value,fmt(stats[id])+pct+' → '+fmt(next[id])+pct+suffix];
}
export class Journey {
  constructor({history=[],xp=0,choices=null}={}){
    this.history=history.map(c=>c.slice());
    this.stats=this.history.reduce(apply,baseStats());
    this.xp=xp;
    this.choices=choices;
  }
  get level(){return this.history.length+1+(this.choices?1:0)}
  earn(points){
    if(this.level<MAX_LEVEL)this.xp+=points;
  }
  advance(random=Math.random){
    if(this.choices||this.level===MAX_LEVEL||this.xp<need(this.level))return false;
    this.xp-=need(this.level);
    this.choices=offer(this.stats,random);
    if(this.level===MAX_LEVEL)this.xp=0;
    return true;
  }
  take(index){
    const gift=this.choices?.[index];
    if(!gift)return false;
    this.history.push(gift);
    this.stats=apply(this.stats,gift);
    this.choices=null;
    return true;
  }
  snapshot(){return {history:this.history.map(c=>c.slice()),xp:this.xp,choices:this.choices?.map(c=>c.slice())||null}}
}
// Level dominates pressure. Time alone cannot force an underleveled
// character into late-game difficulty, even when the world is very old.
export function pressure(age,level){
  const l=(level-1)/99;
  const q=.91*l+.09*Math.min(1,age/7200);
  const bands=[[19,44,.02],[22,51,.04],[26,59,.06],[30,71,.08],[34,87,.1],[39,101,.12],[44,117,.15]];
  const band=bands[level<10?0:level<20?1:level<30?2:level<40?3:level<60?4:level<80?5:6];
  return {hp:[1+1.1*q,1+4.25*q,1+11*q],damage:1+1.55*q,resolve:q,
    big:1/band[2],density:band[1]-83,floor:band[0],cap:band[1],tempo:1+.52*q};
}

