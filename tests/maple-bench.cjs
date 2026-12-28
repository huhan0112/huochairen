// From repo root, with playwright-core on NODE_PATH:
// node tests/maple-bench.cjs [dist/Inkbound.html] [msedge|chrome] [passes] [endurance seconds]
// Set HEADED=1 for visible runs. Example: HEADED=1 node tests/maple-bench.cjs dist/Inkbound.html msedge 1 1800
// Probe mode runs two 120 Hz ticks per rAF. Endurance uses the same page and
// retries the ember seal after each natural loss, measuring elapsed wall time.
// Set BASELINE=1 only for a comparison with an older build lacking HUD fixes.
// Results go to stdout only. No persistent browser profile or external server.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright-core');
const [file='dist/Inkbound.html',channel='msedge',passes='1',duration='0']=process.argv.slice(2);
const headless=process.env.HEADED!=='1',viewport={width:1920,height:1080};
const pilot=fs.readFileSync('tests/duel-input.mjs','utf8').replace('export function duelInput','window.duelInput=function');
const raw=execFileSync(process.execPath,['tests/maple-fixture.mjs'],{encoding:'utf8'});
const header=Buffer.alloc(1024),fd=fs.openSync(file,'r');
try{fs.readSync(fd,header)}finally{fs.closeSync(fd)}
const preview=header.includes('name="inkbound-preview"');
const legacy=(preview?'inkbound.preview.':'inkbound.')+'scroll.hero.0';
assert.ok(Number.isSafeInteger(+passes)&&+passes>0);
assert.ok(Number.isSafeInteger(+duration)&&+duration>=0);

async function trial(ctx){
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.on('requestfailed',r=>errors.push(r.failure()?.errorText||'Request failed'));
  page.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push('Remote request')});
  await page.addInitScript(({legacy,raw})=>{
    localStorage.setItem(legacy,raw);
    window.metrics={lost:0,hidden:0,decoded:[],saves:[],plateDecode:[],tileReads:[]};
    document.addEventListener('contextlost',e=>{if(e.isTrusted)metrics.lost++},true);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)metrics.hidden++});
    window.addEventListener('inkbound:save',e=>metrics.saves.push(e.detail.cost));
    const decode=HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode=async function(){
      const t=performance.now();
      await decode.call(this);
      metrics.decoded.push(performance.now()-t);
    };
    const bitmap=window.createImageBitmap;
    if(bitmap)window.createImageBitmap=async function(...args){
      const t=performance.now(),img=await bitmap.apply(this,args);
      if(img.width===1536&&img.height===1024)metrics.plateDecode.push(performance.now()-t);
      return img;
    };
    const read=CanvasRenderingContext2D.prototype.getImageData;
    CanvasRenderingContext2D.prototype.getImageData=function(...args){
      if(this.canvas.width!==192||this.canvas.height!==192)return read.apply(this,args);
      const t=performance.now(),pixels=read.apply(this,args);
      metrics.tileReads.push(performance.now()-t);return pixels;
    };
  },{legacy,raw});
  await page.goto(pathToFileURL(path.resolve(file)).href+'?probe&gallery&inspect&trace&reveal',{timeout:90000});
  if(!headless)await page.bringToFront();
  await page.locator('#scroll[data-gallery="1"]').waitFor({state:'attached',timeout:90000});
  await page.addScriptTag({content:pilot});
  const press=k=>page.keyboard.press(k);
  await press('1');
  await page.getByRole('button',{name:'升级并继续',exact:true}).click();
  await page.waitForFunction(()=>window.ink?.g?.run.level===60);
  await page.evaluate(()=>{metrics.decoded.length=0;metrics.open=performance.now()});
  await press('f');
  await page.locator('#page[data-ready="1"]').waitFor({timeout:60000});
  const result=await page.evaluate(async({seconds,headless,baseline})=>{
    const a=ink.valley,root=document.querySelector('#maple').shadowRoot;
    const round=x=>+x.toFixed(2),frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const check=(ok,msg)=>{if(!ok)throw Error(msg)};
    const key=code=>{
      for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code,bubbles:true,cancelable:true}));
    };
    const stats=values=>{
      if(!values.length)return null;
      const v=[...values].sort((a,b)=>a-b),pct=p=>round(v[Math.ceil(v.length*p)-1]);
      return {n:v.length,p50:pct(.5),p95:pct(.95),p99:pct(.99),max:pct(1)};
    };
    const unit=(fn)=>{
      const start=performance.now();fn();return round(performance.now()-start);
    };
    const transitions={firstOpen:round(performance.now()-metrics.open),decode:stats(metrics.decoded)};
    const fieldClock=ink.g.time,cache=ink.renderer.ground.cache.size;
    check(a.scene==='home'&&!a.state.travel.guest,'Expected isolated normal scroll at the shrine');
    key('Digit3');key('KeyF');
    check(a.scene==='intro','Intro missing');
    transitions.intro=unit(()=>a.advanceIntro(1.25));
    transitions.firstFight=unit(()=>key('Space'));
    check(a.scene==='fight'&&a.game.tier===2,'Wrong first difficulty');
    const canvas=root.querySelector('#play'),context=canvas.getContext('2d').getContextAttributes();
    canvas.addEventListener('contextlost',e=>{if(e.isTrusted)metrics.lost++});
    const gl=document.createElement('canvas').getContext('webgl'),ext=gl?.getExtension('WEBGL_debug_renderer_info');
    const driver=ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    // Audio pitch and asynchronous sample preparation use Math.random and
    // wall-clock throttling. They must not perturb encounter or reward rolls.
    const nativeRandom=Math.random,play=ink.sound.play;
    ink.sound.play=function(...args){
      const random=Math.random;Math.random=nativeRandom;
      try{return play.apply(this,args)}finally{Math.random=random}
    };
    const report=rows=>Object.fromEntries(['raf','cpu','step','paintAndHud','foes','particles','trails','numbers','ghosts','stains','fieldCache'].map((k,i)=>[k,stats(rows.map(r=>r[i]))]));
    const run=async(n,attack,endurance=null)=>{
      const g=a.game,s={},samples=[],groups={};
      let seed=7366,state,previous=await frame(),tickMs=0,writes=0;
      const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
      const observer=new MutationObserver(changes=>writes+=changes.length);
      observer.observe(root.getElementById('arena'),{subtree:true,childList:true,attributes:true});
      const step=g.step;
      g.step=function(input){
        const start=performance.now();step.call(this,input);tickMs+=performance.now()-start;
      };
      for(let i=0;i<n&&a.scene==='fight';i++){
        if(i%4===0)state=attack&&!(endurance&&g.waves.boss)?duelInput(g,2,s):{mx:0,my:0};
        const label=attack?(g.waves.defeated?'closing':g.waves.boss?'boss':'guards'):'ember';
        tickMs=0;
        const start=performance.now();
        Math.random=random;
        try{a.step(2,{...state,evade:i%4===0?state.evade:null})}finally{Math.random=nativeRandom}
        const cost=performance.now()-start,ts=await frame();
        const ms=ts-previous;previous=ts;
        const row=[ms,cost,tickMs,cost-tickMs,g.foes.filter(e=>!e.dead).length,g.fx.particles.length,
          g.fx.trails.length,g.feedback.numbers.length,g.fx.ghosts.length,g.fx.stains.length,ink.renderer.ground.cache.size];
        if(endurance){
          if(endurance(row,ts))break;
          continue;
        }
        samples.push(row);(groups[label]??=[]).push(row);
      }
      observer.disconnect();g.step=step;
      if(endurance)return;
      return {all:report(samples),groups:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,report(v)])),
        writes,over33:samples.filter(r=>r[0]>33.4).length,over50:samples.filter(r=>r[0]>50).length};
    };
    const ember=await run(180,false);
    check(ember.all.foes.max===3&&a.game.ring===672,'Missing ember guards or changed arena');
    check(root.getElementById('hp').textContent===Math.ceil(a.game.p.hp)+' / '+a.game.p.maxHP,'Stale HP');
    key('KeyP');
    const stopped=a.game.time;a.step(8);
    check(a.scene==='paused'&&a.game.time===stopped,'Clock advanced while paused');
    transitions.resume=unit(()=>key('KeyP'));
    check(a.scene==='fight','Resume failed');
    a.step(16000,{mx:0,my:0});
    check(a.scene==='lost'&&a.state.book.total===0,'Loss changed the book');
    const old=a.game;
    transitions.retry=unit(()=>key('KeyF'));
    check(a.scene==='fight'&&a.game!==old&&!a.game.time&&!a.game.fx.particles.length,'Retry leaked fight or FX');
    let endurance=null;
    if(seconds){
      const start=await frame(),intervals=[],first=[],last=[],retries=[],frames=[],rows=[];
      let wall=0,segment=0,unfocused=0;
      const add=(row,ts)=>{
        wall=(ts-start)/1000;
        if(!document.hasFocus())unfocused++;
        check(!document.hidden&&(headless||unfocused===0),'Endurance window lost foreground');
        rows.push(row);frames.push(row[0]);
        if(wall<=300)first.push(row[0]);
        if(wall>=seconds-300)last.push(row[0]);
        if(wall-segment>=15||wall>=seconds){
          intervals.push({at:round(wall),retries:retries.length,heapMB:performance.memory?
            round(performance.memory.usedJSHeapSize/1048576):null,...report(rows)});
          rows.length=0;segment=wall;
        }
        return wall>=seconds;
      };
      while(wall<seconds){
        await run(10800,true,add);
        if(wall>=seconds&&a.scene==='fight')break;
        check(a.scene==='lost'&&!a.state.book.total,'Expected natural loss without rewards');
        retries.push(unit(()=>key('KeyF')));
        check(a.scene==='fight'&&!a.game.time&&!a.game.fx.particles.length,'Dirty retry');
      }
      const early=stats(first),late=stats(last);
      endurance={wall:round(wall),unfocused,retryMs:stats(retries),intervals,raf:stats(frames),early,late,
        p95ChangePct:seconds>=600?round(100*(late.p95/early.p95-1)):null};
    }
    if(endurance){
      key('KeyP');root.querySelector('#result [data-home]').click();key('KeyF');key('Space');
      check(a.scene==='fight'&&!a.game.time,'Endurance exit failed');
    }
    key('KeyV');a.step(120,{mx:0,my:0});check(a.game.fx.reduced,'Reduced FX not enabled');key('KeyV');
    // Dispatch synthetic lifecycle events separately from native loss counts.
    const original=a.game,at=original.time,restoring=performance.now();
    canvas.dispatchEvent(new Event('contextlost'));a.step(24);
    check(a.interrupted&&original.time===at,'Lost surface did not stop the clock');
    canvas.dispatchEvent(new Event('contextrestored'));
    while(a.interrupted&&performance.now()-restoring<15000)await frame();
    check(!a.interrupted&&a.game===original&&original.time===at,'Recovery restarted or advanced the encounter');
    transitions.syntheticRestore=round(performance.now()-restoring);
    key('KeyP');root.querySelector('#result [data-home]').click();key('Escape');
    check(a.scene==='away','Failed to leave');
    transitions.reopen=unit(()=>key('KeyF'));
    check(ink.valley===a&&a.scene==='home','Duplicate shrine controller or failed re-entry');
    key('Digit1');key('KeyF');key('Space');
    check(a.game.tier===0&&a.scene==='fight','Wrong second difficulty');
    metrics.tileReads.length=0;
    const fight=await run(5400,true);
    check(a.scene==='settling','Victory skipped drop flight');
    const layer=root.getElementById('dropFlight'),wonAt=a.game.time;
    if(!baseline)check(layer&&!layer.hidden&&layer.width===canvas.width&&layer.height===canvas.height,
      'Reward canvas must cover the final battle frame');
    const reveal=[],dropCpu=[],start=await frame();
    let ts=start;
    while(ts-start<580){
      dropCpu.push(unit(()=>a.reveal(ts-start)));
      const next=await frame();reveal.push(next-ts);ts=next;
    }
    transitions.dropFlight=stats(reveal);
    transitions.dropCpu=stats(dropCpu);
    check(a.game.time===wonAt&&a.state.book.total===1,'Drop animation advanced the fight or duplicated settlement');
    transitions.plateDecode=stats(metrics.plateDecode);
    transitions.firstWinTileReads=metrics.tileReads.map(round);
    transitions.summary=unit(()=>key('KeyF'));
    if(!baseline)check(layer.hidden&&!layer.width&&!layer.height,'Reward canvas retained after skip');
    check(a.scene==='won'&&a.state.book.total===1&&a.game.reward.length===2&&fight.groups.boss,'Missing boss or first victory');
    check(root.getElementById('clock').textContent==='成'&&root.getElementById('bossLife').hidden,'Stale boss meter');
    const herb=root.querySelector('#result .note .herb svg')?.getBoundingClientRect();
    const herbSize=herb?[round(herb.width),round(herb.height)]:null;
    if(!baseline){
      check(!context.willReadFrequently,'Battle canvas forced to use readback mode');
      check(herbSize?.every(v=>v>=20&&v<=56),'Missing or oversized herb icon');
      check(ember.writes<ember.all.raf.n&&fight.writes<fight.all.raf.n,'HUD rewritten on unchanged frames');
    }
    const final={time:round(a.game.time),stats:a.game.stats,rewards:a.game.reward.map(x=>x.id)};
    transitions.leave=unit(()=>key('KeyF'));
    check(a.scene==='away'&&ink.g.time===fieldClock,'Field clock advanced under the overlay');
    check(ink.renderer.ground.cache.size===cache,'Field cache changed during the trial');
    return {context,driver,transitions,ember,fight,final,herbSize,endurance,saves:stats(metrics.saves),lost:metrics.lost,hidden:metrics.hidden};
  },{seconds:+duration,headless,baseline:process.env.BASELINE==='1'});
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),legacy),raw);
  assert.equal(result.lost,0);assert.equal(result.hidden,0);assert.deepEqual(errors,[]);
  return result;
}
(async()=>{
  const browser=await chromium.launch({channel,headless,args:['--mute-audio']});
  try{
    let expected;
    for(let pass=1;pass<=+passes;pass++){
      const ctx=await browser.newContext({offline:true,viewport,reducedMotion:'no-preference'});
      try{
        const result=await trial(ctx);
        expected??=result.final;
        assert.deepEqual(result.final,expected,'Fixed inputs must give identical results across passes');
        console.log(JSON.stringify({channel,version:browser.version(),viewport,headless,preview,pass,seed:'Jade',rng:7366,...result}));
      }finally{await ctx.close()}
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
