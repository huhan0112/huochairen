import {Passage,checkPassage} from './passage.js';
import {validRecords,volumeAt,effectClocks,remainingEffects} from './realms/journey.js';
import {Wanderings} from './jianghu/field.js';
import {auditJournal} from './jianghu/journal-audit.js';
import {FieldKit} from './field-kit.js';
import {Game} from './game.js';
import {Journey,pressure,need,oldCost} from './growth.js';
import {SWORDS} from './weapons.js';
import {poseAt,cloth} from './rig.js';
import {STEP,CAMERA_LIFT} from './math.js';
import {newScroll,validScroll,validMarker,biography,SlotLock} from './scroll-record.js';
import {sagaSnapshot,auditSaga,loadSaga,questBarrier} from './chronicle/state.js';
import {tutorialSnapshot} from './tutorial.js';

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
  const p=g.p,kit=g.travel?.snapshot(!!g.scroll);
  const recovery=g.passage&&(p.cooldown.q||p.cooldown.e)?{
    skills:[p.cooldown.q,p.recharge.q,p.cooldown.e,p.recharge.e]}:{};
  if(g.passage){
    const effects=remainingEffects(g);
    if(effects.some(t=>t>0))recovery.realmEffects=effects;
  }
  if(g.ended)throw Error('绝命画卷已终');
  if(g.scroll)Object.assign(recovery,{scroll:{...g.scroll,retired:[...g.scroll.retired]},medicine:g.medicine||0});
  return {...recovery,...(g.saga&&g.scroll?{saga:sagaSnapshot(g.saga)}:{}),...(g.jianghu&&!g.jianghu.demo?{jianghu:g.jianghu.snapshot(!!g.scroll)}:{}),...(g.passage?{passage:g.passage.snapshot()}:{}),
    ...(g.tutorial?{tutorial:tutorialSnapshot(g.tutorial)}:{}),schema:g.scroll?8:g.passage?7:kit?(kit.workshop||kit.glamour?6:5):3,...(kit?{kit}:{}),updated:Date.now(),seed:g.land.seed,
    forming:[...g.land.growing].filter(e=>e.hp<e.maxHp).map(e=>[e.id,Math.min(e.span,Math.max(0,g.time-e.germ))]),
    until:clocks(g.land),legacy:[...g.land.legacy],waves:g.waves.snapshot(),
    x:p.x,y:p.y,angle:p.a,hp:p.down?p.maxHP:p.hp,sword:g.travel?SWORDS[g.travel.sword].id:p.weapon.id,
    age:g.age,elapsed:g.time,run:g.run.snapshot(),world,
    kills:g.stats.killed,downs:g.stats.downs,heal:g.killsToHeal};
}
export function validate(data){inspect(data);return data}
function inspect(data){
  check(Number.isInteger(data?.schema)&&data.schema>=2&&data.schema<=8&&finite(data.updated,9e14)&&typeof data.seed==='string'&&data.seed.length>0&&data.seed.length<=128);
  if(data.schema===8)check(!data.state&&validScroll(data.scroll)&&finite(data.medicine,18)&&data.medicine>=0);
  else check(data.scroll===undefined&&data.medicine===undefined);
  if(data.schema>=7)checkPassage(data.passage);
  else check(data.passage===undefined);
  if(data.skills!==undefined){
    check(data.schema>=7&&Array.isArray(data.skills)&&data.skills.length===4);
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
  if(data.saga!==undefined)check(data.schema===8&&data.jianghu?.version===2);
  let journal;
  if(data.jianghu!==undefined){
    check(data.schema>=7);
    journal=auditJournal(data);
    auditSaga(data,journal);
    check(journal.herbs===(data.kit?.foundHerbs??0)&&(!journal.aid||data.kit));
  }else check(data.kit?.foundHerbs===undefined);
  if(data.schema===8&&data.kit)check(Number.isSafeInteger(data.kit.spentHerbs)&&data.kit.spentHerbs>=0);
  if(data.schema<8)check(data.kit?.spentHerbs===undefined);
  check(SWORDS.some(w=>w.id===data.sword));
  check(finite(data.x)&&finite(data.y)&&finite(data.angle)&&data.hp>0&&finite(data.hp));
  for(const n of [data.kills,data.downs,data.heal,data.age,data.elapsed])check(finite(n)&&n>=0);
  const r=data.run;
  check(r&&Array.isArray(r.history)&&r.history.length<=99&&r.history.every(validChoice));
  check(Number.isSafeInteger(r.xp)&&r.xp>=0&&r.xp<=(data.schema>=7?1e12:1e6));
  check(r.choices===null||(r.history.length<99&&Array.isArray(r.choices)&&r.choices.length===3&&
    r.choices.every(validChoice)&&new Set(r.choices.map(a=>a[0])).size===3));
  const j=new Journey(r);
  let life=j.stats.life,kit=null;
  if(data.schema>=4&&(data.schema<7||data.kit!==undefined)){
    check(data.kit);
    kit=new FieldKit(data.kit,Math.min(6,data.schema),journal);life=kit.attributes(j).life;
  }else check(data.kit===undefined);
  check(data.hp<=life+.0001);
  const milestone=volumeAt(j.level);
  if(data.schema>=7)check(validRecords(data.passage,j.level,data.downs,!!data.saga?.world));
  if(data.realmEffects!==undefined){
    const t=data.realmEffects,v=data.passage?.volumes;
    check(v&&Array.isArray(t)&&t.length===4);
    for(const [i,span] of [1.2,4,5,12].entries())check(finite(t[i],span+1e-5)&&t[i]>=0);
    check(t[0]<=t[1]&&t[2]<=t[3]&&(!t[1]||v.wind.advanced)&&(!t[3]||v.forge.advanced));
  }
  const held=data.schema>=7&&(questBarrier(data.saga,j.level)||j.level===10&&data.passage.stage<4||
    milestone&&!data.passage.volumes?.[milestone.id].advanced);
  if(data.schema>=7&&j.level>10)check(data.passage.stage===4);
  check(j.level===100?r.xp===0:r.choices||held||r.xp<(data.schema===2?oldCost:need)(j.level));
  check(Array.isArray(data.world));
  return kit;
}
export function restore(data,sound=()=>{}){
  const kit=inspect(data)??(data.schema>=4?new FieldKit():null);
  const g=new Game({seed:data.seed,sound,quiet:true,wide:data.passage?.layout===2,layout:data.scroll?.layout??1});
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
  // Older versions allowed a rock to grow over a discovered chest. Restore
  // its empty footprint before streaming, even when its old timer expired.
  const waiting=new Set();
  if(data.jianghu?.hidden.length){
    const claimed=new Set(data.jianghu.notes.map(row=>row[0]));
    for(const [id] of data.jianghu.hidden)if(!claimed.has(id)){
      const host=id.slice(id.indexOf(':')+1);
      waiting.add(host);g.land.edits.set(host,0);
      if(!g.land.due.has(host))g.land.due.set(host,data.elapsed);
    }
  }
  g.land.chunks.clear();g.land.key=null;
  g.land.stream(data.x,data.y);
  if(data.schema>=3&&data.forming?.length){
    const progress=new Map(data.forming);
    for(const [id] of progress)if(waiting.has(id))progress.delete(id);else check(g.land.edits.get(id)>0);
    for(const e of g.land.props)if(e.solid&&progress.has(e.id)){
      e.germ=data.elapsed-progress.get(e.id);e.span=2.14;g.land.growing.add(e);
    }
  }
  const p=g.p;
  Object.assign(p,{x:data.x,y:data.y,a:data.angle,hp:data.hp,maxHP:g.run.stats.life,
    weapon:SWORDS.find(w=>w.id===data.sword),immune:1.25,silk:null,feet:null,pose:null});
  // Bind the correct weapon and joints before setLook seeds the cloth.
  if(kit)kit.attach(g,false);
  p.pose=poseAt(p);cloth(p,STEP);
  if(kit?.fitted||kit?.book.glamour)kit.refresh(g);
  g.cam.x=p.x;g.cam.y=p.y-CAMERA_LIFT;
  g.time=data.elapsed;g.age=data.age;
  g.difficulty=pressure(g.age,g.run.level);
  g.stats.killed=data.kills;g.stats.downs=data.downs;g.killsToHeal=data.heal;
  if(data.schema>=7)g.passage=new Passage(g,data.passage);
  if(data.schema===8){g.scroll={...data.scroll,retired:[...data.scroll.retired]};g.medicine=data.medicine}
  if(data.saga)g.saga=loadSaga(data.saga);
  if(data.jianghu)g.jianghu=new Wanderings(g,data.jianghu);
  if(g.saga)g.jianghu.bindTowns(g);
  if(data.skills)[p.cooldown.q,p.recharge.q,p.cooldown.e,p.recharge.e]=data.skills;
  if(data.realmEffects)effectClocks.forEach((k,i)=>{g[k]=data.realmEffects[i]?g.time+data.realmEffects[i]:0});
  g.spawnIn=.03;
  return g;
}
function verifySource(d){
  validate(d);
  const edits=unpack(d.world);
  if(d.schema>=3){
    unpackClocks(d.until,edits);
    for(const [id] of d.forming??[])check(edits.get(id)>0);
  }
  return d;
}
// One atomic write per slot. Track the last exact value to reject a stale
// browser tab saving over a newer game or recreating a deleted file.
export class Archive {
  constructor(storage,{preview=false}={}){
    this.storage=storage;this.preview=preview;
    // Preview files may be served on the very same origin as a live game.
    // Never copy, overwrite or delete a player's real slots automatically.
    this.legacy=preview?'inkbound.preview.scroll.hero.':prefix;
    this.prefix=this.legacy.replace('.hero.','.v8.hero.');
    this.lock=new SlotLock(storage);
    this.slot=null;this.raw=null;this.rev=-1;this.cache=null;
  }
  read(i){
    check(Number.isInteger(i)&&i>=0&&i<3);
    const current=this.storage.getItem(this.prefix+i),legacy=current===null;
    const raw=legacy?this.storage.getItem(this.legacy+i):current;
    if(raw===null)return {raw,data:null};
    try{
      const d=JSON.parse(raw);
      if(!legacy&&validMarker(d))return d.state==='cleared'?{raw:null,data:null,marker:raw}:{raw,ended:d};
      check(legacy?d.schema<8:d.schema===8);
      verifySource(d);
      return {raw,legacy,data:d};
    }catch{return {raw,legacy,damaged:true}}
  }
  async acquire(i){
    check(Number.isInteger(i)&&i>=0&&i<3);
    if(!await this.lock.take(this.prefix+i))throw Error('其他窗口正在使用这份画卷，请先关闭后再试');
  }
  open(i,raw){
    this.slot=i;this.rev=-1;this.cache=null;this.pending=this.previous=this.candidate=this.baseline=null;
    if(i===null){this.raw=null;return}
    const file=this.read(i);
    if(file.raw!==raw||file.damaged||file.ended)throw Error('其他窗口已更改这份档案，请重新载入');
    this.raw=file.legacy?null:file.marker??raw;
    this.previous=file.legacy?raw:null;
    this.baseline=file.data?.scroll??(file.marker?JSON.parse(file.marker):null);
  }
  backup(i){
    try{
      const raw=this.storage.getItem(this.prefix+i+'.backup');
      if(!raw)return null;
      const data=verifySource(JSON.parse(raw));
      return data.scroll?.mode==='permadeath'?null:{raw,data};
    }catch{return null}
  }
  preserve(){
    if(this.slot===null)return true;
    const raw=this.previous||this.raw;
    if(!raw)return true;
    try{
      const data=verifySource(JSON.parse(raw));
      if(data.scroll?.mode==='permadeath')return true;
      this.storage.setItem(this.prefix+this.slot+'.backup',raw);return true;
    }catch{return false}
  }
  write(i,expected,value){
    check(Number.isInteger(i)&&i>=0&&i<3);
    const key=this.prefix+i;
    const mismatch=()=>{throw Error('其他窗口已更改这份档案，请重新载入')};
    if(this.lock.key===key&&this.lock.owns&&!this.lock.owns())mismatch();
    const current=this.storage.getItem(key);
    if(current===value)return;
    if(current!==expected)mismatch();
    try{this.storage.setItem(key,value)}
    catch(e){if(this.storage.getItem(key)!==value)throw e}
    if(this.storage.getItem(key)!==value)mismatch();
  }
  save(g,receipt=''){
    if(this.slot===null)return;
    if(this.previous!==null&&this.storage.getItem(this.legacy+this.slot)!==this.previous)
      throw Error('其他窗口已更改旧版画卷，请重新载入');
    g.passage??=new Passage(g);
    const s=g.scroll??=newScroll('normal',g.land.layout);
    if(this.baseline?.id&&this.baseline.id!==s.id)throw Error('其他窗口已更改画卷身份，请重新载入');
    if(this.baseline?.mode&&this.baseline.mode!==s.mode)throw Error('画卷模式不可更改');
    const revision=(this.baseline?.revision||0)+1;
    const retired=this.baseline?.retired||s.retired;
    if(this.rev!==g.editRev||!this.cache){
      this.cache=pack(g.land.edits);this.rev=g.editRev;
    }
    const data=snapshot(g,this.cache);
    Object.assign(data.scroll,{revision,retired,receipt:receipt?s.id+'/'+receipt:s.receipt});
    let raw=JSON.stringify(validate(data));
    if(receipt&&this.candidate?.receipt===data.scroll.receipt&&this.candidate.revision===revision){
      // A storage adapter may have written successfully but failed its first
      // read-back. Accept only our exact candidate, never another tab's work.
      if(this.storage.getItem(this.prefix+this.slot)===this.candidate.raw){
        raw=this.candidate.raw;data.scroll=JSON.parse(raw).scroll;
      }
    }
    this.candidate={receipt:data.scroll.receipt,revision,raw};
    this.write(this.slot,this.raw,raw);
    this.raw=raw;this.previous=null;this.candidate=null;this.baseline=data.scroll;g.scroll={...data.scroll};
  }
  end(g){
    check(g.ended&&g.scroll?.mode==='permadeath'&&this.slot!==null&&this.baseline?.id===g.scroll.id);
    const full=this.pending??=biography(g);
    check(validMarker(full));
    const {id,cause,revision,retired,state,schema,updated}=full;
    for(const d of [full,{schema,state,updated,id,cause,revision,retired,brief:true}]){
      try{
        const raw=JSON.stringify(d);this.write(this.slot,this.raw,raw);this.raw=raw;return d;
      }catch(e){
        const newest=this.read(this.slot);
        if(newest.ended?.id===id)return newest.ended;
        if(d.brief||newest.raw!==this.raw)throw e;
      }
    }
  }
  close(){this.open(null,null);this.lock.free()}
  remove(i,expected){
    const file=this.read(i);
    if(file.raw!==expected||!file.raw)throw Error('其他窗口已更改这份档案，请重新载入');
    const s=file.data?.scroll||file.ended;
    const marker={schema:8,state:'cleared',updated:Date.now(),revision:(s?.revision||0)+1,retired:s?.retired||[]};
    this.write(i,file.legacy?null:expected,JSON.stringify(marker));
  }
  import(i,text){
    check(text.length<=5000000);
    const target=this.read(i);check(target.raw===null);
    const data=validate(JSON.parse(text));
    check(data.scroll?.mode!=='permadeath');
    const g=restore(data),marker=target.marker?JSON.parse(target.marker):null;
    if(data.scroll)check(!marker?.retired.includes(data.scroll.id));
    g.passage??=new Passage(g);g.scroll=newScroll('normal',data.scroll?.layout??1);
    g.scroll.retired=marker?.retired??[];g.scroll.revision=(marker?.revision??0)+1;
    const safe=validate(snapshot(g));
    this.write(i,target.marker??null,JSON.stringify(safe));
  }
}
