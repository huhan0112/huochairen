// Run with node tests/illustrated-story-smoke.cjs [screenshots-directory].
// Needs playwright-core (local or on NODE_PATH) and Chrome. Set STORY_CHANNEL=chromium
// for Playwright's own browser. No game startup, external requests or profile storage.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..');
const source=file=>import(pathToFileURL(path.join(root,file)).href);
const shots=process.argv[2]&&path.resolve(process.argv[2]);

// Only the game shell is replaced. The real JourneyUI owns input, playback,
// witness changes, rewards, transaction rollback and the retry continuation.
const fixture=`
import {JourneyUI} from './src/jianghu/journey.js';
import {Wanderings} from './src/jianghu/field.js';
import {loadBook} from './src/jianghu/atlas.js';
import {loadStory,closeups} from './src/jianghu/dialogue/screen.js';
import doctor from './art/land-a.png';import villager from './art/land-b.png';import injured from './art/land-c.png';
import brush from './art/brush.woff2';import garden from './art/garden.png';
const decode=async src=>{const img=new Image();img.src=src;await img.decode();return img};
(async()=>{
  const font=new FontFace('Scroll Brush','url('+brush+')');document.fonts.add(font);
  const [images,plants,a,b,c]=await Promise.all([loadStory(),...[garden,doctor,villager,injured].map(decode),loadBook(closeups),font.load()]);
  images.garden=plants;images.scenery={doctor:a,villager:b,injured:c};
  const retry=document.getElementById('retry');
  let g,failed=false,writes=[];
  const save=key=>{writes.push(key);return !failed};
  save.blocked=()=>!retry.hidden;
  save.hold=(_,resume)=>{
    retry.hidden=false;
    retry.onclick=()=>{retry.hidden=true;failed=false;resume()};
  };
  const sound={pause(){},play(){},mute(){this.muted=!this.muted}};
  const ui=new JourneyUI({game:()=>g,images,sound,save,flush(){},draw(){},blocked:save.blocked});
  function start({kind,herbs=0,score=0}){
    if(ui.active||save.blocked())throw Error('Previous encounter is still open');
    const site={id:kind==='road'?'road:home':'small:1',kind,zone:'field',x:0,y:0};
    const j=Object.create(Wanderings.prototype);
    for(const k of ['notes','progress','clears','rankByZone','chests','pages','social','standing','clues','pendingWishes'])j[k]=new Map();
    Object.assign(j,{focus:{site,x:0,y:0},locals:[site],localRoutes:[site,{id:'wild:1,1',kind:'wild',zone:'field',x:600,y:0}],clock:0,watchTime:0,refresh(){},change(){}});
    if(score)j.standing.set(site.zone,score);
    g={jianghu:j,p:{x:70,y:0,hp:80,maxHP:100},travel:{book:{herbs,spentHerbs:0,foundHerbs:herbs}},fx:{},sound(){},land:{near(){return []}}};
    writes=[];failed=false;document.getElementById('origin').focus();
  }
  function view(){
    const j=g.jianghu,v=ui.story.play?.v;
    return {active:ui.active,story:ui.story.active,key:v?.key,serial:v?.serial,time:v?.time,watch:j.watchTime,
      panel:v?.panel,paused:!!ui.story.paused,fast:v?.fast,watched:v?.watched,lock:v?.lock,
      choices:v?.node.choices?.map(c=>c[1]),text:v?.node.text,status:v?.status,blocked:save.blocked(),writes,
      ledger:{notes:[...j.notes],standing:[...j.standing],social:[...j.social],clues:[...j.clues],book:g.travel.book}};
  }
  addEventListener('keydown',e=>{
    if(save.blocked()||e.altKey||e.metaKey)return;
    if(ui.active)ui.key(e);else if(!e.repeat&&e.code==='KeyF')ui.interact();
  });
  addEventListener('keyup',e=>{if(e.key==='Control')ui.story.release()});
  addEventListener('blur',()=>ui.story.release());
  window.fixture={start,view,fail(){failed=true},step(frames){
    for(let i=0;i<frames;i++)ui.update(1/120);
    ui.story.draw(true);return view();
  }};
})().catch(e=>{window.setupError=e.stack;console.error(e)});
`;

async function build(file){
  const {artBook}=await source('scripts/field-art.mjs');
  const {portraits}=await source('src/jianghu/hero-portrait.js');
  const {roadFrames,encounterFrames}=await source('src/jianghu/dialogue/frames.js');
  const book=await artBook(),wanted=new Set(Object.values(roadFrames)),frames={},ids=[];
  for(const kind of ['doctor','injured','villager']){
    const script=(await source('src/jianghu/dialogue/'+kind+'.js'))[kind];
    for(const id of Object.values(encounterFrames(script)))wanted.add(id);
  }
  for(const id of wanted){
    const frame=book.frames[id];assert(frame,id);if(!ids.includes(frame.image))ids.push(frame.image);
    frames[id]={...frame,image:ids.indexOf(frame.image)};
  }
  const data=buffer=>'data:image/png;base64,'+buffer.toString('base64');
  const urls=ids.map(i=>data(book.textures[i].src));
  const png=file=>data(fs.readFileSync(path.join(root,'art/jianghu/portraits',file)));
  const story={land:png('river.png')};
  for(const [pose,{file}] of Object.entries(portraits))story['hero_'+pose]=png('hero/'+file);
  const {localBuild}=await source('scripts/bundle.mjs');
  const result=await localBuild({absWorkingDir:root,stdin:{contents:fixture,resolveDir:root},write:false,bundle:true,format:'iife',target:'es2020',
    loader:{'.png':'dataurl','.css':'text','.html':'text','.woff2':'dataurl'},minify:true,charset:'utf8'});
  fs.writeFileSync(file,'<!doctype html><meta charset="utf-8"><button id="origin">交谈</button>'+
    '<button id="retry" style="position:fixed;z-index:2147483647;left:20px;top:20px" hidden>重试保存</button>'+
    '<script>const INK_JIANGHU='+JSON.stringify({frames,urls})+',INK_STORY='+JSON.stringify(story)+';\n'+
    result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>');
}

async function run(browser,file){
  const ctx=await browser.newContext({offline:true,viewport:{width:1440,height:810}}),errors=[];
  const page=await ctx.newPage();page.setDefaultTimeout(5000);
  const cdp=await ctx.newCDPSession(page);
  page.on('pageerror',e=>errors.push(e.stack));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  page.on('requestfailed',r=>errors.push(r.failure()?.errorText));
  await page.addInitScript(()=>{
    for(const key of ['localStorage','sessionStorage','indexedDB'])Object.defineProperty(window,key,{get(){throw Error('Unexpected storage access: '+key)}});
  });
  const press=k=>page.keyboard.press(k),read=()=>page.evaluate(()=>fixture.view());
  const step=(frames=420)=>page.evaluate(n=>fixture.step(n),frames);
  const shot=name=>shots&&page.screenshot({path:path.join(shots,name+'.png')});
  const buttons=page.locator('#replies button');
  async function open(kind,options={}){
    if(kind)await page.evaluate(args=>fixture.start(args),{kind,...options});
    await press('KeyF');assert((await read()).story,'Illustrated view failed to open');
    assert.equal(await page.locator('#jianghu-story').count(),1);
  }
  async function to(key){
    for(let i=0;i<24;i++){
      const v=await step();if(v.key===key)return v;
      assert(v.story&&!v.choices,'Expected '+key+', stopped at '+v.key);await press('Space');
    }
    throw Error('Did not reach '+key);
  }
  async function pick(action,click=false){
    const {choices}=await read(),i=choices?.indexOf(action)??-1;
    assert(i>=0,'Missing option '+action);assert(await buttons.nth(i).isEnabled(),action+' is disabled');
    if(click)await buttons.nth(i).click();else await press('Digit'+(i+1));
  }
  async function closed(){
    assert(!(await read()).active);assert.equal(await page.locator('#jianghu-story').count(),0);
    assert.equal(await page.evaluate(()=>document.activeElement.id),'origin');
  }
  async function checkRetry(choice){
    const before=await read();await page.evaluate(()=>fixture.fail());await pick(choice);
    const failed=await read();assert(failed.blocked);assert.equal(failed.key,before.key);
    assert.deepEqual(failed.ledger,before.ledger);assert.equal(failed.writes.length,before.writes.length+1);
    await press('Escape');await press('Digit1');assert.deepEqual(await step(600),failed);
    await page.locator('#retry').click();const retried=await read();assert(!retried.blocked);
    assert.deepEqual(retried.writes,[...failed.writes,failed.writes.at(-1)]);
  }
  async function revisit(code,score,herbs,spent=0){
    const result=await to('end'),{ledger,writes}=result;
    assert(await page.locator('#screenplay[data-end]').isVisible());
    assert.equal(ledger.notes.length,1);assert.equal(ledger.notes[0][1].code,code);
    assert.equal(ledger.book.herbs,herbs);assert.equal(ledger.book.spentHerbs,spent);
    assert.deepEqual(ledger.standing,score===null?[]:[['field',score]]);
    assert.equal(ledger.social.length,score===null?0:1);
    assert.equal(writes.length,['returned','aid'].includes(code)?2:1);
    assert(writes.every(w=>w==='event/'+ledger.notes[0][0]+'/'+code));
    await shot(code+'-result');await pick('cancel',true);await closed();await open();
    const reunion={returned:'死结',kept:'再找一遍',exposed:'指给我看了'}[code];
    if(reunion){
      await to('end');await pick('reunion');assert((await to('answer')).text.includes(reunion));
    }else assert.equal((await read()).key,'response0');
    const again=await to('end');assert(again.status[1].includes('前事'));
    assert.deepEqual(again.ledger,ledger);assert.deepEqual(again.writes,writes);
    await press('Escape');await closed();console.log('PASS',code,'+ revisit, single settlement');
  }
  try{
    await page.goto(pathToFileURL(file).href);
    await page.waitForFunction(()=>!!(window.fixture||window.setupError),null,{timeout:30000});
    assert.equal(await page.evaluate(()=>window.setupError),undefined);
    await open('road',{score:1});await step(36);await shot('opening');
    const initial=await read();await page.keyboard.down('KeyF');await page.keyboard.down('KeyF');await page.keyboard.up('KeyF');
    await press('KeyF');assert.deepEqual(await read(),initial);assert.equal(await page.locator('#jianghu-story').count(),1);
    await press('Escape');await closed();assert.deepEqual((await read()).writes,[]);
    await open();await to('question');await press('KeyL');const history=await read();assert(history.panel);
    assert.deepEqual(await step(720),history);await press('Escape');assert.equal((await read()).key,'question');
    await page.keyboard.down('Control');assert((await read()).fast);
    const other=await ctx.newPage();await other.bringToFront();
    await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:false});
    await page.waitForFunction(()=>!document.hasFocus());const blurred=await read();assert(blurred.paused&&!blurred.fast);
    assert.deepEqual(await step(720),blurred);await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true});
    await page.bringToFront();await other.close();await page.keyboard.up('Control');
    assert((await step(60)).watch>blurred.watch);console.log('PASS repeated F, Esc, history, real blur/focus pause');
    await pick('ask');const directions=await to('directions');assert(directions.text.includes('野箱'));
    assert.equal(directions.ledger.clues.length,1);assert.equal(directions.writes.length,1);
    await pick('resume');await to('question');await pick('child');await to('decide');await pick('risk');await step(90);
    const take=buttons.nth(1);assert(await take.isEnabled());await take.hover();await page.mouse.down();
    await step(720);await page.mouse.up();assert.equal((await read()).key,'risk');
    await step(90);await pick('cancel');await closed();const empty=await read();
    assert.deepEqual(empty.ledger.notes,[]);assert.deepEqual(empty.ledger.social,[]);assert.deepEqual(empty.writes,directions.writes);
    console.log('PASS directions, resume, witness change cancels old press, withdraw');
    for(const code of ['returned','kept','exposed']){
      await open('road');await to('question');await pick('point');await to('decide');
      if(code==='returned')await checkRetry('give');
      else{
        await pick('risk');let v=await step(75);
        for(let i=0;i<30&&(v.watched!==(code==='exposed')||v.lock>0);i++)v=await step(36);
        assert.equal(v.watched,code==='exposed');await pick('take',true);
      }
      assert.equal((await read()).key,code==='returned'?'give':code);
      await revisit(code,({returned:1,kept:0,exposed:-1})[code],code==='returned'?1:0);
    }
    for(const [kind,choice,herbs,score,end] of [['doctor','medicine',0,null,1],['injured','bind',0,0,0],['injured','aid',1,1,0],['villager','home',0,1,0]]){
      await open(kind,{herbs});const question=await to('question');await shot(choice+'-choice');
      if(choice==='bind'){
        assert(await buttons.first().isDisabled());assert.match(await buttons.first().getAttribute('aria-label'),/枫露草不足/);
        await press('Digit1');assert.deepEqual(await read(),question);console.log('PASS no herbs, aid disabled');
      }
      if(choice==='aid')await checkRetry(choice);else await pick(choice,true);
      await revisit(choice,score,end,choice==='aid'?1:0);
    }
    assert.deepEqual(errors,[]);console.log('PASS isolated offline browser, no page or network errors');
  }catch(e){await shot('failure');console.error(await page.evaluate(()=>window.fixture?.view()),errors);throw e}
  finally{await ctx.close()}
}

(async()=>{
  if(shots)fs.mkdirSync(shots,{recursive:true});
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'inkbound-dialogue-')),file=path.join(dir,'fixture.html');
  let browser;
  try{
    await build(file);
    browser=await chromium.launch({channel:process.env.STORY_CHANNEL||'chrome',headless:true});
    await run(browser,file);
  }finally{
    await browser?.close();if(fs.existsSync(file))fs.unlinkSync(file);fs.rmdirSync(dir);
  }
})().catch(e=>{console.error(e);process.exitCode=1});
