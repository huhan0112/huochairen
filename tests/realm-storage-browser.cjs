// node tests/realm-storage-browser.cjs [dist/RealmDuo.html] [report directory]
// Only disposable file:// contexts. Exercise the shipped controls without a combat probe.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const file=path.resolve(process.argv[2]||'dist/RealmDuo.html');
const out=path.resolve(process.argv[3]||'dist/checks/realm-storage');
const url=pathToFileURL(file).href,key='inkbound.duo.design.v1';
const report={viewport:{width:1024,height:576},checks:[],errors:[]};
const pass=s=>{report.checks.push(s);console.log('PASS',s)};
const trial=(seals=0,advanced=false)=>({seals,advanced});
const click=(p,k)=>p.locator(`button[data-action="${k}"]:visible`).click();
const raw=p=>p.evaluate(k=>localStorage.getItem(k),key);
const text=p=>p.locator('#panel').innerText();
const failWrites=(p,n)=>p.evaluate(n=>{window.failures=n},n);
async function setup(p,value){
  await p.evaluate(([k,v])=>localStorage.setItem(k,v),[key,value]);
  await p.reload();
}
async function capture(p,name){
  const clipped=await p.locator('#panel button').evaluateAll(buttons=>buttons.filter(el=>{
    const r=el.getBoundingClientRect();
    return r.x<0||r.y<0||r.right>innerWidth||r.bottom>innerHeight||!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }).map(el=>el.innerText));
  assert.deepEqual(clipped,[]);
  await p.screenshot({path:path.join(out,name+'.png')});
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:process.env.STORY_CHANNEL||'msedge',args:['--mute-audio']});
  report.browser=browser.version();
  const ctx=await browser.newContext({offline:true,viewport:report.viewport});
  ctx.on('page',p=>{
    p.setDefaultTimeout(12000);
    p.on('pageerror',e=>report.errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
  });
  ctx.on('request',r=>{if(/^https?:/.test(r.url()))report.errors.push('External request')});
  ctx.on('requestfailed',r=>report.errors.push(r.failure()?.errorText));
  await ctx.addInitScript(k=>{
    const write=Storage.prototype.setItem;
    window.failures=0;window.attempts=0;
    Storage.prototype.setItem=function(name,value){
      if(name===k){
        window.attempts++;
        if(window.failures>0){window.failures--;throw new DOMException('Full','QuotaExceededError')}
      }
      return write.call(this,name,value);
    };
  },key);
  const p=await ctx.newPage();
  try{
    await p.goto(url);await p.waitForSelector('[data-action=next]');
    assert.equal(await raw(p),null);assert.match(await p.locator('.tray').innerText(),/启程入关/);
    pass('首次选卷不写入');
    const ready=JSON.stringify([trial(7),trial(3)]);
    await setup(p,ready);await failWrites(p,2);
    await click(p,'next');await click(p,'ascend');
    assert.match(await text(p),/已悟/);assert.match(await text(p),/仅本页有效/);
    assert.equal(await raw(p),ready);await capture(p,'quota');
    await click(p,'saveAgain');assert.equal(await raw(p),ready);
    await click(p,'saveAgain');assert.match(await text(p),/已保存/);
    assert.equal(await p.locator('[data-action=saveAgain]').count(),0);
    assert.equal(await p.evaluate(()=>window.attempts),3);
    const advanced=JSON.stringify([trial(7,true),trial(3)]);
    assert.equal(await raw(p),advanced);await p.reload();await click(p,'gift');
    assert.match(await text(p),/已突破至 21 级/);assert.equal(await p.locator('[data-action=ascend]').count(),0);
    pass('突破两次配额失败后补写一次，重载保留另一卷且不能重复突破');
    await click(p,'home');await click(p,'help');await click(p,'reset');await failWrites(p,1);
    await click(p,'confirm');assert.match(await text(p),/未能清除/);assert.equal(await raw(p),advanced);
    await click(p,'home');assert.match(await p.locator('.tray').innerText(),/重游三关/);
    assert.equal(await p.locator('[data-action=saveAgain]').count(),0);
    await click(p,'help');await click(p,'reset');await failWrites(p,1);await click(p,'confirm');await click(p,'confirm');
    assert.deepEqual(JSON.parse(await raw(p)),[trial(),trial(3)]);
    pass('清除失败可取消或重试，只清当前卷');
    await setup(p,ready);
    const second=await ctx.newPage();await second.goto(url);await click(second,'book1');
    await click(second,'help');await click(second,'reset');await click(second,'confirm');
    const newer=JSON.stringify([trial(7),trial()]);assert.equal(await raw(p),newer);
    await p.bringToFront();await click(p,'next');await click(p,'ascend');
    assert.match(await text(p),/其他页面/);assert.equal(await raw(p),newer);
    assert.equal(await p.evaluate(()=>window.attempts),0);
    await click(p,'reloadTrial');await capture(p,'conflict');await click(p,'home');
    assert.match(await p.locator('.tray').innerText(),/重游三关/);
    await click(p,'reloadTrial');await Promise.all([p.waitForEvent('load'),click(p,'confirmReload')]);
    assert.match(await p.locator('.tray').innerText(),/前往突破/);await click(p,'book1');
    assert.match(await p.locator('.tray').innerText(),/启程入关/);assert.equal(await raw(p),newer);
    await second.close();pass('另一页修改后旧页不覆盖，可保留本页或确认载入新记录');
    for(const bad of ['{','null','[]','[null,null]',JSON.stringify([trial(5),trial()]),JSON.stringify([trial(1,true),trial()])]){
      await setup(p,bad);await click(p,'help');assert.match(await text(p),/原记录保留/);
      assert.equal(await p.locator('[data-action=reset],[data-action=saveAgain]').count(),0);
      assert.equal(await raw(p),bad);assert.equal(await p.evaluate(()=>window.attempts),0);
    }
    pass('截断、错误长度、空项、异常信物和非法突破记录保持原样');
    await p.addInitScript(k=>{
      const read=Storage.prototype.getItem;
      Storage.prototype.getItem=function(name){
        if(name===k)throw new DOMException('Blocked','SecurityError');
        return read.call(this,name);
      };
    },key);
    await p.reload();await click(p,'help');assert.match(await text(p),/原记录保留/);
    await click(p,'home');await click(p,'next');await click(p,'enter');await p.waitForSelector('#board');
    assert.equal(await p.evaluate(()=>window.attempts),0);assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage)),[key]);
    pass('读取被拒仍可临时入战，不写其他存储');
    assert.deepEqual(report.errors,[]);
  }catch(e){report.failure=e.stack;await p.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});throw e}
  finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
