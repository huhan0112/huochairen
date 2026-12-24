"""Offline phone emulation with real CDP touch pointers and orientation changes.

python tests/maple-touch.py [chrome|msedge] [build.html]
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys
root=Path(__file__).resolve().parents[1]
engine=sys.argv[1] if len(sys.argv)>1 else 'chrome'
game=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else root/'dist/Inkbound.html'
out=root/'dist/checks/touch'/engine
out.mkdir(parents=True,exist_ok=True)
errors=[];checks=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=engine,headless=True,args=['--mute-audio'])
    p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,
                 device_scale_factor=1.5,offline=True)
    session=p.context.new_cdp_session(p)
    ev=p.evaluate
    p.set_default_timeout(9000)
    p.on('pageerror',lambda e:errors.append(str(e)[:170]))
    p.on('console',lambda m:errors.append(m.text[:160]) if m.type=='error' else None)
    p.on('requestfailed',lambda r:errors.append(str(r.failure)))
    p.on('request',lambda r:errors.append(r.url[:80]) if r.url.startswith(('http:','https:','ws:','wss:')) else None)
    p.goto(game.as_uri()+'?gallery&probe')
    p.wait_for_selector('#scroll[data-ready="1"]',state='attached')
    assert ev('matchMedia("(pointer:coarse)").matches')
    def tap(q):p.locator(q).first.tap()
    def point(q,dx=0,dy=0,i=1):
        r=p.locator(q).first.bounding_box()
        return {'x':r['x']+r['width']*(.5+dx),'y':r['y']+r['height']*(.5+dy),'id':i}
    def finger(event,*points):
        session.send('Input.dispatchTouchEvent',{'type':'touch'+event,'touchPoints':list(points)})
    def stick(q,dx,dy):
        finger('Start',point(q));finger('Move',point(q,dx,dy));p.wait_for_timeout(55)
    def step(n):ev('ink.valley.step('+str(n)+')')
    def field(n):ev('ink.step('+str(n)+')')
    def scene(s):assert ev('ink.valley.scene')==s,(s,ev('ink.valley.scene'),errors)
    def shot(name):
        p.wait_for_timeout(230);p.screenshot(path=out/(name+'.jpg'),quality=94,scale='css')
    def fit(selector):
        targets=p.locator(selector).evaluate_all("""els=>els.filter(b=>{
          const r=b.getBoundingClientRect(),inside=b.getRootNode().elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          return !r.width||!r.height||r.x<-.5||r.y<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||!b.contains(inside)
        }).map(b=>b.outerHTML.slice(0,100))""")
        assert not targets,(selector,p.viewport_size,targets)
    shot('scrolls');tap('.visit');field(1)
    for w,h in [(320,568),(360,740),(568,320),(768,1024),(1024,768),(390,844)]:
        p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(70);field(1)
        fit('#journeyPad button')
    shot('field');fit('#journeyPad button')
    assert p.locator('[data-cmd=auto]').get_attribute('aria-pressed')=='true'
    tap('[data-cmd=auto]');before=ev('ink.g.p.y')
    stick('#pad',0,-.37);field(96);finger('End')
    assert ev('ink.g.p.y')<before-180
    assert p.locator('#touch-seal').inner_text()=='触印'
    shot('tree');tap('#touch-seal');p.wait_for_selector('#page[data-ready="1"]')
    scene('home');assert not p.locator('#journeyPad').is_visible()
    fit('#gate button');shot('gate')
    tap('#viewArt');scene('art');tap('#returnArt');scene('home')
    tap('#start');scene('intro');ev('ink.valley.advanceIntro(2)');shot('passage')
    fit('#skip')
    p.set_viewport_size({'width':844,'height':390});p.wait_for_timeout(100)
    ev('ink.valley.advanceIntro(1.6)');fit('#skip')
    p.set_viewport_size({'width':390,'height':844});p.wait_for_timeout(100)
    ev('ink.valley.advanceIntro(.5)');fit('#skip');tap('#skip');scene('fight');assert ev('ink.valley.game.time')==0
    for name in ['#clock','#stage','#hp','#pause']:
        assert p.locator(name).evaluate("el=>getComputedStyle(el).color")=='rgb(255, 247, 223)',name
    shot('fight');fit('#touchpad button,#stick,#auto,#pause,#sound')
    tap('#cycle');step(6);assert ev('ink.valley.game.p.weapon.name')!=ev('ink.g.p.weapon.name')
    tap('#auto');step(42)
    stick('#stick',.36,0);step(43)
    assert ev('ink.valley.game.p.x')>30
    # Keep the stick held while a second finger triggers a roll.
    finger('Start',point('#stick',.36,0),point('[data-dodge=roll]',i=2))
    step(44);finger('End')
    assert ev('ink.valley.game.stats.rolls')==1
    checks.append('portrait field stick, entry, skippable passage, switch, attack, two-finger roll')
    p.set_viewport_size({'width':844,'height':390});step(6)
    shot('wide-fight');fit('#touchpad button,#stick,#auto,#pause,#sound')
    tap('[data-dodge=dash]');step(44)
    assert ev('ink.valley.game.stats.dashes')==1
    tap('#pause');scene('paused');shot('paused');fit('#result button')
    tap('[data-resume]');scene('fight');tap('#pause');tap('#result [data-home]');scene('home')
    shot('wide-gate');fit('#gate button');tap('#gate [data-leave]');scene('away')
    field(1);shot('wide-field');fit('#journeyPad button')
    assert ev('ink.input().mx===0&&ink.input().my===0')
    tap('[data-cmd=bag]');scene('bag');shot('wide-bag');tap('#pages [data-home]');scene('away')
    p.set_viewport_size({'width':390,'height':844});field(2)
    tap('[data-cmd=bag]');scene('bag');shot('bag');tap('#pages [data-home]');scene('away')
    finger('Start',{'x':285,'y':344,'id':1});field(4)
    assert ev('ink.input().fire')
    finger('End');assert not ev('ink.input().fire')
    # A single field action opens both the character and the pouch. A
    # selected stack uses the lower pane in portrait without losing the hero.
    assert p.locator('[data-cmd=hero]').count()==0
    before=ev('[ink.g.time,ink.g.p.weapon.id,ink.g.travel.gear]')
    tap('[data-cmd=bag]');scene('bag')
    assert p.locator('#figure').is_visible()
    assert p.locator('#room [data-slot]').count()==6
    assert p.locator('.bagGrid > button,.bagGrid > .vacancy').count()==20
    tap('[data-filter=weapon]');tap('[data-entry=weapon-sun]')
    assert p.locator('#fitting').is_visible() and p.locator('#figure').is_visible()
    assert '落日' in p.locator('#fitting').inner_text()
    shot('touch-weapon')
    assert ev('[ink.g.time,ink.g.p.weapon.id,ink.g.travel.gear]')==before
    tap('#room [data-list]')
    assert p.locator('.bagGrid').is_visible()
    tap('[data-entry=weapon-moon]');tap('[data-apply]')
    assert p.locator('.bagGrid').is_visible()
    tap('#pages [data-home]');scene('away')
    field(100)
    assert ev("ink.g.p.weapon.id==='moon' && !ink.input().fire")
    # Prepare a real pending choice. Use the same fixed thresholds and
    # offer objects as the game, then select by physical touch position.
    ev("ink.g.run.choices=[[0,0],[1,1],[2,2]]");field(101)
    assert ev('ink.ceremony.ready()')
    choices=ev('ink.g.run.choices');t=ev('ink.g.time');shot('choices')
    for w,h in [(320,568),(844,390),(390,844)]:
        p.set_viewport_size({'width':w,'height':h});field(10)
        assert ev('ink.g.time')==t and ev('ink.g.run.choices')==choices
    x,y=ev("""()=>{const c=ink.ceremony;return [innerWidth*.5,innerHeight*(.5+34*c.scale/c.h)]}""")
    p.touchscreen.tap(x,y);field(50)
    assert ev('!ink.ceremony&&ink.g.run.history[ink.g.run.history.length-1].join()==="1,1"')
    tap('[data-cmd=leave]');p.locator('#gallery').wait_for()
    assert ev('localStorage.getItem("inkbound.scroll.hero.0")===null')
    checks.append('rotate, dash, pause/resume, abandon, field input cleared, bag both orientations, detail/back, equip dual blades, reflow and pick a pending upgrade, guest isolation')
    b.close()
report={'checks':checks,'errors':errors}
(out/'results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf8')
print(json.dumps(report,ensure_ascii=False));assert not errors,errors
