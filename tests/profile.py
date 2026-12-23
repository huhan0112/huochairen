"""Exercise Tab via DOM events, including modal priorities, real time and file storage.
Every context here is an isolated Playwright profile. No real player storage.
"""
from pathlib import Path
import sys,hashlib,json,time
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
    def point(i):
        return p.evaluate("""i=>{const r=ink.profile.areas[i],l=ink.profile.layout;
          return [(r.x+r.w/2)*innerWidth/l.w,(r.y+r.h/2)*innerHeight/l.h]}""",i)
    press('Tab');assert p.evaluate("ink.g===null&&document.activeElement.classList.contains('entry')")
    press('Enter');step(6)
    assert status()['level']==1
    press('e');p.keyboard.down('a');step(132)
    pressed=status();assert pressed['auto'] and pressed['stats']['strikes']>0
    p.mouse.down()
    press('Tab');p.mouse.up()
    p.keyboard.up('a')
    assert status()['profile'] and p.evaluate('ink.sound.paused')
    step(54)
    first=p.evaluate("""()=>{
      const g=ink.g;
      window.sig=()=>JSON.stringify([g.time,g.age,g.run.snapshot(),g.cam,g.foes,g.p,g.stats,g.feedback,g.fx,
        g.waves.snapshot(),g.waves.nextHeavy,g.waves.nextTell,g.lights,[...g.land.due],g.killsToHeal,g.deathNotice]);
      window.before=sig();
      return {bytes:before.length,time:g.time,foot:ink.profile.actor.pose.R[2],tip:ink.profile.actor.pose.blade.tip};
    }""")
    for k in ('2','Space','Shift','j','p','n','e','v','ArrowLeft'):press(k)
    p.mouse.click(165,310);p.mouse.click(420,184,button='right')
    p.mouse.wheel(0,-315)
    p.evaluate("ink.step(578,{mx:1,auto:true,sword:2,evade:'roll'})")
    second=p.evaluate("""()=>({same:sig()===before,foot:ink.profile.actor.pose.R[2],tip:ink.profile.actor.pose.blade.tip,
      seconds:ink.profile.time,lift:ink.profile.actor.pose.lift,zoom:ink.renderer.goalZoom,auto:ink.status().auto})""")
    assert second['same'] and second['auto'] and abs(second['zoom']-.73/1.1)<1e-8 and second['lift']>.92
    assert second['foot']==first['foot'] and second['tip']!=first['tip']
    result['frozen']={'before':first,'whileOpen':second}
    for i in range(12):
        p.mouse.move(*point(i));step(1)
        assert p.evaluate('ink.profile.hot')==i
    legacy=channel=='msedge' and 'Edg/90' in p.evaluate('navigator.userAgent')
    if legacy:
        # This browser predates Playwright's Input.setInterceptDrags command.
        # Send the same down / move / up sequence via its supported mouse API.
        session=p.context.new_cdp_session(p)
        x,y=point(11)
        for spec in [dict(type='mousePressed',x=x,y=y,button='left',buttons=1,clickCount=1),
                     dict(type='mouseMoved',x=200,y=180,button='left',buttons=1),
                     dict(type='mouseReleased',x=200,y=180,button='left',clickCount=1)]:
            session.send('Input.dispatchMouseEvent',spec)
        session.detach()
    else:
        p.mouse.down();p.mouse.move(200,180);p.mouse.up()
    result['dragAPI']='Input.dispatchMouseEvent' if legacy else 'Playwright mouse'
    assert status()['profile']
    p.mouse.click(*point(11))
    assert not status()['profile'] and not p.evaluate('ink.sound.paused')
    assert p.evaluate('sig()===before')
    assert p.evaluate('()=>{const i=ink.input();return !i.mx&&!i.my&&!i.click&&!i.fire&&!i.evade&&i.sword==null&&i.auto}')
    step(7);assert status()['time']>first['time']
    press('p');before=status()['time']
    press('Tab');step(462)
    assert status()['pause'] and status()['profile'] and p.evaluate('ink.profile.time')>3.8
    press('Escape');step(70)
    assert status()['pause'] and not status()['profile'] and status()['time']==before
    press('p');press('e')
    names=[]
    for i in [2,3,1]:
        press(str(i));step(162)
        press('Tab');step(53)
        names.append(p.evaluate('ink.profile.data.gear[5].value'))
        press('Escape')
    assert names==['落日','寒月','青溪']
    result['swords']=names
    press('v');press('Tab');step(624)
    assert p.evaluate('ink.profile.actor.pose.lift===0&&ink.profile.opening===null')
    press('Escape');press('v')
    # An unselected shard has priority over both equipment and weapon hotkeys.
    p.evaluate('ink.g.run.earn(500)');step(1);step(132)
    assert status()['choices']
    press('Tab');step(12)
    assert status()['choices'] and not status()['profile']
    press('1');step(74)
    assert not status()['choices']
    press('Tab');step(48)
    assert p.evaluate('ink.profile.data.level')==2
    press('Escape')
    # Exact overcap calculation at 100, with actual history entries.
    overflow=p.evaluate("""()=>{
      const g=ink.g;g.run=new g.run.constructor({history:[...Array.from({length:13},()=>[3,3]),[3,1],...Array.from({length:85},()=>[1,0])]});
      g.p.maxHP=g.p.hp=g.run.stats.life;return g.run.stats;
    }""")
    press('Tab');step(210)
    assert overflow['crit']==100 and overflow['overflow']>0
    result['capped']=p.evaluate('ink.profile.data.stats[3]')
    assert result['capped']['lines'][1]=='溢出暴击率　26.5%' and result['capped']['lines'][2]=='转化物攻　+101.58'
    press('Escape')
    p.evaluate("()=>{const g=ink.g;g.p.hp=1;g.p.immune=0;g.wound({x:1,y:1})}")
    press('Tab');step(2)
    assert status()['level']==1 and not status()['profile']
    step(162);press('Tab');step(12)
    assert p.evaluate('ink.profile.data.level')==1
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
    held=save()
    p.wait_for_timeout(540)
    screen1=p.screenshot();p.wait_for_timeout(850);screen2=p.screenshot()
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
