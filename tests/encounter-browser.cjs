// node tests/encounter-browser.cjs [dist/Inkbound.html] [msedge|chrome] [output directory]
// Import real v8 scrolls through the gallery in a fresh offline browser context.
// The probe drives the clock only. The browser never injects a site, reward or choice.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const [file='dist/Inkbound.html',channel='msedge',out='dist/checks/encounter-browser']=process.argv.slice(2);
const url=pathToFileURL(path.resolve(file)).href+'?probe&gallery';
const checks=[],errors=[];
const pass=message=>{console.log('PASS',message);checks.push(message)};

// Advance only the encounter scheduler in Node. It chooses the real site ids,
// coordinates and regions. Start each test scroll beside its first encounter.
async function samples(){
  const {Game}=await import('../src/game.js'),{FieldKit}=await import('../src/field-kit.js');
  const {Passage}=await import('../src/passage.js'),{newScroll}=await import('../src/scroll-record.js');
  const {Wanderings}=await import('../src/jianghu/field.js'),{snapshot,validate}=await import('../src/archive.js');
  return [['Story127','doctor','injured'],['Story6','injured'],['Story3','villager']].map(([seed,...kinds])=>{
    const g=new Game({seed,wide:true,layout:2,quiet:true});
    new FieldKit().attach(g);g.passage=new Passage(g);g.scroll=newScroll('normal',2);
    const j=g.jianghu=new Wanderings(g);g.started=true;
    for(const kind of kinds){
      j.update(g,j.schedule.small[0]-j.clock);
      assert.equal(j.events.at(-1)?.kind,kind,'The encounter seed changed: '+seed);
    }
    g.p.x=j.events[0].x;g.p.y=j.events[0].y;
    return validate(snapshot(g));
  });
}

async function run(p,files){
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(e.stack));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('requestfailed',r=>errors.push(r.failure()?.errorText||'Request failed'));
  p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push('Remote request')});
  const ready=async()=>{
    await p.locator('#scroll[data-gallery="1"]').waitFor({state:'attached',timeout:90000});
    await p.locator('#gallery .manage').waitFor();
  };
  const reload=async()=>{await p.reload({timeout:90000});await ready()};
  const slot=i=>p.locator(`#gallery [data-slot="${i}"]`);
  const button=name=>p.getByRole('button',{name,exact:typeof name==='string'});
  const press=key=>p.keyboard.press(key),step=n=>p.evaluate(n=>ink.step(n),n);
  const shot=name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:90});
  await p.goto(url,{timeout:90000});await ready();
  const preview=await p.locator('meta[name="inkbound-preview"]').count()>0;
  const key=i=>(preview?'inkbound.preview.scroll.v8.hero.':'inkbound.scroll.v8.hero.')+i;
  const read=i=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key(i));
  const slots=()=>p.evaluate(()=>Object.keys(localStorage).filter(k=>/\.hero\.\d$/.test(k)).sort());
  assert.deepEqual(await slots(),[]);
  await p.locator('#gallery .manage').click();
  for(const [i,d] of files.entries()){
    const chooser=p.waitForEvent('filechooser');
    await button('导入').first().click();
    await (await chooser).setFiles({name:d.seed+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
    await slot(i).filter({hasText:'普通画卷'}).waitFor();
    const saved=await read(i);
    assert.equal(saved.schema,8);assert.equal(saved.scroll.mode,'normal');assert.equal(saved.seed,d.seed);
    assert.deepEqual(saved.jianghu.events,d.jianghu.events);assert.deepEqual(saved.jianghu.notes,[]);
    assert.notEqual(saved.scroll.id,d.scroll.id);
  }
  await button('返回画卷').click();await shot('gallery');
  assert.deepEqual(await slots(),files.map((_,i)=>key(i)));
  pass((preview?'预览':'正式')+'入口从管理档案导入三份独立普通卷');

  const view=()=>p.evaluate(()=>{
    const {g,journey}=ink,j=g.jianghu,v=journey.story.play?.v,b=g.travel.book;
    return {scene:v?.key,text:v?.node.text,status:v?.status,id:g.scroll.id,position:[g.p.x,g.p.y],
      notes:j.snapshot().notes,social:[...j.social],standing:[...j.standing],
      herbs:b.herbs,spent:b.spentHerbs||0,found:b.foundHerbs||0,strikes:g.stats.strikes};
  });
  const ledger=d=>({notes:d.jianghu.notes,social:d.jianghu.social,materials:d.kit?.materials||[],
    found:d.kit?.foundHerbs||0,spent:d.kit?.spentHerbs||0});
  async function enter(i){
    const d=await read(i);
    await slot(i).click();await p.waitForFunction(()=>!!window.ink?.g);
    const v=await view();assert.equal(v.id,d.scroll.id);
    assert.deepEqual(v.position,[d.x,d.y]);assert.deepEqual(v.notes,d.jianghu.notes);
    assert.deepEqual(v.social,d.jianghu.social);assert.equal(v.herbs,d.kit?.materials[0]?.[1]||0);
    assert.equal(v.found,ledger(d).found);assert.equal(v.spent,ledger(d).spent);
  }
  async function open(id,kind){
    await press('f');await p.locator('#jianghu-story').waitFor();
    assert.deepEqual(await p.evaluate(()=>[ink.journey.current.id,ink.journey.current.s.kind]),[id,kind]);
  }
  async function reach(key){
    for(let i=0;i<20;i++){
      await step(420);const v=await view();if(v.scene===key)return v;
      assert(v.scene&&!(await p.locator('#replies button').count()),'Unexpected stop at '+v.scene+' before '+key);
      await press('Space');
    }
    throw Error('Did not reach '+key);
  }
  async function close(position){
    await button(/合卷/).click();await p.locator('#jianghu-story').waitFor({state:'detached'});
    // Check the exact return position before the next field tick resumes walking inertia.
    assert.deepEqual((await view()).position,position);
    await step(1);const v=await view();assert.equal(v.strikes,0);
    await press('Escape');await ready();return v.position;
  }
  async function settle(c){
    const {i,id,kind,code,label,delta}=c;
    await open(id,kind);await step(35);await shot(code+'-opening');
    const question=await reach('question'),before=await read(i);
    await shot(code+'-choice');
    if(kind==='injured'){
      const aid=button(/取药相助/);
      assert.equal(await aid.isEnabled(),code==='aid');
      if(code==='bind'){
        assert.match(await aid.getAttribute('aria-label'),/枫露草不足/);
        await press('Digit1');assert.deepEqual(await view(),question);assert.deepEqual(await read(i),before);
      }
    }
    // Fail exactly the next write to this slot. A real retry must do the work.
    await p.evaluate(k=>{
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(name,value){
        if(this===localStorage&&name===k){
          Storage.prototype.setItem=write;
          throw new DOMException('Simulated quota failure','QuotaExceededError');
        }
        return write.call(this,name,value);
      };
    },key(i));
    await button(label).click();await button('重试保存').waitFor();await shot(code+'-retry');
    await press('Escape');await press('Digit1');await step(120);
    assert.deepEqual(await view(),question);assert.deepEqual(await read(i),before);
    await button('重试保存').click();
    const paid=await read(i),v=await view(),site=paid.jianghu.events.find(row=>row[0]===id);
    assert.equal(v.scene,'response0');assert.equal(paid.scroll.revision,before.scroll.revision+1);
    assert.equal(paid.scroll.receipt,`${before.scroll.id}/event/${id}/${code}`);
    assert.deepEqual(paid.jianghu.notes,[...before.jianghu.notes,[id,kind,code]]);
    const social=[...before.jianghu.social];
    if(delta!==null)social.push([id,{zone:site[4],x:site[2],y:site[3],before:0,after:delta}]);
    assert.deepEqual(paid.jianghu.social,social);assert.deepEqual(v.social,social);
    assert.deepEqual(v.standing,delta===null?[]:[[site[4],delta]]);
    assert.equal(v.herbs,code==='medicine'?1:0);assert.equal(v.found,i===0?1:0);assert.equal(v.spent,code==='aid'?1:0);
    assert.deepEqual(ledger(paid),{notes:v.notes,social,materials:v.herbs?[['maple-herb',1]]:[],found:v.found,spent:v.spent});
    await reach('end');await shot(code+'-result');const exit=await close(question.position);
    const saved=await read(i);assert.deepEqual(ledger(saved),ledger(paid));
    assert.deepEqual([saved.x,saved.y],exit);assert.equal(saved.scroll.id,question.id);
    pass(code+' 写入失败回滚，重试只结算一次，合卷回到原处');
    return saved;
  }
  async function revisit(c,saved){
    const {i,id,kind,code,again}=c;
    assert.deepEqual(await read(i),saved);await enter(i);await open(id,kind);
    const first=await view();assert.equal(first.scene,'response0');assert.match(first.text,again);
    await step(420);await shot(code+'-revisit');
    const end=await reach('end');assert.match(end.status[1],/前事/);
    assert.deepEqual(await read(i),saved);assert.equal(await p.locator('#replies button').count(),1);
    await close(first.position);assert.deepEqual(ledger(await read(i)),ledger(saved));
    pass(code+' 重载后续谈与上次选择一致，药草、乡评、纪事无重复变更');
  }
  const cases=[
    {i:0,id:'small:1',kind:'doctor',code:'medicine',label:/帮忙研药/,delta:null,again:/考考你/},
    {i:1,id:'small:1',kind:'injured',code:'bind',label:/以布裹伤/,delta:0,again:/布条/},
    {i:2,id:'small:1',kind:'villager',code:'home',label:/指点归途/,delta:1,again:/柳树旁/}
  ];
  const paid=[];
  for(const c of cases){await enter(c.i);paid.push(await settle(c))}
  await reload();
  for(const c of cases)await revisit(c,paid[c.i]);
  // This scroll's second scheduled encounter is northeast of the doctor.
  // Keep the herb from the first settlement and walk over with the real keys.
  await enter(0);assert.equal((await view()).herbs,1);
  await p.keyboard.down('w');await p.keyboard.down('d');
  try{
    await p.evaluate(()=>{
      const {p,jianghu:j}=ink.g,target=j.points.find(s=>s.id==='small:2');
      for(let n=0;n<240;n++){
        ink.step(1,null,false);if(p.x>=target.x-3)return;
      }
      throw Error('Could not reach the trail from the doctor');
    });
    await p.keyboard.up('d');
    await p.evaluate(()=>{
      const {p,jianghu:j}=ink.g,target=j.points.find(s=>s.id==='small:2');
      for(let n=0;n<240;n++){
        ink.step(1,null,false);if(Math.hypot(p.x-target.x,p.y-target.y)<45)return;
      }
      throw Error('Could not walk to the injured swordsman');
    });
  }finally{await p.keyboard.up('d');await p.keyboard.up('w')}
  await step(10);await shot('aid-field');
  const aid={i:0,id:'small:2',kind:'injured',code:'aid',label:/取药相助/,delta:1,again:/气息稳多了/};
  const rescued=await settle(aid);await reload();await revisit(aid,rescued);
  assert.deepEqual(await slots(),files.map((_,i)=>key(i)));
  for(const i of [1,2])assert.deepEqual(ledger(await read(i)),ledger(paid[i]));
  assert.deepEqual(errors,[]);pass('离线运行无页面异常，三卷分别保存，游医所得药草可交给剑客');
  return preview;
}

(async()=>{
  fs.mkdirSync(out,{recursive:true});const files=await samples();
  const browser=await chromium.launch({channel,headless:true,args:['--mute-audio']});
  const ctx=await browser.newContext({offline:true,viewport:{width:1440,height:810}}),p=await ctx.newPage();
  try{
    const preview=await run(p,files);
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({file,preview,browser:browser.version(),channel,checks,errors},null,2));
  }catch(e){
    await p.screenshot({path:path.join(out,'failure.jpg')}).catch(()=>{});
    console.error(errors);throw e;
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
