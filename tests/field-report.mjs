// Offline only. Input order: blank, baseline field, candidate field.
// Keep a separate triple for each browser, window mode and diagnostic setting.
import {readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
const names=process.argv.slice(2);
if(names.length!==3)throw Error('Expected blank.json, baseline.json and candidate.json');
const runs=names.map(file=>JSON.parse(readFileSync(file,'utf8')));
const [blank,base,dev]=runs;
const round=n=>Math.round(n*100)/100;
if(blank.pilot!=='blank'||base.pilot!==dev.pilot||!['skills','basic'].includes(dev.pilot))
  throw Error('Use one blank and two matching combat pilots');
for(const r of runs){
  if(!r.complete||r.failure||!r.summary||r.errors.length||r.requests.length)
    throw Error('Incomplete run: '+r.name);
  for(const k of ['channel','browser','visible','trace','viewport','seconds']){
    if(JSON.stringify(r[k])!==JSON.stringify(blank[k]))throw Error('Mixed '+k);
  }
  for(const k of ['driver','dpr','screen','size']){
    if(JSON.stringify(r.device[k])!==JSON.stringify(blank.device[k]))throw Error('Mixed device '+k);
  }
}
if(base.seed!==dev.seed)throw Error('Combat runs used different seeds');
const table=r=>{
  const s=r.summary;
  const episodes=r.slow.filter(x=>x.lateFrame);
  const keys=new Set(episodes.flatMap(x=>x.related));
  const overlap=Object.fromEntries([...keys].map(k=>[k,episodes.filter(x=>x.related.includes(k)).length]));
  const rawGaps=episodes.slice(1).map((x,i)=>round(x.at-episodes[i].at));
  const gaps=rawGaps.filter(v=>v>=4750&&v<=5250).length;
  const focus=r.events.filter(e=>['blur','focus','hidden','visible'].includes(e.type));
  return {name:r.name,pilot:r.pilot,version:r.device.version,wallSeconds:s.wall,gameSeconds:s.game,
    firstFiveP95:s.early.p95,lastFiveP95:s.late.p95,changePct:s.changePct,maxFrame:s.frame.max,
    maxCallback:s.callback.max,slowFrames:s.slow,slowCallbacks:s.slowCallbacks,heapMB:s.heapMB,
    kills:s.kills,q:s.q,e:s.e,enemies:s.enemies,focus,losses:s.losses,rebuilds:s.rebuilds,
    intervalsNearFiveSeconds:gaps,intervals:rawGaps.length,unmatched:episodes.filter(x=>!x.related.length).length,
    overlappingEvents:overlap,slowPerMinute:round(60*s.slow/s.wall)};
};
const [control,before,after]=runs.map(table);
const flags=[];
if(!dev.visible)flags.push('headless');
if(!dev.trace)flags.push('no-event-trace');
if(dev.seconds<1800)flags.push('short-window');
if(dev.pilot!=='skills')flags.push('basic-only');
if(!base.device.version||!dev.device.version||base.device.version===dev.device.version)flags.push('verify-builds');
if(runs.some(r=>!r.device.focused||r.events.some(e=>['hidden','blur'].includes(e.type))))flags.push('focus-changed');
if(after.changePct==null||after.changePct>15)flags.push('late-P95-review');
if(after.slowFrames>control.slowFrames)flags.push('inspect-extra-gaps');
const comparison={channel:dev.channel,browser:dev.browser,visible:dev.visible,trace:dev.trace,seed:dev.seed,
  viewport:dev.viewport,control,before,after,
  extraPerMinute:round(after.slowPerMinute-control.slowPerMinute),flags,
  note:'事件同时出现不能证明因果关系。需另核对电源和刷新率、五档遇敌路线、正常新档及两处副本恢复。'};
const target=join(dirname(names[2]),'comparison-'+names[2].split(/[\\/]/).pop());
writeFileSync(target,JSON.stringify(comparison,null,2));
console.log(JSON.stringify(comparison,null,2));
