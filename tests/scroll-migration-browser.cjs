// NODE_PATH points to a separate playwright-core installation.
// node tests/scroll-migration-browser.cjs [dist] [msedge|chrome] [output directory]
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');
const [dist='dist',channel='msedge',out='dist/checks/scroll-migration']=process.argv.slice(2);
const editions=[
  {name:'main',file:'Inkbound.html',prefix:'inkbound.scroll.'},
  {name:'preview',file:'preview-integration/Inkbound.html',prefix:'inkbound.preview.scroll.'}
];
const viewport={width:1440,height:810},errors=[],checks=[],ids=new Set();
const slot=(p,i)=>p.locator(`#gallery [data-slot="${i}"]`);
const ready=async p=>{
  await p.locator('#scroll[data-gallery="1"]').waitFor({state:'attached',timeout:90000});
  await slot(p,0).waitFor();
};
const storage=p=>p.evaluate(()=>Object.fromEntries(Object.keys(localStorage)
  .filter(k=>/\.hero\.\d+(\.backup)?$/.test(k)).map(k=>[k,localStorage.getItem(k)])));
const shot=(p,name)=>p.screenshot({path:path.join(out,name+'.jpg'),quality:86});

async function batch(browser,versions,source,need,oldCost){
  const ctx=await browser.newContext({offline:true,viewport});
  const p=await ctx.newPage();p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('requestfailed',r=>errors.push(r.failure()?.errorText||'Request failed'));
  p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push('Remote request')});
  // Both key families coexist in one offline origin. A different age makes a
  // preview accidentally reading the live source observable even before saving.
  const expected={};
  versions.forEach((v,i)=>{
    const data=source(v);assert.equal(data.schema,v);
    editions.forEach(({prefix},j)=>{expected[prefix+'hero.'+i]=JSON.stringify({...data,age:data.age+12*j})});
  });
  await p.addInitScript(rows=>{
    if(window!==top||location.protocol!=='file:'||sessionStorage.getItem('migration-seeded'))return;
    if(localStorage.length)throw Error('Migration requires an empty browser context');
    for(const [key,raw] of Object.entries(rows))localStorage.setItem(key,raw);
    sessionStorage.setItem('migration-seeded','1');
  },expected);
  try{
    for(const {name,file,prefix} of editions){
      const label=`${name}-v${versions[0]}-${versions.at(-1)}`;
      const url=pathToFileURL(path.resolve(dist,file)).href+'?probe&gallery';
      await p.goto(url,{timeout:90000});await ready(p);
      assert.equal(await p.locator('#gallery .rule').textContent(),name==='main'?'选择画卷':'预览画卷 · 独立存档');
      assert.deepEqual(await storage(p),expected);
      await shot(p,label+'-gallery');
      for(const reopen of [false,true]){
        if(reopen){
          await p.reload({timeout:90000});await ready(p);
          assert.deepEqual(await storage(p),expected);
        }
        for(const [i,v] of versions.entries()){
          const legacy=prefix+'hero.'+i,key=prefix+'v8.hero.'+i,backup=key+'.backup';
          const old=JSON.parse(expected[legacy]),level=old.run.history.length+1;
          const xp=v===2?Math.floor(old.run.xp*need(level)/oldCost(level)):old.run.xp;
          const entry=slot(p,i);
          assert.equal(await entry.locator('.enter').textContent(),reopen?'继续':'升级');
          await entry.click();
          if(!reopen){
            const dialog=p.getByRole('dialog',{name:'升级旧版画卷'});
            assert.ok((await dialog.innerText()).includes(`第 ${v} 版`));
            if(i===0){
              await shot(p,label+'-confirm');
              await dialog.getByRole('button',{name:'取消'}).click();
              assert.equal(await p.evaluate(()=>ink.g),null);assert.deepEqual(await storage(p),expected);
              await entry.click();
            }
            await dialog.getByRole('button',{name:'升级并继续'}).click();
          }
          await p.waitForFunction(()=>!!window.ink?.g);
          const rows=await storage(p),data=JSON.parse(rows[key]),s=data.scroll;
          if(!reopen){
            assert.ok(s.id&&!ids.has(s.id));ids.add(s.id);
            expected[key]=rows[key];expected[backup]=expected[legacy];
          }
          assert.deepEqual(rows,expected,'Unexpected change to source, backup, another slot or edition');
          assert.deepEqual([data.schema,s.mode,s.revision,s.receipt],[8,'normal',reopen?2:1,`${s.id}/upgrade/${v}`]);
          assert.deepEqual(data.run,{...old.run,xp});
          assert.deepEqual(await p.evaluate(()=>{
            const {scroll,land,p,age,run}=ink.g;
            return [scroll.id,scroll.revision,land.seed,p.x,p.y,p.hp,age,run.level,run.xp];
          }),[s.id,s.revision,old.seed,old.x,old.y,old.hp,old.age,level,xp]);
          if(v===4)assert.deepEqual(await p.evaluate(()=>ink.g.travel.gear),old.kit.gear);
          if(v===5||v===6)for(const k of ['stacks','materials','worn','glamour'])assert.deepEqual(data.kit[k],old.kit[k]);
          if(v===7){
            assert.deepEqual(data.skills,old.skills);assert.deepEqual(data.passage,old.passage);
            assert.deepEqual(data.jianghu.notes,old.jianghu.notes);
          }
          if(i===0)await shot(p,label+(reopen?'-reopened':'-upgraded'));
          await p.keyboard.press('Escape');await ready(p);
          const after=await storage(p),saved=JSON.parse(after[key]);
          assert.deepEqual(saved,{...data,updated:saved.updated,scroll:{...s,revision:s.revision+1}});
          expected[key]=after[key];assert.deepEqual(after,expected);
          if(reopen){
            checks.push({name,version:v,slot:i,level,xp,revision:saved.scroll.revision});
            console.log('PASS',name,'v'+v,'→ v8, original, backup, exit, reload, continue');
          }
        }
      }
    }
  }catch(e){await shot(p,'failure').catch(()=>{});throw e}
  finally{await ctx.close()}
}

(async()=>{
  const {source}=await import('./scroll-fixtures.mjs'),{need,oldCost}=await import('../src/growth.js');
  for(const {file} of editions)fs.accessSync(path.join(dist,file));
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel,headless:true,args:['--mute-audio']});
  try{
    for(const versions of [[2,3,4],[5,6,7]])await batch(browser,versions,source,need,oldCost);
    assert.equal(checks.length,12);assert.deepEqual(errors,[]);
  }finally{
    const report={channel,browser:browser.version(),viewport,checks,errors};
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
    await browser.close();
  }
})().catch(err=>{console.error(err,errors);process.exitCode=1});
