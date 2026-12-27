"""Offline, disposable browser check. Usage: python tests/series-bag.py msedge dist/Inkbound.html"""
import json
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
game = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else root / 'dist/Inkbound.html'
scroll = json.loads((root / 'examples/Inkbound-60-maple.json').read_text(encoding='utf-8-sig'))
scroll.update(schema=5, hp=77, kit={
    'stacks': [[f'{s}-{i}-{q}', 1] for s in ['gear', 'mask', 'mohist'] for q in range(4) for i in range(6)],
    'worn': [f'mask-{i}-3' for i in range(6)], 'materials': [['maple-herb', 2]],
    'runs': [0]*3, 'repeat': 0, 'dry': 0, 'rarePity': 0, 'forced': 0,
    'fieldDrops': 72, 'fieldTime': 13, 'fitted': True, 'rest': []
})
sizes = [(1280, 720), (1024, 768), (900, 600), (844, 390), (667, 375),
         (568, 320), (320, 568), (390, 844), (768, 1024), (1920, 1080)]
errors = []
desktop='--desktop' in sys.argv
if desktop:
    sys.argv.remove('--desktop')
    sizes=[(1024,768),(1280,720),(1366,768),(1600,900),(1920,1080),(2560,1080)]
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome', headless=True, args=['--mute-audio'])
    p = browser.new_page(viewport={'width': 1280, 'height': 720}, offline=True)
    p.set_default_timeout(12000)
    p.on('pageerror', lambda e: errors.append(str(e)[:200]))
    p.goto(game.as_uri()+'?gallery&probe',timeout=90000)
    p.wait_for_selector('#scroll[data-ready="1"]',state='attached',timeout=90000)
    def click(q):
        p.locator(q).first.click()
    def on_screen(selector):
        # Check before Playwright can helpfully scroll the target into view.
        problem = p.locator('#room').evaluate('''(room,selector)=>{
          const paper=room.closest('.paper'),fit=room.querySelector('.fitting'),root=room.getRootNode();
          const buttons=room.querySelectorAll(selector);
          if(!buttons.length)return 'missing '+selector;
          if(paper.scrollTop>1||fit.scrollTop>1)return ['scrolled',paper.scrollTop,fit.scrollTop];
          for(const el of buttons){
            const r=el.getBoundingClientRect(),box=fit.getBoundingClientRect();
            if(!r.width||!r.height||r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||
              (fit.contains(el)&&r.bottom>box.bottom+.5)||!el.contains(root.elementFromPoint(r.left+r.width/2,r.top+r.height/2)))
              return [selector,el.textContent,r.toJSON(),innerWidth,innerHeight];
          }
        }''',selector)
        assert not problem,problem
    key = p.keyboard.press
    ev = p.evaluate
    assert ev('localStorage.length')==0
    slot_key=('inkbound.preview.scroll.' if p.locator('meta[name="inkbound-preview"]').count() else 'inkbound.scroll.')+'v8.hero.0'
    def read():
        raw=ev('(k)=>localStorage.getItem(k)',slot_key)
        assert raw and json.loads(raw)['schema']==8
        return raw
    def resume():
        key('1')
        p.wait_for_function('()=>!!ink.g')
        assert ev('ink.g.scroll.id')==json.loads(read())['scroll']['id']
    click('.manage')
    with p.expect_file_chooser() as pick:
        click('.act')
    pick.value.set_files({'name':'series.json','mimeType':'application/json','buffer':json.dumps(scroll).encode()})
    p.locator('.populated').wait_for()
    click('.manage')
    resume()
    key('Tab')
    p.locator('#room').wait_for()
    assert '76 格' in p.locator('#bagTotal').inner_text()
    assert not p.locator('[data-look]').count()
    assert ev('ink.g.p.school') == 1
    for w,h in sizes:
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(80)
        click('#room button[data-slot="1"]')
        if not p.locator('[data-entry="mohist-1-3"]').is_visible():
            click('[data-list]')
        click('[data-entry="mohist-1-3"]')
        assert ev('ink.g.p.parts[1]') == 8
        assert '浑天仪甲' in p.locator('#fitting').inner_text()
        assert '醒狮短甲' in p.locator('#fitting').inner_text()
        check = p.locator('#room').evaluate('''room=>{
          const paper=room.closest('.paper'),fit=room.querySelector('.fitting'),action=room.querySelector('#apply');
          const fits=el=>el.scrollWidth<=el.clientWidth+2;
          const overlaps=(x,y)=>{const a=x.getBoundingClientRect(),b=y.getBoundingClientRect();
            return Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)&&Math.min(a.right,b.right)>Math.max(a.left,b.left)};
          return [fits(paper),fits(fit),fits(action),!overlaps(fit.querySelector('h3'),fit.querySelector('[data-list]')),
            !overlaps(action,fit.querySelector('.delta')),fit.scrollHeight-fit.clientHeight];
        }''')
        assert all(check[:5]),(w,h,check)
        if (w,h) in [(320,568),(568,320),(390,844),(1280,720)]:
            on_screen('.itemLead,.pieceBonus,.passive,.delta,[data-apply]')
        if len(sys.argv)>3:
            p.screenshot(path=str(Path(sys.argv[3])/f'{w}.png'))
        click('[data-apply]')
        assert ev('ink.g.p.parts[1]') == 12
        click('[data-entry="mask-1-3"]')
        click('[data-apply]')
        assert ev('ink.g.p.parts[1]') == 8
        click('[data-filter="all"]')
    for s in [0,1,2]:
        key('r')
        assert '24 格' in p.locator('#bagTotal').inner_text()
        click('[data-best]')
        assert ev('ink.g.p.school') == s
        assert ev('ink.g.p.parts') == [4*(s+1)]*6
    click('[data-filter="item"]')
    assert '2 件' in p.locator('#bagTotal').inner_text()
    click('[data-apply]')
    assert ev('ink.g.p.hp') == 92
    assert ev('ink.g.travel.book.herbs') == 1
    key('Tab')
    key('Escape')
    p.locator('#gallery').wait_for()
    p.reload(timeout=90000)
    p.locator('.populated').wait_for(timeout=90000)
    resume()
    assert ev('ink.g.p.hp') == 92 and ev('ink.g.p.school') == 2
    assert ev('ink.g.travel.book.herbs') == 1 and ev('ink.g.travel.book.fieldTime') == 13
    key('Escape')
    p.locator('#gallery').wait_for()
    saved=read()
    click('.showcase')
    p.locator('#lookName').wait_for()
    assert '醒狮' in p.locator('#lookName').inner_text()
    assert p.locator('[data-page="-1"]').is_disabled()
    assert p.locator('.bagGrid [aria-pressed=true]').get_attribute('data-entry')=='mask-0-3'
    for j in range(12):
        w,h=sizes[j%len(sizes)]
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(100)
        click('[data-look="1"]')
        row=(8+j)%12
        assert ev('ink.g.p.parts') == [row+1]*6
        assert ev('ink.g.p.school') == row//4
        assert p.locator('#pageKicker').evaluate('''el=>{
          const nav=el.getBoundingClientRect(),tabs=el.closest('header').querySelector('.tabs').getBoundingClientRect();
          return nav.left>=0&&nav.right<=tabs.left&&tabs.right<=innerWidth;
        }'''), (w,h)
        if (w,h) in [(320,568),(568,320)]:
            on_screen('[data-best],[data-clear],[data-page],[data-family]')
        if len(sys.argv)>3 and j<10:
            p.wait_for_timeout(100)
            p.screenshot(path=str(Path(sys.argv[3])/f'look-{w}.png'))
    click('[data-look="-1"]')
    assert ev('ink.g.p.parts') == [7]*6
    key('Tab')
    key('Escape')
    p.locator('#gallery').wait_for()
    assert read()==saved
    if desktop:
        assert not errors,errors
        print(json.dumps({'version':browser.version,'sizes':sizes,'series':3,'gear':72,'remainingHerbs':1,'errors':errors}))
        browser.close()
        sys.exit(0)
    # Use touch events and a coarse pointer rather than synthetic hover.
    mobile = browser.new_context(**pw.devices['Pixel 7'],offline=True)
    p=mobile.new_page()
    p.set_default_timeout(12000)
    p.on('pageerror',lambda e:errors.append(str(e)[:200]))
    p.goto(game.as_uri()+'?gallery&probe',timeout=90000)
    p.wait_for_selector('#scroll[data-ready="1"]',state='attached',timeout=90000)
    ev=p.evaluate
    def tap(q):
        p.locator(q).first.tap()
    def try_on():
        assert ev('localStorage.length')==0
        tap('.showcase')
        p.locator('#lookName').wait_for()
        assert ev('ink.g.showcase && ink.g.travel.book.herbs===2')
    def drink_once():
        hp=ev('ink.g.p.hp')
        assert p.locator('[data-apply]').is_enabled()
        tap('[data-apply]')
        assert ev('ink.g.p.hp')==hp+15 and ev('ink.g.travel.book.herbs')==1
        assert ev('ink.g.medicine')==18
        assert p.locator('[data-apply]').is_disabled()
        assert '药冷却' in p.locator('.delta').inner_text()
        assert ev('localStorage.length')==0
    try_on()
    assert ev("matchMedia('(pointer:coarse)').matches")
    tap('[data-filter="item"]')
    tap('[data-entry="item-maple-herb"]')
    assert p.locator('[data-apply]').is_disabled()
    assert ev('ink.g.travel.book.herbs')==2
    tap('[data-list]')
    for i in [0,2,5]:
        tap('#room button[data-slot="'+str(i)+'"]')
        tap('[data-list]')
        tap('[data-entry="mohist-'+str(i)+'-3"]')
        tap('[data-apply]')
    assert ev('ink.g.p.school')==1
    assert '混搭' in p.locator('#lookName').inner_text()
    tap('#room button[data-slot="1"]')
    assert '衣装优先' in p.locator('.passive').inner_text()
    tap('[data-list]')
    tap('[data-entry="mohist-1-3"]')
    assert '惊鸿 → 破甲' in p.locator('.delta').inner_text()
    tap('[data-apply]')
    assert ev('ink.g.p.school')==2
    tap('[data-filter="weapon"]')
    tap('[data-entry="weapon-moon"]')
    tap('[data-apply]')
    assert ev('ink.g.p.weapon.id')=='moon'
    assert ev('ink.g.p.school')==2
    tap('[data-look="1"]')
    assert ev('ink.g.p.parts')==[1]*6
    tap('[data-look="-1"]')
    assert ev('ink.g.p.parts')==[12]*6
    tap('[data-filter="item"]')
    tap('[data-entry="item-maple-herb"]')
    drink_once()
    for w,h in [(320,568),(568,320)]:
        # The bag pauses combat time. Give each touch layout a fresh guest
        # so the previous dose's 18-second cooldown cannot mask the button.
        p.reload(timeout=90000)
        p.wait_for_selector('#scroll[data-ready="1"]',state='attached',timeout=90000)
        try_on()
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(160)
        tap('[data-look="1"]')
        on_screen('[data-best],[data-clear],[data-page],[data-family]')
        tap('[data-look="-1"]')
        tap('[data-filter="weapon"]')
        tap('[data-entry="weapon-sun"]')
        on_screen('.itemLead,.bladeData,.delta,[data-apply]')
        tap('[data-apply]')
        assert ev('ink.g.p.weapon.id')=='sun'
        tap('[data-filter="item"]')
        tap('[data-entry="item-maple-herb"]')
        on_screen('.itemLead,.pieceBonus,.delta,[data-apply]')
        if len(sys.argv)>3:
            p.screenshot(path=str(Path(sys.argv[3])/f'herb-{w}.png'))
        drink_once()
    assert not errors,errors
    print(json.dumps({'version':browser.version,'sizes':sizes, 'series':3, 'gear':72, 'remainingHerbs':1, 'errors':errors}))
    browser.close()
