"""Offline integration test with a real JSON import. Does not touch player profiles.

python tests/maple-road.py [chrome|msedge] [build.html]
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys,subprocess
root=Path(__file__).resolve().parents[1]
engine=sys.argv[1] if len(sys.argv)>1 else 'chrome'
game=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else root/'dist/Inkbound.html'
out=root/'dist/checks/road'/engine
out.mkdir(parents=True,exist_ok=True)
entry=subprocess.check_output(['node',str(root/'tests/maple-fixture.mjs')],cwd=root)
errors=[];checks=[]
def watch(p):
    p.on('pageerror',lambda e:errors.append(str(e)[:170]))
    p.on('console',lambda m:errors.append(m.text[:160]) if m.type=='error' else None)
    p.on('requestfailed',lambda r:errors.append(str(r.failure)))
    p.on('request',lambda r:errors.append(r.url[:80]) if r.url.startswith(('http:','https:','ws:','wss:')) else None)
    p.set_default_timeout(12000)

with sync_playwright() as pw:
    b=pw.chromium.launch(channel=engine,headless=True,args=['--mute-audio'])
    p=b.new_page(viewport={'width':1366,'height':768},offline=True)
    watch(p)
    p.goto(game.as_uri()+'?gallery&probe')
    p.wait_for_selector('#scroll[data-ready="1"]',state='attached')
    key=p.keyboard.press;ev=p.evaluate
    def shot(name):
        p.wait_for_timeout(260)
        p.screenshot(path=out/(name+'.jpg'),quality=92)
    def scene(s):
        assert ev('ink.valley.scene')==s,(s,ev('ink.valley.scene'),errors)
    def click(q):p.locator(q).first.click()
    click('.manage')
    with p.expect_file_chooser() as pick:click('.act')
    pick.value.set_files({'name':'maple.json','mimeType':'application/json','buffer':entry})
    p.locator('.populated').wait_for();click('.manage');key('1')
    assert ev('ink.g.run.level===60 && ink.g.p.hp===ink.g.p.maxHP')
    key('f');p.wait_for_selector('#page[data-ready="1"]');scene('home')
    assert ev('!ink.valley.state.travel.guest')
    shot('gate')
    for w,h in [(320,568),(390,844),(768,1024),(844,390),(960,540),(1024,600),(1280,720),(1366,768),(1920,1080),(2560,1080),(3440,1440)]:
        p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(110)
        missing=p.locator('#gate').evaluate("""el=>[...el.querySelectorAll("button")].filter(b=>{
          const r=b.getBoundingClientRect();
          return !r.width||!r.height||r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||
            !b.contains(b.getRootNode().elementFromPoint(r.x+r.width/2,r.y+r.height/2))
        }).map(b=>b.innerText)""")
        if missing:errors.append([w,h,missing])
        if w in (320,844,2560):shot('gate-'+str(w))
    checks.append('gate hit areas at 11 sizes')
    p.set_viewport_size({'width':1366,'height':768})
    anchor=ev('[ink.g.p.x,ink.g.p.y,ink.g.time,ink.g.p.hp,ink.g.run.xp]')
    for i in [2,1,0]:
        key(str(i+1));key('f');scene('intro')
        assert ev('ink.valley.game===null')
        ev('ink.valley.advanceIntro(1.35)')
        if i==0:
            shot('opening')
            ev('ink.valley.advanceIntro(3.11)');shot('light')
            ev('ink.valley.advanceIntro(1.6)')
        elif i==1:click('#skip')
        else:key('Space')
        scene('fight')
        assert ev('ink.valley.game.time')==0
        assert ev('ink.valley.game.tier')==i
        key('e')
        ev('ink.valley.step(228)')
        assert ev("ink.valley.game.lastSkill.cut.slot==='e'&&ink.valley.game.p.cooldown.e>0")
        shot('trial-'+str(i))
        key('p');scene('paused')
        tick=ev('ink.valley.game.time');ev('ink.valley.step(55)')
        assert ev('ink.valley.game.time')==tick
        if i==2:
            key('p');scene('fight');key('v');key('n');key('[')
            assert p.locator('#page').evaluate('el=>el.classList.contains("quiet")')
            assert ev('ink.valley.game.fx.shakeScale===.75&&!ink.valley.game.feedback.visible&&ink.valley.game.fx.reduced')
            key('p')
            click('#result [data-home]');scene('home')
            key('Escape');scene('away')
            assert ev('ink.g.fx.reduced&&ink.g.fx.shakeScale===.75&&!ink.g.feedback.visible')
            key('p');key('v');key('n');key(']');key('p')
            assert ev('!ink.g.fx.reduced&&ink.g.fx.shakeScale===1&&ink.g.feedback.visible')
            key('f');scene('home')
            assert not p.locator('#page').evaluate('el=>el.classList.contains("quiet")')
            key('g');scene('loot');assert '有效交战' in p.locator('#folio').inner_text()
            key('Escape');scene('home')
            assert ev('!ink.valley.state.book.total&&ink.g.travel.lastTier===2&&ink.valley.state.d===2')
        elif i==1:
            key('p');key('e')
            ev('ink.valley.step(8500)');scene('lost')
            assert ev('ink.valley.state.book.total===0')
            assert ev('!!ink.valley.game.lastInjury')
            key('f');scene('fight')
            assert ev('ink.valley.game.time===0&&ink.valley.game.tier===1')
            key('p');click('#result [data-home]');scene('home')
        else:
            key('p')
            assert not p.locator('#auto').count()
            pilot=(root/'tests/duel-input.mjs').read_text('utf8').replace('export function','function')
            ev('()=>{'+pilot+';let a=ink.valley,s={};window.advanceBattle=(n,until)=>{for(let i=0;i<n&&a.scene==="fight";i++){let g=a.game;if(until&&g.waves.boss?.move)return;a.step(8,{mx:0,my:0,aim:null,fire:false,click:false,sword:null,...duelInput(g,2,s)})}}}')
            ev('advanceBattle(550,true)');shot('boss')
            ev('advanceBattle(950,false)');scene('won')
            assert ev('ink.valley.state.book.total===1&&ink.valley.game.reward.length===2')
            shot('won')
    assert ev('[ink.g.p.x,ink.g.p.y,ink.g.time,ink.g.p.hp,ink.g.run.xp]')==anchor
    checks.append('3 tiers, independent clocks, timed/skip entry, pause, abandon, loss, victory')
    click('[data-try-item="0"]');scene('bag')
    before=ev('JSON.stringify([ink.g.travel.gear,ink.g.run.stats,ink.g.travel.book])')
    first=ev('ink.valley.game.reward[0]')
    selected=p.locator('.bagGrid [data-entry][aria-pressed=true]')
    assert selected.get_attribute('data-entry')==first['id']
    assert ev('ink.g.travel.gear.every(q=>q===-1)')
    assert p.locator('#room [data-skin],#room [data-keep-skin],#room [data-lift]').count()==0
    shot('reward-detail')
    click('[data-filter=all]')
    assert p.locator('.bagGrid > button,.bagGrid > .vacancy').count()==20
    assert p.locator('.bagGrid [data-entry]').count()==6  # 3 permanent weapons, 2 new drops, 1 herb stack
    assert ev('JSON.stringify([ink.g.travel.gear,ink.g.run.stats,ink.g.travel.book])')==before
    click('[data-best]');shot('equipped')
    assert ev('ink.g.travel.gear.every((q,i)=>q<0||ink.g.p.parts[i]===1+q+4*ink.g.travel.series[i])')
    kit=ev('ink.g.travel.snapshot()');stats=ev('ink.g.run.stats')
    assert sum(item is not None for item in kit['worn'])==2
    assert kit['materials']==[['maple-herb',1]]
    key('Escape');scene('won');key('f');scene('away')
    key('f');scene('home');assert p.locator('#start').is_disabled()
    key('Escape');key('Escape');p.locator('#gallery').wait_for()
    p.reload();p.locator('.populated').first.wait_for();key('1')
    assert ev('ink.g.travel.snapshot()')==kit
    assert ev('ink.g.travel.gear.every((q,i)=>q<0||ink.g.p.parts[i]===1+q+4*ink.g.travel.series[i])')
    assert ev('ink.g.run.stats')==stats
    assert ev('[ink.g.p.x,ink.g.p.y,ink.g.time,ink.g.p.hp,ink.g.run.xp]')==anchor
    key('Tab');scene('bag');shot('restored');key('b');scene('away')
    key('b');scene('bag');key('Escape');scene('away')
    key('Escape');p.locator('#gallery').wait_for();slot=ev('localStorage.getItem("inkbound.scroll.hero.0")')
    click('.visit');assert ev('ink.g.run.level')==30
    p.keyboard.down('w');ev('ink.step(96)');p.keyboard.up('w');shot('entrance')
    key('f');scene('home');assert p.locator('[data-tier="2"]').is_disabled()
    key('Escape');key('Escape');p.locator('#gallery').wait_for()
    assert ev('localStorage.getItem("inkbound.scroll.hero.0")')==slot
    checks.append('equip, cooldown, field return, reload, stats, direct Tab/B bag, guest isolation')
    p.close()
    b.close()
report={'checks':checks,'errors':errors}
(out/'results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf8')
print(json.dumps(report,ensure_ascii=False));assert not errors,errors
