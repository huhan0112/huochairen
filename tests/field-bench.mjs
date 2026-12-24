// Run from the repository root. Example: node tests/field-bench.mjs . 6 100 1,12,30,40,60,80,100 skill
// Argument one can point at a built 0.8.0 source tree with dependencies.
// A run ends on actual defeat. Time excludes the menu and picking a shard.
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const folder=pathToFileURL(resolve(process.argv[2]||'.')+'/');
const policy=process.argv[6]||'skill',milestones=process.argv[7]==='progress',endLevel=Number(process.argv[8]||60);
const read=f=>import(new URL(f,folder));
const alea=createRequire(new URL('package.json',folder))('alea');
const {Game,NEUTRAL}=await read('src/game.js'),{example}=await read('src/seal/trial.js'),{STEP}=await read('src/math.js');
const {FieldKit}=await read('src/field-kit.js'),{contains}=await read('src/threats.js'),{pressure}=await read('src/growth.js');
const seeds=+(process.argv[3]||3), secs=+(process.argv[4]||70), levels=(process.argv[5]||'1,12,30,40,60,80,100').split(',').map(Number);
for(const l of levels)for(let i=0;i<seeds;i++){
 const offset=Number(process.env.SEED_OFFSET||0),seed='Reed'+(i+offset); Math.random=alea('field-pair',seed,l);const g=new Game({seed,quiet:true});g.quiet=false;
 const {Journey}=await read('src/growth.js');
 const a=example(2).history;g.run=new Journey({history:Array.from({length:l-1},(_,j)=>a[j%a.length])});
 g.p.maxHP=g.p.hp=g.run.stats.life;g.cam.halfW=869;g.cam.halfH=661;new FieldKit().attach(g);g.difficulty=pressure(0,l);
 const times=[],seen=[],kind={},wounds={},milestone={},account={xp:0,weight:0,healed:0,peak:0,elite:0};
 const grant=g.grant.bind(g);g.grant=e=>{let x=g.run.xp;grant(e);account.xp+=g.run.xp-x;kind[e.kind]=(kind[e.kind]||0)+1;account.weight+=[1,1.3,3,1.4,2][e.kind];if(e.elite)account.elite++;if(e.start!=null)times.push([e.kind,g.time-e.start])};
 const heal=g.heal.bind(g);g.heal=n=>{const before=g.p.hp;heal(n);account.healed+=g.p.hp-before};
 let ctrl=NEUTRAL,moveUntil=0,silence=0,active=0;
 const hurt=g.wound.bind(g);g.wound=(e,m)=>{
   const before=g.stats.hurt;hurt(e,m);
   if(g.stats.hurt!==before){const k=e.move?.kind||'melee';wounds[k]=(wounds[k]||0)+1}
 };
 const collect=g.travel.kill.bind(g.travel),engage=g.travel.combat.bind(g.travel);
 const dropsAt=process.env.TRACK_REWARDS?[]:undefined;
 g.travel.combat=dt=>{active+=dt;engage(dt)};
 g.travel.kill=(...a)=>{dropsAt?.push([+g.time.toFixed(3),+active.toFixed(4),a[1].kind,a[1].credit??1,a[1].spawnLevel??g.run.level]);const drop=collect(...a);if(drop&&account.firstDrop==null)account.firstDrop=+g.time.toFixed(2);return drop};

 for(let k=0;k<secs/STEP;k++){
  const t=k*STEP,p=g.p,alive=g.foes.filter(e=>!e.dead);
  if(k%8===0){
   account.peak=Math.max(account.peak,alive.length);
   seen.push(alive.filter(e=>Math.abs(e.x-g.cam.x)<g.cam.halfW&&Math.abs(e.y-g.cam.y)<g.cam.halfH).length);
   if(alive.length>g.difficulty.cap)throw Error('cap violation at '+t);
   if(!seen.at(-1)){
     silence+=STEP*8;
     account.gap=Math.max(account.gap||0,Math.round(silence*10)*.1);
   }else silence=0;
   let a=.27*t+Math.sin(t/9)*1.9,move=true,evade=null;
   const d=e=>Math.hypot(e.x-p.x,e.y-p.y);
   const target=alive.filter(e=>!e.withdraw).sort((a,b)=>d(a)-d(b))[0];
   if(target){const dir=Math.atan2(target.y-p.y,target.x-p.x);a=d(target)>112?dir:dir+1.43;move=d(target)>110||target.kind===4||t%4<1.1;}
   const danger=alive.find(e=>e.move&&e.state==='wind'&&e.timer<.19&&e.timer>.045&&contains(e.move,p.x,p.y));
   if(policy==='skill'&&!p.immune&&danger&&t>moveUntil){a=danger.move.line?danger.move.a+Math.PI/2:danger.move.a+Math.PI;move=true;evade=!p.rollCD?'roll':!p.dashCD?'dash':null;if(evade)moveUntil=t+.28}
   if(t>=moveUntil||evade)ctrl={...NEUTRAL,auto:true,mx:move?Math.cos(a):0,my:move?Math.sin(a):0,evade};
  }
  if(policy==='idle')ctrl={...NEUTRAL,auto:true};
  if(policy==='walk')ctrl.evade=null;
  if(policy==='travel')ctrl={...NEUTRAL,auto:true,mx:Math.cos(t*.27+Math.sin(t/9)*1.9),my:Math.sin(t*.27+Math.sin(t/9)*1.9)};
  g.tick(STEP,ctrl);
  ctrl={...ctrl,evade:null};
  if(g.stats.downs)break;
  for(const e of g.foes)if(e.start==null&&e.hp<e.maxHp)e.start=t;
  while(g.run.choices){
    g.take(g.run.choices.reduce((j,s,k,a)=>s[1]>a[j][1]?k:j,0));
    if(milestones&&(!milestone[g.run.level])){
      milestone[g.run.level]=[+g.time.toFixed(2),g.stats.killed,g.stats.hurt,g.travel.book.fieldDrops];
      if(g.run.level%5===0)console.error('level',g.run.level,Math.round(g.time),'s');
    }
  }
  if(milestones&&g.run.level>=endLevel)break;
 }
 console.log(JSON.stringify({l,i:i+offset,policy,milestone,wounds,active:+active.toFixed(1),t:+g.time.toFixed(2),k:g.stats.killed,dead:g.stats.downs,hurt:g.stats.hurt,drops:g.travel.book.fieldDrops,level:g.run.level,mean:+(seen.reduce((x,y)=>x+y,0)/seen.length).toFixed(1),...account,kind,dropsAt,ttk:milestones||dropsAt?[]:times.map(([q,s])=>[q,+s.toFixed(2)])}));
}