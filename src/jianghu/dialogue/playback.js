import {InkLine} from '../../ink-line.js';
export const waitTime=node=>.18+[...node.text].length*.063;
// A scene owns its lines and decisions. Playback never writes a save or chooses a reply.
export function playback({story,watch,result,select,place='芦花原',seen=new Set(),initial='opening'}){
  const v={time:0,clock:0,age:0,place,seen,log:[],finish:'',auto:false,
    fast:false,reduced:false,speed:1,panel:false,hover:-1,serial:0,watched:true,lock:0};
  function enter(key){
    if(key==='opening'){
      v.finish='';v.log=[];v.clock=0;
    }
    if(key==='decide')v.finish='';
    v.prev=v.node&&!v.node.end&&v.key!=='opening'&&v.key!=='out'&&key!=='opening'&&key!=='out'&&
      (v.node.shot!==story[key].shot||v.node.person!==story[key].person)?{key:v.key,node:v.node,age:v.age}:null;
    v.key=key;v.node=story[key];v.age=0;v.lit=0;v.hover=-1;
    v.serial++;v.watched=watch(v.clock);
    v.lock=v.node.warning?.45:0;v.gate=0;v.filled=false;
    if(v.node.outcome)v.finish=v.node.outcome;
    if(key==='leave')v.finish='leave';
    v.status=key==='end'?result(v.finish):v.node.outcome?result(v.node.outcome):null;
    v.line=new InkLine(v.node.text||'',.049);
    v.receipt=new InkLine(v.status?.join('\n')||'',.036);
    if(v.reduced||v.speed>100){v.line.finish();v.receipt.finish();v.lit=1}
    if(v.node.text)v.log.push([v.node.who,v.node.text]);
  }
  function refresh(){
    if(!v.node.warning&&!v.node.sight)return;
    const watched=watch(v.clock);
    if(watched===v.watched)return;
    v.watched=watched;
    if(v.node.warning){v.serial++;v.lock=.45;v.hover=-1}
  }
  function update(dt){
    if(v.panel)return;
    v.time+=dt;v.age+=dt;v.clock+=dt;
    if(v.age>.25)v.prev=null;
    v.lock=Math.max(0,v.lock-dt);
    refresh();
    if(v.key==='opening'||v.key==='out'){
      if(v.age>=(v.reduced?.24:v.key==='out'?1.27:1.62))enter(v.node.next);
      return;
    }
    const instant=v.reduced||v.speed>100;
    v.line.tick(dt*v.speed,instant);
    v.receipt.tick(dt*v.speed,instant);
    v.lit=v.line.ratio;
    if(v.node.choices)return;
    if(v.fast&&v.seen.has(v.node.text)&&v.age>.17){v.lit=1;advance()}
    else if(v.auto&&v.lit>=1){
      v.gate+=dt;
      if(v.gate>Math.max(1.48,v.node.text.length*.057))advance();
    }
  }
  function advance(){
    if(v.panel)return;
    if(v.node.choices){v.line.finish();v.receipt.finish();v.lit=1;return}
    if(v.key==='opening'||v.key==='out'){enter(v.node.next);return}
    if(v.age<.12)return;
    if(!v.line.done||!v.receipt.done){v.line.finish();v.receipt.finish();v.filled=true;v.lit=1;return}
    v.seen.add(v.node.text);enter(v.node.next);
  }
  function choose(index,serial=v.serial){
    const opt=v.node.choices?.[index];
    if(!opt||opt[3]||v.panel||v.age<.27||serial!==v.serial)return;
    refresh();
    if(serial!==v.serial||opt[2]&&v.lock>0)return;
    // A failed write can defer this continuation until retry. Consume it once.
    select(opt[1],next=>{
      if(serial!==v.serial)return;
      if(!next){refresh();return}
      v.log.push(['少侠',opt[0]]);enter(next);
    },v);
  }
  enter(initial);
  return {v,enter,update,choose,advance,refresh};
}
