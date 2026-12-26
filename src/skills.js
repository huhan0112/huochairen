import {ease,cos,sin,hypot} from './math.js';

// Each skill has its own unwrapped body, wrist and blade tracks. The form id
// selects the elbow and free-hand profile shared with the standard sword rig.
// Seconds here are real attack durations at base haste, already including heft.
export const SKILLS={
  flow:{
    q:{id:'thrust',slot:'q',name:'掠江',hint:'向前突刺，贯穿一线',cool:4,dur:.52,active:[.245,.66],chain:.84,
      thrust:true,strong:true,advance:177,damage:3.55,kick:344,hitstop:.036,wind:46,tone:1.16,keys:[
        [0,  10, 14,  2, 4,  45,18,-16,  34, 14,  4,  0],
        [.12,25, 41, -8,12, 104,16,  1,  24,  9, 20, -6],
        [.22,24, 19,  3,19,  93,15, -5,  -3, -2, 30,-10],
        [.32,-6,-24, 16,16,  16,28, -4,   1, -5,-16,  4],
        [.46,-43,-68,29,14,  -1,38, -5,   0, -3,-34, 18],
        [.62,-46,-72,25,17,  -3,38, -8,   0, -5,-32, 16],
        [.75,-31,-41,17,12,  -9,25,-11,  -7,  5,-14,  8],
        [.89,-13, -8, 6, 5,  47,21,-16,  63, 27,  3,  1],
        [1,   -6,-21, 5, 4,  36,20,-18,  35, 16, -7,  0]
      ]},
    e:{id:'wheel',slot:'e',name:'回雪',hint:'拧身横扫，剑风击退四周',cool:7,dur:.72,active:[.18,.81],chain:.91,
      turn:true,strong:true,advance:16,damage:3.15,kick:605,wind:91,hitstop:.044,tone:.98,keys:[
        [0,  11,  23,  6, 4,  43,20,-14,  69, 21, 10,  0],
        [.12,50,  72, -3,13, 103,21, 11, 149, 42, 26, -7],
        [.2, 37,  54,  6,17,  96,28, -4, 151,  2, 12, -3],
        [.33,-28,-47, 17,11,  12,37, -6,  32, -4,-27,  9],
        [.47,-150,-163,11,4,-128,35, -2,-107,  2,-22,  3],
        [.61,-261,-278, 9,4,-230,37, -2,-214,  1,-23,  2],
        [.75,-372,-390,17,9,-338,37, -7,-337, -6,-31, 10],
        [.84,-401,-428,20,14,-412,30,-11,-447,-13,-28,13],
        [.93,-387,-415,12, 8,-399,23, -8,-431,  6,-17,  6],
        [1,-370,-385, 6, 4,-354,21,-19,-350,  9, -5,  1]
      ]}
  },
  weight:{
    q:{id:'fall',slot:'q',name:'断岭',hint:'踏步斜劈，一击破盾',cool:5,dur:.78,active:[.27,.705],chain:.88,
      strong:true,drop:true,breach:true,advance:102,damage:3.75,kick:554,hitstop:.064,wind:37,tone:.91,keys:[
        [0,    7, 17,  4, 5, 36,18, -9,  64, 23,  6,  0],
        [.12, 20, 48, -5,10, 54,15, 16,  96, 54, 18, -5],
        [.25, 32, 56, -8, 3, 66,16, 31, 108, 87, 26, -9],
        [.33, 24, 31,  1, 2, 42,23, 30,  78, 72, 16, -4],
        [.46, -9,-30, 21,10, 11,34,  7,  15, 22,-13, 10],
        [.54,-24,-50, 28,19, -6,37,-15,  -7,-19,-19, 17],
        [.64,-36,-66, 22,20,-34,32,-19, -54,-16,-22, 15],
        [.73,-39,-68, 19,17,-46,26,-15, -84,-19,-21, 11],
        [.86,-21,-42, 13, 8,-28,21, -7, -64, -6,-13,  5],
        [1,   -9,-18,  6, 5, 14,21,-15,  19,  2, -8,  0]
      ]},
    e:{id:'break',slot:'e',name:'撼地',hint:'举剑砸地，震波向外扩散',cool:8,dur:.97,active:[.37,.7],chain:.93,
      strong:true,drop:true,brace:true,shock:232,advance:22,damage:3.2,kick:642,hitstop:.071,tone:.76,keys:[
        [0,    6,  7,  7, 7, 28,20,-14,  48,  6,  7,  0,1],
        [.12, 20, 24,  4,14, 12,18,  4,  23, 48, 19, -7,1],
        [.23, 14, 17, -8, 4, -6,14, 31,  11, 98, 21,-10,1],
        [.35, 11,  4,-11, 0,-18,12, 36,   2,118, 23, -7,1],
        [.43,  5, -4,  0, 3,-12,18, 32,   3, 97, 20, -1,1],
        [.51,-11,-22, 20,12, -4,32,  8,   0, 33, 19, 10,1],
        [.58,-22,-39, 27,23, -6,35,-18,  -3,-27, 14, 16,1],
        [.69,-22,-39, 23,24, -6,34,-18,  -3,-25, 14, 16,1],
        [.79,-17,-36, 21,20, -6,28,-16,  -4,-21, 18, 11,1],
        [.91, -9,-21, 13,10, 12,25,-10,  13,  5, 11,  3,1],
        [1,   -4,-12,  6, 5, 17,22,-17,  25, -4,  0,  0,1]
      ]}
  },
  speed:{
    q:{id:'cross',slot:'q',name:'剪影',hint:'突进两次，双刀交叉斩击',cool:4,dur:.55,active:[.135,.808],chain:.9,
      twin:[.392,.51],advance:132,damage:2.16,kick:149,hitstop:.019,wind:35,tone:1.19,keys:[
        [0,   -9,-19,  9, 5,-19,19, -8, -31, 12, -8,  0],
        [.11,-33,-73,  5,15,-55,24,  8,-116, 26,-24, -5],
        [.21,-21,-46, 19,12,-34,31,  3, -57,  9,-17,  6],
        [.275, 5,  9, 23,14,  6,36, -6,   4, -5,-19, 14],
        [.37, 24, 42, 11,18, 48,32,-14,  84,-16, 12,  8],
        [.46, 32, 64,  4,10, 78,22, -7, 131,  1, 22, -4],
        [.52, 28, 53,  1, 6, 71,24, 13, 119, 31, 19, -3],
        [.65,-16,-28, 22,12, -6,38, -3,   0,  2,-21, 13],
        [.79,-42,-72, 24,16,-58,31,-16,-106,-18,-26, 14],
        [.9, -26,-54, 12,10,-43,22,-10, -78,  5,-20,  5],
        [1,   -8,-24,  6, 4,-22,20,-16, -29,  9,-12,  0]
      ]},
    e:{id:'cross',slot:'e',name:'双月',hint:'左右接力，两周回旋斩',cool:7,dur:.96,active:[.108,.86],chain:.936,
      turn:true,twin:[.407,.516],advance:8,damage:1.94,kick:188,wind:62,hitstop:.021,tone:1.04,keys:[
        [0,    8,  19, 8, 6,  31,19,-12,  55, 17, 11,  0],
        [.097,33, 51, 6,16,  74,22,  1, 106,  9, 18, -4],
        [.19,-51,-67,12,12,  -6,34, -5,  15, -5,-24,  7],
        [.26,-156,-170,9, 6,-132,36, -3,-105,  4,-26,  3],
        [.34,-259,-282,8, 5,-233,35, -3,-216,  2,-21,  2],
        [.41,-347,-366,15,14,-318,31,-9,-302, -6,-19,  8],
        [.46,-366,-381,11,14,-333,23,-14,-323,-17,-10, 5],
        [.51,-378,-395,10,12,-322,23, -6,-287,  7,  4,  0],
        [.62,-454,-469,16, 7,-414,37,  0,-383,  1,-26,  4],
        [.7,-552,-561, 9, 4,-517,36, -4,-501, -4,-28,  1],
        [.795,-671,-690,15, 7,-651,36,-6,-621, -7,-28, 6],
        [.86,-739,-765,18,16,-732,32,-9,-745,-11,-18,10],
        [.93,-747,-779,13,12,-762,24,-13,-807,-18,-13, 6],
        [1,-728,-740, 7, 5,-729,21,-17,-733,  1, -6,  0]
      ]}
  }
};
export const skillFor=(w,slot)=>SKILLS[w.art]?.[slot];
const arts={flow:'弹反或极闪蓄剑意，下一剑增加破势。',weight:'按住空格蓄势，剑锷一响松开破盾。',speed:'绕背续连锋，满六锋背击或出招破势。'};
export const skillHelp=w=>arts[w.art]+'<br>'+['q','e'].map(k=>{
  const s=skillFor(w,k);
  return k.toUpperCase()+' '+s.name+'　'+s.hint+'（'+s.cool+' 秒）';
}).join('<br>');
// Input receipts live only on the fighter. Neither a directional request nor
// a rejected key press should survive a save, a menu, or a new encounter.
export const EARLY_CAST=.12;
// Keep just one edge per key between two simulation ticks. Only the last
// eligible request wins, even if the other key was pressed during cooldown.
export function collectSkill(previous,slot){
  const last=Array.isArray(previous)?previous[1]:previous;
  return !last?slot:last===slot?previous:[last,slot];
}
export function cancelSkill(p,now,kind='cancelled'){
  if(!p.pendingSkill)return;
  p.skillNotice[p.pendingSkill.slot]={kind,until:now+.32};
  p.pendingSkill=null;
}
export function requestSkill(p,slot,dir,now){
  if(Array.isArray(slot)){
    for(const key of slot)requestSkill(p,key,dir,now);
    return;
  }
  if(slot!=='q'&&slot!=='e')return;
  if(p.cooldown[slot]>EARLY_CAST){
    p.skillNotice[slot]={kind:'blocked',until:now+.36};
    return; // A failed E must leave an already accepted Q alone.
  }
  const old=p.action;
  const recover=old?.cut&&!old.cut.slot?
    ((old.cut.active[1]+.025)*old.dur-old.t)/old.rate+.145:0;
  if(p.pendingSkill?.slot!==slot)cancelSkill(p,now);
  p.skillNotice[slot]=null;
  p.pendingSkill={slot,dir,until:now+Math.max(.42,recover)};
}
export function expireSkill(p,now){
  const want=p.pendingSkill;
  if(want&&now>want.until)cancelSkill(p,now,'expired');
}
export function skillState(p,key,now){
  if(p.pendingSkill?.slot===key)return 'queued';
  const n=p.skillNotice?.[key];
  if(n&&n.until>now&&(n.kind!=='blocked'||p.cooldown[key]>0))return n.kind;
  if(p.action?.cut?.slot===key)return 'casting';
  return p.cooldown[key]>0?'cooling':'ready';
}
// Read the active pass selected by the actual collision sampler. Practice
// slow motion and the field HUD cannot drift apart at high attack speed.
export function skillPhase(ac){
  if(!ac?.cut?.slot)return '';
  const u=ac.t/ac.dur,[start,end]=ac.window;
  if(ac.shock&&!ac.finishedShock)return '震波';
  if(ac.land&&ac.cut.shock&&!ac.shock)return '落剑';
  if(u<start)return ac.pass?'换手':'起势';
  if(u>end)return ac.cut.twin&&!ac.pass?'换手':'收招';
  return ac.cut.twin?(ac.pass?'第二击':'第一击'):'出招中';
}
// Cancel input on a modal or lost focus. Leave the active swing,
// equipment changes and both cooldowns exactly where they were.
export function clearCombatInput(p){
  p.pendingSkill=p.evade=null;
  if(p.action?.kind==='charge'){
    p.action=null;p.chargeRest=.35;p.transition=0;p.from=p.pose?.c;p.unwrap={};p.blendTime=.12;
  }
  p.chargeHeld=p.drinkHeld=false;p.swap=p.wearSwap??null;
  if(p.skillNotice)p.skillNotice.q=p.skillNotice.e=null;
  p.guardBuffer=p.dodgeBuffer=p.queued=0;
}
export const skillKey=code=>code==='KeyQ'?'q':code==='KeyE'?'e':null;
export function advanceSkill(cut,u){
  if(cut.slot==='e')return ease(u,.17,.59);
  if(cut.twin)return .47*ease(u,.115,.30)+.53*ease(u,.495,.7);
  return cut.thrust?ease(u,.19,.52):ease(u,.245,.53);
}
// The heavy shock shares the blade's hit ledger. It never damages a foe
// twice, opens a second loot roll, or reaches outside its visible front.
export function spreadShock(g,ac,t){
  if(t<.575||ac.finishedShock)return;
  if(!ac.shock){
    const {x,y}=g.p;
    ac.shock={x:x+cos(ac.dir)*34,y:y+sin(ac.dir)*34,r:0};
    g.fx.shakeAt(ac.dir,4.7);
  }
  const s=ac.shock;
  s.r=ac.cut.shock*ease(t,.575,.844);
  for(const e of g.foes){
    if(e.dead||ac.hit.has(e)||hypot(e.x-s.x,e.y-s.y)>s.r+e.r)continue;
    ac.hit.add(e);
    const a=Math.atan2(e.y-s.y,e.x-s.x);
    g.hit(e,a,[e.x-cos(a)*e.r*.53,e.y-sin(a)*e.r*.53,9],ac);
  }
  if(t>=.844)ac.finishedShock=true;
}
