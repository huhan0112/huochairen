// node tests/field-endurance.cjs dist/Inkbound.html label seconds [skills|basic|blank] [msedge|chrome]
// Real clock, normal renderer, no fast-forward or enemy overrides. Only the
// level-100 example player's immunity is extended to keep the workload live.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const [file='dist/Inkbound.html',name='endurance',seconds='300',pilot='skills',channel='msedge']=process.argv.slice(2);
const base=path.join(__dirname,'..'),folder=path.join(base,'dist/checks/frames');
fs.mkdirSync(folder,{recursive:true});
const tag=path.join(folder,path.basename(name));
if(!['skills','basic','blank'].includes(pilot)||!Number.isFinite(+seconds)||+seconds<1)throw Error('Specify a pilot and a positive duration');
const record={name,channel,seconds:+seconds,pilot,intervals:[],events:[],errors:[],requests:[]};
const save=()=>fs.writeFileSync(tag+'.json',JSON.stringify(record,null,2));
(async()=>{
  const browser=await chromium.launch({channel,headless:true,args:['--mute-audio','--enable-precise-memory-info']});
  try{
    record.browser=browser.version();
    const p=await browser.newPage({offline:true,viewport:{width:1920,height:1080}});
    p.on('pageerror',e=>record.errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')record.errors.push(m.text().slice(0,120))});
    p.on('request',r=>{if(/^(https?|wss?):/.test(r.url()))record.requests.push(r.url().slice(0,150))});
    if(pilot==='blank'){
      // Isolate a stuck compositor or host display from the simulation. No
      // game assets, page navigation, network requests or storage activity.
      await p.setContent('<canvas width="1920" height="1080"></canvas>');
      record.summary=await p.evaluate(seconds=>new Promise(resolve=>{
        const c=document.querySelector('canvas').getContext('2d');
        const values=[],slow=[];let start,last;
        function frame(ts){
          start??=ts;
          if(last!==undefined){
            const ms=ts-last;values.push(ms);
            if(ms>100)slow.push([+(ts-start).toFixed(1),+ms.toFixed(1)]);
          }
          last=ts;
          c.fillStyle=values.length%2?'#152d24':'#a4bbb7';c.fillRect(0,0,1920,1080);
          if(ts-start<seconds*1000)return requestAnimationFrame(frame);
          values.sort((a,b)=>a-b);
          const pct=q=>+values[Math.floor((values.length-1)*q)].toFixed(1);
          resolve({n:values.length,p50:pct(.5),p95:pct(.95),p99:pct(.99),max:pct(1),slow});
        }
        requestAnimationFrame(frame);
      }),+seconds);
      console.log(name,JSON.stringify(record.summary));return;
    }
    await p.addInitScript(raw=>localStorage.setItem('inkbound.scroll.hero.0',raw),fs.readFileSync(path.join(base,'examples/Inkbound-100.json'),'utf8'));
    await p.goto(pathToFileURL(path.resolve(file)).href+'?inspect&gallery');
    await p.waitForSelector('canvas[data-ready="1"]');await p.keyboard.press('1');
    await p.waitForFunction('ink.g?.run.level===100');
    await p.mouse.move(1550,517);await p.mouse.down();
    await p.exposeFunction('fieldEvent',event=>{record.events.push(event);save();console.log(name,'event',JSON.stringify(event))});
    await p.exposeFunction('sampleField',row=>{record.intervals.push(row);save();console.log(name,JSON.stringify(row))});
    record.summary=await p.evaluate(async({seconds,pilot})=>{
      const {g}=ink;
      const canvas=document.querySelector('canvas[data-ready="1"]');
      g.p.immune=86400;
      const start=performance.now(),before=g.time,kills=g.stats.killed;
      const total=[],cpu=[],peaks=[],slow=[];
      let r=null,losses=0,rebuilds=0;
      let prev=0,from=start,segment=0,offset=0,paint=0,turn=-1,held='',q=0,e=0,switches=0,last;
      const f=n=>Math.round(n*100)/100;
      const stats=a=>{
        const v=a.slice().sort((a,b)=>a-b),at=k=>f(v[Math.floor((v.length-1)*k)]||0);
        return {n:v.length,p50:at(.5),p95:at(.95),p99:at(.99),max:at(1)};
      };
      const key=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
      const tap=code=>{key(code,true);key(code,false)};
      const log=type=>window.fieldEvent({type,wall:f((performance.now()-start)/1000),game:f(g.time-before)});
      canvas.addEventListener('contextlost',()=>{losses++;log('contextlost')});
      canvas.addEventListener('contextrestored',()=>log('contextrestored'));
      // A device reset can replace the Renderer while retaining the Game.
      // Rebind both the timer and cache counters and re-issue the held input
      // previously cleared by the game's focus / canvas recovery path.
      function watchRenderer(){
        if(ink.renderer===r)return;
        const changed=!!r;
        r=ink.renderer;
        const draw=r.draw.bind(r);
        r.draw=()=>{const t=performance.now();draw();cpu.push(performance.now()-t)};
        if(changed){
          rebuilds++;log('renderer-replaced');
          canvas.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'mouse',button:0,buttons:1,
            clientX:1550,clientY:517,bubbles:true,cancelable:true}));
          if(held)key(held,true);
        }
      }
      watchRenderer();
      return new Promise(resolve=>{
        function frame(ts){
          watchRenderer();
          const now=performance.now(),elapsed=(now-start)/1000;
          if(prev){
            const diff=ts-prev;total.push(diff);if(diff>100)slow.push([f(elapsed),f(diff)]);
          }
          prev=ts;
          if(g.lastSkill&&last!==g.lastSkill){last=g.lastSkill;last.cut.slot==='q'?q++:e++}
          const phase=Math.floor(elapsed/6);
          if(turn!==phase){
            if(held)key(held,false);
            turn=phase;
            held=['','KeyD','','KeyS','','KeyA','','KeyW'][turn%8];
            if(held)key(held,true);
            if(phase%3===0){tap('Digit'+(1+Math.floor(phase/3)%3));switches++}
          }
          if(pilot==='skills'&&g.p.cooldown){
            if(!g.p.pendingSkill){
              if(!g.p.cooldown.e)tap('KeyE');
              else if(!g.p.cooldown.q)tap('KeyQ');
            }
          }
          peaks.push(g.foes.length);
          if(now-from>=15000||elapsed>=seconds&&now-from>=1000){
            window.sampleField({wall:f(elapsed),game:f(g.time-before),frame:stats(total.slice(offset)),submit:stats(cpu.slice(paint)),
              enemies:stats(peaks.slice(offset)),heapMB:Math.round(performance.memory.usedJSHeapSize/1048576),
              cache:r.ground.cache.size,jobs:r.ground.jobs.size,changes:g.changed.size,edits:g.land.edits.size,
              pages:g.passage.pages.size,particles:g.fx.particles.length,stains:g.fx.stains.length,
              kills:g.stats.killed-kills,q,e,segment:++segment});
            from=now;offset=total.length;paint=cpu.length;
          }
          if(elapsed<seconds){requestAnimationFrame(frame);return}
          if(held)key(held,false);
          resolve({wall:f(elapsed),game:f(g.time-before),kills:g.stats.killed-kills,strikes:g.stats.strikes,
            q,e,switches,losses,rebuilds,frame:stats(total),submit:stats(cpu),enemies:stats(peaks),slow});
        }
        requestAnimationFrame(frame);
      });
    },{seconds:+seconds,pilot});
    await p.mouse.up();await p.screenshot({path:tag+'.jpg',quality:89});
    const r=record.summary;console.log(JSON.stringify({...r,slow:r.slow.length}));
    if(record.requests.length||record.errors.length||!r.kills||r.game<+seconds*.6||pilot==='skills'&&(!r.q||!r.e))throw Error('Incomplete endurance run');
    if(!r.submit.n||record.intervals.some(s=>!s.submit.n))throw Error('No field draws in one or more intervals');
  }finally{save();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
