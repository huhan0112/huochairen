import {canSee} from '../../jianghu/routes.js';
import {deed} from '../../jianghu/reputation.js';
import {receipt} from '../../jianghu/receipts.js';
import {suit,makePlayer} from './actor.js';
const m='行脚商人',h='少侠',n='旁白';
const line=(who,text,next,person='idle',gesture='listen',shot='pair')=>({who,text,next,person,gesture,shot});
const pick=(who,text,choices,person='idle',shot='pair')=>({...line(who,text,null,person,'listen',shot),choices});
export const story={
  opening:line('','','search','search','listen','wide'),
  search:line(m,'车轴断了，货也散了……\n怎么偏偏那只钱袋不见了？','call','search'),
  call:line(m,'少侠，劳驾！你来时，可瞧见一只钱袋？\n袋口缝着一根红线。','question'),
  question:pick(m,'我这双眼睛，找了三遍也没找着。',[
    ['看看车轮旁','point'],['钱袋很要紧？','child'],['就此别过','leave']]),
  child:line(m,'闺女头一回学针线，歪歪扭扭缝了半宿。\n临走还叮嘱我，天黑前得把它带回去。','promise','idle','listen','merchant'),
  promise:line(h,'那可不能让她白等。你看，车轮底下——','find','idle','point','player'),
  point:line(h,'别急。那车轮旁，好像压着一截红线。','find','idle','point','player'),
  find:line(n,'风把芦花吹开。旧车辙里，果然藏着一只钱袋。\n袋口的红线，一针长，一针短。','decide','search','nod','item'),
  decide:pick(n,'隔着一架破车，商人还在埋头找寻。',[
    ['归还失主','give'],['悄悄收起','risk'],['原样放下','leave']],'search','item'),
  give:line(h,'拿好。这几针，倒比铜钱好认。','receive','idle','give','hand'),
  receive:line(m,'是它！你瞧，这里还打了个死结。\n她说这样，铜钱就跑不掉了。','thanks','receive','nod','merchant'),
  thanks:line(m,'这包枫露草你带着。往后若再走这条路，\n记得来渡口喝碗热茶。','returned','thanks','nod'),
  returned:{...line(n,'商人把红线在腕上绕了两圈，这才重新背起货架。','out','thanks','farewell'),outcome:'returned'},
  risk:{...pick(n,'你握住钱袋，听见身后有脚步声。',[
    ['收手','decide'],['确认私取','take',true]],'search','risk'),warning:true},
  exposed:{...line('赶路人','哎，货郎！你找的那个钱袋，在那人手里！','out','folk','listen','witness'),outcome:'exposed'},
  kept:{...line(n,'你把钱袋收进怀里。风过芦丛，遮住了最后一点红。','out','search','nod'),outcome:'kept'},
  leave:line(h,'天色不早了。掌柜的，后会有期。','out','search','farewell'),
  out:line('','','end','idle','farewell','wide'),
  end:{...pick('','',[['再看一遍','opening'],['回到抉择','decide']],'idle','wide'),end:true}
};
const site={kind:'road',zone:'field',x:0,y:0};
const ground={near:()=>[]};
export function watcher(seconds){
  // A small rehearsal set with an unobstructed sight line. Same angle cadence
  // and visibility rule as the road encounter in the overworld.
  const a=Math.floor(seconds/6)%2===0?Math.PI:0;
  return canSee({x:822,y:10+21*Math.sin(.55*seconds),a},{x:70,y:0},ground);
}
export const waitTime=node=>.18+[...node.text].length*.063;
export function makePlay(config=suit(2)){
  const v={config,p:makePlayer(config),time:0,clock:0,age:0,seen:new Set(),log:[],finish:'',auto:false,
    fast:false,reduced:false,speed:1,panel:false,hover:-1,serial:0,watched:true,lock:0};
  function enter(key){
    if(key==='opening'){
      v.finish='';v.log=[];v.clock=0;
    }
    if(key==='decide')v.finish='';
    v.prev=v.node&&!v.node.end&&v.key!=='opening'&&v.key!=='out'&&key!=='opening'&&key!=='out'&&
      (v.node.shot!==story[key].shot||v.node.person!==story[key].person)?{key:v.key,node:v.node,age:v.age}:null;
    v.key=key;v.node=story[key];v.age=0;v.lit=0;v.hover=-1;
    v.serial++;v.watched=watcher(v.clock);
    v.lock=v.node.warning?.45:0;v.gate=0;v.filled=false;
    if(v.node.outcome)v.finish=v.node.outcome;
    if(key==='leave')v.finish='leave';
    v.status=key==='end'?result(v.finish):v.node.outcome?result(v.node.outcome):null;
    if(v.node.text)v.log.push([v.node.who,v.node.text]);
  }
  function result(code){
    if(!code||code==='leave')return ['萍水相逢','你沿着江岸继续赶路。'];
    const d=deed(site,code,0),r=receipt(code);
    return [r.name,`${r.herbs?'枫露草 ＋1　 ·　 ':''}芦花原乡评 ${d.after>0?'＋1':d.after<0?'－1':'不变'}`];
  }
  function update(dt){
    if(v.panel)return;
    v.time+=dt;v.age+=dt;v.clock+=dt;
    if(v.age>.25)v.prev=null;
    if(v.node.warning&&watcher(v.clock)!==v.watched){
      v.watched=watcher(v.clock);v.serial++;v.lock=.45;v.hover=-1;
    }
    v.lock=Math.max(0,v.lock-dt);
    if(v.key==='opening'||v.key==='out'){
      if(v.age>=(v.reduced?.24:v.key==='out'?1.27:1.62))enter(v.node.next);
      return;
    }
    v.lit=v.reduced||v.filled||v.speed>100?1:Math.max(0,Math.min(1,(v.age-.14)*v.speed/(waitTime(v.node)-.12)));
    if(v.node.choices)return;
    if(v.fast&&v.seen.has(v.key)&&v.age>.17){v.lit=1;advance()}
    else if(v.auto&&v.lit>=1){
      v.gate+=dt;
      if(v.gate>Math.max(1.48,v.node.text.length*.057))advance();
    }
  }
  function advance(){
    if(v.panel||v.node.choices)return;
    if(v.key==='opening'||v.key==='out'){enter(v.node.next);return}
    if(v.age<.12)return;
    if(v.lit<1){v.filled=true;v.lit=1;return}
    v.seen.add(v.key);enter(v.node.next);
  }
  function choose(index,serial=v.serial){
    const opt=v.node.choices?.[index];
    if(!opt||v.panel||v.age<.27||serial!==v.serial)return;
    if(opt[2]&&(v.lock>0||watcher(v.clock)!==v.watched))return;
    v.log.push([h,opt[0]]);
    const k=opt[1]==='take'?(watcher(v.clock)?'exposed':'kept'):opt[1];
    enter(k);
  }
  function equip(config){v.config=config;v.p=makePlayer(config)}
  enter('opening');
  return {v,enter,update,choose,advance,equip};
}
