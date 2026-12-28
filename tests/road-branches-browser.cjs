// node tests/road-branches-browser.cjs [dist/Inkbound.html] [msedge|chrome] [output directory]
// Three ordinary slots made in the gallery. No injected saves, witnesses, rewards or inputs.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const [file='dist/Inkbound.html',channel='msedge',out='dist/checks/road-branches-browser']=process.argv.slice(2);
const url=pathToFileURL(path.resolve(file)).href+'?probe&gallery&seed=Jade';
const checks=[],errors=[],results=[];
const pass=s=>{checks.push(s);console.log('PASS',s)};
const cases=[
  {i:0,code:'exposed',score:-1,title:'有人看见',reunion:/听他说完/,answer:/指给我看了/,direction:/近路我就不带了/},
  {i:1,code:'kept',score:0,title:'无人回首',reunion:/问他可曾寻到/,answer:/再找一遍/,direction:/沿着山脚走/},
  {i:2,code:'returned',score:1,title:'完璧归赵',reunion:/问起那道红线/,answer:/死结/,direction:/东方有一处旧迹/}
];

async function run(p){
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(e.stack));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('requestfailed',r=>errors.push(r.failure()?.errorText||'Request failed'));
  p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push('Remote request')});
  const slot=i=>p.locator(`#gallery [data-slot="${i}"]`);
  const ready=async()=>{
    await p.locator('#scroll[data-gallery="1"]').waitFor({state:'attached',timeout:90000});await slot(0).waitFor();
  };
  const button=name=>p.getByRole('button',{name,exact:typeof name==='string'});
  const press=k=>p.keyboard.press(k),step=n=>p.evaluate(n=>ink.step(n),n);
  const shot=name=>p.screenshot({path:path.join(out,name+'.jpg'),quality:90});
  await p.goto(url,{timeout:90000});await ready();
  const preview=await p.locator('meta[name="inkbound-preview"]').count()>0;
  const key=i=>(preview?'inkbound.preview.scroll.v8.hero.':'inkbound.scroll.v8.hero.')+i;
  const read=i=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key(i));
  const slots=()=>p.evaluate(()=>Object.keys(localStorage).filter(k=>/\.hero\.\d$/.test(k)).sort());
  assert.deepEqual(await slots(),[]);
  const view=()=>p.evaluate(()=>{
    const {g,journey}=ink,j=g.jianghu,v=journey.story.play?.v;
    return {scene:v?.key,text:v?.node.text,status:v?.status,watched:v?.watched,serial:v?.serial,
      position:[g.p.x,g.p.y],herbs:g.travel.book.herbs,strikes:g.stats.strikes,
      notes:j.snapshot().notes,social:[...j.social],standing:[...j.standing],clues:j.snapshot().clues};
  });
  async function reach(name){
    for(let i=0;i<20;i++){
      await step(420);const v=await view();if(v.scene===name)return v;
      assert(v.scene&&!(await p.locator('#replies button').count()),'Stopped at '+v.scene+' before '+name);
      await press('Space');
    }
    throw Error('Did not reach '+name);
  }
  async function open(){
    await press('f');await p.locator('#jianghu-story').waitFor();
    assert.equal(await p.evaluate(()=>ink.journey.current.id),'road:home');
  }
  async function decide(){
    await button(/看看车轮旁/).click();await reach('decide');await button(/悄悄收起/).click();
    await step(75);assert.equal((await view()).scene,'risk');
  }
  async function retry(i,choice,name){
    const before=await read(i),state=await view();
    // Fail just this slot's next atomic write, then restore the native API.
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
    await button(choice).click();await button('重试保存').waitFor();await shot(name+'-retry');
    await press('Escape');await press('Digit2');await step(840);
    assert.deepEqual(await view(),state);assert.deepEqual(await read(i),before);
    await button('重试保存').click();
    assert.equal((await read(i)).scroll.revision,before.scroll.revision+1);
  }
  async function warning(c){
    const take=button(/确认私取/),wanted=c.code==='exposed';
    // Hold down through a natural turn. The original press must become invalid,
    // and neither the release nor a number key can bypass the renewed lock.
    const before=await read(c.i),old=await view();
    await take.hover();await p.mouse.down();
    try{
      await p.evaluate(serial=>{
        for(let i=0;i<800;i++){
          ink.step(1,null,false);
          if(ink.journey.story.play.v.serial!==serial){ink.draw();return}
        }
        throw Error('Passer-by did not turn');
      },old.serial);
    }finally{await p.mouse.up()}
    assert.equal(await take.isDisabled(),true);await press('Digit2');
    const changed=await view();assert.equal(changed.scene,'risk');assert.equal(changed.watched,!old.watched);
    assert.deepEqual(await read(c.i),before);assert.deepEqual(changed.notes,[]);
    await p.evaluate(wanted=>{
      for(let i=0;i<850;i++){
        ink.step(1,null,false);const v=ink.journey.story.play.v;
        if(v.watched===wanted&&v.lock===0){ink.draw();return}
      }
      throw Error('No matching confirmation window');
    },wanted);
    assert.equal(await take.isEnabled(),true);assert.equal((await view()).watched,wanted);
    await shot(c.code+'-warning');await retry(c.i,/确认私取/,c.code);
  }
  function verify(c,d){
    const herbs=c.code==='returned'?1:0;
    assert.deepEqual(d.jianghu.notes,[['road:home','road',c.code]]);
    assert.deepEqual(d.jianghu.social,[['road:home',{zone:'hills',x:-214,y:38,before:0,after:c.score}]]);
    assert.deepEqual(d.kit?.materials||[],herbs?[['maple-herb',1]]:[]);
    assert.equal(d.kit?.foundHerbs||0,herbs);assert.equal(d.kit?.spentHerbs||0,0);
  }
  async function ask(c,first){
    const before=await read(c.i);
    if(first&&c.score>0)await retry(c.i,/向商人问路/,'trusted-clue');
    else await button(/向商人问路/).click();
    const directions=await reach('directions');assert.match(directions.text,c.direction);
    const d=await read(c.i);verify(c,d);
    if(first&&c.score>0)assert.equal(d.scroll.receipt,d.scroll.id+'/clue/road:home/东/旧迹');
    else assert.deepEqual(d,before);
    assert.deepEqual(d.jianghu.clues,c.score>0?[['hills','东','旧迹']]:[]);
    assert.deepEqual(directions.clues,d.jianghu.clues);
    await shot(c.code+(first?'-directions':'-directions-again'));
    await button(/合卷/).click();await p.locator('#jianghu-story').waitFor({state:'detached'});
    assert.deepEqual((await view()).position,directions.position);
    await step(1);assert.equal((await view()).strikes,0);await press('Escape');await ready();
    const saved=await read(c.i);verify(c,saved);assert.equal(saved.scroll.id,d.scroll.id);
    assert.deepEqual(saved.jianghu.clues,d.jianghu.clues);return saved;
  }
  for(const c of cases){
    await slot(c.i).click();await button('普通画卷').click();await p.waitForFunction(()=>!!window.ink?.g);
    const fresh=await read(c.i);assert.equal(fresh.seed,'Jade');assert.equal(fresh.scroll.mode,'normal');
    assert.deepEqual(fresh.jianghu.notes,[]);assert.equal(fresh.schema,8);
    await p.keyboard.down('a');
    try{
      await p.evaluate(()=>{
        for(let n=0;n<240;n++){
          ink.step(1,null,false);const {p,jianghu:j}=ink.g;
          if(Math.hypot(p.x-j.home.x,p.y-j.home.y)<55)return;
        }
        throw Error('Could not reach the merchant');
      });
    }finally{await p.keyboard.up('a')}
    await step(10);await open();await reach('question');const start=await read(c.i);
    await button(/向商人问路/).click();assert.match((await reach('directions')).text,/沿着山脚走/);
    await button(/接着交谈/).click();await reach('question');assert.deepEqual(await read(c.i),start);
    if(c.i===0){
      await decide();await button(/收手/).click();await p.locator('#jianghu-story').waitFor({state:'detached'});
      assert.deepEqual(await read(c.i),start);assert.deepEqual((await view()).notes,[]);
      await open();await reach('question');pass('问路可继续，收手不写纪事，再按 F 可重新商谈');
    }
    if(c.score>0){
      await button(/钱袋很要紧/).click();await reach('decide');await button(/归还失主/).click();
    }else{await decide();await warning(c)}
    const paid=await read(c.i);verify(c,paid);
    assert.equal(paid.scroll.revision,start.scroll.revision+1);
    assert.equal(paid.scroll.receipt,fresh.scroll.id+'/event/road:home/'+c.code);
    const v=await reach('end');assert.equal(v.status[0],c.title);assert.deepEqual(v.standing,[['hills',c.score]]);
    assert.equal(v.herbs,c.score>0?1:0);assert.deepEqual(v.social,paid.jianghu.social);
    await shot(c.code+'-result');c.saved=await ask(c,true);
    results.push({code:c.code,standing:c.score,herbs:v.herbs,clues:c.saved.jianghu.clues});
    pass(c.title+'，乡评 '+c.score+'，枫露草 '+v.herbs+'，问路与乡评一致');
  }
  assert.equal(new Set(cases.map(c=>c.saved.scroll.id)).size,3);
  await p.reload({timeout:90000});await ready();
  for(const c of cases){
    assert.deepEqual(await read(c.i),c.saved);await slot(c.i).click();await p.waitForFunction(()=>!!window.ink?.g);
    const before=await view();assert.deepEqual(before.position,[c.saved.x,c.saved.y]);
    assert.deepEqual(before.notes,c.saved.jianghu.notes);assert.deepEqual(before.social,c.saved.jianghu.social);
    assert.deepEqual(before.clues,c.saved.jianghu.clues);assert.deepEqual(before.standing,[['hills',c.score]]);
    assert.equal(before.herbs,c.score>0?1:0);await open();const old=await reach('end');assert.match(old.status[1],/前事/);
    await button(c.reunion).click();assert.match((await reach('answer')).text,c.answer);await shot(c.code+'-revisit');
    await reach('end');assert.deepEqual(await read(c.i),c.saved);await ask(c,false);
    pass(c.title+' 重载后重访台词正确，重复问路不重复记账');
  }
  assert.deepEqual(await slots(),cases.map(c=>key(c.i)));assert.deepEqual(errors,[]);
  pass('三个普通卷身份独立，离线运行无页面及网络错误');return preview;
}

(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel,headless:true,args:['--mute-audio']});
  const ctx=await browser.newContext({offline:true,viewport:{width:1440,height:810}}),p=await ctx.newPage();
  try{
    const preview=await run(p);
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({file,preview,browser:browser.version(),channel,checks,results,errors},null,2));
  }catch(e){
    await p.screenshot({path:path.join(out,'failure.jpg')}).catch(()=>{});console.error(errors);throw e;
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
