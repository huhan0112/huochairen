"""Visually inspect the Tab layout, using actual saved progression where given."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,json,hashlib
root=Path(__file__).resolve().parents[1]
game=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'dist/Inkbound.html'
save=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else root/'examples/Inkbound-40.json'
out=root/'dist/profile';out.mkdir(exist_ok=True,parents=True)
errors=[];checks=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
    p=browser.new_page(viewport={'width':1672,'height':941})
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(game.as_uri()+'?probe&gallery&seed=Jade')
    p.wait_for_selector('canvas[data-ready="1"]')
    if save.exists():
        p.locator('.manage').click()
        with p.expect_file_chooser() as dialog:
            p.locator('.act').first.click()
        dialog.value.set_files(save)
        p.wait_for_function('!!localStorage.getItem("inkbound.scroll.hero.0")')
        p.keyboard.press('Escape')
    p.keyboard.press('1');p.evaluate("ink.step(6,{sword:0})")
    p.keyboard.press('Tab')
    def take(tag):
        p.screenshot(path=out/(tag+'.png'))
    def tick(n):
        p.evaluate('n=>ink.step(n)',n)
    def stable():
        p.locator('#figure').wait_for()
        p.evaluate("""async()=>{await document.fonts.ready;await new Promise(ok=>
          requestAnimationFrame(()=>requestAnimationFrame(ok)))}""")
    stable();take('wide')
    state=p.evaluate('({level:ink.g.run.level,gear:ink.g.travel.gear,weapon:ink.g.p.weapon.id,stats:ink.g.run.stats})')
    assert p.locator('#room [data-lift],#room [data-keep-skin],#room [data-skin]').count()==0
    # Fit the portrait, slot buttons and all occupied cells at their real
    # touch/click centres. A hidden detail pane in portrait is intentional.
    for w,h in [(1920,1080),(1366,768),(960,540),(1024,768),(1200,1000),(1100,1000),(768,768),(768,1024),(603,879),(390,844),(320,568),(2560,1080),(3440,1080)]:
        p.set_viewport_size({'width':w,'height':h})
        p.mouse.move(1,1);stable()
        rep=p.locator('#room').evaluate("""u=>{
          const targets=[...u.querySelectorAll('[data-slot],.bagGrid [data-entry],#figure')];
          const boxes=targets.map(b=>b.getBoundingClientRect());
          const within=boxes.every(v=>v.width>0&&v.height>0&&v.left>=-.5&&v.top>=-.5&&
            v.right<=innerWidth+.5&&v.bottom<=innerHeight+.5);
          const hit=targets.every((b,i)=>{
            const r=boxes[i];
            return b.id==='figure'||b.contains(b.getRootNode().elementFromPoint(r.x+r.width/2,r.y+r.height/2));
          });
          return {w:innerWidth,h:innerHeight,within,hit,slots:u.querySelectorAll('[data-slot]').length,
            cells:u.querySelector('.bagGrid').children.length};
        }""")
        assert rep['slots']==6 and rep['cells']==20,rep
        take(f'p{w}')
        if w in [603,390,1366]:
            p.locator('[data-entry=weapon-sun]').click()
            assert p.locator('#fitting').is_visible()
            take(f'heavy{w}')
            back=p.locator('#room [data-list]')
            if back.is_visible():back.click()
            p.locator('[data-entry=weapon-moon]').click()
            take(f'dual{w}')
            if back.is_visible():back.click()
        checks.append(rep)
    p.set_viewport_size({'width':1672,'height':941})
    p.mouse.move(1,1)
    for j in [1,2,0]:
        p.keyboard.press('Tab')
        p.keyboard.press(str(j+1));tick(5)
        p.keyboard.press('Tab');stable();take('blade'+str(j))
        assert p.evaluate('ink.g.travel.sword')==j
    browser.close()
print(json.dumps({'game':hashlib.sha256(game.read_bytes()).hexdigest(),'screens':checks,'state':state,'errors':errors},ensure_ascii=False,indent=2))
assert all(row['within'] and row['hit'] for row in checks) and not errors,(checks,errors)
