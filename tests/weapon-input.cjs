// node tests/weapon-input.cjs [dist/Inkbound.html] [dist/checks/weapon-input]
// Requires playwright-core via node_modules or NODE_PATH. Defaults to Chrome,
// or set STORY_CHANNEL=msedge to run with Edge.
// The packaged guest page receives actual browser input. The only probe command
// used is ink.step(n, null, render): null lets the game's input router read it.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto');
const {chromium}=require('playwright-core');
const file=path.resolve(process.argv[2]||'dist/Inkbound.html');
const out=path.resolve(process.argv[3]||'dist/checks/weapon-input');
const viewport={width:1440,height:810},hz=120,seed='weapon-input';
const matrix=[
  ['1','stream','青溪','截流','掠江','回雪',4,7],
  ['2','sun','落日','落星','断岭','撼地',5,8],
  ['3','moon','寒月','双飞','剪影','双月',4,7]
];
const report={file:path.basename(file),viewport,hz,seed,guest:true,quiet:true,offline:true,
  note:'Frame numbers measure simulation ticks after input, not physical keyboard or display latency.',
  actions:[],charges:[],held:[],checks:[],errors:[]};
const round=x=>Math.round(x*100)/100;
async function hash(){
  const d=createHash('sha256');for await(const chunk of fs.createReadStream(file))d.update(chunk);
  return d.digest('hex');
}
// Capture only public combat state, never a save payload or a storage value.
function snapshot(){
  const {p,stats,time}=ink.g,a=p.action,c=a?.cut;
  return {frame:Math.round(time*120),weapon:p.weapon.id,action:a?.kind||null,name:c?.name||null,slot:c?.slot||null,
    strikes:stats.strikes,hits:stats.hits,pass:a?.pass??null,charge:c?.charged||0,full:!!a?.full,
    held:p.chargeHeld,elapsed:a?.t||0,readyIn:{...p.cooldown},queued:p.pendingSkill?.slot||null,
    notice:Object.fromEntries(['q','e'].map(k=>[k,p.skillNotice[k]?.kind||null])),
    x:p.x,y:p.y,level:ink.g.run.level,guest:!ink.g.scroll,quiet:ink.g.quiet,
    skills:!!ink.g.run.choices,paused:ink.status().pause};
}
async function exercise(page){
  const read=()=>page.evaluate(snapshot),press=key=>page.keyboard.press(key);
  const step=(n=1,render=false)=>page.evaluate(([n,render])=>ink.step(n,null,render),[n,render]);
  const shot=async name=>{await step(0,true);await page.screenshot({path:path.join(out,name+'.png')})};
  const mouse=()=>page.mouse.click(1120,395);
  const rest=async n=>{await step(n);const v=await read();assert.equal(v.action,null);assert(!v.paused&&!v.skills);return v};
  // Record the actual sampled brush paths and wrists. A simulation tick with
  // a buffered key is not a cast, and a trail opening is not a confirmed hit.
  async function chronicle(before,expected,key,cool,started=1){
    const first=await read();assert.equal(first.name,expected);assert.equal(first.action,'attack');
    assert.equal(first.frame-before.frame,started);assert.equal(first.strikes,before.strikes+1);
    assert.equal(first.slot,key);if(key)assert.equal(first.readyIn[key],cool);
    const capture=expected==='撼地'?.68:before.weapon==='moon'?.665:expected==='断岭'?.56:.43;
    const part=await page.evaluate(({start,capture})=>{
      const g=ink.g,a=g.p.action,passes=[],wrists=[];
      let trail=null,active=null,shock=false,apex=false,guardBreak=!!a.cut.breach;
      for(let i=0;i<250&&g.p.action===a;i++){
        const n=Math.round(g.time*120)-start,u=a.t/a.dur;
        if(a.trail?.path.length){
          trail??=n;
          if(u>=a.window[0]&&u<=a.window[1]){
            active??=n;
            if(!passes.includes(a.pass)){passes.push(a.pass);wrists.push(a.trail.left?'left':'right')}
          }
        }
        if(a.shock?.r>0)shock=true;
        if(u>=capture){apex=true;break}
        ink.step(1,null,false);
      }
      return {trail,active,passes,wrists,shock,apex,guardBreak,turn:!!a.cut.turn,thrust:!!a.cut.thrust};
    },{start:before.frame,capture});
    assert(part.apex&&part.trail&&part.active,expected+' lacked a live edge');
    assert.deepEqual(part.passes,before.weapon==='moon'?[0,1]:[0]);
    if(before.weapon==='moon')assert.deepEqual(part.wrists,['left','right']);
    if(expected==='撼地')assert(part.shock);if(expected==='断岭')assert(part.guardBreak);
    if(expected==='掠江')assert(part.thrust);if(['回雪','双月'].includes(expected))assert(part.turn);
    const id=first.charge?'charge-'+first.charge:before.weapon+'-'+(key||'mouse');
    await shot(id);
    await page.evaluate(()=>{for(let n=0;n<260&&ink.g.p.action;n++)ink.step(1,null,false)});
    const end=await read();assert.equal(end.action,null);assert.equal(end.strikes,first.strikes);
    const row={weapon:first.weapon,input:first.charge?'Space up':key?.toUpperCase()||'Mouse1',name:first.name,
      startTick:first.frame-before.frame,trailTick:part.trail,activeTick:part.active,idleTick:end.frame-before.frame,
      wrists:part.wrists,shock:part.shock,breach:part.guardBreak,advance:round(Math.hypot(end.x-before.x,end.y-before.y)),
      contacts:end.hits-before.hits,cooldown:cool||0,screenshot:id+'.png'};
    report.actions.push(row);console.log('PASS',first.name,JSON.stringify(row));
    if(key){
      // Repeating a cooling skill must show the rejection on the pressed slot only.
      await press(key);await step();const denied=await read();
      assert.equal(denied.notice[key],'blocked');assert.equal(denied.strikes,end.strikes);
      assert.equal(denied.action,null);assert.equal(denied.queued,null);
      if(key==='q'&&first.weapon==='stream')await shot('cooldown-denied');
    }
  }
  async function charge(hold,expected,automatic=false){
    const before=await rest(50);assert.equal(before.weapon,'sun');
    await page.keyboard.down('Space');await step();const start=await read();
    assert.equal(start.action,'charge');assert.equal(start.frame-before.frame,1);
    await step(hold-1);const held=await read();assert(held.held&&held.action==='charge');
    assert.equal(held.full,hold>=96);assert.equal(held.strikes,before.strikes);
    if(hold===96)await shot('sun-full');if(hold===30)await shot('sun-partial');
    if(!automatic)await page.keyboard.up('Space');await step();const release=await read();
    assert.equal(release.frame-held.frame,1);assert.equal(release.charge,expected);
    if(automatic){assert(release.held);await page.keyboard.up('Space')}
    if(!expected){assert.equal(release.action,'lower');assert.equal(release.strikes,before.strikes)}
    else{
      const name=expected===2?'破岳 · 满蓄':'破岳 · 蓄势';assert.equal(release.name,name);
      assert.equal(release.strikes,before.strikes+1);
      if(hold===30||hold===96)await chronicle(held,name,null,0);
    }
    const end=await rest(160);assert.equal(end.strikes,before.strikes+Number(!!expected));
    report.charges.push({holdTicks:hold,holdMs:round(hold*1000/hz),automatic,chargeStartTick:1,releaseTick:hold+1,
      action:release.name||release.action,full:held.full,strikes:end.strikes-before.strikes});
    check('落日 Space '+hold+' ticks → '+(release.name||release.action)+(automatic?' (automatic)':''));
  }
  const boot=await read();assert(boot.guest&&boot.quiet);assert.equal(boot.frame,0);assert.equal(boot.strikes,0);
  assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),[]);
  await page.mouse.move(1120,395);await shot('opening');
  for(const [digit,weapon,name,basic,q,e,qCD,eCD] of matrix){
    await press(digit);await step();assert.equal((await read()).weapon,weapon);
    const ready=await rest(1000);assert.equal(ready.readyIn.q+ready.readyIn.e,0);
    await shot(weapon+'-ready');
    for(const [key,title,cool] of [[null,basic,0],['q',q,qCD],['e',e,eCD]]){
      const before=await read();assert.equal(before.action,null);
      if(key)await press(key);else await mouse();
      const sent=await read();assert.equal(sent.frame,before.frame);assert.equal(sent.action,null);
      await step();await chronicle(before,title,key,cool);
    }
    if(weapon==='sun'){
      for(const [hold,expected] of [[29,0],[30,1],[95,1],[96,2],[168,2]])await charge(hold,expected,hold===168);
      await page.keyboard.down('Space');await step(52);const held=await read();assert.equal(held.action,'charge');
      await press('Shift');await step();const cancelled=await read();assert.equal(cancelled.action,'dash');
      await page.keyboard.up('Space');const settled=await rest(110);assert.equal(settled.strikes,held.strikes);
      check('Shift interrupts charge without releasing a strike');
    }else{
      const before=await rest(80);await page.keyboard.down('Space');await step(100);await page.keyboard.up('Space');
      const end=await rest(1);assert.equal(end.strikes,before.strikes);check(name+' ignores heavy charge');
    }
    await rest(320);await page.mouse.down();const chain=await page.evaluate(()=>{
      const g=ink.g,rows=[];let strikes=g.stats.strikes;
      for(let i=1;i<=240;i++){
        ink.step(1,null,false);
        if(g.stats.strikes!==strikes){rows.push([i,g.p.action.cut.name]);strikes=g.stats.strikes}
      }
      return rows;
    });
    await page.mouse.up();const released=await read();assert.equal(chain[0][1],basic);assert(chain.length>=3);
    assert(chain.every(([,title],i)=>!i||title!==chain[i-1][1]));
    const done=await rest(250);assert.equal(done.strikes,released.strikes);
    report.held.push({weapon,ticks:240,chain});check(name+' held 2 s, '+chain.length+' starts, release stops chain');
  }
  // A skill tapped during a fresh normal attack is acknowledged before it can cast.
  await press('1');await step();await rest(1000);await mouse();await step(4);
  const before=await read();assert.equal(before.name,'截流');await press('q');await step();
  const queued=await read();assert.equal(queued.name,before.name);assert.equal(queued.queued,'q');assert.equal(queued.readyIn.q,0);
  await shot('queued-q');await page.evaluate(()=>{for(let i=0;i<120&&ink.g.p.pendingSkill;i++)ink.step(1,null,false)});
  const cast=await read();assert.equal(cast.name,'掠江');assert.equal(cast.strikes,before.strikes+1);assert.equal(cast.readyIn.q,4);
  report.bufferedQ={acceptedTick:queued.frame-before.frame,castTick:cast.frame-before.frame};
  check('Q buffered during normal cut, cooldown begins only on cast');
  const final=await rest(140);assert(final.guest&&final.quiet);assert.equal(final.level,1);
  assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),[]);check('guest storage remained empty');
}
function check(message){report.checks.push(message);console.log('PASS',message)}
// Reopen a fresh, slotless field with the actual starting swordsman. Wait for
// his observed tell, never assume a spawn, impact tick or enemy health roll.
async function contact(page,muted=false){
  const step=n=>page.evaluate(n=>ink.step(n,null,false),n);
  const snap=()=>page.evaluate(()=>{
    const {time,p,stats,foes,quiet,scroll}=ink.g,e=foes[0];
    return {tick:Math.round(time*120),guest:!scroll,quiet,weapon:p.weapon.id,hp:p.hp,intent:p.intent,links:p.links,
      action:p.action?.kind,cut:p.action?.cut?.name,parries:stats.parries,counters:stats.counters,
      foeId:e?.id,foeMove:e?.move?.kind,foeHp:e?.hp,posture:e?.posture||0};
  });
  const shoot=async name=>{
    await page.evaluate(()=>ink.step(0,null,true));await page.screenshot({path:path.join(out,name+'.png')});
  };
  await page.mouse.move(1120,415);await page.keyboard.down('d');await step(10);await page.keyboard.up('d');
  await page.waitForFunction(()=>ink.sound.ctx?.state==='running'&&ink.sound.bank.has('clink'));
  if(muted){
    await page.keyboard.press('m');
    if(!await page.evaluate(()=>ink.g.fx.reduced))await page.keyboard.press('v');
  }
  // Blur must discard a pending right click. Focus during pause keeps the
  // audio bus closed and cannot advance the guard, even with manual steps.
  await page.mouse.click(1120,415,{button:'right'});
  assert.equal(await page.evaluate(()=>{window.dispatchEvent(new Event('blur'));return ink.sound.paused}),true);
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await step(1);const held=await snap();assert.equal(held.action,undefined);
  await page.keyboard.press('p');
  await page.evaluate(()=>{for(const event of ['blur','focus'])window.dispatchEvent(new Event(event))});
  await step(60);assert.equal((await snap()).tick,held.tick);
  assert.equal(await page.evaluate(()=>ink.sound.paused),true);
  await page.keyboard.press('p');
  assert.deepEqual(await page.evaluate(()=>[ink.sound.paused,ink.sound.muted]),[false,muted]);
  await page.evaluate(()=>{
    for(let i=0;i<700;i++){
      const e=ink.g.foes[0];
      if(e?.state==='wind'&&e.timer<=.17)return;
      ink.step(1,null,false);
    }
    throw Error('Starting swordsman never reached a guardable tell');
  });
  const before=await snap();assert(before.guest&&!before.quiet);
  assert.equal(before.foeMove,'knife');assert.equal(before.intent,0);assert.equal(before.weapon,'stream');
  await page.mouse.click(1120,415,{button:'right'});await step(1);assert.equal((await snap()).action,'guard');
  const audio=await page.evaluate(async()=>{
    const {sound}=ink;
    // Observe the separate parry send and the game mix without routing a
    // second signal to the speakers. The browser itself stays silent.
    const probes=[sound.parry,sound.volume].map(bus=>{
      const node=sound.ctx.createAnalyser();node.fftSize=8192;bus.connect(node);
      return {bus,node,samples:new Float32Array(node.fftSize),peak:0};
    });
    ink.step(20,null,false);
    for(let i=0;i<12;i++){
      await new Promise(resolve=>setTimeout(resolve,16));
      for(const v of probes){
        v.node.getFloatTimeDomainData(v.samples);
        for(const sample of v.samples)v.peak=Math.max(v.peak,Math.abs(sample));
      }
    }
    for(const v of probes)v.bus.disconnect(v.node);
    return {muted:sound.muted,reduced:ink.g.fx.reduced,parry:sound.last.has('parry'),
      gainDb:20*Math.log10(sound.parry.gain.value),ticks:Math.round(ink.g.p.action.deflected*120),
      sendPeak:probes[0].peak,mixPeak:probes[1].peak};
  });
  const parry=await snap();
  assert.equal(parry.hp,before.hp);assert.equal(parry.parries,1);assert.equal(parry.intent,1);
  assert(audio.ticks>=19&&audio.ticks<=21);
  assert(Math.abs(audio.gainDb-5)<.01,`Expected +5 dB parry gain, got ${audio.gainDb} dB`);
  assert.equal(audio.parry,!muted);
  if(muted){
    assert(audio.reduced);assert.equal(audio.sendPeak,0);assert.equal(audio.mixPeak,0);
    assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),[]);
    report.mutedParry=audio;check('muted reduced-motion retry parries once with silent output');return;
  }
  assert(audio.sendPeak>.001&&audio.mixPeak>.001);
  report.parryAudio=audio;check('blur discards right click, pause holds time and a late-window parry reaches the mix');
  await shoot('stream-parry');
  await page.mouse.click(1120,415);
  await page.evaluate(()=>{for(let i=0;i<120&&!ink.g.stats.counters;i++)ink.step(1,null,false)});
  const answer=await snap();assert.equal(answer.foeId,before.foeId);assert.equal(answer.counters,1);
  assert.equal(answer.intent,0);assert.equal(answer.cut,'折水');assert(answer.foeHp<before.foeHp&&answer.posture>0);
  await shoot('stream-counter');check('青溪 parry earns intent, 折水 consumes it on a live target');
  await page.keyboard.press('3');
  await page.evaluate(()=>{for(let i=0;i<100&&ink.g.p.weapon.id!=='moon';i++)ink.step(1,null,false)});
  const swap=await snap();assert.equal(swap.weapon,'moon');assert.equal(swap.links,0);
  await page.mouse.down();
  await page.evaluate(()=>{for(let i=0;i<200&&!ink.g.p.links;i++)ink.step(1,null,false)});
  await page.mouse.up();const link=await snap();
  assert.equal(link.foeId,swap.foeId);assert(link.links>0&&link.foeHp<swap.foeHp);
  await shoot('moon-link');check('寒月 hits the same enemy and earns 连锋');
  assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),[]);
  report.contact={before,parry,answer,swap,link};
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});report.sha256=await hash();
  const browser=await chromium.launch({channel:process.env.STORY_CHANNEL||'chrome',headless:true,args:['--mute-audio']});
  report.browser=browser.version();let page;
  try{
    const context=await browser.newContext({viewport,offline:true});page=await context.newPage();
    page.on('pageerror',err=>report.errors.push(err.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
    page.on('request',req=>{if(/^https?:/i.test(req.url()))report.errors.push('Remote request '+req.url())});
    page.on('requestfailed',req=>report.errors.push(req.failure()?.errorText||'request failed'));
    for(const [mode,run] of [['&quiet',exercise],['',contact],['',p=>contact(p,true)]]){
      await page.goto(pathToFileURL(file).href+'?probe'+mode+'&seed='+seed,{timeout:90000});
      await page.waitForSelector('canvas[data-ready="1"]',{timeout:90000});await run(page);
    }
    assert.deepEqual(report.errors,[]);report.ok=true;
  }catch(err){
    report.ok=false;report.failure=err.stack;
    if(page){report.last=await page.evaluate(snapshot).catch(()=>null);await page.screenshot({path:path.join(out,'failure.png')}).catch(()=>{})}
    throw err;
  }finally{
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
