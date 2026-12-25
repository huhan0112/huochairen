"""Optional headless capture of the six practice skills, using only real controls.
Run explicitly after installing Playwright and its video recorder. No probe,
no user profile, no remote requests. The game clock determines clip length.
"""
from datetime import datetime
from pathlib import Path
import json,sys
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
channel=sys.argv[1] if len(sys.argv)>1 else 'chrome'
game=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else root/'dist/preview-0.13.0/Practice.html'
folder=root/'dist/checks/skill-film'/channel/datetime.now().strftime('%Y%m%d-%H%M%S')
folder.mkdir(exist_ok=False,parents=True)
skills=[('掠江','回雪'),('断岭','撼地'),('剪影','双月')]
size={'width':1440,'height':900}
manifest=[]
def record(browser,rate,speed,slow):
    context=browser.new_context(offline=True,viewport=size,record_video_dir=folder,record_video_size=size)
    page=context.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:180]))
    page.on('request',lambda r:errors.append('external request') if r.url.startswith(('http:','https:','ws:','wss:')) else None)
    name=str(speed)+('-quarter' if slow else '-normal')+'.webm'
    row={'file':name,'version':None,'browser':browser.version,'speed':speed,'scale':.25 if slow else 1,'skills':[],'errors':errors}
    manifest.append(row)
    try:
        page.goto(game.as_uri())
        page.wait_for_selector('#scroll[data-ready="1"]',timeout=45000)
        row['version']=page.locator('meta[name=application-version]').get_attribute('content')
        page.select_option('#subject','0')
        page.select_option('#rate',str(rate))
        if slow:page.keyboard.press('z')
        assert page.locator('#slow').get_attribute('aria-pressed')==str(slow).lower()
        for weapon,pair in enumerate(skills):
            page.select_option('#sword',str(weapon))
            for key,label in zip(('q','e'),pair):
                page.keyboard.press('r')
                page.mouse.move(1120,410)
                page.wait_for_timeout(230)
                page.keyboard.press(key)
                page.wait_for_function('name=>document.querySelector("#hint").textContent.startsWith(name)',arg=label)
                page.wait_for_function('name=>!document.querySelector("#hint").textContent.startsWith(name)',arg=label)
                assert page.evaluate('!document.hidden&&localStorage.length===0&&sessionStorage.length===0')
                row['skills'].append(label)
        assert not errors,errors
        row['complete']=True
    finally:
        video=page.video
        context.close()
        video.path().rename(folder/name)
        (folder/'clips.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=channel,headless=True,args=['--mute-audio'])
    try:
        for rate,speed in ((1,100),(2,250)):
            for slow in (False,True):record(browser,rate,speed,slow)
    finally:browser.close()
print(folder)
