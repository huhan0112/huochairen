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
    key('2');assert p.locator('#wardrobe').count()==0;select('subject',1);select('sample',2)
    p.locator('#auto').click()
    p.wait_for_function("!document.querySelector('#count').textContent.includes('盾挡 0')")
    assert '落日' in label(),(label(),errors)
    shot('shield')
    key('q');assert p.locator('#slow').get_attribute('aria-pressed')=='true'
    key('p');before=label();p.wait_for_timeout(300);assert label()==before
    key('p');key('q');key('v')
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
    assert p.evaluate('localStorage.length===0&&sessionStorage.length===0')
    assert not errors,errors
    print(json.dumps({'browser':engine,'targets':7,'layouts':6,'storage':0,'errors':errors}))
    b.close()
