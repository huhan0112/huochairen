"""Exercise the offline practice release without access to any game probes."""
import sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
engine=sys.argv[1] if len(sys.argv)>1 else 'chrome'
game=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else base/'dist/Practice.html'
out=base/'dist/checks/practice'/engine
out.mkdir(exist_ok=True,parents=True)
errors=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=engine,headless=True,args=['--mute-audio'])
    p=b.new_page(viewport={'width':1366,'height':768},offline=True)
    p.on('pageerror',lambda e:errors.append(str(e)[:160]))
    p.on('request',lambda r:errors.append(r.url[:80]) if r.url.startswith(('http:','https:','ws:','wss:')) else None)
    p.goto(game.as_uri())
    p.wait_for_selector('#scroll[data-ready="1"]',timeout=15000)
    def shot(name):
        p.screenshot(path=out/(name+'.jpg'),quality=94)
    def select(id,value):p.select_option('#'+id,str(value))
    def label():return p.locator('#count').inner_text()
    key=p.keyboard.press
    assert p.evaluate('!window.ink&&!window.sealTest&&localStorage.length===0&&sessionStorage.length===0')
    p.mouse.move(860,360);p.mouse.down();p.wait_for_timeout(720);p.mouse.up()
    assert '命中 0' not in label(),label()
    shot('bamboo')
    key('r');key('q')
    p.wait_for_function("document.querySelector('#hint').textContent.startsWith('掠江')")
    p.wait_for_timeout(660);key('e')
    p.wait_for_function("document.querySelector('#hint').textContent.startsWith('回雪')")
    shot('skills')
    key('2');assert p.locator('#wardrobe').count()==0;select('subject',1);select('sample',2)
    assert not p.locator('#auto').count()
    p.keyboard.down('j')
    p.wait_for_function("!document.querySelector('#count').textContent.includes('盾挡 0')")
    assert '落日' in label(),(label(),errors)
    p.keyboard.up('j');shot('shield')
    key('z');assert p.locator('#slow').get_attribute('aria-pressed')=='true'
    key('p');before=label();p.wait_for_timeout(300);assert label()==before
    veil=p.locator('#veil')
    assert '句号键单步' in veil.inner_text()
    key('Period')
    frame=veil.inner_text();p.wait_for_timeout(120)
    assert frame==veil.inner_text() and p.locator('#still').inner_text()=='继续'
    key('p');key('z');key('v')
    select('sample',1);select('rate',2);key('3')
    for k in [2,3,4,5,6]:
        select('subject',k);p.wait_for_timeout(570 if k!=6 else 1360)
        shot('drill-'+str(k))
        assert '寒月' in label(),label()
    for w,h in [(320,568),(390,844),(844,390),(1280,720),(1920,1080),(3440,1440)]:
        p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(180)
        misses=p.evaluate("""()=>[...document.querySelectorAll('nav select,nav button,.actions button')].filter(e=>{
          const r=e.getBoundingClientRect();return r.x<0||r.y<0||r.right>innerWidth+.5||r.bottom>innerHeight+.5||
          !e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
        }).map(e=>e.id)""")
        assert not misses,(w,h,misses)
        if w in (320,844):shot('size-'+str(w))
    p.set_viewport_size({'width':1280,'height':720})
    def score(page,word,value):
        page.wait_for_function("([word,n])=>document.querySelector('#response').textContent.includes(word+' '+n)",
                               arg=[word,value],timeout=10000)
    def cue(page):
        page.wait_for_function("document.querySelector('#hint').textContent.startsWith('现在')",timeout=15000)
    # Quarter-speed gives real pointer/keyboard input time to reach the
    # posted prompt without exposing, writing or stepping the game state.
    select('subject',7);select('sword',0);select('rate',1)
    assert p.locator('#auto').count()==0
    key('z')
    select('sample',4)
    cue(p);p.mouse.move(742,355);p.mouse.down(button='right');score(p,'弹剑',1)
    p.keyboard.down('j');score(p,'反击',1);p.keyboard.up('j')
    p.wait_for_timeout(900);p.mouse.up(button='right')
    assert '架剑 1' in p.inner_text('#response')
    shot('reply')
    select('sample',3);cue(p);p.mouse.click(742,355,button='right')
    score(p,'弹剑',1);score(p,'架剑',1)
    key('z');select('subject',0);select('sample',5);select('sword',1);select('rate',2)
    p.keyboard.down('j');score(p,'处决',1);shot('execution')
    p.keyboard.up('j');key('r')
    key('h');p.mouse.click(742,355,button='middle');p.wait_for_timeout(120)
    assert '架剑 0' in p.inner_text('#response')
    p.mouse.down(button='right');score(p,'架剑',1)
    for _ in range(3):
        p.wait_for_timeout(350);p.mouse.move(745,355)
    p.mouse.up(button='right');assert '架剑 1' in p.inner_text('#response')
    # Lose focus between keydown and the next render. Neither an armed
    # guard nor an attack may leak through the pause or its resume.
    key('r')
    p.evaluate("""()=>{
      document.querySelector('#scroll').dispatchEvent(new MouseEvent('mousedown',{button:2,bubbles:true}));
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyJ'}));
      window.dispatchEvent(new Event('blur'));
    }""")
    assert p.locator('#veil').is_visible()
    key('p');p.wait_for_timeout(450)
    assert '架剑 0' in p.inner_text('#response') and '命中 0' in label()
    assert p.evaluate('localStorage.length===0&&sessionStorage.length===0')
    p.close()
    p=b.new_page(viewport={'width':390,'height':844},offline=True,has_touch=True,
                 is_mobile=True,reduced_motion='reduce')
    p.on('pageerror',lambda e:errors.append(str(e)[:160]))
    p.on('request',lambda r:errors.append(r.url[:80]) if r.url.startswith(('http:','https:','ws:','wss:')) else None)
    p.goto(game.as_uri());p.wait_for_selector('#scroll[data-ready="1"]',timeout=15000)
    select('subject',7);select('sample',4);p.locator('#slow').tap()
    cue(p);p.locator('#guard').tap();score(p,'弹剑',1)
    p.touchscreen.tap(248,420);score(p,'反击',1);shot('touch-reply')
    for w,h in [(320,568),(390,844),(568,320),(844,390)]:
        p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(160)
        misses=p.evaluate("""()=>[...document.querySelectorAll('nav select,nav button,.actions button,aside button')].filter(e=>{
          const r=e.getBoundingClientRect();return !r.width||r.x<0||r.y<0||r.right>innerWidth+.5||r.bottom>innerHeight+.5||
          !e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
        }).map(e=>e.id)""")
        assert not misses,(w,h,misses)
        assert p.evaluate('document.querySelector("#response").scrollWidth<=innerWidth')
        if w in (320,568):shot('touch-'+str(w))
    assert p.evaluate('localStorage.length===0&&sessionStorage.length===0')
    assert not errors,errors
    print(json.dumps({'browser':engine,'targets':8,'samples':6,'layouts':6,'touchLayouts':4,
                      'guard':['right','touch'],'storage':0,'errors':errors}))
    b.close()
