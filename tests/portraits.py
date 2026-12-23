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
    def hover(index):
        x,y=p.evaluate('i=>{const r=ink.profile.areas[i];return [(r.x+r.w/2)/ink.renderer.ratio,(r.y+r.h/2)/ink.renderer.ratio]}',index)
        p.mouse.move(x,y);tick(1)
    tick(56);take('wide')
    state=p.evaluate('ink.profile.data')
    tick(565);take('lift')
    hover(9);take('crit');hover(5);take('item')
    for w,h in [(1920,1080),(1366,768),(960,540),(1024,768),(1200,1000),(1100,1000),(768,768),(768,1024),(603,879),(390,844),(320,568),(2560,1080),(3440,1080)]:
        p.set_viewport_size({'width':w,'height':h})
        p.mouse.move(1,1)
        p.wait_for_function('()=>Math.abs(ink.profile.layout.w/ink.renderer.ratio-innerWidth)<1&&Math.abs(ink.profile.layout.h/ink.renderer.ratio-innerHeight)<1')
        tick(520)
        rep=p.evaluate("""()=>{
          const u=ink.profile,r=u.layout;
          const o=u.areas.map(a=>[a.x,a.y,a.w,a.h].map(Math.round));
          const within=u.areas.every(v=>v.x>=-.5&&v.y>=-.5&&v.x+v.w<=r.w+.5&&v.y+v.h<=r.h+.5);
          return {w:r.w,h:r.h,within,hit:u.areas.every((v,i)=>u.at((v.x+v.w/2)*innerWidth/r.w,(v.y+v.h/2)*innerHeight/r.h)===i),narrow:r.narrow,span:r.span,time:u.time};
        }""")
        take(f'p{w}')
        if w in [603,390,1366]:
            hover(6);take(f'life{w}');hover(10);take(f'armor{w}')
        checks.append(rep)
    p.set_viewport_size({'width':1672,'height':941})
    p.mouse.move(1,1)
    for j in [1,2,0]:
        p.keyboard.press('Tab')
        p.keyboard.press(str(j+1));tick(5)
        p.keyboard.press('Tab');tick(38);take('blade'+str(j))
    browser.close()
print(json.dumps({'game':hashlib.sha256(game.read_bytes()).hexdigest(),'screens':checks,'state':state,'errors':errors},ensure_ascii=False,indent=2))
assert all(row['within'] and row['hit'] for row in checks) and not errors,errors
