import {Passage,checkPassage} from './passage.js';
import {validRecords,volumeAt,effectClocks,remainingEffects} from './realms/journey.js';
import {Wanderings} from './jianghu/field.js';
import {checkJournal} from './jianghu/receipts.js';
import {FieldKit} from './field-kit.js';
import {Game} from './game.js';
import {Journey,pressure,need,oldCost} from './growth.js';
import {SWORDS} from './weapons.js';
import {poseAt,cloth} from './rig.js';
import {STEP,CAMERA_LIFT} from './math.js';

const prefix='inkbound.scroll.hero.';
const validTile=k=>typeof k==='string'&&/^-?\d{1,8},-?\d{1,8}$/.test(k);
export const NAMES=['松风渡','听雨涧','栖云峰'];
const finite=(n,max=1e10)=>Number.isFinite(n)&&Math.abs(n)<=max;
const validChoice=a=>Array.isArray(a)&&a.length===2&&Number.isInteger(a[0])&&Number.isInteger(a[1])&&a[0]>=0&&a[0]<=4&&a[1]>=0&&a[1]<=3;
function check(v){if(!v)throw Error('档案格式或版本不匹配')}

// Pack many destroyed props under one signed chunk coordinate. Each 30-bit
// mask records 30 objects. Damaged survivors retain their exact hit points.
export function pack(edits){
  const chunks=new Map();
  for(const [id,hp] of edits){
    const [key,s]=id.split('#'),n=Number(s);
    if(!chunks.has(key))chunks.set(key,[[],[]]);
    const [bits,partial]=chunks.get(key);
    if(hp>0)partial.push(n,hp);
    else bits[Math.floor(n/30)]|=1<<(n%30);
  }
  return Array.from(chunks,([key,[bits,partial]])=>[key,bits.map(v=>v.toString(36)).join('.'),...partial]);
}
export function unpack(chunks){
  check(Array.isArray(chunks)&&chunks.length<=150000);
  const map=new Map();
  for(const row of chunks){
    check(Array.isArray(row)&&row.length>=2&&row.length%2===0&&row.length<=350);
    const [key,mask]=row;
    check(validTile(key));
    check(typeof mask==='string'&&/^[0-9a-z.]{0,48}$/.test(mask));
    mask.split('.').forEach((v,j)=>{
      const m=parseInt(v||'0',36);
      check(m>=0&&m<1073741824&&j<7);
      for(let i=0;i<30;i++)if(m&(1<<i))map.set(key+'#'+(30*j+i),0);
    });
    for(let i=2;i<row.length;i+=2){
      check(Number.isInteger(row[i])&&row[i]>=0&&row[i]<=200&&finite(row[i+1],30)&&row[i+1]>0);
      map.set(key+'#'+row[i],row[i+1]);
    }
    check(map.size<=750000);
  }
  return map;
}
// Save growing objects as absent until their footprints are actually free.
// Pair due times with object serial numbers within the same chunk; Map
// insertion order can change after an export/import.
function clocks(land){
  const byChunk=new Map();
  for(const [id,at] of land.due){
    const [area,index]=id.split('#');
    if(!byChunk.has(area))byChunk.set(area,[area]);
    // Loading stores seconds as a double. For some integer milliseconds,
    // e.g. 128002, conversion back produces 128002.00000000001. Preserve
    // the exact serialized clock; only round *new* partial milliseconds up.
    const ms=Math.round(at*1000);
    byChunk.get(area).push(+index,ms/1000===at?ms:Math.ceil(at*1000));
  }
  return [...byChunk.values()];
}
function unpackClocks(rows,edits){
  const due=new Map();
  for(const row of rows){
    check(Array.isArray(row)&&row.length%2===1&&row.length<=421&&validTile(row[0]));
    for(let i=1;i<row.length;i+=2){
      check(Number.isInteger(row[i])&&row[i]>=0&&row[i]<210&&finite(row[i+1],2e13)&&row[i+1]>=0);
      const id=row[0]+'#'+row[i];check(edits.has(id)&&!due.has(id));due.set(id,row[i+1]/1000);
    }
  }
  return due;
}
function verifyWaves(w){
  check(w&&Number.isInteger(w.phase)&&w.phase>=-1&&w.phase<5&&finite(w.left,61)&&w.left>=0);
  for(const n of [w.lull,w.resting])if(n!==undefined)check(finite(n,61)&&n>=0);
  if(w.volley!==undefined)check(Number.isInteger(w.volley)&&w.volley>=0&&w.volley<=5);
  for(const n of [w.sequence,w.cycle])check(Number.isInteger(n)&&n>=0&&n<1e10);
  for(const map of [w.rest,w.visited])check(Array.isArray(map)&&map.length<=5000&&map.every(a=>
    Array.isArray(a)&&a.length===2&&validTile(a[0])&&finite(a[1])&&a[1]>=0));
}
export function snapshot(g,world=pack(g.land.edits)){
  const p=g.p,kit=g.travel?.snapshot();
  const recovery=g.passage&&(p.cooldown.q||p.cooldown.e)?{
    skills:[p.cooldown.q,p.recharge.q,p.cooldown.e,p.recharge.e]}:{};
  if(g.passage){
    const effects=remainingEffects(g);
    if(effects.some(t=>t>0))recovery.realmEffects=effects;
  }
  return {...recovery,...(g.jianghu&&!g.jianghu.demo?{jianghu:g.jianghu.snapshot()}:{}),...(g.passage?{passage:g.passage.snapshot()}:{}),schema:g.passage?7:kit?(kit.workshop||kit.glamour?6:5):3,...(kit?{kit}:{}),updated:Date.now(),seed:g.land.seed,
    forming:[...g.land.growing].filter(e=>e.hp<e.maxHp).map(e=>[e.id,Math.min(e.span,Math.max(0,g.time-e.germ))]),
    until:clocks(g.land),legacy:[...g.land.legacy],waves:g.waves.snapshot(),
    x:p.x,y:p.y,angle:p.a,hp:p.down?p.maxHP:p.hp,sword:g.travel?SWORDS[g.travel.sword].id:p.weapon.id,
    age:g.age,elapsed:g.time,run:g.run.snapshot(),world,
    kills:g.stats.killed,downs:g.stats.downs,heal:g.killsToHeal};
}
export function validate(data){
  check((data?.schema===2||data?.schema===3||data?.schema===4||data?.schema===5||data?.schema===6||data?.schema===7)&&finite(data.updated,9e14)&&typeof data.seed==='string'&&data.seed.length>0&&data.seed.length<=128);
  if(data.schema===7)checkPassage(data.passage);
  else check(data.passage===undefined);
  if(data.jianghu!==undefined){
    check(data.schema===7&&checkJournal(data.jianghu)===(data.kit?.foundHerbs??0));
  }else check(data.kit?.foundHerbs===undefined);
  if(data.skills!==undefined){
    check(data.schema===7&&Array.isArray(data.skills)&&data.skills.length===4);
    for(const i of [0,2]){
      const left=data.skills[i],span=data.skills[i+1];
      check(finite(left)&&finite(span)&&left>=0&&left<=span&&span<=(i?8:5));
    }
  }
  if(data.schema>=3){
    check(Array.isArray(data.until)&&data.until.length<=150000);
    check(Array.isArray(data.legacy)&&data.legacy.length<=150000&&data.legacy.every(validTile));
    if(data.forming!=null)check(Array.isArray(data.forming)&&data.forming.length<=2000&&
      data.forming.every(row=>Array.isArray(row)&&row.length===2&&typeof row[0]==='string'&&
        row[0].length<=30&&finite(row[1],2.14)&&row[1]>=0));
    verifyWaves(data.waves);
  }
  check(SWORDS.some(w=>w.id===data.sword));
  check(finite(data.x)&&finite(data.y)&&finite(data.angle)&&data.hp>0&&finite(data.hp));
  for(const n of [data.kills,data.downs,data.heal,data.age,data.elapsed])check(finite(n)&&n>=0);
  const r=data.run;
  check(r&&Array.isArray(r.history)&&r.history.length<=99&&r.history.every(validChoice));
  check(Number.isSafeInteger(r.xp)&&r.xp>=0&&r.xp<=(data.schema===7?1e12:1e6));
  check(r.choices===null||(r.history.length<99&&Array.isArray(r.choices)&&r.choices.length===3&&
    r.choices.every(validChoice)&&new Set(r.choices.map(a=>a[0])).size===3));
  const j=new Journey(r);
  let life=j.stats.life;
  if(data.schema>=4&&(data.schema!==7||data.kit!==undefined)){
    check(data.kit);
    const kit=new FieldKit(data.kit,Math.min(6,data.schema));life=kit.attributes(j).life;
  }else check(data.kit===undefined);
  check(data.hp<=life+.0001);
  const milestone=volumeAt(j.level);
  if(data.schema===7)check(validRecords(data.passage,j.level,data.downs));
  if(data.realmEffects!==undefined){
    const t=data.realmEffects,v=data.passage?.volumes;
    check(v&&Array.isArray(t)&&t.length===4);
    for(const [i,span] of [1.2,4,5,12].entries())check(finite(t[i],span+1e-5)&&t[i]>=0);
    check(t[0]<=t[1]&&t[2]<=t[3]&&(!t[1]||v.wind.advanced)&&(!t[3]||v.forge.advanced));
  }
  const held=data.schema===7&&(j.level===10&&data.passage.stage<4||
    milestone&&!data.passage.volumes?.[milestone.id].advanced);
  if(data.schema===7&&j.level>10)check(data.passage.stage===4);
  check(j.level===100?r.xp===0:r.choices||held||r.xp<(data.schema===2?oldCost:need)(j.level));
  check(Array.isArray(data.world));
  return data;
}
export function restore(data,sound=()=>{}){
  validate(data);
  const g=new Game({seed:data.seed,sound,quiet:true,wide:data.passage?.layout===2});
  g.quiet=false;
  g.run=new Journey(data.run);
  g.land.edits=unpack(data.world);g.land.time=data.elapsed;
  if(data.schema===2){
    const l=g.run.level;
    if(l<100)g.run.xp=Math.floor(g.run.xp*need(l)/oldCost(l));
    g.land.legacy=new Set(Array.from(g.land.edits.keys(),k=>k.split('#')[0]));
    // Preserve all old placements around the last saved position, including
    // uncut props, so a new biome never appears under a returning character.
    const i=Math.round(data.x/640),j=Math.round(data.y/640);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)g.land.legacy.add((i+a)+','+(j+b));
  }else{
    g.land.legacy=new Set(data.legacy);
    g.land.due=unpackClocks(data.until,g.land.edits);
    g.waves.resume(data.waves);
  }
  g.land.chunks.clear();g.land.key=null;
  g.land.stream(data.x,data.y);
  if(data.schema>=3&&data.forming?.length){
    const progress=new Map(data.forming);
    for(const [id] of progress)check(g.land.edits.get(id)>0);
    for(const e of g.land.props)if(e.solid&&progress.has(e.id)){
      e.germ=data.elapsed-progress.get(e.id);e.span=2.14;g.land.growing.add(e);
    }
  }
  const p=g.p;
  Object.assign(p,{x:data.x,y:data.y,a:data.angle,hp:data.hp,maxHP:g.run.stats.life,
    weapon:SWORDS.find(w=>w.id===data.sword),immune:1.25,silk:null,feet:null,pose:null});
  // Bind the correct weapon and joints before setLook seeds the cloth.
  const kit=data.schema>=4?new FieldKit(data.kit,Math.min(6,data.schema)):null;
  if(kit)kit.attach(g,false);
  p.pose=poseAt(p);cloth(p,STEP);
  if(kit?.fitted||kit?.book.glamour)kit.refresh(g);
  g.cam.x=p.x;g.cam.y=p.y-CAMERA_LIFT;
  g.time=data.elapsed;g.age=data.age;
  g.difficulty=pressure(g.age,g.run.level);
  g.stats.killed=data.kills;g.stats.downs=data.downs;g.killsToHeal=data.heal;
  if(data.schema===7)g.passage=new Passage(g,data.passage);
  if(data.jianghu)g.jianghu=new Wanderings(g,data.jianghu);
  if(data.skills)[p.cooldown.q,p.recharge.q,p.cooldown.e,p.recharge.e]=data.skills;
  if(data.realmEffects)effectClocks.forEach((k,i)=>{g[k]=data.realmEffects[i]?g.time+data.realmEffects[i]:0});
  g.spawnIn=.03;
  return g;
}
// One atomic write per slot. Track the last exact value to reject a stale
// browser tab saving over a newer game or recreating a deleted file.
export class Archive {
  constructor(storage,{preview=false}={}){
    this.storage=storage;this.preview=preview;
    // Preview files may be served on the very same origin as a live game.
    // Never copy, overwrite or delete a player's real slots automatically.
    this.prefix=preview?'inkbound.preview.scroll.hero.':prefix;
    this.slot=null;this.raw=null;this.rev=-1;this.cache=null;
  }
  read(i){
    check(Number.isInteger(i)&&i>=0&&i<3);
    const raw=this.storage.getItem(this.prefix+i);
    if(raw===null)return {raw,data:null};
    try{return {raw,data:validate(JSON.parse(raw))}}
    catch{return {raw,damaged:true}}
  }
  open(i,raw){
    this.slot=i;this.raw=raw;this.rev=-1;this.cache=null;
  }
  write(i,expected,value){
    check(Number.isInteger(i)&&i>=0&&i<3);
    const key=this.prefix+i;
    if(this.storage.getItem(key)!==expected)throw Error('其他窗口已更改这份档案，请重新载入');
    if(value===null)this.storage.removeItem(key);
    else this.storage.setItem(key,value);
  }
  save(g){
    if(this.slot===null)return;
    if(this.rev!==g.editRev||!this.cache){
      this.cache=pack(g.land.edits);this.rev=g.editRev;
    }
    const raw=JSON.stringify(snapshot(g,this.cache));
    this.write(this.slot,this.raw,raw);this.raw=raw;
  }
  close(){this.open(null,null)}
  remove(i,expected){this.write(i,expected,null)}
  import(i,text){
    check(text.length<=5000000);
    const data=validate(JSON.parse(text));
    const safe=snapshot(restore(data));
    this.write(i,null,JSON.stringify(safe));
  }
}
