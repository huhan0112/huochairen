// Scripted input for this standalone prototype. Never changes life, damage,
// positions, clocks or cooldowns. Run with node src/realms/simulate.mjs.
import alea from 'alea';
import {Duo,inLine,project} from './duo.js';
import {dist,toward} from '../math.js';
import {NEUTRAL} from '../game.js';
const {cos,sin,abs,PI,hypot}=Math;
function pilot(g,policy=1){
  const p=g.p,t=g.time,near=g.foes.filter(e=>!e.dead).sort((a,b)=>dist(p,a)-dist(p,b));
  if(!near.length)return NEUTRAL;
  const target=near[0],d=dist(p,target),angle=toward(p,target);
  let move=angle,go=d>(p.weapon.dual?53:79),guard=false,evade=null;
  let fire=d<(p.weapon.dual?98:142),skill=null;
  if(d<156&&p.cooldown.e<=0)skill='e';
  else if(d>118&&d<237&&p.cooldown.q<=0)skill='q';
  if(policy){
    for(const e of near){
      const m=e.plan;if(!m)continue;
      const left=m.hit-t;
      if(m.parry&&left<=.27&&left>0){
        if(left<=.098&&p.action?.kind!=='guard'&&p.guardCD<=0)guard=true;
        fire=false;skill=null;
      }
      if(m.kind==='rush'&&left<.28&&inLine(p,e,m.a,m.len,m.r+29)){
        move=m.a+(project(p,e,m.a)[1]>0?1:-1)*PI/2;go=true;fire=false;skill=null;
        if(left<.045&&!p.dashCD)evade='dash';
      }
      if(m.kind==='hammer'&&left<.34&&dist(p,m.q)<135){
        go=true;fire=false;skill=null;
        move=toward(p,e)+PI;
        if(hypot(p.x+cos(move)*155,p.y+sin(move)*155)>g.ring-28)move=toward(p,{x:0,y:0});
        if(left<.087&&!p.dashCD)evade='dash';
      }
    }
    for(const h of g.slots){
      const [ahead,side]=project(p,{x:0,y:0},h.a);
      if(ahead>32&&abs(side)<40&&t>h.at-.22){
        move=h.a+PI/2*(side>0?1:-1);go=true;fire=false;skill=null;
      }
    }
    for(const q of [...g.burn,...g.coals]){
      if(dist(p,q)<88&&(!q.coal||t>q.land+.26)){
        move=toward(p,q)+PI;go=true;evade='dash';fire=false;skill=null;
      }
    }
    for(const v of g.gales)if(!v.spent&&abs(v.x-p.x)<114&&abs(v.gap-p.y)>49){
      go=true;move=v.gap>p.y?PI/2:-PI/2;fire=false;skill=null;
      if(abs(v.x-p.x)<48&&!p.dashCD)evade='dash';
    }
    if((target.role==='guard'||target.role==='shield')&&target.open<t&&d<86&&!p.weapon.twoHanded&&cos(toward(target,p)-target.a)>-.28&&p.dashCD<=0){
      move=angle;go=true;evade='dash';
    }
  }
  return {...NEUTRAL,aim:angle,mx:go?cos(move):0,my:go?sin(move):0,fire,skill,evade,guard};
}
function run(i,sword,policy=1){
  const g=new Duo(+(i>2),i%3,{sword});let input;
  for(let j=0;j<120*150&&g.status==='fighting';j++){
    if(j%5===0)input=pilot(g,policy);
    g.step(input);
    if(!Number.isFinite(g.p.x+g.p.y))throw Error('Non-finite player position at '+g.time);
    if(input.evade||input.guard||input.skill)input={...input,evade:null,guard:false,skill:null};
  }
  return {book:g.rule.name,room:g.rule.rooms[g.room][0],sword:g.p.weapon.name,policy,
    status:g.status,seconds:+g.time.toFixed(2),hits:g.stats.hits,parries:g.stats.parries,hurt:g.stats.hurt};
}

const results=[];
const samples=Math.min(50,Math.max(1,Math.floor(Number(process.argv[2])||1)));
for(let sample=0;sample<samples;sample++)for(const policy of [1,0]){
  for(const i of (policy?[0,1,2,3,4,5]:[2,5])){
    for(const w of (policy?[0,1,2]:[0])){
      Math.random=alea('duo-'+i+'-'+w+(sample?'-'+sample:''));
      results.push({sample,...run(i,w,policy)});
    }
  }
}
if(samples===1)console.table(results);
else{
  const groups=Object.groupBy(results,r=>[r.room,r.sword,r.policy].join(' / '));
  console.table(Object.entries(groups).map(([name,rows])=>{
    const wins=rows.filter(r=>r.status==='won');
    return {name,wins:wins.length,samples,unfinished:rows.filter(r=>r.status==='fighting').length,
      meanSeconds:wins.length?+(wins.reduce((sum,r)=>sum+r.seconds,0)/wins.length).toFixed(2):null};
  }));
}
