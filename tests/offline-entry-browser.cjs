// Run after npm run build. No persisted browser profile or local server.
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const cast=require('../art/portable/manifest.json');
const [file='dist/Inkbound.html',channel='msedge',width='1024']=process.argv.slice(2);
const viewport={width:+width,height:+width*9/16};
(async()=>{
  const browser=await chromium.launch({channel,headless:true});
  const errors=[];
  try{
    const ctx=await browser.newContext({offline:true,viewport});
    const page=await ctx.newPage();page.setDefaultTimeout(60000);
    const url=pathToFileURL(path.resolve(file));
    url.search='inspect&seed=7366';
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});
    page.on('requestfailed',r=>errors.push(r.failure().errorText));
    page.on('request',r=>{if(!r.isNavigationRequest()&&/^(https?|file):/.test(r.url()))errors.push(r.url().slice(0,150))});
    // Observe actual atlas draws, never change game state or the arguments passed to Canvas.
    await page.addInitScript(({size,frames})=>{
      const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage;
      const shown=new Set();window.shownResidents=shown;
      proto.drawImage=function(image,...a){
        if(image.width===size[0]&&image.height===size[1]&&this.canvas.id==='scroll'){
          const frame=Object.values(frames).find(f=>f.rect.every((v,i)=>v===a[i]));
          if(frame?.layer==='upper')shown.add(frame.actor);
        }
        return draw.call(this,image,...a);
      };
    },cast);
    await page.goto(url.href);assert.equal(new URL(page.url()).protocol,'file:');
    const slot=page.locator('#gallery [data-slot="0"]');await slot.waitFor();
    assert.match(await slot.innerText(),/开始第一卷/);
    await slot.click();await page.getByRole('button',{name:'普通画卷',exact:true}).click();
    await page.waitForFunction(()=>window.ink?.g&&document.querySelector('#scroll').dataset.ready==='1'&&document.querySelector('#inkbound-loading').hidden);
    const state=()=>page.evaluate(()=>({x:ink.g.p.x,y:ink.g.p.y,seen:[...shownResidents],people:ink.g.jianghu.people.map(n=>n.actor),mode:JSON.parse(localStorage.getItem('inkbound.scroll.v8.hero.0')).scroll.mode}));
    const shot=id=>page.screenshot({path:`dist/checks/file-${channel}-${id}.png`});
    await shot('entry');const before=await state();assert.equal(before.mode,'normal');
    console.log('Entered',before);
    if(await page.evaluate(()=>ink.journey.active))await page.keyboard.press('Escape');
    await page.keyboard.down('a');
    try{await page.waitForFunction(x=>ink.g.p.x<x-65,before.x,{timeout:8000})}finally{await page.keyboard.up('a')}
    await shot('walk');const after=await state();
    console.log({channel,version:browser.version(),viewport,after,errors});
    assert.ok(after.seen.length>0);assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
