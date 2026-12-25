// Runs in the isolated Playwright page. No storage values, player coordinates
// or URLs are copied into the trace. Blank and game use the same wall clock.
module.exports=async function sample({seconds,pilot,trace}){
  const blank=pilot==='blank',g=blank?null:ink.g, canvas=document.querySelector(blank?'canvas':'#scroll');
  const fill=blank?canvas.getContext('2d'):null;
  const t0=performance.now(),origin=g?.time||0,initialKills=g?.stats.killed||0;
  const time=()=>performance.now()-t0,round=n=>Math.round(n*100)/100;
  const stats=a=>{
    const v=a.slice().sort((a,b)=>a-b),at=k=>round(v[Math.floor((v.length-1)*k)]||0);
    return {n:v.length,p50:at(.5),p95:at(.95),p99:at(.99),max:at(1)};
  };
  const total=[],wall=[],cpu=[],enemies=[],first=[],last=[],slow=[],events=[],heap=[];
  const durations={};
  let r,losses=0,rebuilds=0,segment=0,start=0,offset=0,paint=0,prev,prevNow=0;
  let q=0,e=0,switches=0,lastSkill,held='',phase=-1,previousCast=null,previousCPU=0;
  let thisFrame=0,tick=0,priorTick=0,lastEvent=0,priorEvent=0;
  const gameTime=()=>g?round(g.time-origin):null;
  const event=(type,at=time(),ms=0)=>{
    events.push({type,ms:round(at),cost:round(ms),game:gameTime()});
    if(ms)(durations[type]??=[]).push(ms);
  };
  const key=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
  const tap=k=>{key(k,true);key(k,false)};
  for(const k of ['blur','focus'])window.addEventListener(k,()=>event(k));
  document.addEventListener('visibilitychange',()=>event(document.visibilityState));
  canvas.addEventListener('contextlost',()=>{losses++;event('contextlost')});
  canvas.addEventListener('contextrestored',()=>event('contextrestored'));
  if(g){
    g.p.immune=86400;
    if(trace){
      window.addEventListener('inkbound:save',({detail})=>{
        event(detail.ok?'save':'save-failed',detail.at-t0,detail.cost);
      });
      // The start of Passage.snapshot precedes the storage write. This span
      // excludes packing world edits if they changed. Time the write separately.
      let saving;
      const snapshot=g.passage.snapshot;
      g.passage.snapshot=function(){saving=time();return snapshot.call(this)};
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        const a=time();
        try{return write.call(this,k,v)}
        finally{
          if(k==='inkbound.scroll.hero.0'||k==='inkbound.preview.scroll.hero.0'){
            event('storage',a,time()-a);
            if(saving!=null)event('serialize+write',saving,time()-saving);
            saving=null;
          }
        }
      };
      const update=g.tick,stream=g.land.stream;
      g.tick=function(dt,input){
        const a=time();update.call(this,dt,input);tick+=time()-a;
      };
      g.land.stream=function(...args){
        const a=time(),old=this.key;stream.apply(this,args);
        if(this.key!==old)event('stream',a,time()-a);
      };
    }
  }
  function bindRenderer(){
    if(blank||ink.renderer===r)return;
    const changed=!!r;
    r=ink.renderer;
    const draw=r.draw;
    r.draw=function(){
      const a=time();draw.call(this);const ms=time()-a;
      cpu.push(ms);thisFrame+=ms;
    };
    if(trace){
      const tile=r.ground.tile;
      r.ground.tile=function(i,j,at,blocking){
        if(!blocking||this.cache.has(i+'|'+j))return tile.call(this,i,j,at,blocking);
        const a=time(),result=tile.call(this,i,j,at,blocking);
        event('blocking-tile',a,time()-a);return result;
      };
    }
    if(changed){
      rebuilds++;event('renderer-replaced');
      canvas.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'mouse',button:0,buttons:1,
        clientX:1550,clientY:517,bubbles:true,cancelable:true}));
      if(held)key(held,true);
    }
  }
  bindRenderer();
  const attackSeen=new WeakSet();
  function pilotFrame(elapsed){
    if(g.lastSkill&&lastSkill!==g.lastSkill){lastSkill=g.lastSkill;lastSkill.cut.slot==='q'?q++:e++}
    const next=Math.floor(elapsed/6);
    if(phase!==next){
      if(held)key(held,false);
      phase=next;held=['','KeyD','','KeyS','','KeyA','','KeyW'][phase%8];
      if(held)key(held,true);
      if(phase%3===0){tap('Digit'+(1+Math.floor(phase/3)%3));switches++}
    }
    if(pilot==='skills'&&!g.p.pendingSkill){
      if(!g.p.cooldown.e)tap('KeyE');
      else if(!g.p.cooldown.q)tap('KeyQ');
    }
    if(trace){
      for(const f of g.foes)if(f.move?.kind==='charge'&&f.state==='wind'&&!attackSeen.has(f.move)){
        attackSeen.add(f.move);event('charge');
      }
      if(previousCast!==g.lastSkill){
        previousCast=g.lastSkill;
        if(previousCast)event('skill-'+previousCast.cut.slot);
      }
    }
    enemies.push(g.foes.length);
  }
  return new Promise((resolve,reject)=>{
    function frame(ts){
      try{
        const now=time(),elapsed=now/1000;
        bindRenderer();
        if(prev!=null){
          const ms=ts-prev,callback=now-prevNow;
          total.push(ms);wall.push(callback);
          if(elapsed<=300)first.push(ms);
          if(elapsed>=seconds-300)last.push(ms);
          // Record rAF timestamp and main-thread arrival separately. Work
          // submitted in the previous frame can be presented one frame later.
          if(ms>100||callback>100){
            slow.push({at:round(now),frame:round(ms),callback:round(callback),game:gameTime(),
              lateFrame:ms>100,lateCallback:callback>100,
              draw:[round(previousCPU),round(thisFrame)],tick:[round(priorTick),round(tick)],
              charge:g?.foes.filter(f=>!f.dead&&f.move?.kind==='charge'&&f.state==='wind').length||0,
              related:events.slice(priorEvent).map(v=>v.type),visible:!document.hidden});
          }
        }
        priorEvent=lastEvent;lastEvent=events.length;prev=ts;prevNow=now;
        previousCPU=thisFrame;thisFrame=0;priorTick=tick;tick=0;
        if(blank){
          fill.fillStyle=total.length%2?'#152d24':'#a4bbb7';fill.fillRect(0,0,canvas.width,canvas.height);
        }else pilotFrame(elapsed);
        if(now-start>=15000||elapsed>=seconds&&now-start>=500){
          const memory=performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null;
          if(memory!=null)heap.push(memory);
          window.sampleField({segment:++segment,wall:round(elapsed),game:gameTime(),frame:stats(total.slice(offset)),
            submit:stats(cpu.slice(paint)),enemies:stats(enemies.slice(offset)),heapMB:memory,slow:slow.length,
            cache:r?.ground.cache.size,jobs:r?.ground.jobs.size,changes:g?.changed.size,edits:g?.land.edits.size,
            pages:g?.passage.pages.size,particles:g?.fx.particles.length,stains:g?.fx.stains.length,
            kills:g?g.stats.killed-initialKills:null,q,e,focused:document.hasFocus(),hidden:document.hidden});
          offset=total.length;paint=cpu.length;start=now;
        }
        if(elapsed<seconds){requestAnimationFrame(frame);return}
        if(held)key(held,false);
        const early=stats(first),late=stats(last);
        resolve({events,slow,summary:{wall:round(elapsed),game:gameTime(),kills:g?g.stats.killed-initialKills:null,
          strikes:g?.stats.strikes,q,e,switches,losses,rebuilds,frame:stats(total),callback:stats(wall),
          submit:stats(cpu),enemies:stats(enemies),early,late,
          changePct:seconds>=600&&early.p95?round(100*(late.p95/early.p95-1)):null,
          heapMB:heap.length?[heap[0],heap[heap.length-1],Math.max(...heap)]:null,
          slow:slow.filter(s=>s.lateFrame).length,slowCallbacks:slow.filter(s=>s.lateCallback).length,
          costs:Object.fromEntries(Object.entries(durations).map(([k,v])=>[k,stats(v)]))}});
      }catch(error){reject(error)}
    }
    requestAnimationFrame(frame);
  });
};
