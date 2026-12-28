// node tests/scroll-browser.cjs [dist/Inkbound.html] [msedge|chrome] [screenshot directory]
// Use only an empty, offline browser context. The probe advances the clock
// deterministically. All game commands come from the real keyboard or buttons.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const [file='dist/Inkbound.html',channel='msedge',out='dist/checks/scroll-browser']=process.argv.slice(2);
const url=pathToFileURL(path.resolve(file)).href+'?probe&gallery&seed=Jade';
const errors=[],checks=[];
const pass=label=>{checks.push(label);console.log('PASS',label)};
const button=(p,name)=>p.getByRole('button',{name,exact:true});
const atSlot=p=>p.locator('#gallery [data-slot="0"]');
const ready=async p=>{
  await p.locator('#scroll[data-gallery="1"]').waitFor({state:'attached',timeout:90000});
  await atSlot(p).waitFor();
};
async function launch(ctx){
  const p=await ctx.newPage();p.setDefaultTimeout(7000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('requestfailed',r=>errors.push(r.failure()?.errorText||'Request failed'));
  p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push('Remote request')});
  await p.goto(url,{timeout:90000});await ready(p);return p;
}
async function verify(ctx,p){
  const key=await p.evaluate(()=>document.querySelector('meta[name="inkbound-preview"]')?
    'inkbound.preview.scroll.v8.hero.0':'inkbound.scroll.v8.hero.0');
  const read=(page=p)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const step=n=>p.evaluate(n=>ink.step(n,null,true),n);
  const press=k=>p.keyboard.press(k);
  const shot=name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:89});
  const scene=()=>p.evaluate(()=>ink.journey.story.play?.v.key);
  const reach=async name=>{
    for(let i=0;i<18;i++){
      await step(400);
      if(await scene()===name)return;
      assert.equal(await p.locator('#replies button').count(),0,`Unexpected choice before ${name}`);
      await press('Space');
    }
    throw Error('Did not reach '+name);
  };
  const enter=async page=>{
    await atSlot(page).click();await page.waitForFunction(()=>!!window.ink?.g);
  };
  assert.equal(await read(),null);
  await shot('01-gallery');await atSlot(p).click();
  await button(p,'普通画卷').click();await p.waitForFunction(()=>!!window.ink?.g);
  const fresh=await read();
  assert.equal(fresh.schema,8);assert.equal(fresh.scroll.mode,'normal');
  assert.equal(fresh.scroll.revision,1);assert.equal(fresh.kit,undefined);
  assert.equal(await p.evaluate(()=>ink.g.travel.book.herbs),0);
  assert.equal(fresh.seed,'Jade');assert.deepEqual(fresh.jianghu.notes,[]);
  pass('普通卷在新槽创建第 8 版存档');
  await p.keyboard.down('a');
  try{
    await p.evaluate(()=>{
      for(let i=0;i<240;i++){
        ink.step(1,null,false);
        const {p,jianghu:j}=ink.g,site=j.points.find(v=>v.id==='road:home');
        if(Math.hypot(p.x-site.x,p.y-site.y)<55)return;
      }
      throw Error('Roadside merchant not reachable on foot');
    });
  }finally{await p.keyboard.up('a')}
  await step(10);await shot('02-field');await press('f');
  await p.locator('#jianghu-story').waitFor();await reach('question');
  await p.waitForFunction(()=>ink.sound.ctx?.state==='running'&&!ink.sound.paused);
  await p.locator('#jianghu-story #menu').click();
  const audio=p.getByRole('checkbox',{name:'游戏声音'});
  await audio.uncheck();assert.equal(await p.evaluate(()=>ink.sound.muted),true);
  // Let the previous line's sound clear AudioBus's 46 ms rate limit.
  await p.waitForFunction(()=>ink.sound.ctx.currentTime-(ink.sound.last.get('mote')??-1)>.05);
  const played=await p.evaluate(()=>ink.sound.count);
  await audio.check();
  assert.deepEqual(await p.evaluate(()=>[ink.sound.muted,ink.sound.count]),[false,played+1]);
  await button(p,'返回对话').click();assert.equal(await scene(),'question');
  pass('剧情中关闭再开启游戏声音，真实音频播放一次，原选项保留');
  await p.getByRole('button',{name:/看看车轮旁/}).click();await reach('decide');
  await shot('03-decision');
  const before=await read();
  // Simulate one quota error at the Storage boundary. No game variables or
  // stored values are edited, and the next write uses the native API.
  await p.evaluate(k=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(name,value){
      if(this===localStorage&&name===k){
        Storage.prototype.setItem=write;
        throw new DOMException('Simulated quota failure','QuotaExceededError');
      }
      return write.call(this,name,value);
    };
  },key);
  await p.getByRole('button',{name:/归还失主/}).click();
  await button(p,'重试保存').waitFor();await shot('04-quota');
  await press('Escape');await press('f');await step(100);
  assert.deepEqual(await read(),before);
  assert.deepEqual(await p.evaluate(()=>[ink.g.travel.book.herbs,ink.g.jianghu.notes.size,ink.g.jianghu.social.size]),[0,0,0]);
  assert.equal(await scene(),'decide');await button(p,'重试保存').click();
  const paid=await read();
  assert.equal(paid.scroll.revision,before.scroll.revision+1);
  assert.deepEqual(paid.jianghu.notes,[['road:home','road','returned']]);
  assert.deepEqual(paid.kit.materials,[['maple-herb',1]]);assert.equal(paid.kit.foundHerbs,1);
  assert.equal(paid.jianghu.social.length,1);assert.equal(paid.jianghu.social[0][1].after,1);
  assert.equal(await scene(),'give');await step(95);await shot('05-return');
  await press('f');await press('f');await reach('end');await shot('06-result');
  await press('Escape');await p.locator('#jianghu-story').waitFor({state:'detached'});
  await step(1);assert.equal(await p.evaluate(()=>ink.g.stats.strikes),0);
  pass('按键步行到商人，写入失败完整回滚，重试只记一次奖励和乡评');
  await press('Escape');await ready(p);const exit=await read();
  assert.equal(exit.scroll.id,fresh.scroll.id);assert.ok(exit.x<fresh.x-100);
  await p.reload({timeout:90000});await ready(p);await enter(p);
  assert.deepEqual(await p.evaluate(()=>[ink.g.scroll.id,ink.g.p.x,ink.g.p.y,ink.g.travel.book.herbs]),
    [exit.scroll.id,exit.x,exit.y,1]);
  await press('f');await reach('end');
  await p.getByRole('button',{name:/问起那道红线/}).click();await reach('answer');
  await shot('07-revisit');await press('Escape');await press('p');
  const reopened=await read();
  for(const k of ['notes','social'])assert.deepEqual(reopened.jianghu[k],paid.jianghu[k]);
  assert.deepEqual(reopened.kit.materials,paid.kit.materials);
  pass('退出重载保留原位置，续谈不重复发药或增加乡评');
  const second=await launch(ctx);
  assert.equal((await read(second)).scroll.id,fresh.scroll.id);
  await atSlot(second).click();
  await second.locator('#notice').filter({hasText:'其他窗口'}).waitFor();
  assert.equal(await second.evaluate(()=>ink.g),null);
  await second.screenshot({path:path.join(out,'08-lock.jpg'),quality:89});
  await p.bringToFront();await press('Escape');await ready(p);
  const latest=await read();
  await second.bringToFront();await second.reload({timeout:90000});await ready(second);
  await enter(second);
  assert.deepEqual(await second.evaluate(()=>[ink.g.scroll.id,ink.g.scroll.revision,ink.g.travel.book.herbs]),
    [latest.scroll.id,latest.scroll.revision,1]);
  await second.keyboard.press('Escape');await ready(second);await second.close();
  pass('使用中的槽拒绝第二页签写入，释放后载入最新进度');
  await p.bringToFront();await p.reload({timeout:90000});await ready(p);
  const prior=await read();
  await p.locator('#gallery .jianghu').click();await p.waitForFunction(()=>!!window.ink?.g&&ink.journey.active);
  await press('Escape');await press('Escape');await ready(p);
  assert.deepEqual(await read(),prior);
  assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage).filter(k=>/\.hero\.\d$/.test(k))),[key]);
  pass('江湖试游不改原卷，不创建其他槽');
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const b=await chromium.launch({channel,headless:true,args:['--mute-audio']});
  const ctx=await b.newContext({offline:true,viewport:{width:1440,height:810}});
  try{
    const p=await launch(ctx);await verify(ctx,p);assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({browser:b.version(),channel,checks,errors},null,2));
  }catch(err){
    const last=ctx.pages().at(-1);
    if(last)await last.screenshot({path:path.join(out,'failure.jpg')}).catch(()=>{});
    console.error(errors);throw err;
  }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
