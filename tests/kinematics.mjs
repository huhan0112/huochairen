import {Game,NEUTRAL} from '../src/game.js';
import {hypot,STEP,cos,sin,PI,TAU,frac,proj,abs} from '../src/math.js';
function joints(pose){
  return {tip:pose.blade.tip,hand:pose.right[2],head:pose.head,knee:pose.R[1],elbow:pose.right[1],Lelbow:pose.left[1],left:pose.left[2],ankle:pose.R[2],neck:pose.neck};
}
const report={};
function run(name,cmd,n=720){
  const g=new Game({quiet:true,seed:'QA-motion'});
  g.land.separate=()=>{};g.land.stream=()=>{};g.land.tree.clear();g.land.animals=[];
  const p=g.p,all={};
  let last=joints(p.pose),lastName='idle',contact=0,slip=0,support=null,below=0,dupe=0;
  for(let i=0;i<n;i++){
    g.tick(STEP,{...NEUTRAL,...cmd(i)});
    const curr=joints(p.pose),act=p.action?.cut?.name||p.action?.kind||'idle';
    for(const [k,pt] of Object.entries(curr)){
      const prev=last[k],delta=hypot(...pt.map((x,l)=>x-prev[l]));
      if(!isFinite(delta))throw new Error('invalid '+k+' at '+i);
      if(!all[k]||delta>all[k].max){
        all[k]={max:delta,at:i,when:act,t:Math.round((p.action?.t||0)*1000),prev:lastName};
      }
    }
    if(p.pose.blade.tip[2]<-2)below++;
    if(frac(p.phase)<.32&&p.run>.95&&p.action===null){
      const now=[p.x+curr.ankle[0],p.y+curr.ankle[1]];
      if(support)slip=Math.max(slip,hypot(now[0]-support[0],now[1]-support[1]));
      support=now;contact++;
    }else support=null;
    last=curr;lastName=act;
  }
  report[name]={joints:Object.fromEntries(Object.entries(all).map(([k,a])=>[k,+a.max.toFixed(2)])),below,slip:+slip.toFixed(3),contact};
  if(process.argv.includes('--detail'))console.log(name,all);
}
run('sprint',()=>({mx:1}));
run('return',i=>({mx:i%84<42?1:-1}));
run('hold',()=>({aim:0,fire:true}));
run('180 turn',i=>({aim:i%60<30?0:PI,fire:true}));
run('running combo',i=>({aim:i*.031,mx:cos(i*.012),my:sin(i*.012),fire:true}));
run('dash roll',i=>({mx:1,aim:0,evade:i%156===0?'roll':i%156===74?'dash':null}));
run('cancel',i=>({mx:cos(i*.022),my:sin(i*.022),aim:i*.046,fire:true,evade:i%123===0?'roll':i%123===66?'dash':null}));
if(process.argv.includes('--json'))console.log(JSON.stringify(report,null,2));
else console.table(Object.fromEntries(Object.entries(report).map(([caseId,a])=>[caseId,{...a.joints,below:a.below,slip:a.slip,contact:a.contact}])));
