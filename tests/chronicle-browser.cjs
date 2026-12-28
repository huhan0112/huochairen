// node tests/chronicle-browser.cjs [chrome|msedge] [width] [html file] [output dir]
// Default probe freezes only the clock. Use actual keyboard and pointer events
// for the actions. All imports originate in Node and target a fresh profile.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const [channel='chrome',width='1440',file='dist/Inkbound.html',out='dist/checks/chronicle/'+channel+'-'+width]=process.argv.slice(2);
const viewport={width:+width,height:Math.round(width*9/16)};
const errors=[],results=[];
const pass=what=>{console.log('PASS',what);results.push(what)};
async function opening(p){
  p.setDefaultTimeout(8500);
  p.on('pageerror',e=>{errors.push(e.stack);console.error(e.message)});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('requestfailed',r=>errors.push(r.failure()?.errorText));
  p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push('external request')});
  const press=k=>p.keyboard.press(k),down=k=>p.keyboard.down(k),up=k=>p.keyboard.up(k);
  const tick=(n=1,draw=true)=>p.evaluate(([n,draw])=>ink.step(n,null,draw),[n,draw]);
  const hold=async(k,n)=>{await down(k);try{await tick(n)}finally{await up(k)}};
  const state=()=>p.evaluate(()=>{const g=ink.g,j=g.jianghu,b=g.travel.book;return {x:g.p.x,y:g.p.y,focus:j.focus?.id,quest:j.towns.main?.id,log:[...g.saga.log],battle:g.saga.battle,herbs:b.herbs,crystals:b.crystals,kills:g.stats.killed,hp:g.p.hp,lesson:g.tutorial.index,choices:!!g.run.choices}});
  const shot=name=>p.screenshot({path:path.join(out,name+'.png')});
  const ready=()=>p.locator('#scroll[data-gallery="1"]').waitFor({state:'attached',timeout:90000});
  const slot=p.locator('#gallery [data-slot="0"]');
  const act=id=>p.locator(`#jianghu-event nav [data-do="${id}"]:visible`);
  const choose=async id=>{await act(id).click();await tick(2)};
  const focus=async id=>{
    for(let i=0;i<60;i++){
      const s=await p.evaluate(id=>{const g=ink.g,t=g.jianghu.towns.site(id);return {x:t.x-g.p.x,y:t.y-g.p.y,focus:g.jianghu.focus?.id}},id);
      if(s.focus===id)return;
      const dir=Math.abs(s.x)>Math.abs(s.y)?s.x<0?'a':'d':s.y<0?'w':'s';
      await hold(dir,Math.max(5,Math.min(25,Math.floor(Math.max(Math.abs(s.x),Math.abs(s.y))*.22))));
      await tick(8);
    }
    throw Error('地点不可达 '+id+' '+JSON.stringify(await state()));
  };
  await p.goto(pathToFileURL(path.resolve(file)).href+'?probe&gallery&seed=7366',{timeout:90000});await ready();
  assert.equal(await p.evaluate(()=>localStorage.length),0);
  await slot.click();await p.getByRole('button',{name:'普通画卷',exact:true}).click();
  await p.waitForFunction(()=>!!window.ink?.g);await tick(22);
  await p.locator('#jianghu-event .prologue').waitFor();
  await p.evaluate(()=>document.getElementById('jianghu-event').shadowRoot.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).forEach(a=>a.finish()));
  await shot('01-new-scroll');
  assert.equal((await state()).quest,'post');
  const quest=p.locator('#jianghu-ledger [data-entry="quest"]');
  await press('l');await quest.waitFor();await shot('02-ledger');
  assert.match(await quest.innerText(),/纸鸢初渡.*|青绦缠腕/);
  await press('ArrowLeft');await shot('03-towns');
  assert.equal(await p.locator('#jianghu-ledger #entries .entry').count(),9);
  await press('Escape');await press('t');await tick();
  const map=p.locator('#expedition');
  await map.locator('.storyMark').click();await shot('03a-route');
  await map.locator('.townMark').click();assert.match(await map.locator('aside').innerText(),/货郎/);
  await map.locator('[data-do="followTown"]').click();await tick();
  await press('l');await quest.click();await tick();assert.equal(await p.evaluate(()=>ink.g.jianghu.towns.pinned),null);
  pass('探索过的驿站和主线可定位，查看委托后可回到主线');
  await focus('post.runner');await press('f');await act('answer0').waitFor();await shot('04-letter');
  await choose('ask');await choose('back');await choose('answer0');await shot('05-first-gift');
  assert.equal((await state()).herbs,1);assert.deepEqual((await state()).log,[['post',0]]);
  assert.equal(await act('inspect').count(),0);
  await choose('cancel');await tick(20);await shot('06-first-step');
  await press('f');await tick();assert.equal(await act('answer0').count(),0);await press('Escape');await tick();
  assert.equal((await state()).herbs,1);pass('新卷、手册、追问、接信和重访不重复发奖');
  await focus('post.spool');await press('f');await choose('take');await tick(75);await shot('07-defense');
  assert.equal((await state()).battle.id,'spool');
  await down('j');try{
    for(let i=0;i<80;i++){
      const s=await state();if(s.battle.count===2)break;
      if(s.choices){await tick(104);await press('1');await tick(65);continue}
      await tick(27,false);
    }
  }finally{await up('j')}
  await tick(15);const defended=await state();assert.equal(defended.battle.count,2);
  await focus('post.spool');await shot('07a-chest');await press('f');await act('answer0').waitFor();await shot('07b-open');
  await choose('answer0');await shot('08-delivery');
  const receipt=p.locator('#jianghu-event .copy');
  for(const name of [/修为 \+/,/纸鸢翼衣/,/枫露草/,/墨晶/,/当前/,/芦花原/])assert.match(await receipt.textContent(),name);
  assert.ok(await receipt.evaluate(n=>n.scrollHeight<=n.clientHeight+2),'奖励和下一步应无需滚动');
  await choose('inspect');await tick(110);if((await state()).choices){await shot('09-growth');await press('1');await tick(80)}
  await p.waitForFunction(()=>ink.valley?.scene==='bag');
  assert.equal(await p.locator('#fitting').getAttribute('data-entry'),'mohist-1-0');await shot('09a-inspect');
  await p.locator('#fitting [data-apply]').click();await press('Escape');await tick(11);await shot('09b-equipped');
  assert.equal(await p.evaluate(()=>ink.g.travel.series[1]),2);
  const paid=await state();
  // A field enemy can drop an herb independently of the fixed story parcel.
  assert.equal(paid.herbs,defended.herbs+1);assert.equal(paid.crystals,defended.crystals+1);pass('按住 J 实战守筒，击退两只任务墨灵后才可解筒');
  await press('t');await tick();await shot('10-map');
  assert.equal(await map.locator('.storyMark').count(),0);
  assert.match(await map.locator('.mapGoalAside').innerText(),/芦花原/);
  assert.doesNotMatch(await map.locator('.mapGoalAside').innerText(),/\d+\s*步/);
  await map.locator('[data-do="followQuest"].mapleRoute').click();await tick(28);await shot('11-onward');
  assert.equal(await p.evaluate(()=>ink.g.tutorial.done&&ink.g.tutorial.flags.route&&!ink.g.passage.focus),true);
  pass('开箱比较、选碎片、试穿翼衣、山河图追踪主线，不提前揭雾');
  await press('Escape');await slot.waitFor();await p.reload({timeout:90000});await ready();await slot.click();await p.waitForFunction(()=>!!window.ink?.g);await tick(6);
  const s=await state();assert.deepEqual(s.log,[['post',0],['spool',0]]);assert.equal(s.battle,null);assert.equal(s.herbs,paid.herbs);assert.equal(s.crystals,paid.crystals);
  assert.equal(await p.evaluate(()=>ink.g.tutorial.done&&ink.g.tutorial.flags.route&&ink.g.travel.series[1]===2),true);
  await press('l');const goals=await quest.innerText();assert.match(goals,/芦花原/);await shot('12-reload');await press('Escape');
  pass('逃离、刷新、继续后装备资源和下一步一致');
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});const b=await chromium.launch({channel,headless:true});let p,failed;
  try{p=await b.newPage({viewport,offline:true});await opening(p);assert.deepEqual(errors,[])}
  catch(e){failed=e.stack;console.error(failed);process.exitCode=1;await p?.screenshot({path:path.join(out,'failure.png')}).catch(()=>{})}
  finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({channel,version:b.version(),viewport,results,errors,failed},null,2));await b.close()}
})();
