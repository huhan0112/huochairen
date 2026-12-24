import {clamp,cos,sin,ease,TAU,abs,hypot,min,max} from './math.js';
import alea from 'alea';
export const ZONES={
  field:{name:'芦花原',color:[232,203,124],density:1,fox:.2,elite:1,trees:['gold','pine'],leaves:['plume','grass','plume','lily']},
  hills:{name:'千叠岭',color:[85,132,157],density:.74,fox:.13,elite:1.65,trees:['pine','pine','bamboo'],leaves:['fern','grass','fern']},
  forest:{name:'松风林',color:[56,117,86],density:1,fox:.26,elite:.86,trees:['pine','pine','pine','gold'],leaves:['fern','fern','lily','grass']},
  bowl:{name:'落霞盆地',color:[204,146,75],density:1.28,fox:.22,elite:1.1,trees:['gold','gold','maple'],leaves:['plume','grass','lily']},
  bamboo:{name:'听雨竹海',color:[83,164,129],density:.85,fox:.42,elite:.55,trees:['bamboo','bamboo','bamboo','pine'],leaves:['fern','grass','grass']},
  maple:{name:'丹枫谷',color:[205,95,52],density:1.16,fox:.3,elite:1,trees:['maple','maple','maple','gold'],leaves:['lily','grass','lily','fern']},
  water:{name:'浅溪',color:[68,159,161],density:.64,fox:.13,elite:.6}
};
const ids=Object.keys(ZONES).slice(0,6);
const ring=[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]];
// One maple valley in each 3x3 group. The home group has its own shuffled
// palette so all six landscapes are reachable and none owns a compass point.
function opening(seed){
  const rng=alea(seed,'mountains-2'),palette=ids.slice(0,5);
  const shuffle=a=>{
    for(let k=a.length-1;k>0;k--){const j=Math.floor(rng()*(k+1));[a[k],a[j]]=[a[j],a[k]]}
    return a;
  };
  const [home,...others]=shuffle(palette);
  const next=shuffle(['maple',...others,...shuffle(others.slice()).slice(0,3)]);
  const cells=new Map([['0,0',home]]);
  ring.forEach(([x,y],k)=>cells.set(x+','+y,next[k]));
  return cells;
}
export class Atlas{
  constructor(seed,noise,wide=false){
    this.wide=wide;this.span=wide?5760:2680;this.opening=wide?opening(seed):null;
    this.seed=seed;this.noise=noise;this.cache=new Map();
  }
  cell(i,j){
    const k=i+','+j;
    if(this.cache.has(k))return this.cache.get(k);
    const span=this.span,rng=alea(this.seed,'biomes',k);
    const x=(i+(rng()-.5)*.43)*span,y=(j+(rng()-.5)*.43)*span;
    // Adjacent first regions always offer different landscapes. Rotate the
    // outer palette between seeds. Boundaries curve with the underlying wash.
    const first={'0,0':'field','1,0':'forest','-1,0':'hills','0,1':'bowl','0,-1':'maple','1,-1':'bamboo'};
    let type;
    if(this.wide){
      const gx=Math.floor((i+1)/3),gy=Math.floor((j+1)/3);
      const r=alea(this.seed,'maple-2',gx,gy);
      const maple=i===3*gx+Math.floor(r()*3)-1&&j===3*gy+Math.floor(r()*3)-1;
      type=this.opening.get(k)||(maple?'maple':ids[Math.floor(rng()*5)]);
    }else type=first[k]||ids[Math.floor(rng()*ids.length)];
    const a={x,y,type,key:k,...ZONES[type]};
    if(this.cache.size>240)this.cache.clear();
    this.cache.set(k,a);return a;
  }
  sample(x,y){
    const n=this.noise,span=this.span;
    const u=x+158*n(x/1490+99,y/1310),v=y+193*n(x/1530,y/1520+79);
    const i=Math.round(u/span),j=Math.round(v/span);
    let d=Infinity,b=Infinity,main,next;
    for(let a=i-1;a<=i+1;a++)for(let h=j-1;h<=j+1;h++){
      const region=this.cell(a,h),r=(region.x-u)**2+(region.y-v)**2;
      if(r<d){b=d;next=main;d=r;main=region}
      else if(r<b){b=r;next=region}
    }
    const radius=Math.sqrt(d);
    return {zone:main,other:next,radius,blend:.5*ease(Math.sqrt(b)-radius,640,0),
      rim:main.type==='bowl'?ease(radius,615,876)*ease(radius,1340,1010):0};
  }
}
// Durations are in world seconds. Reloading the page never advances the clock.
export const RESPAWN={
  grass:[45,90],fern:[45,90],plume:[45,90],lotus:[120,240],lily:[120,240],
  bamboo:[300,480],pine:[1200,1800],gold:[600,900],maple:[600,900],
  rock:[480,900],rocks:[1200,1800],lamp:[900,1500],pit:[900,1500],
  peak:[7200,10800],ridge:[10800,14400],hare:[180,300],deer:[360,600]
};
export function duration(seed,e,now){
  const [a,b]=RESPAWN[e.kind];
  return a+(b-a)*alea(seed,e.id,Math.floor(now))();
}
export function terrain(kind,ring,roll,pick,trees){
  if(kind==='hills'||ring>.52)return roll<.64?pick(['peak','ridge']):roll<.84?pick(['rocks','rock']):roll<.94?'pine':'pit';
  if(kind==='field'||kind==='bowl')return roll<.38?pick(trees):roll<.51?'pit':roll<.62?'lamp':pick(['rock','rocks']);
  return roll<.8?pick(trees):roll<.87?'pit':roll<.93?'lamp':pick(['rock','rocks']);
}
export function counts(type,ring){
  if(type==='bowl')return ring>.35?[19,5,13]:[4,4,24];
  if(type==='field')return [7,4,24];
  if(type==='hills')return [18,2,10];
  return [23,type==='forest'?6:3,18];
}
export function area(land,x,y){
  const z=land.atlas.sample(x,y).zone;
  return land.river(x,y)>-49?{...z,...ZONES.water,type:'water'}:z;
}
