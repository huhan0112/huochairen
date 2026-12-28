// node tests/field-frames.cjs dist/Inkbound.html name [runs] [frames per scene] [minutes before last scene]
// Edge, isolated offline context. Exactly two 120-Hz updates per painted frame.
// No forced spawns or kills. Use the level-cap example, immunity and a deterministic
// combat pilot so a death or an upgrade screen cannot turn a slow run into an easy one.
const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const [file='dist/Inkbound.html',name='field',runs=3,frames=420,minutes=5]=process.argv.slice(2);
const base=path.join(__dirname,'..'), save=JSON.parse(fs.readFileSync(path.join(base,'examples/Inkbound-100.json'),'utf8'));
const folder=path.join(base,'dist/checks/frames');fs.mkdirSync(folder,{recursive:true});
const tag=path.join(folder,path.basename(name));
const report={name,frames:+frames,minutes:+minutes,viewport:[1920,1080],runs:[],errors:[]};
const log=()=>fs.writeFileSync(tag+'.json',JSON.stringify(report,null,2));
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio','--enable-precise-memory-info']});
 try{
 report.browser=b.version();
 for(let run=0;run<+runs;run++){
   const page=await b.newPage({viewport:{width:report.viewport[0],height:report.viewport[1]},offline:true});
   page.on('pageerror',e=>report.errors.push(e.message));
   page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,200))});
   await page.addInitScript(s=>{localStorage.setItem('inkbound.scroll.hero.0',JSON.stringify(s))},save);
   await page.goto(pathToFileURL(path.resolve(file)).href+'?probe&gallery');
   await page.waitForSelector('canvas[data-gallery="1"]');await page.keyboard.press('1');await page.waitForFunction('ink.g?.run.level===100&&ink.sound.bank.size===28');
   const row={};report.runs.push(row);
   row.driver=await page.evaluate(()=>{
     const gl=document.createElement('canvas').getContext('webgl'),ext=gl?.getExtension('WEBGL_debug_renderer_info');
     // Rendering and asynchronous sound preparation cannot consume a
     // combat draw. Every run gets the same input and encounter stream.
     let z=1259787;
     const random=()=>((z=(Math.imul(1664525,z)+1013904223)>>>0)/4294967296);
     const nativeRandom=Math.random;
     const {g,renderer:r}=ink;
     g.p.immune=86400;
     window.part=async(mode,n,warm,paint)=>{
       const all=[],frames=()=>new Promise(resolve=>requestAnimationFrame(resolve));
       let before=null,slow=0,miss=0;
       const old=r.ground.tile;
       r.ground.tile=(x,y,t,sync)=>{if(sync&&!r.ground.cache.has(x+'|'+y))miss++;return old.call(r.ground,x,y,t,sync)};
       for(let i=-warm;i<n;i++){
         const t=i/60,a=t*.17+Math.sin(t*.43)*.34;
         const moving=mode==='moving'||mode==='march';
         const input={auto:mode!=='crowd',mx:moving?Math.cos(a):0,my:moving?Math.sin(a):0};
         let ts=paint?await frames():0;
         const t0=performance.now();
         Math.random=random;
         try{ink.step(2,input,false)}finally{Math.random=nativeRandom}
         const t1=performance.now();
         if(paint)ink.draw();
         const t2=performance.now();
         if(i>=0){
           all.push([paint?ts-before:0,t1-t0,t2-t1,t2-t0,g.foes.length,g.fx.particles.length,g.land.props.length,g.changed.size,r.ground.cache.size,g.fx.stains.length]);
           if(paint&&ts-before>33.5)slow++;
         }else miss=0;
         before=ts;
       }
       r.ground.tile=old;
       const stats=i=>{
         const v=all.map(q=>q[i]).sort((a,b)=>a-b),f=x=>+x.toFixed(2),pct=n=>f(v[Math.floor((v.length-1)*n)]);
         return {mean:f(v.reduce((a,b)=>a+b,0)/n),p50:pct(.5),p95:pct(.95),p99:pct(.99),max:f(v.at(-1))};
       };
       return {mode,n,frame:stats(0),tick:stats(1),submit:stats(2),cpu:stats(3),foes:stats(4),particles:stats(5),props:stats(6),changed:stats(7),cache:stats(8),stains:stats(9),slow,miss,heap:Math.round(performance.memory.usedJSHeapSize/1048576),clock:+g.time.toFixed(2),kills:g.stats.killed,edits:g.land.edits.size,pages:g.passage.pages.size,jobs:r.ground.jobs.size};
     };
     g.started=true;
     return ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
   });
   const trace=process.env.TRACE&&run===0?await page.context().newCDPSession(page):null;
   if(trace){await trace.send('Profiler.enable');await trace.send('Profiler.start')}
   for(const [key,mode] of [['crowd','crowd'],['battle','fight'],['moving','moving'],['march','march'],['late','fight']]){
     const res=row[key]=await page.evaluate(([mode,n,skip])=>part(mode,skip?skip:n,skip?0:120,!skip),[mode,+frames,key==='march'?+minutes*3600:0]);
     console.log(name,run,key,JSON.stringify({frame:res.frame,cpu:res.cpu,count:res.foes.mean,slow:res.slow,miss:res.miss,heap:res.heap,edits:res.edits}));log();
     if(!run&&key!=='march')await page.screenshot({path:tag+'-'+key+'.jpg',quality:88});
   }
   if(trace){fs.writeFileSync(tag+'-cpu.json',JSON.stringify((await trace.send('Profiler.stop')).profile))}
   await page.close();
 }
 if(report.errors.length)throw Error(report.errors.join(','));
 }finally{await b.close();log()}
})().catch(e=>{console.error(e);process.exitCode=1});
