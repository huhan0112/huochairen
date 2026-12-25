// Run explicitly with node tests/survival-grid.mjs. 3 x 3 x 3 matched
// blocks, each containing the full 2 x 2 x 2 design. No browser or real saves.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import alea from 'alea';
import {Game} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {SWORDS} from '../src/weapons.js';
import {STEP} from '../src/math.js';
import {offer} from '../src/growth.js';
import {addPiece} from '../src/seal/loot.js';
import {piece} from '../src/catalogue.js';
import {command,chooseCard} from './skill-pilot.mjs';

const levels=[60,80,99],seeds=[0,1,2],swords=[0,1,2],limit=90;
const root=new URL('../dist/checks/survival/',import.meta.url);
const round=x=>Math.round(x*1000)/1000;
const median=values=>{
  const v=values.filter(Number.isFinite).sort((a,b)=>a-b);
  if(!v.length)return null;
  return round((v[(v.length-1)>>1]+v[v.length>>1])/2);
};
const code=n=>[n&1,(n>>1)&1,(n>>2)&1];
function withRandom(rng,fn){
  const old=Math.random;
  try{Math.random=rng;return fn()}finally{Math.random=old}
}
function simulate(level,seed,sword,group){
  const [gear,balanced,dodge]=code(group);
  return withRandom(alea('combat',level,seed),()=>{
    const g=new Game({wide:true,quiet:true,seed:'river'+seed}),kit=new FieldKit();
    const rolls=alea('gifts',seed),mobs=alea('roster',level,seed);
    g.passage.stage=4;
    while(g.run.level<level){
      g.run.choices=offer(g.run.stats,rolls);chooseCard(g,balanced);
    }
    kit.attach(g);
    if(gear){
      for(let i=0;i<5;i++)addPiece(kit.book,piece(0,1,i));
      kit.book.fieldDrops=5;
    }
    kit.equip(g,gear?[1,1,1,1,1,-1]:[-1,-1,-1,-1,-1,-1],sword);
    g.p.hp=g.p.maxHP;g.cam.halfW=1080;g.cam.halfH=789;g.quiet=false;
    const maxHP=g.p.maxHP,armor=g.run.stats.armor;
    // Wave plan and terrain already use the map seed. Separate the random
    // draws for each new actor from particles and critical hits. The engine
    // still chooses when/where actors fit and always runs all their attacks.
    const muster=g.waves.update;
    g.waves.update=function(game,dt,spawn){
      return muster.call(this,game,dt,(...args)=>withRandom(mobs,()=>spawn(...args)));
    };
    // Count awards as they happen. Death replaces Journey and reaching 100
    // clears residual XP, so the last visible meter is not an income counter.
    let earned=0,firstHit=null,firstCause='',cmd;
    const award=g.run.earn;
    g.run.earn=function(n){earned+=n;return award.call(this,n)};
    for(let i=0;i<limit*120&&!g.run.choices&&!g.stats.downs;i++){
      if(i%12===0)cmd=command(g,i,seed,sword,dodge);
      g.tick(STEP,cmd);
      cmd.sword=cmd.skill=cmd.evade=null;cmd.guard=false;
      if(g.stats.hurt&&firstHit===null){firstHit=round(g.time);firstCause=g.lastInjury}
    }
    const {downs,hurt,killed,dashes,parries}=g.stats;
    assert.equal(g.p.weapon.art,SWORDS[sword].art);
    if(!dodge)assert.equal(dashes,0);
    assert.ok(earned>=0&&g.time>0&&g.time<=limit+1e-6);
    return {level,seed,weapon:SWORDS[sword].art,group,gear,balanced,dodge,maxHP,armor,firstHit,firstCause,
      downs,hurt,dashes,parries,seconds:round(g.time),kills:killed,earned,
      reason:downs?'阵亡':g.run.choices?'升级':'时限',lastCause:downs?g.lastInjury:''};
  });
}
function csv(name,rows){
  const keys=Object.keys(rows[0]);
  const cell=v=>v==null?'':/[",\n]/.test(String(v))?'"'+String(v).replaceAll('"','""')+'"':v;
  writeFileSync(new URL(name+'.csv',root),'\ufeff'+[keys.join(','),...rows.map(r=>keys.map(k=>cell(r[k])).join(','))].join('\n')+'\n');
}
function summarize(rows){
  const groups=[],effects=[];
  for(const level of levels){
    const at=rows.filter(r=>r.level===level);
    for(let group=0;group<8;group++){
      const set=at.filter(r=>r.group===group);
      assert.equal(set.length,9);
      const total=k=>set.reduce((n,r)=>n+r[k],0),seconds=total('seconds');
      const [gear,balanced,dodge]=code(group);
      groups.push({level,group,gear,balanced,dodge,n:set.length,downs:total('downs'),
        neverHit:set.filter(r=>r.firstHit===null).length,medianHitAmongHit:median(set.map(r=>r.firstHit)),
        seconds:round(seconds),kills:total('kills'),earned:total('earned'),
        xpPerMinute:round(60*total('earned')/seconds),levelUps:set.filter(r=>r.reason==='升级').length});
    }
    for(const [bit,factor] of [[1,'五件蓝装'],[2,'均衡选卡'],[4,'预警闪避']]){
      const pairs=at.filter(a=>!(a.group&bit)).map(a=>{
        const b=at.find(r=>r.seed===a.seed&&r.weapon===a.weapon&&r.group===(a.group|bit));
        assert.ok(b);return [a,b];
      });
      assert.equal(pairs.length,36);
      const changed=(x,y)=>pairs.filter(([a,b])=>a.downs===x&&b.downs===y).length;
      effects.push({level,factor,pairs:pairs.length,saved:changed(1,0),lost:changed(0,1),
        bothDown:changed(1,1),neitherDown:changed(0,0),
        medianSecondsDelta:median(pairs.map(([a,b])=>b.seconds-a.seconds)),
        medianEarnedDelta:median(pairs.map(([a,b])=>b.earned-a.earned))});
    }
  }
  return {groups,effects};
}
const rows=[];
mkdirSync(root,{recursive:true});
for(const level of levels)for(const seed of seeds)for(const sword of swords){
  for(let k=0;k<8;k++)rows.push(simulate(level,seed,sword,k));
  console.log('completed',rows.length,'/ 216');
}
assert.equal(rows.length,216);
const {groups,effects}=summarize(rows);
csv('runs',rows);csv('groups',groups);csv('paired',effects);
console.table(effects);console.log(fileURLToPath(root));
