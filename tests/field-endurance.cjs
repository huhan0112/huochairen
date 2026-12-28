// node tests/field-endurance.cjs dist/Inkbound.html label 1800 skills chrome [--visible] [--trace]
// The only gameplay override is immunity on an isolated level-100 example.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core'),sample=require('./field-sampler.cjs');
const args=process.argv.slice(2);
const [file='dist/Inkbound.html',name='endurance',secs='300',pilot='skills',channel='msedge']=args.filter(a=>!a.startsWith('--'));
const seconds=Number(secs),visible=args.includes('--visible'),trace=args.includes('--trace');
const seed=Number(args.find(a=>a.startsWith('--seed='))?.slice(7)??1259787);
if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid seed');
if(!['skills','basic','blank'].includes(pilot)||!Number.isFinite(seconds)||seconds<1)throw Error('Invalid pilot or duration');
const base=path.join(__dirname,'..'),folder=path.join(base,'dist/checks/frames');
fs.mkdirSync(folder,{recursive:true});
const tag=path.join(folder,path.basename(name)),viewport={width:1920,height:1080};
const record={name,channel,seconds,pilot,visible,trace,seed,viewport,intervals:[],errors:[],requests:[]};
const save=()=>fs.writeFileSync(tag+'.json',JSON.stringify(record,null,2));
(async()=>{
  const browser=await chromium.launch({channel,headless:!visible,args:['--mute-audio','--enable-precise-memory-info',...(visible?['--window-position=60,40','--window-size=1980,1190','--disable-features=CalculateNativeWinOcclusion']:[])]});
  try{
    record.browser=browser.version();
    const p=await browser.newPage({offline:true,viewport});
    if(visible)await p.bringToFront();
    p.on('pageerror',e=>record.errors.push(e.message.slice(0,200)));
    p.on('console',m=>{if(m.type()==='error')record.errors.push(m.text().slice(0,120))});
    p.on('request',r=>{if(/^(https?|wss?):/.test(r.url()))record.requests.push(new URL(r.url()).origin)});
    await p.exposeFunction('sampleField',row=>{
      record.intervals.push(row);save();
      console.log(name,row.wall,'P95',row.frame.p95,'heap',row.heapMB,'slow',row.slow);
    });
    if(pilot==='blank'){
      await p.setContent('<style>body{margin:0}</style><canvas width="1920" height="1080"></canvas>');
    }else{
      // A new, non-persistent browser context for every run. Seed only
      // the namespace compiled into the requested file.
      const head=Buffer.alloc(512),fd=fs.openSync(path.resolve(file),'r');
      try{fs.readSync(fd,head)}finally{fs.closeSync(fd)}
      record.preview=head.includes('<meta name="inkbound-preview"');
      const slot=record.preview?'inkbound.preview.scroll.hero.0':'inkbound.scroll.hero.0';
      await p.addInitScript(({slot,raw})=>localStorage.setItem(slot,raw),{
        slot,raw:fs.readFileSync(path.join(base,'examples/Inkbound-100.json'),'utf8')});
      // Match the starting random stream without changing spawn or damage rules.
      await p.addInitScript(s=>{let z=s;Math.random=()=>((z=(Math.imul(1664525,z)+1013904223)>>>0)/4294967296)},seed);
      await p.goto(pathToFileURL(path.resolve(file)).href+'?inspect&gallery'+(trace?'&trace':''));
      await p.waitForSelector('canvas[data-gallery="1"]',{timeout:60000});
      await p.keyboard.press('1');await p.waitForFunction(()=>window.ink?.g?.run.level===100);
      await p.mouse.move(1550,517);await p.mouse.down();
    }
    record.device=await p.evaluate(()=>{
      const gl=document.createElement('canvas').getContext('webgl'),ext=gl?.getExtension('WEBGL_debug_renderer_info');
      return {driver:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),dpr:devicePixelRatio,
        screen:[screen.width,screen.height],size:[innerWidth,innerHeight],focused:document.hasFocus(),
        version:document.querySelector('meta[name=application-version]')?.content};
    });
    record.startedAt=new Date().toISOString();save();
    // A hidden or suspended tab must not leave an unattended run blocked.
    const watchdog=setTimeout(()=>browser.close().catch(()=>{}),(seconds*1.25+90)*1000);
    try{Object.assign(record,await p.evaluate(sample,{seconds,pilot,trace}))}
    finally{clearTimeout(watchdog)}
    const r=record.summary;
    if(pilot!=='blank'){await p.mouse.up();await p.screenshot({path:tag+'.jpg',quality:89})}
    console.log(name,JSON.stringify(r));
    if(record.errors.length||record.requests.length||!r.frame.n||r.wall<seconds||
      record.events.some(x=>x.type==='hidden'||x.type==='save-failed'))
      throw Error('Incomplete or hidden sample, see JSON');
    if(pilot!=='blank'&&(!r.kills&&seconds>=15||r.game<seconds*.6||pilot==='skills'&&(!r.q||!r.e)
      ||!r.submit.n||record.intervals.some(s=>!s.submit.n)))throw Error('Incomplete combat run');
    record.complete=true;
  }catch(e){record.failure=String(e).slice(0,300);throw e}
  finally{save();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
