// NODE_PATH points to a separate playwright-core installation.
// node tests/terminal-browser.cjs [dist/Inkbound.html] [msedge|chrome]
// Temporary offline context only. The probe supplies XP and one lethal arrow,
// never edits a save, and lets the real game loop handle collision and death.
const assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const [file='dist/Inkbound.html',channel=process.env.STORY_CHANNEL||'msedge']=process.argv.slice(2);
const seed='feedback-recovery',viewport={width:1440,height:810};
const url=pathToFileURL(path.resolve(file)).href+'?probe&gallery&seed='+seed;
const errors=[],checks=[];
const pass=label=>{checks.push(label);console.log('PASS',label)};

async function verify(p,failRebirth){
  const {need}=await import('../src/growth.js');
  const slot=i=>p.locator(`#gallery [data-slot="${i}"]`);
  const dialog=name=>p.getByRole('dialog',{name,exact:true});
  const button=name=>p.getByRole('button',{name,exact:true});
  const step=n=>p.evaluate(n=>ink.step(n),n);
  const ready=async()=>{
    await p.locator('#scroll[data-gallery="1"]').waitFor({state:'attached',timeout:90000});
    await slot(0).waitFor();
  };
  const reload=async()=>{await p.reload({timeout:90000});await ready()};
  await p.goto(url,{timeout:90000});await ready();
  const preview=await p.evaluate(()=>!!document.querySelector('meta[name="inkbound-preview"]'));
  const prefix=preview?'inkbound.preview.scroll.v8.hero.':'inkbound.scroll.v8.hero.';
  const read=i=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),prefix+i);
  const keys=()=>p.evaluate(()=>Object.keys(localStorage).filter(k=>/\.hero\.\d+(\.backup)?$/.test(k)).sort());
  assert.deepEqual(await keys(),[],'Requires an empty temporary context');
  const create=async i=>{
    await slot(i).click();await button(i?'绝命画卷':'普通画卷').click();
    if(i)await button('我已了解，立下绝命卷').click();
    await p.waitForFunction(()=>!!window.ink?.g);
    const fresh=await read(i);
    assert.deepEqual([fresh.schema,fresh.seed,fresh.scroll.mode,fresh.scroll.revision],
      [8,seed,i?'permadeath':'normal',1]);
    // Reach level 2 so resetting the ordinary hero and preserving the terminal
    // biography are observable. Select the growth card with the actual key.
    await p.evaluate(xp=>{ink.g.run.earn(xp);ink.step(80)},need(1));
    await p.keyboard.press('1');await step(64);
    assert.deepEqual(await p.evaluate(()=>[ink.g.run.level,ink.g.run.choices,!!ink.ceremony]),[2,null,false]);
    await p.keyboard.down('d');
    try{await step(28)}finally{await p.keyboard.up('d')}
    await step(20);
    assert.ok(await p.evaluate(()=>ink.g.started&&ink.g.p.x>10&&!ink.g.ring&&!ink.g.rule));
    return read(i);
  };
  const hit=()=>p.evaluate(()=>{
    const g=ink.g,{p}=g,x=p.x-12,y=p.y;
    p.hp=1;p.immune=0;
    g.arrows.push({x,y,kind:3,mat:'shade',strength:1,timer:.25,state:'rush',anim:0,
      move:{kind:'arrow',x,y,a:0,cos:1,sin:0,active:.25,length:199,radius:15,power:1,rest:.85}});
    ink.step(1);
    if(g.stats.downs!==1||p.down<=0||p.hp!==0||g.lastInjury!=='arrow')throw Error('Arrow did not kill hero');
    return {x:p.x,y:p.y,elapsed:g.time,down:p.down};
  });

  const ordinary=await create(0);
  const failedHit=async()=>{
    const raw=()=>p.evaluate(k=>localStorage.getItem(k),prefix+0),before=await raw();
    assert.deepEqual([ordinary.downs,ordinary.run.history.length],[0,1]);
    await p.evaluate(key=>{
      const set=Storage.prototype.setItem;
      window.rebirth={attempts:0,blocked:true,restore(){Storage.prototype.setItem=set}};
      Storage.prototype.setItem=function(name,value){
        if(this===localStorage&&name===key){
          window.rebirth.attempts++;
          if(window.rebirth.blocked)throw new DOMException('Simulated quota failure','QuotaExceededError');
        }
        return set.call(this,name,value);
      };
    },prefix+0);
    const death=await hit(),pending=dialog('重生尚未写入');
    const retry=pending.getByRole('button',{name:'重试保存',exact:true});
    const state=()=>p.evaluate(()=>{
      const {time,p,stats,run,scroll}=ink.g;
      return [time,p.down,p.hp,p.x,p.y,stats.downs,run.level,scroll.revision,ink.status().pause];
    });
    const frozen=[death.elapsed,death.down,0,death.x,death.y,1,1,ordinary.scroll.revision,false];
    for(const attempts of [1,2]){
      if(attempts===2)await retry.click();
      await pending.waitFor();
      const text=await pending.innerText();
      assert.match(text,/最后一击\s+流矢/);assert.doesNotMatch(text,/\barrow\b/i);
      await p.keyboard.press('Escape');await p.keyboard.press('p');await step(240);
      assert.ok(await pending.isVisible());
      assert.deepEqual(await state(),frozen);
      assert.equal(await raw(),before);
      assert.equal(await p.evaluate(()=>window.rebirth.attempts),attempts);
    }
    await p.evaluate(()=>{window.rebirth.blocked=false});
    await retry.click();await pending.waitFor({state:'hidden'});
    assert.equal(await p.evaluate(()=>{window.rebirth.restore();return window.rebirth.attempts}),3);
    return death;
  };
  const at=await (failRebirth?failedHit():hit()),down=await read(0);
  assert.equal(down.scroll.revision,ordinary.scroll.revision+1);
  assert.equal(down.scroll.id,ordinary.scroll.id);
  assert.deepEqual([down.downs,down.run.history,down.run.xp,down.hp,down.x,down.y],[1,[],0,100,at.x,at.y]);
  const recovered=async()=>{
    const actual=await p.evaluate(()=>{
      const {p,run,stats,scroll}=ink.g;
      return [scroll.id,run.level,run.xp,stats.downs,p.down,p.hp,p.maxHP,p.immune>0,p.x,p.y];
    });
    assert.deepEqual(actual,[ordinary.scroll.id,1,0,1,0,100,100,true,at.x,at.y]);
  };
  await step(142);await recovered();
  // Leaving the field performs a separate save. Check the death revision first.
  assert.deepEqual(await read(0),down);
  await p.keyboard.press('Escape');await ready();
  const exited=await read(0);
  await reload();
  assert.equal(await slot(0).locator('.enter').textContent(),'继续');
  await slot(0).click();await p.waitForFunction(()=>!!window.ink?.g);await recovered();
  assert.equal(await p.evaluate(()=>ink.g.scroll.revision),exited.scroll.revision);
  if(failRebirth){
    pass('普通卷重生连续两次写入失败，显示流矢并冻结，旧卷不变，恢复后只写一次，复起重载只计一次倒下');
    return preview?'preview':'main';
  }
  await p.keyboard.press('Escape');await ready();
  const saved=await read(0);
  pass('普通卷二级山野中箭，倒下即存，原地满血复起，重载继续保持一级与一次倒下');

  for(const i of [1,2]){
    const brief=i===2,before=await create(i);
    // Reject both terminal writes for slot 1, or only the full biography
    // for slot 2. Restore the native API before retrying or leaving the page.
    await p.evaluate(({key,brief})=>{
      const set=Storage.prototype.setItem,attempts=[];
      window.restoreTerminalWrites=()=>{Storage.prototype.setItem=set;return attempts};
      Storage.prototype.setItem=function(name,value){
        if(this===localStorage&&name===key){
          const marker=JSON.parse(value);
          if(marker.state==='ended'){
            attempts.push(marker);
            if(!brief||!marker.brief)throw new DOMException('Simulated quota failure','QuotaExceededError');
          }
        }
        return set.call(this,name,value);
      };
    },{key:prefix+i,brief});
    const death=await hit();
    if(!brief){
      await dialog('终局未写入').waitFor();
      await p.keyboard.press('Escape');await p.keyboard.press('p');await step(240);
      assert.ok(await dialog('终局未写入').isVisible());
      assert.deepEqual(await p.evaluate(()=>[ink.g.ended,ink.g.time,ink.g.stats.downs,ink.g.run.level]),
        [true,death.elapsed,1,2]);
      assert.deepEqual(await read(i),before);
    }
    const attempts=await p.evaluate(()=>window.restoreTerminalWrites());
    assert.deepEqual(attempts.map(d=>!!d.brief),[false,true]);
    if(!brief)await button('重试写入').click();
    const terminal=dialog('墨尽 · 此行已终');
    await terminal.waitFor();assert.match(await terminal.innerText(),/最后一击\s+流矢/);
    const ended=await read(i);
    assert.deepEqual(ended,attempts[brief?1:0]);
    assert.deepEqual([ended.id,ended.state,ended.revision,ended.retired,ended.cause],
      [before.scroll.id,'ended',before.scroll.revision+1,[before.scroll.id],'流矢']);
    for(const k of ['run','kit','hp','scroll','world'])assert.ok(!(k in ended));
    if(!brief){
      assert.equal(ended.level,2);assert.equal(ended.elapsed,Math.floor(death.elapsed));
      await button('回看生平').click();await dialog('绝命画卷').waitFor();
    }
    await button('返回选卷').click();await ready();await reload();
    assert.equal(await slot(i).locator('.enter').textContent(),'生平');
    for(const keyboard of [false,true]){
      if(keyboard)await p.keyboard.press(String(i+1));else await slot(i).click();
      const summary=dialog('回看生平');await summary.waitFor();
      const text=await summary.innerText();
      assert.match(text,/绝命画卷已终/);assert.match(text,/最后一击\s+流矢/);
      assert.match(text,brief?/仅存终局与死因/:/2 级\s+·\s+讨敌 0/);
      assert.deepEqual(await summary.getByRole('button').allTextContents(),['返回选卷','导出生平']);
      assert.equal(await p.evaluate(()=>ink.g),null);
      await button('返回选卷').click();
    }
    assert.deepEqual(await read(i),ended);assert.deepEqual(await read(0),saved);
    assert.deepEqual(await keys(),Array.from({length:i+1},(_,n)=>prefix+n));
    pass(brief?'绝命卷完整生平超额后改存简要摘要，重载后鼠标与数字键均无法续玩':
      '绝命卷双写失败时冻结，重试仅提交一次完整生平，重载后鼠标与数字键均无法续玩');
  }
  return preview?'preview':'main';
}

(async()=>{
  const b=await chromium.launch({channel,headless:true,args:['--mute-audio']});
  const run=async failRebirth=>{
    const ctx=await b.newContext({offline:true,viewport}),p=await ctx.newPage();
    p.setDefaultTimeout(10000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    p.on('requestfailed',r=>errors.push(r.failure()?.errorText||'Request failed'));
    p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push('Remote request')});
    try{return await verify(p,failRebirth)}finally{await ctx.close()}
  };
  try{
    const edition=await run(false);
    assert.equal(await run(true),edition);assert.deepEqual(errors,[]);
    console.log(JSON.stringify({edition,channel,browser:b.version(),viewport,seed,checks,errors}));
  }finally{await b.close()}
})().catch(err=>{console.error(err,errors);process.exitCode=1});
