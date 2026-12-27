// Slot metadata lives outside the simulation. Temporary games never acquire it.
export const modeName=m=>m==='permadeath'?'绝命画卷':'普通画卷';
export function identity(){
  if(globalThis.crypto?.randomUUID)return globalThis.crypto.randomUUID();
  return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);
}
export function newScroll(mode='normal',layout=1){
  return {id:identity(),mode,layout,revision:0,receipt:'',retired:[]};
}
const idOK=id=>typeof id==='string'&&/^[a-z0-9-]{12,80}$/i.test(id);
const whole=n=>Number.isSafeInteger(n)&&n>=0;
const stamp=n=>whole(n)&&n<=9e14;
const clean=(s,n)=>typeof s==='string'&&s.length<=n&&!/[\u0000-\u001f]/.test(s);
export function validScroll(s){
  return !!s&&idOK(s.id)&&['normal','permadeath'].includes(s.mode)&&[1,2].includes(s.layout)&&
    whole(s.revision)&&clean(s.receipt,220)&&Array.isArray(s.retired)&&s.retired.every(idOK)&&
    new Set(s.retired).size===s.retired.length&&!s.retired.includes(s.id);
}
export function validMarker(d){
  if(d?.schema!==8||!stamp(d.updated)||!whole(d.revision)||!Array.isArray(d.retired)||
    !d.retired.every(idOK)||new Set(d.retired).size!==d.retired.length||d.run||d.hp||d.scroll)return false;
  if(d.state==='cleared')return true;
  return d.state==='ended'&&idOK(d.id)&&d.retired.includes(d.id)&&clean(d.cause,48)&&
    (d.brief===true||whole(d.level)&&d.level>=1&&d.level<=100&&(d.world===undefined||whole(d.world)&&d.world<=3)&&whole(d.kills)&&
      whole(d.elapsed)&&clean(d.zone,40)&&Array.isArray(d.ranks)&&d.ranks.every(n=>[10,20,30].includes(n)));
}
const injuries=new Map([
  ['slash','刀锋'],['thrust','突刺'],['quake','震地'],['rush','冲撞'],['arrow','流矢'],['fissure','地裂'],['maple','落枫'],
  ['knife','短刀'],['pounce','狐影突进'],['shield','盾撞'],['sweep','横扫'],['charge','冲撞']
]);
export function injuryName(cause){
  if(!clean(cause,48))return '墨灵';
  return injuries.get(cause)??(/^\p{Script=Han}+(?:·\p{Script=Han}+)*$/u.test(cause)?cause:'墨灵');
}
export function biography(g){
  const {p,land,scroll:s,passage:pass}=g,zone=land.atlas.sample(p.x,p.y).zone;
  const names={field:'平野',hills:'山岭',forest:'林地',bowl:'盆地',bamboo:'竹海',maple:'丹枫谷'};
  return {schema:8,state:'ended',id:s.id,updated:Date.now(),revision:s.revision+1,retired:[...s.retired,s.id],
    level:g.run.level,...(g.saga?.world?{world:g.saga.world}:{}),zone:zone.name||names[zone.type]||'山野',cause:injuryName(g.lastInjury),
    elapsed:Math.floor(g.time),kills:g.stats.killed,ranks:[pass?.done&&10,pass?.volumes.wind.advanced&&20,pass?.volumes.forge.advanced&&30].filter(Boolean)};
}

// One live writer per slot. File URLs may lack Web Locks. In that case a
// short-lived owner token fences suspended pages, with raw CAS on every write.
export class SlotLock{
  constructor(storage){this.storage=storage}
  async take(key){
    if(this.release)return false;
    const name=key+'.writer',locks=globalThis.navigator?.locks;
    if(locks?.request){
      try{
        return await new Promise((resolve,reject)=>{
          locks.request(name,{ifAvailable:true},lock=>{
            if(!lock){resolve(false);return}
            return new Promise(done=>{this.key=key;this.release=done;resolve(true)});
          }).catch(reject);
        });
      }catch{ /* Some offline origins reject Web Locks. */ }
    }
    const token=identity(),store=this.storage;
    const read=()=>JSON.parse(store.getItem(name)||'null');
    if(read()?.until>Date.now())return false;
    const renew=()=>store.setItem(name,JSON.stringify({token,until:Date.now()+30000}));
    renew();
    this.owns=()=>{
      const lease=read();
      return lease?.token===token&&lease.until>Date.now();
    };
    if(!this.owns()){this.owns=null;return false}
    // A throttled tab cannot revive an expired lease. In particular, a
    // delayed heartbeat must never replace the new owner's token.
    const timer=setInterval(()=>{
      try{if(this.owns?.()){renew();return}}catch{}
      clearInterval(timer);
    },9000);
    this.key=key;this.release=()=>{
      clearInterval(timer);
      try{if(this.owns?.())store.removeItem(name)}catch{}
    };
    return true;
  }
  free(){
    this.release?.();this.release=this.key=this.owns=null;
  }
}
