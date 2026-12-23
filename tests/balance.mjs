// Fixed 120 Hz, actual build snapshots from the previous full journey. No
// cheats inside the fight. Use the optional last path to compare an old build.
import fs from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import alea from 'alea';
import {contains} from '../src/threats.js';
const root=process.argv[7]?pathToFileURL(resolve(process.argv[7])+'/'):new URL('../',import.meta.url);
const {Game,NEUTRAL}=await import(new URL('src/game.js',root));
const {STEP}=await import(new URL('src/math.js',root));
const {pressure}=await import(new URL('src/growth.js',root));
const {stats}=JSON.parse(fs.readFileSync(new URL('./jade.json',import.meta.url),'utf8'));
const rows=[],levels=(process.argv[2]||'10,20,30,40,50,60,70,80,90,100').split(',').map(Number);
const modes=(process.argv[3]||'stand,run,dodge').split(','),seconds=+(process.argv[4]||120),count=+(process.argv[5]||3);
for(const level of levels)for(const mode of modes)for(let site=0;site<count;site++){
  Math.random=alea('maple-'+level+'-'+site);
  const g=new Game({quiet:true,seed:'Jade'}),p=g.p,c=g.cam;
  const {time,...attributes}=stats[level];
  g.run.history=Array.from({length:level-1},()=>[0,0]);g.run.stats={...attributes};
  g.quiet=false;g.time=g.age=time;g.difficulty=pressure(g.age,level);
  const pos=[[0,0],[-3750,2920],[5300,-4400],[2198,9564],[24912,0]][site%5];
  p.x=c.x=pos[0];p.y=c.y=pos[1];c.halfW=577;c.halfH=438;
  g.land.stream(p.x,p.y,c.halfW,c.halfH);g.land.separate(p,16);
  p.hp=p.maxHP=attributes.life;
  const planned={},released={},hurt={},seen=new WeakSet(),done=new WeakSet();
  const injure=g.wound.bind(g);
  g.wound=(e,multiple)=>{
    const hp=p.hp,k=e.move?.kind||['wisp','fox','mask'][e.kind];
    injure(e,multiple);if(p.hp<hp)hurt[k]=(hurt[k]||0)+1;
  };
  let low=1,peak=0,firstHit=null,healed=0,elapsed=0,oneShot=0,chaff=0;
  const heal=g.heal.bind(g);g.heal=n=>{const old=p.hp;heal(n);healed+=p.hp-old};
  const strike=g.hit.bind(g);g.hit=(e,...a)=>{const fresh=e.hp===e.maxHp;strike(e,...a);
    if(e.kind===0&&e.dead){chaff++;oneShot+=Number(fresh)}};
  let dodge=null,dir=0;
  for(let i=0;i<seconds*120;i++){
    const t=i*STEP,move=mode!=='stand',read=mode==='dodge'||mode==='watch';
    let evade=null,red=0;
    if(!dodge)dir=mode==='watch'?0:.27*t+Math.sin(t/9)*1.9;
    for(const e of g.foes)if(!e.dead&&e.move){
      red++;
      const m=e.move,k=m.kind;
      if(!seen.has(m)){seen.add(m);planned[k]=(planned[k]||0)+1}
      if(e.state==='rush'&&!done.has(m)){done.add(m);released[k]=(released[k]||0)+1}
      if(!read||dodge||p.immune>.07||p.dodgeBuffer>0||e.state!=='wind')continue;
      const dx=p.x-e.x,dy=p.y-e.y;
      const ahead=mode==='watch'?0:Math.min(.16,Math.max(.035,e.timer));
      if(e.timer<(m.line?.148:.183)&&contains(m,p.x+p.vx*ahead,p.y+p.vy*ahead)){
        dir=m.line?m.a+(dx*m.sin-dy*m.cos<0?1:-1)*Math.PI/2:Math.atan2(dy,dx);
        evade=p.rollCD<=.03?'roll':'dash';dodge=evade==='roll'?.37:.19;
      }
    }
    peak=Math.max(red,peak);
    const walk=move&&(mode!=='watch'||dodge);
    g.tick(STEP,{...NEUTRAL,auto:true,mx:walk?Math.cos(dir):0,my:walk?Math.sin(dir):0,evade});
    if(dodge)dodge=Math.max(0,dodge-STEP);
    if(firstHit===null&&g.stats.hurt)firstHit=+t.toFixed(1);
    elapsed=t+STEP;low=Math.min(low,p.hp/p.maxHP);
    if(g.stats.downs||g.run.choices)break;
  }
  const row={level,mode,site,seconds:+elapsed.toFixed(2),died:g.stats.downs,minimum:Math.round(low*100),firstHit,
    injuries:g.stats.hurt,healed:Math.round(healed),killed:g.stats.killed,rate:+(g.stats.killed/elapsed).toFixed(2),
    chaff,oneShot,peak,dodges:g.stats.rolls+g.stats.dashes,blocked:g.stats.blocked,planned,released,hurt};
  rows.push(row);
  if(process.argv[6])fs.writeFileSync(process.argv[6],JSON.stringify(rows,null,1));
  console.log([level,mode,site,row.seconds,row.minimum,row.injuries,row.rate,row.dodges,JSON.stringify(hurt)].join(' '));
}
