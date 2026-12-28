// node tests/reward-browser.cjs [dist/Inkbound.html] [msedge|chrome] [output directory]
// Exercise the two slotless tours through the packaged keyboard and buttons.
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const [file='dist/Inkbound.html',channel='msedge',out='dist/checks/rewards']=process.argv.slice(2);
const seed='Jade',errors=[],checks=[];
const viewports=[{width:1440,height:810},{width:1280,height:720}];
const url=pathToFileURL(path.resolve(file)).href+'?probe&gallery&seed='+seed;
async function tour(browser,mode,viewport){
  const ctx=await browser.newContext({offline:true,viewport,reducedMotion:mode==='wheel'?'reduce':'no-preference'});
  try{
    const p=await ctx.newPage();
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    p.on('requestfailed',r=>errors.push(r.failure()?.errorText||'Request failed'));
    p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push('Remote request')});
    if(mode==='legacy')await p.addInitScript(()=>{Uint8Array.fromBase64=undefined});
    await p.goto(url,{timeout:90000});
    await p.locator('#scroll[data-gallery="1"]').waitFor({state:'attached',timeout:90000});
    const press=k=>p.keyboard.press(k),shot=name=>p.screenshot({path:path.join(out,name+'.png')});
    const step=n=>p.evaluate(n=>ink.step(n,null,true),n);
    const saves=()=>p.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('.hero.')));
    assert.deepEqual(await saves(),[]);
    if(mode==='wheel'){
      await p.locator('#gallery .showcase').click();
      await p.locator('#lookName').waitFor();
      await press('d');await press('d');
      await p.locator('#lookName').filter({hasText:'潮轮'}).waitFor();
      await press('Tab');await step(1);
      assert.equal(await p.evaluate(()=>ink.g.p.style),10);
      await press('f');await p.locator('#page[data-scene=home]').waitFor();
      await press('1');await press('f');
      if(await p.evaluate(()=>ink.valley.scene==='intro'))await press('Space');
      await p.waitForFunction(()=>ink.valley.scene==='fight');
      for(const key of ['w','d','s','a']){
        await p.keyboard.down(key);
        await p.evaluate(()=>ink.valley.step(42));
        await p.keyboard.up(key);
        assert.deepEqual(await p.evaluate(()=>[ink.valley.game.p.style,!!ink.valley.game.p.outfit.body]),[10,true]);
        await shot('wheel-'+key);
      }
      await press('p');assert.equal(await p.evaluate(()=>ink.valley.scene),'paused');
      await press('p');assert.equal(await p.evaluate(()=>ink.valley.scene),'fight');
      checks.push('行装试穿切换潮轮，守印四向移动、暂停和恢复');
    }else{
      await p.locator('#gallery .jianghu').click();
      const panel=p.locator('#jianghu-event'),cards=panel.locator('.rewards li');
      const count=()=>p.evaluate(()=>[ink.g.jianghu.chests.size,ink.g.travel.book.herbs,
        ink.g.travel.book.crystals,ink.g.travel.book.earned.join(',')]);
      const missing=mode==='missing';
      const routes=missing||mode==='legacy'?['紫金宝箱']:['破旧木箱','紫金宝箱','石下暗藏','幽穴藏珍'];
      for(const [i,name] of routes.entries()){
        if(i){
          await press('l');
          await p.getByRole('tab',{name:'江湖试游'}).click();
        }
        await p.locator('#jianghu-ledger .entry').filter({has:p.locator('b').getByText(name,{exact:true})}).click();
        await press('f');
        // Fail both decoders for the next plate after the chest is visible.
        // This disposable context cannot poison the normal thumbnail cache.
        if(missing)await p.evaluate(()=>{
          const bitmap=window.createImageBitmap;
          if(bitmap)window.createImageBitmap=function(){
            window.createImageBitmap=bitmap;
            return Promise.reject(new DOMException('Missing test bitmap','EncodingError'));
          };
          const original=HTMLImageElement.prototype.decode;
          HTMLImageElement.prototype.decode=function(){
            HTMLImageElement.prototype.decode=original;
            return Promise.reject(new DOMException('Missing test plate','EncodingError'));
          };
        });
        await panel.locator('[data-do=open]').click();
        await cards.first().waitFor();
        const items=await p.evaluate(()=>ink.journey.current.model.items);
        assert.equal(await cards.count(),items.length);
        for(const item of items){
          const row=panel.locator(`li[data-item="${item.id}"]`);
          assert.ok((await row.innerText()).includes(item.name));
          assert.equal(await row.locator('strong').textContent(),'×'+item.count);
          if(item.kind==='gear'&&missing){
            assert.equal(await row.locator('ink-gear').textContent(),item.name.slice(0,2));
            assert.match(await row.locator('small').innerText(),/史诗/);
            continue;
          }
          if(item.kind==='stamp'||item.kind==='rubbing'){
            const seal=row.locator(`.token .materialSeal.${item.kind}`);
            const [glyph,caption]=item.kind==='stamp'?['印','金印']:['拓','残拓'];
            await seal.locator('b').waitFor();
            await seal.locator('i').waitFor();
            assert.equal(await seal.locator('b').textContent(),glyph);
            assert.equal(await seal.locator('i').textContent(),caption);
            continue;
          }
          await row.locator('.token :is(svg,canvas)').first().waitFor();
          if(item.kind==='gear')await p.waitForFunction(id=>{
            const c=document.querySelector('#jianghu-event').shadowRoot.querySelector(`li[data-item="${id}"] canvas`);
            return c?.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v);
          },item.id);
        }
        if(name==='紫金宝箱'){
          assert.deepEqual(items.map(v=>v.kind),['gear','crystal','herb','stamp']);
          for(const size of [viewports[1],{width:1920,height:1080},viewport]){
            await p.setViewportSize(size);
            assert.ok(await panel.locator('.copy').evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.scrollHeight<=n.clientHeight+1));
          }
          if(mode!=='legacy')await shot(missing?'missing-plate':'chest');
        }
        const before=await count(),gear=items.find(v=>v.kind==='gear');
        const inspect=panel.locator('nav [data-do=inspect]:visible');
        assert.equal(await inspect.count(),gear?1:0);
        if(gear&&!missing){
          const worn=()=>p.evaluate(()=>[ink.g.travel.gear,ink.g.travel.series,ink.g.travel.sword]);
          const actual=await worn();
          assert.match(await panel.locator('.comparison').innerText(),/↑|↓|持平/);
          if(name==='紫金宝箱')await inspect.click();else await press('1');
          await p.locator('#page[data-scene=bag][data-ready="1"]').waitFor();
          assert.equal(await p.locator('#pockets [aria-pressed=true]').getAttribute('data-entry'),gear.id);
          assert.equal(await p.locator('#fitting').getAttribute('data-entry'),gear.id);
          assert.ok((await p.locator('.compareNames').innerText()).includes(gear.name));
          assert.deepEqual(await worn(),actual);assert.deepEqual(await count(),before);
          assert.equal(await p.evaluate(id=>ink.g.travel.book.unseen.has(id),gear.id),false);
          if(name==='紫金宝箱'&&mode!=='legacy')await shot('chest-comparison');
          await press('Tab');
        }else await press('Escape');
        await press('f');
        await cards.first().waitFor();
        assert.equal(await inspect.count(),0);
        assert.equal(await panel.locator('.bloom').count(),0);
        assert.match(await panel.locator('.aside').innerText(),/不再结算/);
        assert.doesNotMatch(await panel.locator('.rewards').innerText(),/新获/);
        assert.deepEqual(await count(),before);await press('Escape');
        checks.push((mode==='legacy'?'兼容解码 · ':'')+name+(missing?'缺图回退、品质、数量与重访':gear?'开箱、直达对比、未自动穿戴和重访':'图文、数量与重访'));
      }
    }
    assert.deepEqual(await saves(),[]);
  }finally{await ctx.close()}
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel,headless:true});
  try{
    await tour(browser,'rewards',viewports[0]);
    await tour(browser,'legacy',viewports[0]);
    await tour(browser,'missing',viewports[0]);
    await tour(browser,'wheel',viewports[1]);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({version:browser.version(),file,seed,viewports,checks,errors}));
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
