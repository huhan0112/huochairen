import {max,min,clamp,cos,sin,DEPTH,HEIGHT,HERO_SCALE,ease,frac} from './math.js';

// Numbers live in projected world space. The renderer only lays them out,
// so frame rate cannot change damage, combining or the impact choreography.
export const FLOATER={
  hit:   {size:20,duration:.48,rank:0,tint:'#fffbed',edge:'#203135'},
  heavy: {size:24,duration:.58,rank:1,tint:'#ffedab',edge:'#483226'},
  crit:  {size:32,duration:.72,rank:3,tint:'#ffd24e',edge:'#602313'},
  pain:  {size:29,duration:.65,rank:7,tint:'#ff6541',edge:'#450f11'},
  heal:  {size:23,duration:.55,rank:6,tint:'#9affbd',edge:'#143e33'}
};
export class Feedback{
  constructor(){
    this.visible=true;this.numbers=[];this.serial=0;this.focus=null;
    this.nextStrong=0;this.nextInk=0;this.beat=0;this.pulse=0;
    this.criticalHits=0;this.enhanced=0;this.portraits=0;
  }
  tick(g,dt){
    const p=g.p,health=p.hp/p.maxHP;
    for(let i=this.numbers.length-1;i>=0;i--){
      const n=this.numbers[i];
      if(g.time-n.at>=FLOATER[n.kind].duration)this.numbers.splice(i,1);
    }
    if(this.focus&&(g.time-this.focus.at>=this.focus.span||g.fx.reduced||p.down))this.focus=null;
    this.pulse=max(0,this.pulse-dt);
    if(health>.4||p.down){this.beat=0;this.pulse=0}
    else if((this.beat-=dt)<=0){
      this.beat=health<=.1?.57:health<=.2?.77:1.12;
      this.pulse=.45;
      g.sound(health<=.2?'heart':'breath',health<=.1?1.12:1);
    }
  }
  add(g,kind,target,value,x,y,direction=0,elite=false){
    if(!this.visible||value<=0)return;
    const at=g.time,hero=kind==='pain'||kind==='heal',list=this.numbers;
    // Fast repeat hits on one body share a number. Keep a critical accent
    // when a lighter cut joins it. A heal and a wound never cancel visually.
    let joined=list.find(b=>b.target===target&&at-b.at<.17&&at-b.born<.39&&(!hero||kind===b.kind));
    if(joined){
      joined.value+=value;joined.at=at;joined.count++;
      if(FLOATER[kind].rank>FLOATER[joined.kind].rank){
        joined.kind=kind;joined.rank=FLOATER[kind].rank+(elite?2:0);
      }
      return joined;
    }
    const rank=FLOATER[kind].rank+(elite?2:0),id=++this.serial;
    if(list.length>=24){
      let j=0;
      for(let i=1;i<list.length;i++)if(list[i].rank<list[j].rank||
        list[i].rank===list[j].rank&&list[i].at<list[j].at)j=i;
      if(rank<list[j].rank)return;
      list.splice(j,1);
    }
    const bias=hero?(kind==='heal'?1:-1):(Math.abs(cos(direction))>.17?Math.sign(cos(direction)):id%2?1:-1);
    const jitter=frac(id*.618034);
    const item={id,kind,target,value,x:x+bias*(hero?42:5+jitter*11),y:y-(hero?115*HERO_SCALE:22+jitter*14),
      rank,at,born:at,bias,count:1,drift:bias*(11+23*jitter),lift:32+21*frac(id*.33)};
    list.push(item);return item;
  }
  hero(g,kind,amount){
    this.add(g,kind,'player',amount,g.p.x,g.p.y*DEPTH);
  }
  // This path deliberately takes no kill flag. A focus is earned for a big
  // target, a forceful cut or the breadth of a stroke, even at full enemy HP.
  strike(g,e,pt,a,ac,damage,crit){
    const c=ac.cut,strong=c.turn||c.thrust||c.strong;
    ac.bodies=(ac.bodies||0)+1;
    const n=this.add(g,crit?'crit':strong?'heavy':'hit',e.id,damage*100,e.x,
      e.y*DEPTH-e.r*(e.elite?2.45:2)-10,a,e.elite);
    if(ac.bodies===3&&!g.fx.reduced){
      const [x,y,z]=pt;
      g.fx.ring(x,y,z,69,g.p.weapon.edge,.148,.45);
      g.fx.shakeAt(a,strong?4.3:2.67);
    }
    if(crit){
      this.criticalHits++;
      if(!g.fx.reduced&&(!ac.crits||e.elite)){
        const [x,y]=pt;
        g.fx.stain(x,y,Math.max(23,e.r*1.44),'#351f26',.61);
        g.fx.ring(...pt,e.elite?72:42,'#eeb75c',.125,.57);
      }
      ac.crits=(ac.crits||0)+1;
      if(!ac.best||e.elite&&!ac.best.elite){
        const [x,y,z]=pt;
        ac.best={x,y:y*DEPTH-z*HEIGHT,a,elite:e.elite,number:n,damage:Math.round(damage*100),target:e.id};
      }
      if(!ac.gold){ac.gold=true;g.sound('crit')}
      g.fx.flash(...pt,55+(e.elite?17:0),a+.51,'#ffc03d',.145);
      const sparks=g.fx.reduced?2:7;
      for(let i=0;i<sparks;i++){
        const angle=a+sin(e.phase+i*2.4)*1.55,s=220+36*i;
        g.fx.particle('shard',...pt,s*cos(angle),s*sin(angle),35+22*i,720,
          i%2?'#ffbd39':'#fff7b0',2.6+i*.17,.18+i*.019);
      }
    }
    const best=ac.best;
    if(!best||g.fx.reduced||ac.peak===2)return;
    const level=g.time>=this.nextInk&&((best.elite&&strong)||ac.crits>=3||ac.bodies>=6)?2:
      g.time>=this.nextStrong&&(strong||best.elite||ac.bodies>=3)?1:0;
    if(level<=(ac.peak||0))return;
    const big=level===2,span=big?.43:.245;
    if(big){this.nextInk=g.time+10;this.portraits++}
    else this.enhanced++;
    this.nextStrong=g.time+1.5;
    this.focus={...best,big,span,at:g.time,cut:c.turn?'turn':c.thrust?'pierce':'cut',
      slash:Math.atan2(sin(best.a)*DEPTH,cos(best.a))+(c.turn?-.42:c.thrust?-.08:.55)};
    g.sound(big?'ink':'ring');
    g.fx.shakeAt(a,big?6:3.8);
    const extra=(big?.035:.022)/Math.sqrt(ac.rate);
    g.p.freeze=min(.122,g.p.freeze+max(0,extra-(ac.extra||0)));ac.extra=extra;ac.peak=level;
  }
  focusView(g){
    const item=this.focus;
    if(!item||g.fx.reduced)return {zoom:1,dx:0,dy:0,u:1,strength:0};
    const u=clamp((g.time-item.at)/item.span);
    const strength=(.28+.72*ease(u,0,.122))*(1-ease(u,.22,1));
    const d=strength*(item.big?.06:.03);
    return {zoom:1+d,dx:(item.x-g.cam.x)*d,dy:(item.y-g.cam.y*DEPTH)*d,u,strength};
  }
}
export function compression(e,time,reduced=false){
  const t=(time-e.hitAt)/(e.elastic||.211);
  if(!(t>=0&&t<1))return 0;
  // Absorb the blade, spring through rest in the opposite direction,
  // then settle. The collider never changes.
  return (reduced?.48:1)*e.crush*1.16*(t<.15?.67+.33*ease(t,0,.15):
    t<.5?1-1.43*ease(t,.15,.5):t<.8?-.43+.55*ease(t,.5,.8):.12*ease(t,1,.8));
}
