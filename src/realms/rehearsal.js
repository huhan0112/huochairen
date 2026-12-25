import {Duo,point} from './duo.js';
import {STEP} from '../math.js';
import {motion,previewBeat} from './motion-library.js';
import {mountFighter,animateFighter} from './enemy-rig.js';
import {startPhrase,cast,gather} from './yan/encounter.js';
import {defaultRate,contacts,duration} from './yan/score.js';
export const stages={wind:2,forge:5,bow:0,guard:0,saber:1,pike:1,coal:3,hook:4,shield:4};
// Isolated rehearsal. Use the real plan, fixed step, locks, release and
// rig. The dummy has no Journey or loot callbacks outside this instance.
export const start=.4;
export const facings=[.09,Math.PI-.09,1.18,-1.18];
export function rehearsal(role,clip,dir=0,reduced=false){
  const room=stages[role],g=new Duo(+(room>=3),room%3,{reduced});
  const e=g.foes.find(e=>e.role===role);
  g.foes=[e];const a=facings[dir];
  const special=role==='wind'&&{phrase:['phrase',gather+contacts[0]/defaultRate-.39,.39],stagger:['stagger',0,.14],
    fallen:['fallen',0,.68],salute:['salute',0,.42]}[clip];
  const [kind,track,lock,n]=special||previewBeat(role,clip);
  const contact=start+track+lock;
  const rush=kind==='rush',range=rush?118:kind==='hammer'?116:role==='bow'?195:125;
  const step=rush?110:kind==='hammer'?56:clip==='fleche'||clip==='vault'?79:38;
  const from=point({x:0,y:0},a+Math.PI,step*.62);
  Object.assign(e,from,{a,next:99});mountFighter(e);
  Object.assign(g.p,point(e,a,range));
  g.harm=()=>false;
  function advance(){
    g.time+=STEP;
    if(g.time+1e-7>=start&&e.seq===0){
      e.seq=1;
      if(kind==='phrase')startPhrase(g,e);
      else if(kind==='salute'){g.flag=true;g.phase=1;e.salute=g.time}
      else if(kind==='stagger')g.interrupt(e,1.42);
      else if(kind==='fallen'){e.dead=true;g.phase=2;g.fallen(e)}
      else if(kind==='cast'){g.phase=2;cast(g,e)}
      else g.plan(e,kind,motion[clip].label,track,lock,rush?step:clip==='return'?309:range,kind==='hammer'?108:22,1,3,
        {clip,n,parry:role==='wind'&&!rush,sweep:clip==='wheel'?true:clip==='return'?false:undefined,finisher:role==='wind'&&(clip==='wheel'||clip==='return')});
    }
    if(e.plan||e.casting||e.phrase)g.enemy(e);
    animateFighter(e,g.time);
  }
  const end={phrase:start+gather+duration/defaultRate+.18,stagger:start+1.65,fallen:start+1.36,
    salute:start+1.13,gust:start+1.86};
  const marks=kind==='phrase'?contacts.map(v=>start+gather+v/defaultRate):kind==='cast'?[contact,contact+.57]:[contact];
  return {g,e,advance,contact,marks,lock:start+track,duration:end[clip]??(contact+motion[clip].after+(rush?.59:.4))};
}
