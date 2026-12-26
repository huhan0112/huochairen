import {changePose} from './rig.js';
import {HERB} from './seal/loot.js';

export const TRIAL_HERBS=2;

// A room borrows only the field's herb ledger and cooldown. Its health,
// interrupted gestures and boss allowance always belong to this attempt.
export function bindMedicine(g,field=null,boss=false){
  g.supply=field?.scroll?field:null;
  g.doseLimit=!!boss;g.doseUsed=false;g.virtualHerbs=TRIAL_HERBS;
  g.medicine=g.supply?.medicine||0;
}
const account=g=>g.supply||g;
// A slotless field still has a bag. Pickups, gifts to an injured traveller,
// bag use and the R key must all see the same temporary stock.
export const herbCount=g=>account(g).travel?.book?.herbs??g.virtualHerbs??TRIAL_HERBS;
export function doseProblem(g,bag=false){
  const p=g.p;
  if(p.down||g.ended||g.waves?.defeated||g.status&&g.status!=='fighting')return '此时无法服药';
  if(p.hp>=p.maxHP)return '生命已满';
  if(!herbCount(g))return '枫露草不足';
  if(g.doseLimit&&g.doseUsed)return '本场已经服药';
  if(g.medicine>0)return '药冷却 '+Math.ceil(g.medicine)+' 秒';
  if(p.wound>0||p.doseRest>0)return '受击中，暂缓取药';
  if(bag&&(p.action||g.time-g.lastCombat<5||g.arrows?.length||g.foes.some(e=>!e.dead&&!e.withdraw&&
    (e.move||e.state==='wind'||e.state==='rush'||Math.hypot(p.x-e.x,p.y-e.y)<510))))return '交战中，请回山野按 R 服药';
  return '';
}
export function tell(g,label){
  g.p.doseNote={label,until:g.time+1.05};
}
export function startDrink(g){
  const error=doseProblem(g);
  if(error){tell(g,error);return false}
  const p=g.p;
  changePose(p,.09);p.action={kind:'herb',dir:p.a,t:0,dur:.95,swallowed:false};
  p.queued=0;p.swap=null;return true;
}
export function cancelDrink(p,hurt=false){
  if(p.action?.kind!=='herb'||p.action.swallowed)return;
  changePose(p,.11);p.action=null;p.queued=0;
  if(hurt)p.doseRest=.6;
}
export function elapseMedicine(g,dt){
  if(g.medicine>0){
    g.medicine=Math.max(0,g.medicine-dt);
    if(g.medicine<1e-7)g.medicine=0;
    if(g.supply)g.supply.medicine=g.medicine;
  }
}
function consume(g,bag=false,after){
  const p=g.p,field=account(g),book=field.travel?.book;
  const before=p.hp,n=Math.min(HERB.heal,p.maxHP-before),stock=herbCount(g);
  const tag='herb/'+((field.scroll?.revision??0)+1);
  const apply=()=>{
    const error=doseProblem(g,bag);
    if(error){tell(g,error);return 0}
    const spent=book?.spentHerbs;
    if(book){book.herbs=stock-1;book.spentHerbs=(spent||0)+1}
    else g.virtualHerbs=stock-1;
    p.hp=before+n;g.medicine=field.medicine=18;
    if(g.doseLimit)g.doseUsed=true;
    let ok=false;
    try{ok=!field.scroll||field.saveScroll?.(tag)===true}catch{}
    if(!ok){
      book.herbs=stock;if(spent===undefined)delete book.spentHerbs;else book.spentHerbs=spent;
      p.hp=before;g.medicine=field.medicine=0;g.doseUsed=false;
      g.dosePending=true;
      const cancel=()=>{g.dosePending=false;cancelDrink(p)};
      if(field.saveScroll?.hold)field.saveScroll.hold('枫露草尚未扣除，生命与冷却未改变。',()=>{
        g.dosePending=false;apply();
      },cancel);
      else cancel();
      return 0;
    }
    if(!bag&&p.action?.kind==='herb')p.action.swallowed=true;
    p.healthAt=g.time;g.feedback.hero(g,'heal',n);g.sound('take',.91);
    tell(g,'枫露草 · 生命 +'+Math.round(n*10)/10);after?.(n);
    return n;
  };
  return apply();
}
export function bagDrink(g,after){return consume(g,true,after)}
// Called only after every damage source for this simulation step, including
// room-specific hazards. A wound on frame 84 wins the race with the swallow.
export function resolveDrink(g){
  const a=g.p.action;
  if(a?.kind!=='herb'||a.t<.70-1e-7||a.swallowed||g.dosePending)return;
  if(!consume(g)&&!g.dosePending)cancelDrink(g.p);
}
