"""Exercise real desktop inputs in isolated, offline browser profiles.
python tests/skills-desktop.py msedge [dist/Inkbound.html]
The probe supplies fixed ticks, poses and observations. Only weapon and
ability keys, mouse movement and ordinary menu interactions issue commands.
"""
from pathlib import Path
import json,sys,subprocess
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
engine=sys.argv[1] if len(sys.argv)>1 else 'msedge'
game=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else root/'dist/Inkbound.html'
out=root/'dist/checks/skills'/engine
out.mkdir(parents=True,exist_ok=True)
errors=[]
def fixture(n):
    script="""
      import {Game} from './src/game.js';
      import {Journey} from './src/growth.js';
      import {FieldKit} from './src/field-kit.js';
      import {snapshot} from './src/archive.js';
      const g=new Game({wide:true,seed:'six-winds',quiet:true});
      g.run=new Journey({history:Array.from({length:LEVEL-1},()=>[0,0])});
      g.p.hp=g.p.maxHP=g.run.stats.life;
      new FieldKit().attach(g);
      console.log(JSON.stringify(snapshot(g)));
    """.replace('LEVEL',str(n))
    return subprocess.check_output(['node','--input-type=module','-e',script],cwd=root).decode('utf8').strip()
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=engine,headless=True,args=['--mute-audio'])
    page=b.new_page(viewport={'width':1440,'height':900},offline=True)
    page.set_default_timeout(15000)
    page.on('pageerror',lambda e:errors.append(str(e)[:180]))
    page.on('request',lambda r:errors.append(r.url[:80]) if r.url.startswith(('http:','https:','ws:','wss:')) else None)
    page.on('console',lambda m:errors.append(m.text[:180]) if m.type=='error' else None)
    ev=page.evaluate;key=page.keyboard.press
    def start():
        page.goto(game.as_uri()+'?probe&gallery&quiet&seed=Jade')
        page.locator('#scroll[data-ready="1"]').wait_for(state='attached',timeout=45000)
    def step(n):ev('n=>ink.step(n)',n)
    def shot(name):
        page.wait_for_timeout(60)
        page.screenshot(path=out/(name+'.jpg'),quality=92)
    start()
    preview=page.locator('meta[name="inkbound-preview"]').count()>0
    prefix='inkbound.preview.scroll.hero.' if preview else 'inkbound.scroll.hero.'
    for i,n in [(1,5),(2,10)]:
        ev("([k,v])=>localStorage.setItem(k,v)",[prefix+str(i),fixture(n)])
    page.reload();page.locator('#scroll[data-ready="1"]').wait_for(state='attached')
    key('1');step(4)
    assert ev('!ink.g.p.look&&ink.g.passage.known.size===0')
    names=[]
    for i,(q,e) in enumerate([('掠江','回雪'),('断岭','撼地'),('剪影','双月')]):
        key(str(i+1));step(139);page.mouse.move(1265,408)
        page.keyboard.down('q');step(11)
        assert ev("ink.g.p.action.cut.name")==q
        step(14);shot('q-'+str(i));step(733);page.keyboard.up('q')
        assert ev('ink.g.stats.strikes')==2*i+1
        page.keyboard.down('e');step(5)
        assert ev("ink.g.p.action.cut.name")==e
        step([42,79,71][i]);shot('e-'+str(i));step(140)
        assert ev('!ink.g.p.action&&!ink.status().auto&&ink.g.p.cooldown.e>0')
        key('p');remain=ev('ink.g.p.cooldown.e');step(120);assert ev('ink.g.p.cooldown.e')==remain
        if i==1:shot('pause')
        key('e');key('p');step(1012);page.keyboard.up('e')
        assert ev('ink.g.stats.strikes')==2*i+2
        names.extend([q,e])
    key('1');step(28);key('q');step(4)
    key('e');step(1);assert ev("ink.g.p.pendingSkill?.slot==='e'")
    key('Tab');step(660)
    assert ev("ink.valley.scene==='bag'&&!ink.g.p.pendingSkill")
    key('Escape');step(110)
    assert ev('ink.g.p.cooldown.e===0&&ink.g.stats.strikes===7')
    key('p');before=ev('ink.g.p.cooldown.q');key('Escape')
    page.locator('#gallery').wait_for();key('1')
    assert ev('ink.g.p.cooldown.q')==before and before>0
    key('q');step(2);assert ev('!ink.g.p.action')
    assert ev("ink.g.p.skillNotice.q?.kind==='blocked'&&ink.g.p.skillNotice.e===null")
    if preview:assert ev("localStorage.getItem('inkbound.scroll.hero.0')===null")
    page.mouse.move(1112,421);page.mouse.down();step(220);page.mouse.up();step(190)
    hits=ev('ink.g.stats.strikes');step(267)
    assert hits>=2 and hits==ev('ink.g.stats.strikes')
    key('Escape')
    for slot,place in [('2','丹枫谷'),('3','沉钟渡')]:
        key(slot);step(5)
        assert ev('ink.tracking&&!ink.g.passage.known.size')
        shot('guide-'+slot)
        key('g');assert not ev('ink.tracking')
        key('g');assert ev('ink.tracking')
        key('t')
        labels=page.locator('#expedition .bearings span').all_inner_texts()
        assert len(labels)==2 and place in ''.join(labels)
        assert ev('ink.expedition.q(".bearings").innerText.includes("方")')
        assert not page.locator('#expedition [data-site]').count()
        if slot=='3':
            shot('bearings');page.locator('#expedition [data-do=goods]').first.click()
            detail=page.locator('#expedition .ledger').inner_text()
            assert '方' in detail and '步' not in detail and '循声寻渡' in detail
            assert page.locator('#expedition [aria-current=step]').count()==1
            shot('goods')
        key('t')
        if ev("ink.expedition.scene==='map'"):key('t')
        key('Escape');page.locator('#gallery').wait_for()
    page.locator('#gallery .ferry').click()
    if ev("ink.expedition.scene==='away'"):key('f')
    key('f');assert ev("ink.expedition.scene==='battle'")
    key('3');step(12);key('q');step(29)
    assert ev("ink.expedition.game.lastSkill?.cut.name==='剪影'")
    step(80);key('e');step(38)
    assert ev("ink.expedition.game.lastSkill?.cut.name==='双月'")
    shot('tide');key('p');step(120)
    assert ev("ink.expedition.scene==='paused'")
    page.locator('#expedition [data-do=leave]').last.click();key('Escape')
    page.locator('#gallery .visit').click()
    page.keyboard.down('w');step(96);page.keyboard.up('w');key('f');key('f');key('Space')
    assert ev("ink.valley.scene==='fight'")
    key('2');ev('ink.valley.step(5)');key('q');ev('ink.valley.step(39)')
    assert ev("ink.valley.game.lastSkill?.cut.name==='断岭'")
    ev('ink.valley.step(88)');key('e');ev('ink.valley.step(85)')
    assert ev("ink.valley.game.lastSkill?.cut.name==='撼地'")
    shot('maple')
    assert not page.locator('#auto,[data-cmd=auto]').count()
    assert not errors,errors
    print(json.dumps(dict(engine=engine,skills=names,heldOnce=True,reload=before,compass=True,
                          trials=['maple','tide'],errors=errors),ensure_ascii=False))
    b.close()
