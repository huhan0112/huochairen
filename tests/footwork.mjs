// Same deterministic inputs can be run against an unpacked older version.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const here=process.argv[2]?pathToFileURL(resolve(process.argv[2])+'/'):new URL('../',import.meta.url);
const {Game,NEUTRAL}=await import(new URL('src/game.js',here));
const {STEP,wrap,PI,RAD,frac,HERO_SCALE}=await import(new URL('src/math.js',here));
const dist=(a,b)=>Math.hypot(...a.map((x,j)=>x-b[j]));
function profile(name,motion,attack,weapon=0,speed=100,frames=660){
  const g=new Game({quiet:true,seed:'Jade'}),p=g.p;
  g.land.stream=()=>{};g.land.tree.clear();g.land.animals=[];g.land.props=[];
  g.run.stats.speed=speed;
  for(let i=0;i<90;i++)g.tick(STEP,{...NEUTRAL,...motion(0),sword:weapon});
  const initialX=p.x,initialY=p.y;
  const list=[],aps=[],steps=[],slips=[],cuts=[];
  const deltas={head:[],elbow:[],off:[],foot:[],hip:[],tip:[],twist:[],body:[]};
  let ankle=null,reverse=0,paused=0,buried=0;
  for(let i=0;i<frames;i++){
    const a=p.pose,b=p.action,x=p.x;
    g.tick(STEP,{...NEUTRAL,...motion(i),...attack(i)});
    const q=p.pose,c=q.c;
    const dyaw=(v,w)=>Math.abs(wrap(v-w))/RAD;
    if(p.action!==b&&p.action?.cut)cuts.push(p.action.cut.name);
    const d=dyaw(c.hip,c.feet);
    deltas.twist.push(d);deltas.body.push(dyaw(c.hip,c.chest));
    deltas.head.push(dist(q.head,a.head));deltas.elbow.push(dist(q.right[1],a.right[1]));
    deltas.off.push(dist(q.left[1],a.left[1]));deltas.hip.push(dyaw(c.hip,a.c.hip));
    deltas.foot.push(Math.max(dist(q.R[2],a.R[2]),dist(q.L[2],a.L[2])));
    deltas.tip.push(dist(q.blade.tip,a.blade.tip));
    if(q.blade.tip[2]<-2)buried++;
    if(p.x>x+.01)reverse++;
    if(Math.abs(p.x-x)<.01)paused++;
    if(frac(p.phase)<.32&&p.run>.94){
      const now=[p.x+q.R[2][0]*HERO_SCALE,p.y+q.R[2][1]*HERO_SCALE];
      if(ankle)slips.push(dist(now,ankle));
      ankle=now;
    }else ankle=null;
  }
  const stats=v=>{
    const a=v.slice().sort((a,b)=>a-b);
    return {mean:v.reduce((a,b)=>a+b,0)/(a.length||1),p95:a[Math.floor(a.length*.95)],max:a.at(-1)};
  };
  return {name,weapon,speed,frames,over120:deltas.twist.filter(d=>d>120).length,reverse,paused,buried,
    dx:p.x-initialX,dy:p.y-initialY,slip:stats(slips),cuts,
    ...Object.fromEntries(Object.entries(deltas).map(([k,v])=>[k,stats(v)]))};
}
const rows=[];
for(const weapon of [0,1,2])for(const speed of [100,166,250]){
  const hold=()=>({fire:true,aim:0});
  const run=(id,motion,attack=hold)=>rows.push(profile(id,motion,attack,weapon,speed));
  run('back',()=>({mx:-1}));run('side',()=>({my:1}));run('front',()=>({mx:1}));
  run('turn',()=>({mx:-1}),i=>({fire:true,aim:i%80<40?0:PI}));
  run('circle',i=>({mx:Math.cos(i*.02),my:Math.sin(i*.02)}),i=>({fire:true,aim:i*.02+PI/2}));
  run('tap',()=>({mx:-1}),i=>({aim:0,click:i%83===0}));
}
console.log(JSON.stringify(rows,(k,v)=>typeof v==='number'?+v.toFixed(3):v,2));
