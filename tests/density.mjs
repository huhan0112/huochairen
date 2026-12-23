// Measure the experience in ordinary, repeatable runs, not a theoretical spawn rate.
// Optional inputs: previous source root, camera zoom, length in seconds.
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import alea from 'alea';
import {reader} from './footing.mjs';
const base=pathToFileURL(resolve(process.argv[2]||'.')+'/');
const {Game,NEUTRAL}=await import(new URL('src/game.js',base));
const {restore}=await import(new URL('src/archive.js',base));
const {STEP}=await import(new URL('src/math.js',base));
const zoom=+(process.argv[3]||.73/1.1),secs=+(process.argv[4]||205);
for(const level of [1,40,100]){
 Math.random=alea('Valley'+level);
 const g=level===1?new Game({seed:'Jade'}):restore(JSON.parse(readFileSync('examples/Inkbound-'+level+'.json','utf8')));
 g.cam.halfW=649*8/9/zoom;g.cam.halfH=649/2/.74/zoom;
 const start=g.stats.killed,reflex={},peak=[],near=[],onScreen=[],gaps=[];
 let free=0,zero=0,previous=g.stats.downs;
 for(let i=0;i<secs*120;i++){
  const t=i*STEP,dir=.27*t+Math.sin(t/9)*1.9;
  g.tick(STEP,{...NEUTRAL,...reader(g,t,dir,STEP,reflex)});
  if(g.run.choices)g.take(g.run.choices.reduce((j,s,k,a)=>s[1]>a[j][1]?k:j,0));
  if(g.stats.downs>previous)break;
  if(i%12)continue;
  const a=g.foes.filter(e=>!e.dead);
  const close=a.filter(e=>Math.hypot(g.p.x-e.x,g.p.y-e.y)<330);
  peak.push(a.length);near.push(close.length);
  onScreen.push(a.filter(e=>Math.abs(e.x-g.cam.x)<g.cam.halfW&&Math.abs(e.y-g.cam.y)<g.cam.halfH).length);
  if(!close.length){free++;zero++}
  else if(free){if(free>=20)gaps.push(free/10);free=0}
 }
 if(free>=20)gaps.push(free/10);
 const avg=a=>+(a.reduce((s,n)=>s+n,0)/a.length).toFixed(1);
 console.log(JSON.stringify({level,end:g.run.level,seconds:peak.length/10,mean:avg(peak),max:Math.max(...peak),near:avg(near),seen:avg(onScreen),quietSeconds:zero/10,gaps,kills:g.stats.killed-start,death:g.stats.downs-previous}));
}
