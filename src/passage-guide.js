import {GOODS,OPEN,CYCLE,fmtTime,distance,landmarkKey} from './passage.js';
import {need} from './growth.js';

export const roomName=i=>'第'+['一','二','三'][i]+'关 · '+GOODS[i].phase;

// This is a read-only view of existing receipts. In particular it cannot
// start a tide, reveal a bank, remember a pin, pay a room or grant XP.
export function materialGuide(g,selected){
  const p=g.passage,run=g.run,counts=p.materials(),level=run.level;
  const rows=GOODS.map((m,i)=>({
    ...m,room:roomName(i),count:counts[i],
    state:p.done?'used':i<p.stage?'taken':i===p.stage?'next':'later'
  }));
  const next=rows[p.stage];
  const known=selected?.kind==='bell'&&p.known.has(landmarkKey(selected))?
    p.known.get(landmarkKey(selected)):null;
  const local=p.known.get(landmarkKey(p.gate));
  // An already reachable gate takes precedence over a faraway pin.
  const atBank=local&&distance(g.p,local)<=150;
  const target=atBank?local:known||local;
  const ready=p.ready(run),exp=need(10),remaining=Math.max(0,exp-run.xp);
  const rank=level<10?'当前 '+level+' 级 · 十级开启':remaining?'经验 '+run.xp+' / '+exp:'十级圆满';
  const guide={rows,next,rank,ready,canEnter:false,action:'map',button:'查看山河图',target};
  if(p.done)return {...guide,rank:'已开脉',title:'三物已用',detail:'经脉已通，三关已结算。',time:'本次开脉已完成，无需再入渡。'};
  const title=next?next.room+'　缺 '+next.name+' × '+(next.n-next.count):'三物齐备';
  if(!next){
    const detail=ready?'鸣钟升至十一级，超出所需的 '+(run.xp-exp)+' 点经验将保留。':
      level<10?'材料已保留，重新升至十级并积满经验即可开脉。':'回山野再得 '+remaining+' 点经验，即可鸣钟开脉。';
    return {...guide,title,detail,time:'无需再入渡，已领取的材料不会重复结算。',
      ...(ready?{action:'ascend',button:'鸣钟开脉　→'}:{action:'field',button:'返回山野　→'})};
  }
  if(level<10)return {...guide,title,detail:'未到十级，暂不能入渡。五级可先去丹枫谷收集行装。',
    time:p.tide<0?'达到十级并发现渡口后，首次开放五分钟。':'已发现渡口，重回十级后可在退潮时入渡。'};
  if(!target){
    const direction=p.direction(g.p,p.signs.bell);
    return {...guide,title,detail:'沉钟渡在'+direction+'。循钟声走近江岸，找到铜钟后按 F。',
      time:'尚未发现渡口，首次发现即开放五分钟。',action:'listenBell',button:'循声寻渡　→'};
  }
  const canEnter=!!atBank&&p.canEnter(g);
  const time=p.tide<0?'进入山野后开启潮汐。':p.open?
    '本轮还剩 '+fmtTime(p.remaining)+'　·　下次开渡还需 '+fmtTime(CYCLE-p.tide):
    '封渡中　·　'+fmtTime(p.remaining)+' 后开渡，开放 '+OPEN/60+' 分钟';
  const detail=canEnter?'已到钟旁，现在可入渡。进场后涨潮仍可继续或重试。':
    atBank?'已到钟旁，涨潮期间暂不能入渡。回山野或渡口等待退潮。':
    '渡口在'+p.direction(g.p,target)+'，距此 '+Math.ceil(distance(g.p,target)/10)+' 步。抵达钟旁后按 F 入渡。';
  return {...guide,title,detail,time,canEnter,action:canEnter?'enter':atBank?'gate':'findBell',
    button:canEnter?'进入第'+(p.stage+1)+'关　→':atBank?'查看渡口　→':'追踪渡口　→'};
}
