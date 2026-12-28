// NODE_PATH points to an external playwright-core installation.
// node tests/realm-recovery-browser.cjs [dist/Inkbound.html] [msedge|chrome]
// Run again with dist/preview-integration/Inkbound.html. Each realm starts
// in a fresh offline context with a generated, bare, high-stat level 19/29
// scroll at its gate. Only XP and the clock are supplied in the page. The
// pilot reads actor positions and attack times, then sends real browser input.
// This is an automated recovery check, not a human difficulty/route test.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const [file='dist/Inkbound.html',channel=process.env.STORY_CHANNEL||'msedge',out]=process.argv.slice(2);
const viewport={width:1440,height:810},seed='scroll-bridge';
const header=Buffer.alloc(1024),fd=fs.openSync(file,'r');
try{fs.readSync(fd,header)}finally{fs.closeSync(fd)}
const preview=header.includes('name="inkbound-preview"');
const key=(preview?'inkbound.preview.':'inkbound.')+'scroll.v8.hero.0';
const url=pathToFileURL(path.resolve(file)).href+'?probe&gallery&seed='+seed;
const checks=[];
function pass(label){checks.push(label);console.log('PASS',label)}

async function fixture(b){
  const {Archive}=await import('../src/archive.js'),{Game}=await import('../src/game.js');
  const {Journey}=await import('../src/growth.js'),{FieldKit}=await import('../src/field-kit.js');
  const {Passage}=await import('../src/passage.js'),{newScroll}=await import('../src/scroll-record.js');
  const g=new Game({seed,wide:true,quiet:true});
  g.scroll=newScroll(b.id==='wind'?'normal':'permadeath',2);
  g.run=new Journey({history:Array.from({length:b.level-2},(_,i)=>[i<9?0:1,3])});
  g.p.hp=g.p.maxHP=g.run.stats.life;
  new FieldKit().attach(g);g.passage=new Passage(g);
  const gate=g.passage.gates[b.id];
  Object.assign(g.p,{x:gate.x,y:gate.y+72});g.passage.observe(g);
  const data=new Map(),a=new Archive({
    getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)
  });
  a.open(0,null);a.save(g,'create');
  return a.read(0).raw;
}

// Observe at 10 Hz. Use the battle camera's projection to send the mouse
// through the canvas, and the same keyboard controls as a player.
async function fight(p,room){
  const {frame}=await import('../src/realms/camera.js'),{DEPTH,AIM_LIFT}=await import('../src/math.js');
  const held=new Set();
  const hold=async(k,want)=>{
    if(held.has(k)===want)return;
    if(want){await p.keyboard.down(k);held.add(k)}
    else{await p.keyboard.up(k);held.delete(k)}
  };
  await p.keyboard.press('2');
  try{
    for(let i=0;i<900;i++){
      const state=await p.evaluate(i=>{
        if(i)ink.step(12,null,i%5===0);
        const {scene,game:g,view}=ink.expedition,{p,book,cam,time}=g;
        const near=e=>Math.hypot(e.x-p.x,e.y-p.y);
        const e=g.foes.filter(e=>!e.dead).sort((a,b)=>near(a)-near(b))[0];
        const {left,top,width,height}=view.rect;
        return {scene,book,cam:{x:cam.x,y:cam.y,arenaZoom:cam.arenaZoom},time,room:g.room,
          x:p.x,y:p.y,left,top,width,height,angle:e?Math.atan2(e.y-p.y,e.x-p.x):0,
          d:e?near(e):0,hazard:e?.plan?.hit-time,flag:g.flag,dash:p.dashCD,
          hits:g.stats.hits,phase:g.phase,cracks:g.cracks,method:g.breakMethod,hp:p.hp};
      },i);
      assert.equal(state.room,room);
      if(state.scene!=='battle'){
        if(state.scene==='paused'){
          const reason=await p.evaluate(()=>({
            reason:ink.expedition.q('.pauseReason')?.textContent,focused:document.hasFocus(),
            hidden:document.hidden,surfaceLost:ink.expedition.surfaceLost
          }));
          assert.fail('Unexpected pause '+JSON.stringify({room,time:state.time,...reason}));
        }
        assert.notEqual(state.scene,'lost',JSON.stringify(state));
        assert.ok(state.hits>0);
        if(room===2){
          assert.equal(state.phase,2);
          if(state.book)assert.ok(state.cracks>=2);else assert.ok(state.method);
        }
        console.log('COMBAT',room+1,state.time.toFixed(1)+'s',state.hits+' hits',state.method||state.cracks);
        return state.scene;
      }
      const {angle:a,d,hazard,flag,dash,x,y,left,top,width,height}=state;
      const alpha=Math.round(a/(Math.PI/4))*Math.PI/4;
      const mx=d>64?Math.cos(alpha):0,my=d>64?Math.sin(alpha):0;
      await hold('a',mx<-.5);await hold('d',mx>.5);await hold('w',my<-.5);await hold('s',my>.5);
      if(d){
        const f=frame(state);
        const u=f.x+(x+Math.cos(a)*74)*f.w,v=f.y+((y+Math.sin(a)*74)*DEPTH-AIM_LIFT)*f.h;
        await p.mouse.move(left+u*width/1440,top+v*height/810);
      }
      await hold('j',d>0&&d<150);
      if(i%60===2)await p.keyboard.press('q');
      if(i%60===24)await p.keyboard.press('e');
      if(!dash&&(hazard<.21&&hazard>.05||flag&&d<130))await p.keyboard.press('Shift');
    }
    throw Error('Encounter timed out');
  }finally{for(const k of held)await p.keyboard.up(k)}
}

async function verify(ctx,b){
  const {need}=await import('../src/growth.js');
  const p=await ctx.newPage(),errors=[],raw=await fixture(b),initial=JSON.parse(raw);
  p.setDefaultTimeout(12000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('requestfailed',r=>errors.push(r.failure()?.errorText||'Request failed'));
  p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push('Remote request')});
  await p.addInitScript(({raw,key})=>{
    if(location.protocol!=='file:'||window!==top)return;
    if(!sessionStorage.getItem('fixture')){
      if(localStorage.length)throw Error('Expected empty test storage');
      localStorage.setItem(key,raw);sessionStorage.setItem('fixture','installed');
    }
  },{raw,key});
  const press=k=>p.keyboard.press(k),step=n=>p.evaluate(n=>ink.step(n),n);
  const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const scene=()=>p.evaluate(()=>ink.expedition.scene);
  const action=id=>p.locator(`#expedition [data-do="${id}"]`);
  const stamps=()=>p.locator('#expedition .realmProgress b').allTextContents();
  const shot=async name=>{
    const icons=p.locator('#expedition .realmProgress .token');
    assert.equal(await icons.count(),3);
    assert.ok(await icons.evaluateAll(nodes=>nodes.every(el=>
      getComputedStyle(el).backgroundImage.startsWith('url("data:image/png')&&el.offsetWidth>0
    )),'Each seal needs the embedded relic atlas');
    if(!out)return;
    fs.mkdirSync(out,{recursive:true});
    await p.screenshot({path:path.join(out,`${b.id}-${name}.jpg`),quality:90});
  };
  const retry=p.getByRole('button',{name:'重试保存',exact:true});
  const live=()=>p.evaluate(id=>{
    const {g}=ink,x=g.passage.volumes[id];
    return [g.scroll.id,g.run.level,g.stats.downs,x.seals,x.advanced,g.run.xp,g.run.choices];
  },b.id);
  const enter=async(reload=false)=>{
    if(reload)await p.reload({timeout:90000});else await p.goto(url,{timeout:90000});
    await p.bringToFront();
    await p.locator('#scroll[data-gallery="1"]').waitFor({state:'attached',timeout:90000});
    await p.locator('#gallery [data-slot="0"]').waitFor();
    if(!reload)assert.deepEqual(await read(),initial);
    await press('1');await p.waitForFunction(()=>!!window.ink?.g);
    // Existing saves without a saga resume into the mainline ledger once.
    // Close that informational overlay before exercising the gate controls.
    if(await p.locator('#jianghu-ledger:not([hidden])').count())await press('Escape');
    assert.equal(await p.evaluate(()=>!!document.querySelector('meta[name="inkbound-preview"]')),preview);
  };
  const admit=async room=>{
    await press('f');assert.equal(await scene(),b.id);
    assert.equal(await action('admit').textContent(),'进入'+b.rooms[room][0]);
    await action('admit').click();assert.equal(await scene(),'battle');
    assert.equal(await p.evaluate(()=>ink.expedition.game.room),room);
  };
  // Reject two consecutive writes at the native storage boundary. Save the
  // attempted payloads to compare the actual retries, including growth cards.
  const fault=tag=>p.evaluate(({key,tag})=>{
    const set=Storage.prototype.setItem;
    window.attempts=[];
    Storage.prototype.setItem=function(k,v){
      if(this===localStorage&&k===key){
        const data=JSON.parse(v);
        if(data.scroll.receipt.endsWith('/'+tag)){
          attempts.push(data);
          if(attempts.length<3)throw new DOMException('Test quota failure','QuotaExceededError');
          Storage.prototype.setItem=set;
        }
      }
      return set.call(this,k,v);
    };
  },{key,tag});
  const recover=async(before,expected)=>{
    for(let n=1;n<=2;n++){
      await retry.waitFor();await press('f');await press('Escape');await step(8);
      assert.deepEqual(await read(),before);assert.deepEqual(await live(),expected);
      assert.equal(await p.evaluate(()=>attempts.length),n);
      await retry.click();
    }
    await retry.waitFor({state:'hidden'});
    const attempts=await p.evaluate(()=>window.attempts);
    assert.equal(attempts.length,3);
    for(const data of attempts){
      assert.equal(data.scroll.revision,before.scroll.revision+1);
      assert.deepEqual(data.run,attempts[0].run);
      assert.deepEqual(data.passage,attempts[0].passage);
    }
    return attempts[2];
  };
  await enter();
  const id=initial.scroll.id,rank=b.level;
  assert.deepEqual(await live(),[id,rank-1,0,0,false,0,null]);
  await press('f');assert.equal(await action('admit').isDisabled(),true);await press('Escape');
  await p.evaluate(amount=>{ink.g.run.earn(amount);ink.step(80)},need(rank-1)+need(rank)+123);
  await press('1');await step(60);
  const expected=[id,rank,0,0,false,need(rank)+123,null];
  assert.deepEqual(await live(),expected);
  await admit(0);
  await press('p');assert.equal(await scene(),'paused');
  assert.deepEqual(await stamps(),['本关','未过关','未过关']);
  await press('p');
  // A lost canvas must not permit blind input, even if the player presses P.
  await p.evaluate(()=>{
    window.previousArena=ink.expedition.canvas;
    previousArena.dispatchEvent(new Event('contextlost'));
  });
  assert.equal(await scene(),'paused');assert.ok(await action('resume').isDisabled());
  await press('p');await step(120);
  assert.equal(await p.evaluate(()=>ink.expedition.game.time),0);
  await p.evaluate(()=>previousArena.dispatchEvent(new Event('contextrestored')));
  assert.equal(await scene(),'paused');assert.ok(await action('resume').isEnabled());
  await press('p');
  await p.mouse.click(710,316);await step(90);
  assert.ok(await p.evaluate(()=>ink.expedition.game.stats.strikes>0));
  await step(24000);
  assert.equal(await scene(),'lost');assert.deepEqual(await live(),expected);
  assert.deepEqual(await stamps(),['可重试','未过关','未过关']);
  await shot('retry');
  await action('retry').click();
  await p.evaluate(()=>previousArena.dispatchEvent(new Event('contextlost')));
  assert.equal(await scene(),'battle','A retired canvas cannot pause a retry');
  assert.deepEqual(await p.evaluate(()=>{
    const {game:g}=ink.expedition;return [g.room,g.p.hp===g.p.maxHP,g.stats.downs];
  }),[0,true,0]);
  pass(`${b.name} ${initial.scroll.mode} ${rank-1}→${rank}，门槛、暂停、自然败退和满血重试`);
  const first=await read();
  await fault('realm/'+b.id+'/0');
  assert.equal(await fight(p,0),'unwritten');
  assert.deepEqual(await stamps(),['待保存','未过关','未过关']);
  const recorded=await recover(first,expected);
  assert.equal(await scene(),'won');assert.deepEqual(await read(),recorded);
  assert.deepEqual(await stamps(),['已入卷','下一关','未过关']);
  expected[3]=1;assert.deepEqual(await live(),expected);
  assert.equal(recorded.passage.volumes[b.id].seals,1);
  await press('f');await step(36);
  assert.equal(await p.evaluate(()=>ink.expedition.game.room),1);
  await enter(true);assert.deepEqual(await live(),expected);
  await admit(1);
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
  assert.equal(await scene(),'paused');
  assert.match(await p.locator('#expedition .pauseReason').textContent(),/窗口失去焦点/);
  assert.ok((await p.locator('#expedition .returnNotice').textContent()).includes(b.rooms[1][0]));
  assert.deepEqual(await stamps(),['已入卷','本关','未过关']);
  const clocks=()=>p.evaluate(id=>[ink.expedition.game.time,ink.g.passage.volumes[id].elapsed],b.id);
  const frozen=await clocks();await step(240);assert.deepEqual(await clocks(),frozen);
  await shot('resume');
  await press('p');assert.equal(await scene(),'battle');
  pass(`${b.name} 首胜两次配额失败回滚，重试写入一次，第二关中断重载后可续`);
  assert.equal(await fight(p,1),'won');
  expected[3]=3;assert.deepEqual(await live(),expected);
  await action('nextRoom').click();assert.equal(await scene(),'intro');
  await press('Space');assert.equal(await scene(),'battle');
  assert.equal(await fight(p,2),'won');
  assert.deepEqual(await stamps(),['已入卷','已入卷','已入卷']);
  await shot('complete');
  expected[3]=7;assert.deepEqual(await live(),expected);
  await press('f');
  const amounts=p.locator('#expedition .realmLedger .amount');
  assert.deepEqual(await amounts.allTextContents(),b.rooms.map(r=>r[2]+' / '+r[2]));
  const before=await read();
  assert.equal(before.passage.volumes[b.id].seals,7);
  await action('breakRealm').click();await fault('break/'+rank);await action('confirmRealm').click();
  const broken=await recover(before,expected);
  const offer=broken.run.choices;
  assert.equal(offer.length,3);assert.equal(broken.passage.volumes[b.id].advanced,true);
  assert.deepEqual(await live(),[id,rank+1,0,7,true,123,offer]);
  assert.deepEqual((await read()).run,broken.run);
  pass(`${b.name} 三关首胜数量正确，突破两次回滚后只扣一次经验，保留同一组三张成长牌`);
  await enter(true);assert.deepEqual(await live(),[id,rank+1,0,7,true,123,offer]);
  await step(80);await press('2');await step(60);
  assert.deepEqual(await live(),[id,rank+1,0,7,true,123,null]);
  const chosen=await read();
  assert.deepEqual(chosen.run.history,[...broken.run.history,offer[1]]);
  await press('f');assert.equal(await scene(),b.id);
  assert.deepEqual(await amounts.allTextContents(),['已用','已用','已用']);
  assert.equal(await action('admit').count(),0);assert.equal(await action('breakRealm').count(),0);
  await press('Escape');
  assert.deepEqual((await read()).run,chosen.run);
  const keys=await p.evaluate(()=>Object.keys(localStorage).filter(k=>/\.hero\.\d+(\.backup)?$/.test(k)).sort());
  assert.deepEqual(keys,initial.scroll.mode==='normal'?[key,key+'.backup']:[key]);
  assert.deepEqual(errors,[]);
  pass(`${b.name} 重载选牌后 ${rank+1} 级，信物已用，禁止再次挑战及突破，未写入其他槽`);
}

(async()=>{
  const {books}=await import('../src/realms/scrolls.js');
  const browser=await chromium.launch({channel,headless:true,args:['--mute-audio']});
  try{
    console.log({file,preview,channel,version:browser.version(),viewport,seed});
    for(const b of books){
      const ctx=await browser.newContext({offline:true,viewport});
      try{await verify(ctx,b)}finally{await ctx.close()}
    }
    console.log('PASS',checks.length,'checks');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
