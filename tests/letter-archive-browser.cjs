// node tests/letter-archive-browser.cjs [dist/Inkbound.html] [msedge|chrome] [output directory]
// Try both forks in slotless tours, then import three Reed scrolls. The probe only reads
// state and advances time. All movement and choices use the real input handlers.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const [file='dist/Inkbound.html',channel=process.env.STORY_CHANNEL||'msedge',out]=process.argv.slice(2);
const viewport={width:1440,height:810},errors=[],checks=[];
const pass=message=>{checks.push(message);console.log('PASS',message)};
const ledger=d=>[d.jianghu.notes,d.jianghu.social,d.kit?.materials??[],d.kit?.foundHerbs??0,d.kit?.spentHerbs??0];

async function samples(){
  const {letterFixture}=await import('./letter-fixture.mjs');
  const {archive,reed}=letterFixture({deliver:false});
  const files=[archive.read(0).data];
  for(const merchant of [true,false]){
    const r=letterFixture({merchant});
    r.visit(r.reed,'remember');r.archive.save(r.g);
    files.push(r.archive.read(0).data);
  }
  return {files,reed};
}

async function run(p,{files,reed}){
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('requestfailed',r=>errors.push(r.failure()?.errorText||'Request failed'));
  p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push('Remote request')});
  const shot=async name=>{if(out)await p.screenshot({path:path.join(out,name+'.jpg'),quality:90})};
  const press=key=>p.keyboard.press(key);
  const button=name=>p.getByRole('button',{name,exact:true});
  const slot=i=>p.locator(`#gallery [data-slot="${i}"]`);
  const panel=p.locator('#jianghu-event'),body=panel.locator('#story');
  const act=id=>panel.locator(`nav button[data-do="${id}"]:visible`);
  const ready=async()=>{
    await p.locator('#scroll[data-gallery="1"]').waitFor({state:'attached',timeout:90000});
    await p.locator('#gallery .manage').waitFor();
  };
  const exit=async()=>{await press('Escape');await ready()};
  const reload=async()=>{await p.reload({timeout:90000});await ready()};
  await p.goto(pathToFileURL(path.resolve(file)).href+'?probe&gallery&seed=Reed',{timeout:90000});await ready();
  const preview=await p.locator('meta[name="inkbound-preview"]').count()>0;
  const key=i=>(preview?'inkbound.preview.scroll.v8.hero.':'inkbound.scroll.v8.hero.')+i;
  const read=i=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key(i));
  const slots=()=>p.evaluate(()=>Object.keys(localStorage).filter(k=>/\.hero\.\d$/.test(k)).sort());
  const live=()=>p.evaluate(()=>{
    const {jianghu:j,travel:{book:b}}=ink.g;
    return [j.snapshot().notes,[...j.social],b.herbs?[['maple-herb',b.herbs]]:[],b.foundHerbs||0,b.spentHerbs||0];
  });
  // Start each fork from the gallery. Closing either prompt must not commit a
  // choice, and crossing the central knot on the way back must remain possible.
  for(const choice of ['letter','herb']){
    assert.deepEqual(await slots(),[]);
    await p.locator('#gallery .jianghu').click();
    await p.locator('#jianghu-ledger .entry').filter({has:p.locator('b').getByText('断鸢家书',{exact:true})}).click();
    const state=()=>p.evaluate(()=>{
      const {jianghu:j,travel:{book}}=ink.g,s=j.visit;
      return [j.stage(s),j.notes.get(s.id)?.code||null,book.herbs,j.hasLetter(),
        j.tracked?j.guide(j.tracked).part:null,j.points.filter(v=>v.id===s.id).map(v=>v.part).sort()];
    });
    const herbs=(await state())[2];
    await open('begin');await act('unravel').click();
    assert.match(await body.innerText(),/向东.*收信.*向西.*药包.*折返/);
    assert.match(await panel.locator('.aside').innerText(),/合卷后按 L/);
    await press('Escape');await p.evaluate(()=>ink.step(10));
    const pending=[1,null,herbs,false,'letter',['herb','letter']];
    assert.deepEqual(await state(),pending);
    await press('l');
    assert.match(await p.locator('#jianghu-ledger #entries .entry').first().innerText(),/东.*收信.*西侧药包二选一/);
    await press('Escape');
    for(const part of [choice==='letter'?'herb':'letter',choice]){
      await walk(part==='letter'?'d':'a',part,'story_field');await open(part);
      assert.match(await body.innerText(),part==='letter'?/药包.*取不回来/:/家书.*飞走.*折返/);
      if(part!==choice){await press('Escape');assert.deepEqual(await state(),pending)}
    }
    await act(choice).click();await panel.locator('.scene[data-phase="result"]').waitFor();await layout();
    assert.deepEqual(await state(),[0,choice,herbs+Number(choice==='herb'),choice==='letter',null,['remember']]);
    await shot('tour-'+choice);
    if(choice==='letter'){
      assert.match(await panel.locator('.aside').innerText(),/去找借火人.*松风林/);
      await act('follow_letter').click();assert.equal(await p.evaluate(()=>ink.g.jianghu.visit.id),'story_forest');
    }else await press('Escape');
    await exit();assert.deepEqual(await slots(),[]);
    pass(choice==='letter'?'试游拾线后向西折返，东侧收信并直达松风林，不取药、不写卷':
      '试游拾线后向东折返，西侧只得一株药，不收信、不写卷');
  }
  await p.locator('#gallery .manage').click();
  for(const [i,d] of files.entries()){
    const chooser=p.waitForEvent('filechooser');await button('导入').first().click();
    await (await chooser).setFiles({name:`Reed-${i}.json`,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
    await slot(i).filter({hasText:'普通画卷'}).waitFor();
    const saved=await read(i);assert.equal(saved.seed,'Reed');assert.notEqual(saved.scroll.id,d.scroll.id);
    assert.deepEqual(ledger(saved),ledger(d));
  }
  await button('返回画卷').click();assert.deepEqual(await slots(),files.map((_,i)=>key(i)));
  pass((preview?'预览':'正式')+'入口导入三份独立的 Reed 普通卷');

  async function enter(i){
    const d=await read(i);await slot(i).click();await p.waitForFunction(()=>!!window.ink?.g);
    assert.deepEqual(await p.evaluate(()=>[ink.g.scroll.id,ink.g.p.x,ink.g.p.y]),[d.scroll.id,d.x,d.y]);
    assert.deepEqual(await live(),ledger(d));
  }
  async function layout(){
    const issues=await panel.evaluate(host=>{
      const root=host.shadowRoot,problems=[];
      for(const el of root.querySelectorAll('.copy,nav,nav button:not([hidden])')){
        const r=el.getBoundingClientRect();
        if(!r.width||!r.height||r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight||
          el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)problems.push(el.textContent);
        if(el.tagName==='BUTTON'&&!el.contains(root.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))problems.push(el.dataset.do);
      }
      return problems;
    });
    assert.deepEqual(issues,[]);
  }
  async function open(part){
    await press('f');await panel.waitFor();
    assert.equal(await p.evaluate(()=>ink.journey.current.p.part),part);await layout();
  }
  async function walk(key,part,id=reed.id){
    await p.keyboard.down(key);
    try{
      await p.evaluate(({id,part})=>{
        const {p,jianghu:j}=ink.g,target=j.points.find(s=>s.id===id&&s.part===part);
        for(let n=0;n<480;n++){
          ink.step(1,null,false);
          // A tour starts 75 units south of the line. Walk horizontally until
          // the actual interaction prompt appears, without moving the hero in JS.
          if(j.demo?j.focus?.part===part:Math.hypot(p.x-target.x,p.y-target.y)<40)return;
        }
        throw Error('未走到 '+part);
      },{id,part});
    }finally{await p.keyboard.up(key)}
    await p.evaluate(()=>ink.step(10));
  }
  async function retry(i,action){
    const before=await read(i),draft=await live(),text=await body.innerText();
    const labels=()=>panel.locator('nav button:visible b').allTextContents();
    const original=await labels();
    // Only fail the next write to the selected slot. Leave both the game and
    // the previously stored value intact and let the UI perform the retry.
    await p.evaluate(k=>{
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(name,value){
        if(this===localStorage&&name===k){
          Storage.prototype.setItem=write;
          throw new DOMException('测试配额不足','QuotaExceededError');
        }
        return write.call(this,name,value);
      };
    },key(i));
    await act(action).click();await button('重试保存').waitFor();
    await press('Escape');await press('Digit2');await p.evaluate(()=>ink.step(30));
    assert.equal(await body.innerText(),text);assert.deepEqual(await labels(),original);
    assert.deepEqual(await live(),draft);assert.deepEqual(await read(i),before);
    await shot(action+'-retry');await button('重试保存').click();
    await panel.locator('.scene[data-phase="result"]').waitFor();await layout();
    const paid=await read(i),reply=action==='reply',id=reply?'letter:reply':'letter:return';
    assert.equal(paid.scroll.revision,before.scroll.revision+1);
    assert.equal(paid.scroll.receipt,`${before.scroll.id}/event/${id}/${action}`);
    assert.deepEqual(paid.jianghu.notes,[...before.jianghu.notes,[id,reply?'forest':'field',action]]);
    assert.deepEqual(await live(),ledger(paid));await shot(action+'-result');
    return paid;
  }

  await enter(0);await open('deliver');await act('read_knot').click();
  assert.match(await body.innerText(),/小指/);const letter=await retry(0,'reply');
  await act('follow_return').click();
  const route=()=>p.evaluate(()=>[ink.g.jianghu.tracked?.id,ink.g.p.x,ink.g.p.y]);
  assert.deepEqual(await route(),[reed.id,letter.x,letter.y]);await exit();await reload();
  await enter(0);await press('l');
  const first=p.locator('#jianghu-ledger #entries .entry').first();
  assert.match(await first.innerText(),/找寻鸢人/);await first.click();
  assert.deepEqual(await route(),[reed.id,letter.x,letter.y]);await exit();
  pass('松风林交信保存失败后重试，重载后手册仍能指向原拾信处，人物留在松风林');

  const endings=[[1,'return_aid',/已经不疼了/,/回芦花原赠药/],[2,'return_knot',/换我教爹/,/回芦花原系线/]];
  const settled=[];
  for(const [i,action] of endings){
    await enter(i);await open('remember');assert.match(await body.innerText(),/他用小指/);
    await act('cancel').click();await walk('d','return');await open('return');
    if(i===2){
      await act('ask_return').click();assert.ok(await act('return_aid').isDisabled());
      const prior=await live();await press('Digit1');assert.deepEqual(await live(),prior);
    }else assert.match(await body.innerText(),/肯帮忙/);
    await layout();await shot(action+'-choice');
    const paid=await retry(i,action),cost=i===1?1:0;
    assert.deepEqual(paid.jianghu.social,[...files[i].jianghu.social,
      ['letter:return',{zone:'field',x:reed.x,y:reed.y,before:0,after:cost}]]);
    assert.deepEqual(ledger(paid).slice(2),[[],cost,cost]);
    await act('cancel').click();await exit();settled[i]=ledger(paid);
    assert.deepEqual(ledger(await read(i)),settled[i]);
    pass(action+' 读回音后向东步行，选择和对白在写入失败时保留，重试只结算一次');
  }
  await reload();
  for(const [i,action,echo,history] of endings){
    await enter(i);await walk('a','remember');await open('remember');
    assert.match(await body.innerText(),echo);assert.equal(await panel.locator('nav button:visible').count(),1);
    await shot(action+'-echo');await act('cancel').click();await press('l');
    await p.locator('#jianghu-ledger #tab-history').click();assert.match(await first.innerText(),history);
    await press('Escape');assert.deepEqual(await live(),settled[i]);await exit();
    assert.deepEqual(ledger(await read(i)),settled[i]);
    pass(action+' 重载后向西步行重读回音，江湖纪事吻合，药草和乡评不重复结算');
  }
  assert.deepEqual(ledger(await read(0)),ledger(letter));
  assert.deepEqual(await slots(),files.map((_,i)=>key(i)));assert.deepEqual(errors,[]);
  return preview;
}

(async()=>{
  if(out)fs.mkdirSync(out,{recursive:true});
  const data=await samples(),browser=await chromium.launch({channel,headless:true,args:['--mute-audio']});
  try{
    const ctx=await browser.newContext({offline:true,viewport}),p=await ctx.newPage();
    const preview=await run(p,data);
    const report={file,preview,channel,browser:browser.version(),viewport,seed:'Reed',offline:true,checks,errors};
    if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report));
  }finally{await browser.close()}
})().catch(e=>{console.error(e,errors);process.exitCode=1});
