// Run from project root, with playwright-core on NODE_PATH. No external server or player storage.
const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{createHash}=require('crypto');
const {gunzipSync}=require('node:zlib');
// Optional final argument: 1/2/3 for a fixed weapon, or "cycle" for one per pass.
const [file='dist/Inkbound.html',label='battle',engine='msedge',mode='live',passes='3',width='1920',height='1080',weapon='1']=process.argv.slice(2);
if(!['1','2','3','cycle'].includes(weapon)||!Number.isSafeInteger(+passes)||+passes<1)throw Error('Invalid weapon or pass count');
const target=path.resolve(file), game=pathToFileURL(target).href;
const out=path.resolve('dist/checks');
fs.mkdirSync(out,{recursive:true});
const save=JSON.parse(fs.readFileSync('examples/Inkbound-100.json','utf8'));
if(!/^[a-z0-9_-]+$/i.test(label))throw Error('Use a short alphanumeric report name');
const bytes=fs.readFileSync(target),hash=createHash('sha256').update(bytes).digest('hex');
const preview=bytes.subarray(0,1024).includes('name="inkbound-preview"');
const key=(preview?'inkbound.preview.':'inkbound.')+'scroll.hero.0';
(async()=>{
const b=await chromium.launch({channel:engine,headless:true,args:['--mute-audio',...(mode.includes('soft')?['--disable-gpu']:[])]});
try{
const report={game:hash,preview,engine,version:b.version(),mode,viewport:[+width,+height],trials:[],errors:[]};
for(let run=0;run<+passes;run++){
 const slot=weapon==='cycle'?run%3+1:+weapon;
 const p=await b.newPage({viewport:{width:+width,height:+height},offline:true});
 p.on('pageerror',err=>report.errors.push(err.message));
 p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
 p.on('request',r=>{if(/^https?:/i.test(r.url()))report.errors.push('Remote request')});
 p.on('requestfailed',r=>report.errors.push(r.failure()?.errorText||'Request failed'));
 await p.addInitScript(({data,key})=>{let z=4211;Math.random=()=>((z=(1664525*z+1013904223)>>>0)/4294967296);
   localStorage.setItem(key,JSON.stringify(data));
   window.lost=0;document.addEventListener('DOMContentLoaded',()=>document.querySelector('canvas').addEventListener('contextlost',()=>lost++));
 },{data:save,key});
 await p.goto(game+'?probe&gallery');
 await p.waitForSelector('canvas[data-gallery="1"]');
 await p.keyboard.press('1');
 // Older builds opened a v3 scroll directly. Current builds require consent.
 await p.waitForFunction(()=>window.ink?.g||document.querySelector('dialog[open]'));
 const upgrading=!await p.evaluate(()=>!!ink.g);
 if(upgrading){
   await p.getByRole('button',{name:'升级并继续',exact:true}).click();
   await p.waitForFunction(()=>!!window.ink?.g);
   const migrated=await p.evaluate(({key,data})=>{
     const d=JSON.parse(localStorage.getItem(key.replace('.hero.','.v8.hero.')));
     const raw=JSON.stringify(data),backup=key.replace('.hero.','.v8.hero.')+'.backup';
     return d?.schema===8&&d.scroll.mode==='normal'&&localStorage.getItem(key)===raw&&localStorage.getItem(backup)===raw;
   },{key,data:save});
   if(!migrated)throw Error('Expected a v8 scroll and an untouched v3 source');
 }
 if(await p.evaluate(()=>ink.g.run.level)!==100)throw Error('Missing level-100 fixture');
 await p.waitForFunction(()=>ink.sound.bank.has('cloth'));
 await p.keyboard.press(String(slot));
 const id=await p.evaluate(()=>{ink.step(1,null,false);return ink.g.p.weapon.id});
 if(id!==['stream','sun','moon'][slot-1])throw Error('Weapon change failed');
 await p.evaluate(async(mode)=>{
  const g=ink.g,r=ink.renderer;
  let z=7366;Math.random=()=>((z=(1664525*z+1013904223)>>>0)/4294967296);
  if(mode.includes('equal')){
    r.goalZoom=.73;g.p.immune=60;g.started=true;g.waves.phase=3;g.waves.left=48;
    ink.step(1,{},true);ink.step(6,{},true);ink.step(94,{},true);
  }
  g.started=true;g.p.immune=50;
  g.waves.phase=3;g.waves.left=48;
  const f=window.bench={samples:[]};
  const gl=document.createElement('canvas').getContext('webgl'),ext=gl?.getExtension('WEBGL_debug_renderer_info');
  f.driver=ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
  f.start=g.time;
  window.startBattle=()=>{
   const act=g.tick.bind(g),draw=r.draw.bind(r);
   let logic=0,stepCount=0,prev=0;
   g.tick=(dt,i)=>{const start=performance.now();act(dt,i);stepCount++;logic+=performance.now()-start;};
   r.draw=()=>{const t=performance.now();draw();const end=performance.now(),el=g.time-f.start;
    if(prev&&el>1.5)f.samples.push([end-prev,logic,end-t,stepCount,g.foes.length,g.fx.particles.length,g.feedback.numbers.length,g.time,g.stats.killed,g.land.props.length,g.fx.trails.length]);
    prev=end;logic=0;stepCount=0;
   };
   ink.loop.start();
  };
 },mode);
 if(mode.includes('equal')){
   // Offline simulation of the packaged level-100 example, from the original
   // build. Start each repeat from the same 180 enemies, even on lower caps.
   const fixture=gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures/crowd-180.json.gz'))).toString('utf8');
   if(JSON.parse(fixture).length!==180)throw Error('Expected 180 simulated enemies');
   await p.evaluate(raw=>{const g=ink.g;const list=JSON.parse(raw);g.foes=list;
      g.waves.update=()=>{};g.stats.killed=0;
      const reset=g.tick.bind(g);let last=0;
      g.tick=(dt,i)=>{reset(dt,i);if((g.time-last>1.3||g.foes.length<130)){last=g.time;g.foes=JSON.parse(raw)}};
      bench.start=g.time;
   },fixture);
 }
 const profile=mode.includes('trace')?await p.context().newCDPSession(p):null;
 if(profile){await profile.send('Profiler.enable');await profile.send('Profiler.start')}
 await p.mouse.move(+width*.74,+height*.48);await p.mouse.down();
 await p.evaluate(()=>startBattle());
 if(!mode.includes('equal')){
   await p.waitForTimeout(5750);await p.keyboard.down('d');await p.waitForTimeout(1350);await p.keyboard.press('Shift');
   await p.waitForTimeout(1650);await p.keyboard.up('d');await p.keyboard.down('w');await p.waitForTimeout(3050);
 }else await p.waitForTimeout(7950);
 const res=await p.evaluate(()=>{ink.loop.stop();const f=bench,t=ink.status(),r=ink.renderer;
 const n=f.samples.length;
 if(!n)throw Error('No frame samples recorded');
 function stats(i){const a=f.samples.map(v=>v[i]).sort((a,b)=>a-b),at=p=>+(a[Math.min(n-1,Math.floor(n*p))]||0).toFixed(2);
  return {mean:+(a.reduce((x,y)=>x+y,0)/n).toFixed(2),p50:at(.5),p95:at(.95),p99:at(.99),max:at(1)};}
 return {n,driver:f.driver,loss:lost,zoom:r.zoom,frame:stats(0),ticks:stats(1),submit:stats(2),steps:stats(3),foes:stats(4),particles:stats(5),props:stats(9),over33:f.samples.filter(a=>a[0]>33.4).length,over50:f.samples.filter(a=>a[0]>50).length,slow:f.samples.sort((a,b)=>b[0]-a[0]).slice(0,5),end:t.stats};
 });
 if(profile){
   const trace=(await profile.send('Profiler.stop')).profile;
   fs.writeFileSync(path.join(out,label+'-profile.json'),JSON.stringify(trace));
 }
 res.weapon=id;res.upgraded=upgrading;
 res.fps=+(1000/res.frame.mean).toFixed(1);
 if(res.loss||!res.foes.max||!res.end.strikes)throw Error('Invalid battle sample: lost canvas or no combat');
 report.trials.push(res);
 const row=JSON.stringify([run,res.n,res.frame,res.ticks.mean,res.submit.mean,res.foes.mean,res.over33,res.loss]);
 console.log(label,row);fs.writeFileSync(path.join(out,label+'.json'),JSON.stringify(report,null,2));await p.close();
}
if(report.errors.length)throw Error(report.errors.join(';'));
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
