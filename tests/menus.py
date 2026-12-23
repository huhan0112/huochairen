"""Artwork, layout, and slot controls at wide, square, and portrait sizes."""
from pathlib import Path
import json,sys,hashlib
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
game=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'dist/Inkbound.html'
out=root/'dist/menus';out.mkdir(exist_ok=True,parents=True)
errors=[];rows=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=sys.argv[2] if len(sys.argv)>2 else 'chrome',headless=True,args=['--mute-audio'])
    p=browser.new_page(viewport={'width':603,'height':879})
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.goto(game.as_uri()+'?probe&gallery&seed=Autumn')
    p.wait_for_selector('canvas[data-ready="1"]')
    p.keyboard.press('1');p.evaluate('ink.step(560,{},false)');p.keyboard.press('Escape')
    p.evaluate("""()=>{const key="inkbound.scroll.hero.0",s=JSON.parse(localStorage.getItem(key));
        s.run.choices=[[1,0],[0,1],[3,2]];s.elapsed=22;localStorage.setItem(key,JSON.stringify(s))}""")
    p.locator('.manage').click();p.locator('.manage').click()
    p.mouse.move(1,1)
    assert '待选碎片' in p.locator('.slot').first.inner_text()
    p.evaluate("document.activeElement.blur()")
    def check(w,h,name):
        p.evaluate('''async()=>{await document.querySelector(".valley img").decode();await document.fonts.ready;await new Promise(requestAnimationFrame)}''')
        info=p.evaluate("""()=>{
            const sel=s=>document.querySelector(s),r=s=>sel(s).getBoundingClientRect();
            const pic=r('.valley img'),sheet=r('.sheet'),src=sel('.valley img'),W=innerWidth,H=innerHeight;
            const tall=src.naturalHeight>src.naturalWidth,scale=Math.max(W/src.naturalWidth,H/src.naturalHeight);
            const pos=getComputedStyle(src).objectPosition.split(" ").map(v=>parseFloat(v)/100);
            const hero=(a,b)=>[a*src.naturalWidth*scale+pos[0]*(W-src.naturalWidth*scale),b*src.naturalHeight*scale+pos[1]*(H-src.naturalHeight*scale)];
            const head=hero(.315,tall?.319:.575),feet=hero(.318,tall?.403:.719);
            const inside=[...document.querySelectorAll('#gallery button,.chap,.titles,.enter,.hint,.dialog,.roller')].every(el=>{
                const r=el.getBoundingClientRect();return r.left>=-.1&&r.right<=W+.1&&r.top>=0&&r.bottom<=H
            });
            const clear=[...document.querySelectorAll('.slot')].every(row=>{
                let title=row.querySelector('.titles').getBoundingClientRect(),a=row.querySelector('.act,.enter');
                return !a||title.right<=a.getBoundingClientRect().left+.1
            })
            return {view:[W,H],tall,covered:pic.width===W&&pic.height===H&&src.naturalWidth>500,inside,clear,
                unobstructed:head[0]>0&&feet[1]<H&&head[1]>0&&(feet[0]<sheet.left||feet[1]<sheet.top),
                edges:[sheet.left,sheet.top,sheet.right,sheet.bottom].map(Math.round),hero:feet.map(Math.round)}
        }""")
        rows.append({'mode':name,**info})
        p.screenshot(path=out/f'{w}-{h}-{name}.png')
        if not all(info[k] for k in ('covered','inside','clear','unobstructed')):errors.append(rows[-1])
    for w,h in [(603,879),(390,844),(440,800),(375,667),(320,568),(768,1024),(768,768),(1024,768),(960,540),(1366,768),(1920,1080),(2560,1080),(1280,960),(1060,1000),(812,375),(3440,1080)]:
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(90)
        check(w,h,'pick')
        if w in [603,320,1366]:
            p.locator('.manage').click();p.mouse.move(1,1);check(w,h,'manage')
            p.locator('.act.danger').first.click();p.mouse.move(1,1);check(w,h,'confirm')
            p.keyboard.press('Escape');p.keyboard.press('Escape')
    browser.close()
print(json.dumps({'game':hashlib.sha256(game.read_bytes()).hexdigest(),'screens':rows,'errors':errors},ensure_ascii=False,indent=1))
assert not errors, errors
