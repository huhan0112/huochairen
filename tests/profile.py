"""Exercise Tab via DOM events, including modal priorities, real time and file storage.
Every context here is an isolated Playwright profile. No real player storage.
"""
from pathlib import Path
import sys,hashlib,json
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
game=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'dist/Inkbound.html'
channel=sys.argv[2] if len(sys.argv)>2 else 'chrome'
result={'game':hashlib.sha256(game.read_bytes()).hexdigest(),'browser':channel}
errors=[];network=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=channel,headless=True,args=['--mute-audio'])
    def goto(query,scale=1):
        p=browser.new_page(viewport={'width':1366,'height':768},device_scale_factor=scale)
        p.set_default_timeout(12000)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('request',lambda r:network.append(r.url[:65]) if r.url.startswith(('http:','https:','wss:')) else None)
        p.add_init_script("let next=6419;Math.random=()=>((next=(1664525*next+1013904223)>>>0)/4294967296)")
        p.goto(game.as_uri()+query)
        p.wait_for_selector('canvas[data-ready="1"]')
        return p
    p=goto('?probe&gallery&seed=Jade',1.5)
    press=p.keyboard.press
    def step(n):p.evaluate('n=>ink.step(n)',n)
    def status():return p.evaluate('ink.status()')
    def opened():
        return p.evaluate("ink.valley?.scene==='bag'") and p.locator('#room').is_visible()
    def point(selector):
        r=p.locator(selector).first.bounding_box()
        return r['x']+r['width']/2,r['y']+r['height']/2
    press('Tab');assert p.evaluate("ink.g===null&&document.activeElement.classList.contains('entry')")
    press('Enter');step(6)
    assert status()['level']==1
    press('e');p.keyboard.down('a');step(132)
    pressed=status();assert not pressed['auto'] and pressed['stats']['strikes']==1 and pressed['skills']['e']>0
    p.mouse.down()
    press('Tab');p.mouse.up()
    p.keyboard.up('a')
    assert opened() and p.evaluate('ink.sound.paused')
    assert p.locator('#figure').is_visible() and p.locator('.bagGrid > button,.bagGrid > .vacancy').count()==20
    step(54)
    first=p.evaluate("""()=>{
      const g=ink.g;
      window.sig=()=>JSON.stringify([g.time,g.age,g.run.snapshot(),g.cam,g.foes,g.p,g.stats,g.feedback,g.fx,
        g.waves.snapshot(),g.waves.nextHeavy,g.waves.nextTell,g.lights,[...g.land.due],g.killsToHeal,g.deathNotice]);
      window.before=sig();
      return {bytes:before.length,time:g.time,zoom:ink.renderer.goalZoom};
    }""")
    for k in ('2','Shift','j','p','n','e','v','r','c','ArrowLeft'):press(k)
    p.mouse.click(*point('#figure'));p.mouse.click(*point('#figure'),button='right')
    p.mouse.wheel(0,-315)
    p.evaluate("ink.step(578,{mx:1,auto:true,sword:2,evade:'roll'})")
    second=p.evaluate("""()=>({same:sig()===before,zoom:ink.renderer.goalZoom,auto:ink.status().auto})""")
    assert second['same'] and not second['auto'] and second['zoom']==first['zoom']
    assert p.locator('#room [data-skin],#room [data-lift],#room [data-keep-skin]').count()==0
    result['frozen']={'before':first,'whileOpen':second}
    # C now opens the catalogue. Looking at a locked item, demonstrating
    # its action and going back still leave the field completely frozen.
    assert p.locator('#collectionBook').is_visible()
    assert p.locator('#room [data-view-slot]').count()==6
    press('c');assert not p.locator('#collectionBook').is_visible()
    assert p.evaluate('sig()===before')
    assert p.locator('#room [data-slot]').count()==6
    for i in range(6):
        slot=p.locator(f'#room [data-slot="{i}"]')
        slot.click()
        assert slot.get_attribute('aria-pressed')=='true'
        assert p.locator('.bagGrid [data-entry]').count()==(3 if i==5 else 0)
    close='#pages [data-home]'
    p.mouse.move(*point(close))
    legacy=channel=='msedge' and 'Edg/90' in p.evaluate('navigator.userAgent')
    if legacy:
        # This browser predates Playwright's Input.setInterceptDrags command.
        # Send the same down / move / up sequence via its supported mouse API.
        session=p.context.new_cdp_session(p)
        x,y=point(close)
        for spec in [dict(type='mousePressed',x=x,y=y,button='left',buttons=1,clickCount=1),
                     dict(type='mouseMoved',x=200,y=180,button='left',buttons=1),
                     dict(type='mouseReleased',x=200,y=180,button='left',clickCount=1)]:
            session.send('Input.dispatchMouseEvent',spec)
        session.detach()
    else:
        p.mouse.down();p.mouse.move(200,180);p.mouse.up()
    result['dragAPI']='Input.dispatchMouseEvent' if legacy else 'Playwright mouse'
    assert opened()
    p.mouse.click(*point(close))
    assert not opened() and not p.evaluate('ink.sound.paused')
    assert p.evaluate('sig()===before')
    assert p.evaluate('()=>{const i=ink.input();return !i.mx&&!i.my&&!i.click&&!i.fire&&!i.evade&&i.sword==null&&!i.auto&&!i.skill}')
    step(7);assert status()['time']>first['time']
    press('p');before=status()['time']
    press('Tab');step(462)
    assert status()['pause'] and opened() and status()['time']==before
    press('Escape');step(70)
    assert status()['pause'] and not opened() and status()['time']==before
    press('p');press('e')
    names=[]
    for i in [2,3,1]:
        press(str(i));step(162)
        press('Tab');step(53)
        assert opened()
        names.append(p.evaluate('ink.g.p.weapon.name'))
        assert p.evaluate('ink.g.travel.sword')==i-1
        assert names[-1] in p.locator('#room [data-slot="5"]').evaluate("b=>[b.innerText,b.title,b.getAttribute('aria-label')].join(' ')")
        press('Escape')
    assert names==['落日','寒月','青溪']
    result['swords']=names
    press('v');press('Tab');step(624)
    assert opened() and p.evaluate('ink.g.fx.reduced')
    assert p.locator('#figure').evaluate('c=>c.width>0&&c.height>0')
    press('b');assert not opened()
    press('b');assert opened()
    press('Escape');press('v')
    # An unselected shard has priority over both equipment and weapon hotkeys.
    p.evaluate('ink.g.run.earn(500)');step(1);step(132)
    assert status()['choices']
    press('Tab');step(12)
    assert status()['choices'] and not opened()
    press('1');step(74)
    assert not status()['choices']
    press('Tab');step(48)
    assert opened() and status()['level']==2 and p.evaluate('ink.valley.state.travel.level')==2
    press('Escape')
    # Exact overcap calculation at 100, with actual history entries.
    overflow=p.evaluate("""()=>{
      const g=ink.g;g.run=new g.run.constructor({history:[...Array.from({length:13},()=>[3,3]),[3,1],...Array.from({length:85},()=>[1,0])]});
      g.p.maxHP=g.p.hp=g.run.stats.life;return g.run.stats;
    }""")
    press('Tab');step(210)
    assert overflow['crit']==100 and overflow['overflow']>0
    result['capped']=p.evaluate('ink.valley.state.travel.base')
    assert result['capped']['overflow']==26.5 and round(result['capped']['overflow']*11.5/3,2)==101.58
    assert '100%' in p.locator('#statsGrid').inner_text()
    press('Escape')
    p.evaluate("()=>{const g=ink.g;g.p.hp=1;g.p.immune=0;g.wound({x:1,y:1})}")
    press('Tab');step(2)
    assert status()['level']==1 and not opened()
    step(162);press('Tab');step(12)
    assert opened() and p.evaluate('ink.valley.state.travel.level')==1
    press('Tab');press('Escape')
    assert p.locator('#gallery').is_visible()
    p.close()
    # No probe or inspect mode, no modified inputs or artificial clock.
    p=goto('')
    assert p.evaluate('typeof ink')=='undefined'
    p.locator('.entry').nth(1).click()
    p.keyboard.press('e');p.wait_for_timeout(520);p.keyboard.press('Tab')
    def save():
        return p.evaluate('JSON.parse(localStorage.getItem("inkbound.scroll.hero.1"))')
    p.locator('#room').wait_for()
    held=save()
    p.wait_for_timeout(540)
    screen1=p.locator('#figure').screenshot();p.wait_for_timeout(850);screen2=p.locator('#figure').screenshot()
    assert screen1!=screen2
    p.keyboard.press('Escape')
    p.wait_for_timeout(590);p.keyboard.press('Escape')
    assert p.locator('#gallery').is_visible()
    end=save()
    assert held['elapsed']>0 and held['elapsed']<end['elapsed']<held['elapsed']+1.4
    result['live']={'open':held['elapsed'],'after':end['elapsed'],'animated':True,'resumed':True}
    browser.close()
result.update({'errors':errors,'network':network})
print(json.dumps(result,ensure_ascii=False,indent=2))
assert not errors and not network
