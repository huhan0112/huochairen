// node tests/inventory-feedback-browser.cjs [dist/Inkbound.html] [msedge|chrome]
// Build an isolated test scroll in Node. All UI changes use real controls.
const assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const [file='dist/Inkbound.html',channel='msedge']=process.argv.slice(2);
const url=pathToFileURL(path.resolve(file)).href+'?probe&gallery';
async function fixture(){
  const {Game}=await import('../src/game.js'),{FieldKit}=await import('../src/field-kit.js');
  const {addPiece}=await import('../src/seal/loot.js'),{piece}=await import('../src/catalogue.js');
  const {newScroll}=await import('../src/scroll-record.js'),{snapshot,validate}=await import('../src/archive.js');
  const g=new Game({seed:'Jade',wide:true,quiet:true,layout:2}),k=new FieldKit();
  g.scroll=newScroll('normal',2);k.attach(g);
  for(const [i,q,n] of [[0,0,1],[0,1,2],[0,2,1],[0,3,1],[1,0,1],[2,0,1]]){
    addPiece(k.book,piece(0,q,i),n);k.book.fieldDrops+=n;k.book.herbs+=n;
  }
  k.equip(g,[1,0,0,-1,-1,-1]);
  return validate(snapshot(g));
}
async function run(p){
  const errors=[];
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(e.stack));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('requestfailed',r=>errors.push(r.failure()?.errorText||'Request failed'));
  const ready=()=>p.locator('#scroll[data-ready="1"]').waitFor({state:'attached',timeout:90000});
  const slot=p.locator('#gallery [data-slot="0"]'),button=name=>p.getByRole('button',{name,exact:true});
  const open=async()=>{
    await slot.click();await p.waitForFunction(()=>!!ink.g);
    await p.keyboard.press('Tab');await p.locator('#page[data-ready="1"][data-scene="bag"]').waitFor();
  };
  const click=selector=>p.locator(selector).click(),entry=id=>`#pockets [data-entry="${id}"]`;
  const shot=name=>p.screenshot({path:path.join('dist/checks/gear',preview?'preview':'regular',name+'.png')});
  await p.goto(url,{timeout:90000});await ready();
  const preview=await p.locator('meta[name="inkbound-preview"]').count()>0;
  const key=(preview?'inkbound.preview.scroll.v8.hero.':'inkbound.scroll.v8.hero.')+'0';
  const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)).kit,key);
  assert.equal(await p.evaluate(()=>Object.keys(localStorage).length),0);
  await click('#gallery .manage');
  const chooser=p.waitForEvent('filechooser');await button('导入').first().click();
  await (await chooser).setFiles({name:'Jade.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(await fixture()))});
  await slot.filter({hasText:'普通画卷'}).waitFor();await button('返回画卷').click();await open();
  assert.equal(await p.locator('#pockets .fresh').count(),6);
  await p.keyboard.press('Tab');
  await p.evaluate(()=>{
    const g=ink.g;
    g.travel.find={id:'gear-2-0',i:2,q:0,series:0,name:'青绦缠腕',when:g.time-.5};
    ink.step(1,null,true);
  });
  await shot('field-find');
  await p.keyboard.press('Tab');
  assert.equal(await p.locator('#pockets [aria-pressed=true]').getAttribute('data-entry'),'gear-2-0');
  assert.equal(await p.locator('#pockets .fresh').count(),6);
  assert.equal(await p.locator(entry('gear-0-1')+' .stack').innerText(),'×2');
  assert.equal(await p.locator(entry('gear-0-1')+' .worn').count(),1);
  const colors=await p.locator('#pockets [data-entry^="gear-0-"] .ink-medal').evaluateAll(els=>els.map(el=>getComputedStyle(el).backgroundColor));
  assert.equal(new Set(colors).size,4);assert.ok(colors.every(c=>!c.includes('rgba')));
  for(const [width,height] of [[1280,720],[1920,1080],[1024,768],[1440,810]]){
    await p.setViewportSize({width,height});
    const issues=await p.locator('#pockets').evaluate(grid=>Array.from(grid.querySelectorAll('button')).filter(cell=>{
      const r=cell.getBoundingClientRect(),fresh=cell.querySelector('.fresh')?.getBoundingClientRect();
      const worn=cell.querySelector('.worn')?.getBoundingClientRect(),stack=cell.querySelector('.stack')?.getBoundingClientRect();
      return r.right>innerWidth||r.bottom>innerHeight||fresh&&worn&&(worn.right>=fresh.left||fresh.bottom>=stack?.top);
    }).map(e=>e.dataset.entry));
    assert.deepEqual(issues,[]);await shot('bag-'+width);
  }
  const got=async(sel,expected)=>{
    const actual=await p.locator(sel).first().evaluate(el=>getComputedStyle(el).color);
    assert.equal(actual,expected,sel);
  };
  const gain='rgb(8, 98, 60)',loss='rgb(170, 40, 28)';
  await click(entry('gear-0-0'));
  await got('.delta .loss',loss);await got('#statsGrid .loss b',loss);await got('.pieceBonus .loss',loss);
  assert.equal(await p.locator('.pieceBonus b').innerText(),'+3 → +2 ↓');
  assert.equal(await p.locator('#pockets .fresh').count(),5);assert.equal(await p.locator('#fitting .fresh').count(),1);
  await click(entry('gear-0-1'));await got('.setLine.loss',loss);
  assert.match(await p.locator('.schoolLine').innerText(),/将失效/);
  assert.equal(await p.locator('.pieceBonus b').innerText(),'+3 → 0 ↓');
  await click(entry('weapon-sun'));await got('.bladeData .gain',gain);await got('.bladeData .loss',loss);
  await click(entry('gear-0-2'));await got('.delta .gain',gain);await got('#statsGrid .gain b',gain);await got('.pieceBonus .gain',gain);
  const names=await p.locator('.compareNames').innerText();
  assert.match(names,/烟棕笠/);assert.match(names,/衔风笠/);
  assert.deepEqual((await read()).unseen,['gear-0-3','gear-1-0','gear-2-0']);
  await shot('comparison');
  await click('[data-break-one]');
  assert.match(await p.locator('#tradeTitle').innerText(),/衔风笠/);
  assert.match(await p.locator('#tradeText').innerText(),/仍可幻化/);
  await shot('confirm-salvage');
  await p.keyboard.press('Enter');
  assert.equal((await read()).workshop,undefined);
  await click('#forgeJump');await click('[data-distill]');await click('[data-no]');
  assert.equal((await read()).workshop,undefined);
  await click('[data-distill]');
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
  await click('[data-yes]');
  assert.equal((await read()).workshop,undefined);
  assert.deepEqual(await p.evaluate(()=>[ink.g.travel.book.crystals,ink.g.travel.book.piles[0][2]]),[0,1]);
  await click('[data-distill]');await click('[data-yes]');await click('[data-paint]');
  const paid=await read();assert.equal(paid.glamour[0],'gear-0-2');
  assert.deepEqual(paid.workshop.removed,[['gear-0-2',1]]);
  assert.equal(paid.stacks.some(([id])=>id==='gear-0-2'),false);
  await shot('after-salvage');
  await p.reload({timeout:90000});await ready();await open();
  assert.equal(await p.locator('#pockets .fresh').count(),3);
  assert.equal(await p.locator(entry('gear-0-2')).count(),0);
  assert.deepEqual(await read(),paid);
  await click('[data-filter="weapon"]');
  assert.equal(await p.locator('#pockets .fresh').count(),0);
  await click('#bagTotal [data-fresh]');
  assert.equal(await p.locator('#pockets .fresh').count(),2);
  assert.equal((await read()).unseen.length,2);
  await click('#atelierTab');await click('[data-design="gear-0-2"]');
  assert.equal(await p.locator('[data-paint]').innerText(),'还原本件');
  await click('[data-salvage]');await click('[data-yes]');
  assert.deepEqual((await read()).workshop.salvaged,[0,1,1,0]);
  assert.equal(await p.locator('[data-salvage]').isDisabled(),true);
  await p.keyboard.press('Escape');
  await click(entry('gear-0-1'));assert.equal(await p.locator('[data-break-one]').count(),0);
  await click(entry('gear-0-0'));await click('[data-break-one]');await click('[data-yes]');
  assert.equal(await p.locator(entry('gear-0-0')).count(),0);
  assert.deepEqual((await read()).workshop.salvaged,[1,1,1,0]);
  assert.equal((await read()).unseen.length,2);
  assert.deepEqual(await p.evaluate(()=>Object.keys(localStorage).filter(k=>/\.hero\.\d$/.test(k))),[key]);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({file,preview,seed:'Jade',channel,colors,errors}));
}
(async()=>{
  const browser=await chromium.launch({channel,headless:true,args:['--mute-audio']});
  try{
    console.log('Browser',browser.version());
    const ctx=await browser.newContext({offline:true,viewport:{width:1440,height:810},reducedMotion:'reduce'});
    await run(await ctx.newPage());
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
