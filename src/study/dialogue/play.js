import {canSee} from '../../jianghu/routes.js';
import {deed} from '../../jianghu/reputation.js';
import {receipt} from '../../jianghu/receipts.js';
import {story as script} from '../../jianghu/dialogue/road-story.js';
import {playback} from '../../jianghu/dialogue/playback.js';
export {waitTime} from '../../jianghu/dialogue/playback.js';
export const story={...script,end:{...script.end,choices:[['再看一遍','opening'],['回到抉择','decide']]}};
const site={kind:'road',zone:'field',x:0,y:0};
const ground={near:()=>[]};
export function watcher(seconds){
  // A small rehearsal set with an unobstructed sight line. Same angle cadence
  // and visibility rule as the road encounter in the overworld.
  const a=Math.floor(seconds/6)%2===0?Math.PI:0;
  return canSee({x:822,y:10+21*Math.sin(.55*seconds),a},{x:70,y:0},ground);
}
function result(code){
  if(!code||code==='leave')return ['萍水相逢','你沿着江岸继续赶路。'];
  const d=deed(site,code,0),r=receipt(code);
  return [r.name,`${r.herbs?'枫露草 ＋1　 ·　 ':''}芦花原乡评 ${d.after>0?'＋1':d.after<0?'－1':'不变'}`];
}
export function makePlay(){
  return playback({story,watch:watcher,result,select(id,enter,v){
    enter(id==='take'?(watcher(v.clock)?'exposed':'kept'):id);
  }});
}
