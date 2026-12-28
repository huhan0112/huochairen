// NODE_PATH points to playwright-core. Run against existing offline builds:
// node tests/realm-study-browser.cjs [dist] [msedge|chrome] [output directory]
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const [dir='dist',channel=process.env.STORY_CHANNEL||'msedge',out]=process.argv.slice(2);
const dest=out||fs.mkdtempSync(path.join('dist','checks','realm-study-'));
fs.mkdirSync(dest,{recursive:true});
const key='inkbound.duo.design.v1',seed=7366;
const report={dir,channel,seed,checks:[],errors:[]};

// Replay an opening on the 1440 x 810 artboard. Each row is the time in
// tenths, held keys, a Q/E or right click (!), and the cursor position.
// Stop attacking at 回马枪 and wait for the boss to defeat the player.
const opening=[
  [0,'d',906,385],[3,'dq',882,403],[4,'d',871,411],[5,'dje',853,419],[6,'je',819,426],
  [8,'j',783,442],[9,'sj',773,449],[10,'j',765,456],[13,'s',758,464],[14,'',759,462],
  [15,'!',763,450],[16,'j',764,441],[32,'j',801,415],[33,'dwj',851,342],[34,'dw',889,284],
  [35,'dw',915,242],[37,'dw',957,181],[38,'dw',920,215],[40,'dw',877,248],[41,'w',862,259],
  [43,'dw',840,281],[44,'w',824,296],[45,'wq',808,309],[46,'w',797,321],[47,'wj',787,334],
  [48,'j',766,352],[51,'j',755,397],[53,'',758,397],[55,'!',761,394],[56,'',761,394],
  [57,'j',761,394],[69,'',772,397],[71,'!',773,397],[72,'j',773,396],[78,'je',773,396],
  [79,'j',773,396],[89,'wj',791,310],[90,'j',781,337],[98,'j',743,365],[103,'',725,383],
  [105,'!',753,380],[106,'j',766,375],[122,'j',810,365],[131,'j',776,401],
  [132,'sj',765,410],[133,'j',762,416],[137,'j',803,395],[143,'!',790,398],[144,'j',795,396]
];
async function reachLesson(page){
  const box=await page.locator('#board').boundingBox(),held=new Set();
  let n=0;
  for(let i=0;i<180;i++){
    if(opening[n]?.[0]===i){
      const [,keys,x,y]=opening[n++],px=box.x+x*box.width/1440,py=box.y+y*box.height/810;
      await page.mouse.move(px,py);
      for(const k of held)if(!keys.includes(k)){await page.keyboard.up(k);held.delete(k)}
      for(const k of keys){
        if(k==='!')await page.mouse.click(px,py,{button:'right'});
        else if(k==='q'||k==='e')await page.keyboard.press(k);
        else if(!held.has(k)){await page.keyboard.down(k);held.add(k)}
      }
    }
    await page.clock.fastForward(100);
    if(i>=90&&i%3===0&&/回马枪/.test(await page.locator('#boss').textContent()))break;
  }
  for(const k of held)await page.keyboard.up(k);
  assert.match(await page.locator('#boss').textContent(),/回马枪/,'opening did not reach phase two');
}

async function run(browser,name,viewport){
  const id=`${name}-${viewport.width}x${viewport.height}`,trial=name==='RealmDuo';
  const context=await browser.newContext({offline:true,viewport,reducedMotion:'no-preference'});
  const page=await context.newPage(),other=await context.newPage();
  const cdp=await context.newCDPSession(page);
  const errors=report.errors,pass=label=>{report.checks.push({id,label});console.log('PASS',id,label)};
  const btn=k=>page.locator(`[data-action="${k}"]`),click=k=>btn(k).click();
  const press=k=>page.keyboard.press(k),text=s=>page.locator(s).innerText();
  const shot=label=>page.screenshot({path:path.join(dest,`${id}-${label}.png`)});
  const advance=async steps=>{for(let i=0;i<steps;i++)await page.clock.fastForward(100)};
  const initial=trial?{[key]:JSON.stringify([{seals:3,advanced:false},{seals:0,advanced:false}])}:{};
  const storage=async()=>assert.deepEqual(await page.evaluate(()=>({...localStorage})),initial);
  const panel=page.getByRole('dialog');
  async function layout(label){
    const issue=await page.evaluate(()=>{
      const dialog=document.querySelector('[role=dialog]'),root=dialog||document.querySelector('#view');
      const bad=[];
      for(const el of [root,...root.querySelectorAll('button')]){
        const {x,y,width:w,height:h}=el.getBoundingClientRect();
        if(!w||!h||x<-.5||y<-.5||x+w>innerWidth+.5||y+h>innerHeight+.5||
          (el!==root&&!el.contains(document.elementFromPoint(x+w/2,y+h/2))))bad.push(el.dataset.action||'container');
      }
      if(document.querySelector('#view').inert!==!!dialog)bad.push('inert');
      return bad;
    });
    assert.deepEqual(issue,[],`${id} ${label}: ${issue.join(', ')}`);
  }
  async function lose(){
    for(let i=0;i<100&&!await panel.count();i++)await advance(4);
    assert.match(await text('#panel'),/败于/);await layout('defeat');await storage();
  }
  async function blur(){
    assert(await page.evaluate(()=>document.hasFocus()));
    await other.bringToFront();
    // Some headless Edge builds keep emulated focus after switching tabs.
    // Release it on the loaded document and require a real focus change.
    if(await page.evaluate(()=>document.hasFocus())){
      await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true});
      await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:false});
    }
    assert.equal(await page.evaluate(()=>document.hasFocus()),false);
    await page.locator('.pauseReason').waitFor({state:'attached'});
    await page.bringToFront();assert(await page.evaluate(()=>document.hasFocus()));
    assert.match(await text('.pauseReason'),/窗口失去焦点|页面转入后台/);
  }
  async function checkMovie(minimal){
    await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    await advance(3);await layout('movie');
    const frame=()=>page.evaluate(()=>[document.querySelector('#pan').style.transform,document.querySelector('#title').style.opacity]);
    const before=await frame();assert.equal(before[0]==='none',minimal);
    const skip=await btn('skip').boundingBox();await blur();await layout('paused movie');
    await press('Space');await page.mouse.click(skip.x+skip.width/2,skip.y+skip.height/2);
    await advance(8);assert.deepEqual(await frame(),before);assert.equal(await panel.count(),1);
    assert.equal(await page.locator('#board').count(),0);
    if(minimal)await shot('film-pause');
    await press('p');await advance(2);assert.notDeepEqual(await frame(),before);
    await page.keyboard.down('p');await page.keyboard.down('p');await page.keyboard.up('p');
    assert.equal(await panel.count(),1);await press('Space');await click('resume');
    if(!minimal)await advance(12);
    await press('Space');assert.equal(await page.locator('.movie').count(),0);
  }
  let sources=0;
  page.setDefaultTimeout(6000);
  page.on('pageerror',e=>errors.push(`${id} ${e.message}`));
  page.on('console',m=>{if(m.type()==='error')errors.push(`${id} ${m.text().slice(0,240)}`)});
  page.on('requestfailed',r=>errors.push(`${id} ${r.url().slice(0,120)} ${r.failure()?.errorText}`));
  try{
    await page.bringToFront();
    // Headless Chromium otherwise keeps focus on background tabs.
    await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:false});
    await cdp.send('WebAudio.enable');
    cdp.on('WebAudio.audioNodeCreated',({node})=>{if(node.nodeType==='AudioBufferSource')sources++});
    const start=new Date('2026-12-26T12:00:00Z');
    await page.clock.install({time:start});await page.clock.pauseAt(new Date(+start+60000));
    if(trial)await page.addInitScript(data=>{for(const [k,v] of Object.entries(data))localStorage.setItem(k,v)},initial);
    await page.goto(pathToFileURL(path.resolve(dir,name+'.html')).href);await advance(1);
    await storage();await layout('opening');await shot('home');
    await click('preview');await checkMovie(false);await layout('return from preview');
    assert.equal(await text('h1'),trial?'断风崖':'燕回');assert(sources>0,'expected audio in first preview');
    pass('preview blur, blocked skip, P repeat, resume, Space returns home');
    await click('sound');await click('motion');const beforeMute=sources;
    assert.equal(await btn('sound').innerText(),'音效关');assert.equal(await btn('motion').innerText(),'弱动效');
    if(trial){
      await click('next');await layout('brief');assert.match(await text('#panel'),/试炼/);
      await press('Space');assert.equal(await panel.count(),1);await click('enter');
    }else await click('challenge');
    await checkMovie(true);await layout('fight');assert.match(await text('#boss'),/100%.*问路枪/s);
    assert.match(await text('#stance'),trial?/第 叁 关/:/切磋/);
    const life=await text('#life');await blur();await press('Space');await advance(8);
    assert.equal(await text('#life'),life);await layout('fight blur');await click('resume');
    assert.equal(await panel.count(),0);await shot('fight');
    pass('reduced entrance, Space enters fight, focus loss and explicit resume');
    if(trial){
      await reachLesson(page);await lose();await shot('defeat');
      assert.match(await btn('lesson').innerText(),/回马枪/);await click('lesson');
      pass('trial defeat offers single-section practice without changing seals');
    }else{
      await press('Escape');await click('home');
      for(const [n,label] of [[1,'回马枪'],[2,'护旗'],[3,'断旗阵']]){
        await click('drill'+n);await click('challenge');
        assert.match(await text('#stance'),new RegExp('练习 · '+label));
        assert((await text('#boss')).includes(label));
        if(n!==3){await press('p');await click('home')}
      }
      await lose();await shot('defeat');assert.match(await text('#panel'),/不发放材料/);
      assert.equal(await btn('full').innerText(),'完整切磋');await click('retry');
      pass('all three sections, practice defeat, retry from result');
    }
    const phase=trial?/70%.*回马枪/s:/35%.*断旗阵/s;
    assert.match(await text('#boss'),phase);await advance(5);await press('p');
    await layout('section pause');await shot('section-pause');
    assert.equal(await btn('full').innerText(),trial?'重试整关':'完整切磋');
    assert.equal(await btn('retry').innerText(),'重练此段');
    await click('retry');assert.equal(await panel.count(),0);assert.match(await text('#boss'),phase);
    assert.equal(await text('#life'),life);await press('Escape');await click('full');
    assert.match(await text('#boss'),/100%.*问路枪/s);assert.match(await text('#stance'),trial?/第 叁 关/:/切磋/);
    await press('p');assert.equal(await btn('full').count(),0);await click('home');
    await layout('return');await storage();assert.equal(sources,beforeMute,'unexpected source while muted');
    assert.equal(await btn('motion').innerText(),'弱动效');assert.equal(await btn('sound').innerText(),'音效关');
    pass('replay section, return to '+(trial?'full trial':'full sparring')+', mute, layout and storage');
  }catch(e){
    errors.push(`${id} ${e.message}`);await shot('failed').catch(()=>{});console.error(id,e);
  }finally{await context.close()}
}

(async()=>{
  console.log('Evidence',dest);
  const browser=await chromium.launch({channel,headless:true,args:['--mute-audio',`--js-flags=--random-seed=${seed}`]});
  try{
    report.version=browser.version();console.log(channel,report.version);
    for(const viewport of [{width:1440,height:810},{width:1024,height:576}])
      for(const name of ['RealmDuo','YanBoss'])await run(browser,name,viewport);
  }finally{
    await browser.close();fs.writeFileSync(path.join(dest,'report.json'),JSON.stringify(report,null,2));
  }
  console.log(`${report.checks.length} passed, ${report.errors.length} errors`);
  assert.deepEqual(report.errors,[]);
})().catch(e=>{console.error(e);process.exitCode=1});
