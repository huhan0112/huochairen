"""Desktop-only offline browser checks in an empty, temporary browser profile.
python tests/expedition.py msedge [dist/Inkbound.html]
The fixture comes through the regular import dialog. No live saves are read.
"""
from pathlib import Path
import json, subprocess, sys
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
engine=sys.argv[1] if len(sys.argv)>1 else 'msedge'
game=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else root/'dist/Inkbound.html'
fixture=subprocess.check_output(['node','tests/tide-fixture.mjs'],cwd=root)
pilot=(root/'tests/tide-input.mjs').read_text('utf-8').replace('export function','function')
out=root/'dist/checks/expedition'/engine
out.mkdir(parents=True,exist_ok=True)
errors=[]; results=[]
sizes=[(1024,600),(1024,768),(1280,720),(1366,768),(1536,900),(1920,1080),(2560,1080),(3440,1440)]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=engine,headless=True,args=['--mute-audio'])
    page=browser.new_page(viewport={'width':1536,'height':900},offline=True)
    page.set_default_timeout(11000)
    page.on('pageerror',lambda e:errors.append(str(e)[:240]))
    page.on('request',lambda r:errors.append(r.url[:70]) if r.url.startswith(('http:','https:','ws:','wss:')) else None)
    page.on('console',lambda m:errors.append(m.text[:150]) if m.type=='error' else None)
    page.add_init_script("let q=9987;Math.random=()=>((q=Math.imul(q,1664525)+1013904223)>>>0)/4294967296")
    ev=page.evaluate;key=page.keyboard.press
    def start():
        page.goto(game.as_uri()+'?probe&gallery')
        page.locator('#scroll[data-ready="1"]').wait_for(state='attached',timeout=45000)
        ev('()=>{'+pilot+';window.pilot=tideInput}')
    def shot(name):
        page.mouse.move(5,5);page.wait_for_timeout(120)
        page.screenshot(path=out/(name+'.jpg'),quality=94)
    def scene(name):
        state=ev('ink.expedition.scene')
        assert state==name,(name,state,errors)
    def btn(name):
        return page.locator('#expedition [data-do="'+name+'"]').first
    def click(name):
        btn(name).click()
    def stored(slot=1):
        preview=page.locator('meta[name="inkbound-preview"]').count()>0
        prefix='inkbound.preview.scroll.hero.' if preview else 'inkbound.scroll.hero.'
        return ev("k=>JSON.parse(localStorage.getItem(k))",prefix+str(slot))
    def step(n):
        ev('n=>ink.step(n,{},true)',n)
    def check_layout(scene_name):
        scene(scene_name)
        for w,h in sizes:
            page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(70)
            misses=ev("""()=>{
                const root=ink.expedition.root,controls=[...root.querySelectorAll('button:not(.spot)')];
                return controls.filter(b=>{
                    const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
                    return !r.width||r.top<0||r.bottom>innerHeight+1||r.left<0||r.right>innerWidth+1||
                      !b.contains(root.elementFromPoint(x,y));
                }).map(b=>[b.textContent,b.getBoundingClientRect().y])
            }""")
            assert not misses,(w,h,scene_name,misses,errors)
        page.set_viewport_size({'width':1536,'height':900})
    def fight(index):
        for attempt in range(1,5):
            scene('battle');assert ev('ink.expedition.game.index')==index
            step(68)
            if attempt==1:shot('room-'+str(index))
            result=ev("""()=>{
              const e=ink.expedition,g=e.game;
              for(let i=0;i<120*70&&e.fighting;i++)ink.step(1,window.pilot(g),false);
              return [g.status,Math.ceil(g.p.hp),g.stats.parries,g.stats.dashes,Math.round(g.time)];
            }""")
            if result[0]=='won':
                assert result[1]>0,(index,result,errors)
                scene('won');results.append({'attempts':attempt,'fight':result})
                assert stored()['passage']['stage']==index+1
                return
            # A real defeat must neither pay out nor strand a closed-door run.
            scene('lost');assert stored()['passage']['stage']==index
            click('retry')
        raise AssertionError((index,'pilot lost four attempts',result,errors))
    start();key('1');step(3)
    assert ev('ink.g.p.look===0&&ink.g.travel.gear.every(q=>q===-1)&&ink.g.run.stats.armor===0')
    seed=ev('ink.g.land.seed')
    for k in ['h','Space','k','l']:
        key(k);holding=ev('ink.input()')
        assert not holding['guard'] and not holding['evade']
    page.mouse.click(810,440,button='middle')
    assert not ev('ink.input().guard')
    page.mouse.move(872,419);page.mouse.down(button='left');page.mouse.down(button='right')
    holding=ev('ink.input()');assert holding['guard'] and holding['fire'] and not holding['evade']
    page.mouse.up(button='left');page.mouse.up(button='right')
    assert not ev('ink.input().fire')
    key('Shift');assert ev('ink.input().evade')=='dash'
    key('Tab');page.locator('#maple #openMaterials').click();scene('goods')
    key('Escape');assert ev('ink.valley.scene')=='bag';key('Tab')
    key('t');scene('map');check_layout('map')
    assert ev('ink.g.passage.known.size===0&&ink.expedition.q(".marker svg")!==null')
    assert not page.locator('#expedition [data-site]').count()
    local=ev('ink.g.passage.snapshot()')
    zoom=ev('ink.expedition.chart.zoom')
    page.mouse.move(486,384);page.mouse.wheel(0,-135)
    page.wait_for_function('z=>ink.expedition.chart.zoom>z',arg=zoom)
    page.mouse.down();page.mouse.move(712,490,steps=6);page.mouse.up()
    page.wait_for_function('Math.abs(ink.expedition.chart.x)>100')
    key('Space');assert ev('ink.expedition.chart.x===ink.g.p.x')
    ev('ink.expedition.chart.focus(ink.g.passage.gate,.25)')
    assert not page.locator('#expedition .spot, #expedition .marker').count()
    assert ev('ink.g.passage.snapshot()')==local
    key('Space');shot('fresh-map');key('t');key('Escape')
    assert stored(0)['passage']['layout']==2
    page.locator('#gallery .manage').click()
    with page.expect_file_chooser() as chooser:page.locator('#gallery .slot').nth(1).locator('.act').click()
    chooser.value.set_files({'name':'tide-test.json','mimeType':'application/json','buffer':fixture})
    page.locator('#gallery .populated').nth(1).wait_for()
    page.locator('#gallery .manage').click();key('2')
    assert ev('ink.g.run.level===10&&ink.g.passage.open&&ink.g.passage.known.size>=2')
    assert ev('ink.g.land.seed')!=seed
    key('t');key('Home');scene('map')
    assert ev('ink.expedition.chart.zoom<.149')
    assert page.locator('#expedition [data-site]').count()>=2
    shot('overview');key('ArrowRight');scene('map')
    assert ev('ink.expedition.selected.startsWith("bell:")')
    shot('discovered');click('follow');scene('away')
    pin=ev('ink.g.passage.focus')
    assert pin and ev('ink.tracking')
    key('g');assert not ev('ink.tracking')
    key('g');assert ev('ink.g.passage.focus')==pin
    key('f');scene('gate')
    check_layout('gate');shot('gate');click('rules');step(350)
    assert ev('ink.g.passage.tide')==0;key('Escape');step(125)
    assert 1<ev('ink.g.passage.tide')<1.1
    click('goods');check_layout('goods');before=ev('ink.g.passage.tide');step(410)
    assert before==ev('ink.g.passage.tide')
    assert '潮纹铜片' in page.locator('#expedition .card.next').inner_text()
    assert page.locator('#expedition .ledger [data-do=enter]').is_enabled()
    key('t');scene('map')
    assert ev('ink.expedition.chart.x===ink.g.p.x&&ink.expedition.chart.y===ink.g.p.y')
    click('gate');ev('ink.g.passage.advance(299.98-ink.g.passage.tide)');step(4)
    assert btn('enter').is_disabled() and '后开渡' in page.locator('#expedition .hero h3').inner_text()
    key('f');scene('gate');ev('ink.g.passage.advance(899.98-ink.g.passage.tide)');step(4)
    assert btn('enter').is_enabled()
    ev('ink.g.passage.advance(299.98-ink.g.passage.tide)');key('f')
    scene('battle');step(6);assert not ev('ink.g.passage.open')
    key('p');scene('paused');before=ev('ink.g.passage.tide');step(700)
    assert ev('ink.g.passage.tide')==before;key('p')
    fight(0);click('leave');scene('away');key('Escape')
    start();key('2')
    assert ev('ink.g.passage.materials()')==[3,0,0] and ev('ink.tracking')
    assert not ev('ink.g.passage.open');key('f');assert btn('enter').is_disabled()
    ev('ink.g.passage.advance(899.98-ink.g.passage.tide)');step(5)
    click('enter');fight(1);click('nextRoom')
    ev('ink.g.passage.advance(301)');step(8000);scene('lost')
    assert stored()['passage']['stage']==2 and not ev('ink.g.passage.open')
    click('retry');fight(2);click('goods');scene('goods');shot('goods')
    assert ev('ink.g.passage.materials()')==[3,2,1]
    click('ascend');click('dismiss');assert stored()['passage']['stage']==3
    click('ascend');click('confirm');scene('away')
    assert ev('ink.g.run.level===11&&ink.g.run.xp===39&&!!ink.ceremony')
    step(125);key('2');step(175);assert ev('!ink.ceremony')
    key('Escape');start();key('2')
    assert ev('ink.g.run.level===11&&ink.g.passage.done')
    assert ev('ink.g.passage.materials()')==[0,0,0]
    assert stored(0)['passage']['known']==[] and stored(0)['seed']==seed
    key('Escape')
    raw=ev('JSON.stringify(localStorage)')
    page.locator('#gallery .ferry').click();scene('gate');click('enter');step(140);key('Escape')
    click('leave');key('Escape')
    assert ev('JSON.stringify(localStorage)')==raw
    assert not errors,errors
    browser.close()
print(json.dumps({'engine':engine,'desktopSizes':len(sizes),'rooms':results,'level':11,
    'xpCarry':39,'guestStorage':'unchanged','network':0,'errors':errors}))
