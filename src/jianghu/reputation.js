import {bearing,compassAngle} from '../passage.js';
import {dist} from '../math.js';
import {REGIONS,regionName} from './routes.js';

const outcomes=new Map([
  ['returned',[1,'归还遗囊']],['exposed',[-1,'私取遗囊，有人看见']],
  ['kept',[0,'私取遗囊，无人看见']],['aid',[1,'赠草救人']],
  ['bind',[0,'削鞘裹伤']],['home',[1,'指点归途']],
  ['return_aid',[1,'回芦花原赠药']],['return_knot',[0,'回芦花原系线']]
]);
export const isDeed=code=>outcomes.has(code);
export const attitude=n=>n<0?'戒备':n>0?'信任':'寻常';
export function deed(s,code,before=0){
  const delta=outcomes.get(code)[0];
  return {zone:s.zone,x:s.x,y:s.y,before,after:Math.max(-2,Math.min(2,before+delta))};
}
export function describeDeed(d,code){
  const {zone,before,after}=d;
  return regionName(zone)+' · '+attitude(before)+(before===after?'（不变）':' → '+attitude(after))+'。'+outcomes.get(code)[1]+'。';
}
const category=s=>s.kind==='guard'?'据点':s.kind==='wild'?'野箱':REGIONS.includes(s.kind)?'旧迹':null;
export const merchant=s=>s.kind==='road'||s.kind==='trade';
export const clueOK=([zone,word,kind])=>REGIONS.includes(zone)&&compassAngle(word)!==null&&['据点','野箱','旧迹'].includes(kind);
export const clueText=c=>c.word+'方有一处'+c.kind+'，值得一看。';
export function directions(j,g,s){
  const score=j.standing.get(s.zone)||0;
  if(score<0)return {body:'近路我就不带了，沿大路走吧。'};
  if(!score)return {body:'沿着山脚走，能碰见行人。'};
  // No pin, distance, coordinates, hidden hosts or fog mutation. The note
  // remembers what the merchant actually said, relative to that encounter.
  const site=j.localRoutes.filter(t=>t.zone===s.zone&&category(t)&&!j.done(t)&&dist(g.p,t)>150)
    .sort((a,b)=>dist(g.p,a)-dist(g.p,b))[0];
  if(!site)return {body:'你替人解过围。附近的岔路，我也没有新消息了。'};
  const clue={word:bearing(g.p,site),kind:category(site)};
  return {body:'你替人解过围。'+clueText(clue),clue};
}
