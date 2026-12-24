"""Offline browser acceptance for the standalone 丹枫谷 challenge.
python tests/seal.py msedge [--live]
The optional last run uses ordinary user inputs and real animation time.
"""
import json
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect
root = Path(__file__).resolve().parents[1]
file = root / '设计提案/画中行·丹枫谷守印.html'
engine = sys.argv[1] if len(sys.argv) > 1 else 'msedge'
out = root / 'dist/checks/seal' / engine
out.mkdir(parents=True, exist_ok=True)
errors, network, checks = [], [], []

with sync_playwright() as p:
    browser = p.chromium.launch(channel=engine, headless=True, args=['--mute-audio'])
    def page_for(suffix):
        v = browser.new_page(offline=True, viewport={'width':1440, 'height':900})
        v.set_default_timeout(8800)
        v.on('pageerror',lambda e:errors.append(str(e)[:180]))
        v.on('request',lambda r:network.append(r.url[:95]) if r.url.startswith(('http:','https:','ws:','wss:')) else None)
        v.goto(file.as_uri()+suffix)
        v.wait_for_selector('#page[data-ready="1"]')
        return v

    page = page_for('?probe&reveal')
    key = page.keyboard.press
    ev = page.evaluate
    scene = lambda:ev("sealTest.scene")
    def shot(name):
        page.wait_for_timeout(590)
        page.screenshot(path=out/(name+'.jpg'),quality=93)
    def click(s):
        page.locator(s).first.click()
    assert scene()=='home'
    shot('gate')
    key('h');assert scene()=='home'
    click('#viewArt')
    assert scene()=='art'
    key('Escape')
    key('g')
    assert scene()=='loot'
    click('[data-sample="2"]')
    click('[data-roll="1000"]')
    assert ev('sealTest.state.book.total')==0
    assert ev("Array.from(document.querySelectorAll('.simTotals b'),el=>Number(el.innerText.replaceAll(',',''))).reduce((a,b)=>a+b,0)") ==1001
    # Use exactly the same plates for the simulated book and the inventory.
    assert ev("document.querySelectorAll('.icons ink-gear').length")==6
    shot('ledger')
    click('[data-reset-sim]')
    assert ev("document.querySelectorAll('.icons .empty').length")==6
    key('Escape')
    assert ev('sealTest.state.d')==0
    checks.append('1000 simulated victories remain separate, gift and reset')
    key('3')
    click('#stone')
    assert scene()=='intro' and ev('!sealTest.game')
    ev('sealTest.advanceIntro(2.9)')
    shot('approach')
    click('#skip')
    assert scene()=='fight' and ev('sealTest.game.time===0')
    page.keyboard.down('a')
    key('Space')
    ev('sealTest.step(11)')
    assert ev("!sealTest.game.p.action")
    page.mouse.click(632,386,button='right')
    ev('sealTest.step(4)')
    assert ev("sealTest.game.p.action.kind==='guard'")
    page.keyboard.up('a')
    ev('sealTest.step(73)')
    key('Shift')
    ev('sealTest.step(8)')
    assert ev("sealTest.game.p.action.kind==='dash'")
    key('Escape')
    t=ev('sealTest.game.time')
    ev('sealTest.step(340)')
    assert scene()=='paused' and ev('sealTest.game.time')==t
    click('[data-resume]')
    ev("""() => {
      window.originalTrial=sealTest.game;
      document.querySelector('#play').dispatchEvent(new Event('contextlost'));
      sealTest.step(200);
    }""")
    assert ev('sealTest.interrupted && sealTest.game===originalTrial && sealTest.game.time')==t
    ev("document.querySelector('#play').dispatchEvent(new Event('contextrestored'))")
    page.wait_for_function('!sealTest.interrupted')
    assert ev('sealTest.game===originalTrial && sealTest.game.time')==t
    checks.append('context recovery preserves the same trial and clock')
    ev('sealTest.step(5100)')
    assert scene()=='lost' and ev('sealTest.state.book.total===0 && sealTest.state.book.dry===0')
    shot('lost')
    key('Escape')
    key('1')
    click('#start')
    assert scene()=='intro'
    ev('sealTest.advanceIntro(6)')
    # Only read current state and submit ordinary inputs to the fixed step.
    # The controller handles hit stop, the real boss and the actual reward.
    pilot=(root/'tests/duel-input.mjs').read_text('utf8').replace('export function','function')
    ev('()=>{'+pilot+';window.playDuel=(n)=>{let a=sealTest,g=a.game;g.driver??={};for(let i=0;i<n&&a.scene==="fight";i++)a.step(8,{mx:0,my:0,aim:null,fire:false,click:false,sword:null,...duelInput(g,2,g.driver)})}}')
    for frames,name in [(21,'formation'),(37,'fox'),(142,'boss')]:
        ev('playDuel('+str(frames)+')')
        assert scene()=='fight', (scene(),errors)
        shot(name)
    ev('playDuel(1100)')
    assert scene()=='settling'
    ev('sealTest.reveal(445)')
    shot('flight')
    key('f')
    assert scene()=='won'
    shot('cleared')
    assert ev("document.querySelectorAll('.treasure>div').length") == 2
    assert ev('sealTest.state.book.total===1 && sealTest.state.book.gifts===1 && sealTest.state.book.best.filter(x=>x>=0).length===2')
    first=ev('sealTest.game.reward[0]')
    counts=ev('JSON.stringify(sealTest.state.book)')
    click('[data-try-item="0"]')
    assert scene()=='bag' and ev('sealTest.state.gear.every(q=>q===-1)')
    entry=first['id']
    assert entry==f"{['gear','mask','mohist'][first['series']]}-{first['i']}-{first['q']}"
    selected=page.locator('.bagGrid [data-entry][aria-pressed=true]')
    expect(selected).to_have_attribute('data-entry',entry)
    assert page.locator('#room [data-slot]').count()==6
    assert page.locator('.bagGrid > button,.bagGrid > .vacancy').count()==20
    assert page.locator('#room [data-keep-skin],#room [data-lift],#room [data-skin]').count()==0
    expect(page.locator('#fitting')).to_be_visible()
    expect(page.locator('#statsGrid')).to_be_visible()
    # Cycle to the actual family, then select the exact rewarded stack.
    for _ in range(first['series']+1):
        key('r')
    click('[data-entry="'+entry+'"]')
    expect(selected).to_have_attribute('data-entry',entry)
    expect(selected.locator('ink-gear')).to_have_attribute('data-row',str(first['series']*4+first['q']))
    expect(selected.locator('ink-gear')).to_have_attribute('data-part',str(first['i']))
    expect(page.locator('#fitting h3')).to_have_text(first['name'])
    shot('reward-choice')
    assert ev('sealTest.state.gear.every(q=>q===-1)')
    assert ev('JSON.stringify(sealTest.state.book)')==counts
    click('[data-apply]')
    assert ev('sealTest.state.gear.filter(x=>x>=0).length')==1
    assert ev('sealTest.state.gear')[first['i']]==first['q']
    assert ev('sealTest.state.series')[first['i']]==first['series']
    click('[data-filter=all]');click('[data-entry="'+entry+'"]')
    assert '卸下' in page.locator('[data-apply]').inner_text()
    click('[data-apply]')
    assert ev('sealTest.state.gear.every(q=>q===-1)')
    click('[data-best]')
    assert ev('sealTest.state.gear.filter(x=>x>=0).length')==2
    assert ev('JSON.stringify(sealTest.state.book)')==counts
    assert ev('document.querySelector("[data-best]").disabled')
    ev('document.querySelector("#figure").dispatchEvent(new Event("contextlost"))')
    ev('document.querySelector("#figure").dispatchEvent(new Event("contextrestored"))')
    assert ev('document.querySelector("#figure").width>0')
    shot('pouch')
    checks.append('reward selection, isolated preview, equip/remove, unchanged inventory, context recovery')
    key('Escape')
    key('f')
    assert scene()=='intro'
    key('Space')
    assert ev('sealTest.game.gear.filter(x=>x>=0).length')==2
    assert ev('sealTest.game.p.look===sealTest.state.gear.slice(0,5).reduce((a,q,i)=>q<0?a:a|(1<<i),0)')
    assert ev('(sealTest.game.p.weapon.id==="plain")===(sealTest.state.gear[5]>=0)')
    key('m')
    expect(page.locator('#sound')).to_have_attribute('aria-pressed','false')
    key('m')
    expect(page.locator('#sound')).to_have_attribute('aria-pressed','true')
    ev('playDuel(1200)')
    assert scene()=='settling'
    key('Enter')
    assert ev('sealTest.state.book.total===2 && sealTest.state.book.gifts===1')
    assert ev("document.querySelectorAll('.treasure>div').length")==1
    checks.append('real controls, paused step, loss, first success, equipped stats, single repeat reward')
    key('Escape')
    for w,h in [(1280,720),(390,844),(1024,768),(2560,1080),(1440,900)]:
        page.set_viewport_size({'width':w,'height':h})
        key('g')
        assert ev("document.querySelector('.paper').scrollWidth<=document.querySelector('.paper').clientWidth+1")
        if w>900:
            assert ev("document.querySelector('.paper').scrollHeight<=document.querySelector('.paper').clientHeight+1")
        key('b')
        assert ev("document.querySelector('.paper').scrollWidth<=document.querySelector('.paper').clientWidth+1")
        key('Escape')
    page.set_viewport_size({'width':390,'height':844})
    key('b')
    click('[data-slot="'+str(first['i'])+'"]')
    expect(page.locator('#room [data-list]')).to_be_visible()
    expect(page.locator('#fitting')).to_be_visible()
    click('#room [data-list]')
    expect(page.locator('.bagGrid')).to_be_visible()
    key('Escape')
    checks.append('desktop, tablet, mobile detail/back, ultrawide')
    assert ev('localStorage.length===0 && sessionStorage.length===0')
    page.close()
    if '--live' in sys.argv:
        v=page_for('')
        assert v.evaluate('!window.sealTest')
        v.keyboard.press('f')
        v.locator('[data-scene=intro]').wait_for()
        v.locator('[data-scene=fight]').wait_for(timeout=17000)
        v.keyboard.press('e')
        v.locator('[data-scene=won],[data-scene=lost],[data-scene=paused]').wait_for(timeout=55000)
        assert v.locator('#page').get_attribute('data-scene')=='lost', (v.locator('#result').inner_text(),errors)
        expect(v.locator('#result h2')).to_have_text('此印未成')
        expect(v.locator('.treasure>div')).to_have_count(0)
        v.keyboard.press('f')
        v.locator('[data-scene=fight]').wait_for(timeout=1300)
        assert v.evaluate('localStorage.length===0 && sessionStorage.length===0')
        checks.append('normal offline release, stationary defeat and immediate retry without a second intro')
        v.close()
    browser.close()
assert not errors and not network,(errors,network)
report=dict(engine=engine,checks=checks,errors=errors,network=network)
(out/'results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps(report,ensure_ascii=False))
