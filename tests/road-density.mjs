// Identical scripted traveller coordinates, camera, seed and enemy perception.
// No kills and no despawns forced. Count unique living enemies entering the
// camera and close quarters, not spawn requests or a cumulative frame count.
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {pathToFileURL} from 'node:url';
import alea from 'alea';
import {Game,NEUTRAL} from '../src/game.js';
const args=process.argv.slice(2).filter(s=>!s.startsWith('--'));
const before=args[0]?await import(pathToFileURL(resolve(args[0]))):null;
const seconds=Number(args[1]||45);
const current=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
const original=process.argv.find(s=>s.startsWith('--baseline='))?.slice(11)||'0.12.0';
const compare=!!before&&(original==='0.12.0'||process.argv.includes('--strict'));
if(!Number.isFinite(seconds)||seconds<=0)throw Error('Expected a positive duration');
if(process.argv.includes('--strict')&&!before)throw Error('Pass a baseline src/game.js to compare');
function walk(Game,level,seed,path){
  Math.random=alea('probe',seed,level,path);
  const g=new Game({seed,wide:process.argv.includes('--wide')});
  // Isolate encounters at a constant rank. Survey marks would otherwise
  // open an upgrade choice and pause this no-combat camera route.
  g.run.earn=()=>{};
  g.run.history=Array.from({length:level-1},()=>[1,0]);
  const p=g.p,seen=new Set(),near=new Set();
  let x=0,y=0,empty=0,gap=0,peak=0,count=0;
  const halfW=847,halfH=649;
  g.cam.halfW=halfW;g.cam.halfH=halfH;
  for(let i=0;i<seconds*120;i++){
    const t=i/120,a=path===0?.31:path===1?.21*t+.8*Math.sin(.6*t):Math.floor(t/8)*1.47;
    const mx=Math.cos(a),my=Math.sin(a);
    x+=mx*2;y+=my*2;
    Object.assign(p,{x,y,immune:2});
    g.cam.x=x;g.cam.y=y-55;
    g.tick(1/120,{...NEUTRAL,mx,my});
    if(i%6)continue;
    let n=0;
    for(const e of g.foes){
      if(e.dead||e.withdraw||e.state==='born')continue;
      if(Math.abs(e.x-g.cam.x)<halfW&&Math.abs(e.y-g.cam.y)<halfH){seen.add(e.id);n++}
      if(Math.hypot(e.x-x,e.y-y)<330)near.add(e.id);
    }
    gap=Math.max(gap,empty=n?0:empty+.05);peak=Math.max(peak,n);count+=n;
  }
  return [seen.size,near.size,count/(seconds*20),peak,gap];
}
console.log('level,version,travels,seen,within330,meanVisible,maxVisible,longestEmptySeconds');
for(const level of [1,10,30,60,100]){
 let baseline;
 for(const [name,cls] of [[original,before?.Game],[current,Game]]){
  if(!cls)continue;
  let rows=[];
  for(const seed of ['Jade','Moon','Willow'])for(let path=0;path<3;path++){
    const row=walk(cls,level,seed,path),prior=baseline?.[rows.length];
    if(compare&&prior&&!isDeepStrictEqual(row,prior)){
      console.error(JSON.stringify({level,seed,path,prior,current:row}));
      process.exitCode=1;
    }
    rows.push(row);
  }
  baseline=rows;
  const values=rows[0].map((_,i)=>i>=3?Math.max(...rows.map(a=>a[i])):rows.reduce((s,a)=>s+a[i],0)/(i===2?rows.length:1));
  console.log([level,name,rows.length,...values.map(n=>+n.toFixed(2))].join(','));
 }
}
