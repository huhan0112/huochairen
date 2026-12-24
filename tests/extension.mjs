// Compare a previous build (optional first argument) from monolithic rig data.
// A straight elbow is 180 degrees. Projected length includes foreshortening.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import alea from 'alea';
Math.random=alea('stretch');
const dir=process.argv[2]?pathToFileURL(resolve(process.argv[2])+'/'):new URL('../',import.meta.url);
const {Game,NEUTRAL}=await import(new URL('src/game.js',dir));
const {STEP,TAU,PI,hypot,sub,proj,clamp,cos,sin}=await import(new URL('src/math.js',dir));
const {SWORDS,FORMS}=await import(new URL('src/weapons.js',dir));
const {passBounds}=await import(new URL('src/technique.js',dir));
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const rows=[];
const stats=l=>{
  const a=l.slice().sort((a,b)=>a-b);
  return {n:a.length,mean:a.reduce((a,b)=>a+b,0)/a.length,min:a[0],median:a[a.length>>1],max:a.at(-1)};
};
for(const c of FORMS){
 const lifts=[],strike=[],span=[],ratio=[],extension=[],screen=[],target=[],headings=[],gather=[],upper=[],lower=[],projected=[];
 let misses=0;
 for(const weapon of SWORDS)for(const speed of [100,166,250])for(let j=0;j<8;j++){
   const g=new Game({quiet:true}),p=g.p;
   g.land.stream=()=>{};g.land.tree.clear();g.land.props=[];g.land.animals=[];
   p.weapon=weapon;g.run.stats.speed=speed;
   const a=j*TAU/8;
   for(let k=0;k<50;k++)g.tick(STEP,{...NEUTRAL,aim:a});
   g.beginCut(c,a);
   const ac=p.action;
   let best=Infinity,at=null;
   for(let n=0;p.action&&n<110;n++){
     g.tick(STEP,NEUTRAL);
     const t=ac.t/ac.dur,q=p.pose;
     const edge=q.edge||q.blade,leading=edge===q.offBlade?q.left:q.right;
     const [x,e,y]=leading;
     const l1=distance(x,e),l2=distance(e,y),l=distance(x,y);
     const elbow=Math.acos(clamp((l1*l1+l2*l2-l*l)/(2*l1*l2),-1,1))*180/PI;
     const [start,end]=passBounds(c,ac.pass);
     if(t<start&&ac.pass===0)gather.push(elbow);
     if(t<start||t>end)continue;
     const [u,v]=edge.tipWind;
     const yaw=Math.abs(Math.atan2(v*cos(a)-u*sin(a),u*cos(a)+v*sin(a)));
     const left=distance(proj(q.left[2]),proj(q.right[2])),f=distance(proj(x),proj(y));
     strike.push(elbow);span.push(left);ratio.push(l/(l1+l2));
     projected.push(f);extension.push(l);
     if(yaw<.36){lifts.push(elbow);screen.push(f)}
     if(yaw<best){best=yaw;at={elbow,f,l,tip:u*cos(a)+v*sin(a)}}
   }
   if(!at||best>.67)misses++;
   if(at){target.push(at.elbow);headings.push(at.f);upper.push(at.l);lower.push(at.tip)}
 }
 rows.push({id:c.id,form:c.name,misses,gather:stats(gather),active:stats(strike),extension:stats(extension),
   ratio:stats(ratio),screenSpan:stats(span),projected:stats(projected),window20:stats(lifts),proj20:stats(screen),
   atTarget:stats(target),projTarget:stats(headings),reachTarget:stats(upper),tipTarget:stats(lower)});
}
console.log(JSON.stringify(rows,(k,v)=>typeof v==='number'?+v.toFixed(3):v,2));
