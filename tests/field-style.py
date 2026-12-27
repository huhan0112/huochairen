"""Import the marked six-piece fixture through the menu. No personal profiles."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys
root=Path(__file__).resolve().parents[1]
engine=sys.argv[1] if len(sys.argv)>1 else 'chrome'
game=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else root/'dist/Inkbound.html'
gear=Path(sys.argv[3]).resolve() if len(sys.argv)>3 else root/'examples/Inkbound-60-maple.json'
errors=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=engine,headless=True,args=['--mute-audio'])
    p=b.new_page(viewport={'width':1280,'height':720},offline=True)
    p.on('pageerror',lambda e:errors.append(str(e)[:150]))
    p.on('request',lambda r:errors.append(r.url[:64]) if r.url.startswith(('http:','https:','ws:','wss:')) else None)
    p.goto(game.as_uri()+'?gallery&probe',timeout=90000)
    p.wait_for_selector('#scroll[data-ready="1"]',state='attached',timeout=90000)
    ev=p.evaluate;key=p.keyboard.press
    assert ev('localStorage.length')==0
    prefix=('inkbound.preview.scroll.' if p.locator('meta[name="inkbound-preview"]').count() else 'inkbound.scroll.')+'v8.hero.'
    def read(i):
        raw=ev('(key)=>localStorage.getItem(key)',prefix+str(i))
        assert raw and json.loads(raw)['schema']==8
        return raw
    def resume(i):
        key(str(i+1))
        p.wait_for_function('()=>!!ink.g')
        assert ev('ink.g.scroll.id')==json.loads(read(i))['scroll']['id']
    def click(q):p.locator(q).first.click()
    click('.manage')
    with p.expect_file_chooser() as pick:click('.act')
    pick.value.set_files(gear)
    p.locator('.populated').wait_for();click('.manage');resume(0)
    snap='[ink.g.run.level,ink.g.p.parts,ink.g.p.weapon.id,ink.g.run.stats.power,ink.g.travel.gear,ink.g.travel.book.total]'
    before=ev(snap)
    assert before==[60,[2]*6,'plain',272,[1]*6,6],before
    key('2');ev('ink.step(3)')
    assert ev('ink.g.run.stats.power')==before[3]-7
    assert '−7' in ev('ink.g.swapNotice.text')
    key('4');ev('ink.step(3)');assert ev(snap)==before
    key('c');key('r')
    assert ev('ink.g.p.look')==31 and ev(snap)==before
    piles=ev('JSON.stringify(ink.g.travel.book.piles)')
    key('Tab');p.locator('#room').wait_for()
    assert ev("ink.valley.scene==='bag'")
    assert p.locator('.bagGrid > button,.bagGrid > .vacancy').count()==20
    assert p.locator('.bagGrid [data-entry]').count()==10
    assert p.locator('#room [data-skin],#room [data-lift],#room [data-keep-skin]').count()==0
    assert '试剑' not in p.locator('#room').inner_text()
    assert '选用外观' not in p.locator('#room').inner_text()
    for i in range(6):
        click(f'#room [data-slot="{i}"]')
        assert p.locator(f'#room [data-slot="{i}"]').get_attribute('aria-pressed')=='true'
        choices=p.locator('.bagGrid [data-entry]').evaluate_all('a=>a.map(x=>x.dataset.entry)')
        assert f'gear-{i}-1' in choices
        assert all(x.startswith(f'gear-{i}-') or i==5 and x.startswith('weapon-') for x in choices)
    # The archive contains both a rare coat and a white first-clear gift.
    # Selection alone changes neither the body nor the authoritative stats.
    click('[data-filter=all]');click('[data-entry=gear-1-0]')
    assert ev(snap)==before
    click('[data-apply]')
    assert ev('ink.g.p.parts')==[2,1,2,2,2,2]
    assert ev('ink.g.travel.gear')==[1,0,1,1,1,1]
    assert ev('ink.g.p.maxHP')==306
    click('[data-best]');assert ev(snap)==before
    assert ev('ink.g.p.hp===306&&ink.g.p.maxHP===310')  # no heal via clothing
    click('[data-filter=weapon]')
    assert p.locator('.bagGrid [data-entry]').count()==4
    for weapon in ['sun','moon','stream']:
        click('[data-entry=weapon-'+weapon+']');click('[data-apply]')
        assert ev('ink.g.p.weapon.id')==weapon
        assert ev('ink.g.run.stats.power')==before[3]-7
    click('[data-filter=all]');click('[data-entry=gear-5-1]');click('[data-apply]')
    assert ev(snap)==before
    click('[data-filter=item]')
    assert p.locator('.bagGrid [data-entry]').count()==0
    assert p.locator('.bagGrid > button,.bagGrid > .vacancy').count()==20
    click('[data-filter=gear]')
    assert p.locator('.bagGrid [data-entry]').count()==6
    click('[data-clear]');assert ev('ink.g.travel.gear.every(q=>q===-1)')
    click('[data-best]');assert ev(snap)==before
    assert ev('JSON.stringify(ink.g.travel.book.piles)')==piles
    key('Tab');assert ev("ink.valley.scene==='away'")
    key('f');p.wait_for_selector('#page[data-ready="1"]')
    assert ev('ink.valley.state.d')==2
    key('f');key('Space')
    assert ev('ink.valley.scene')=='fight'
    key('2');ev('ink.valley.step(3)')
    assert ev('ink.valley.game.run.stats.power')==before[3]-7
    assert ev(snap)==before
    key('4');ev('ink.valley.step(3)')
    assert ev('ink.valley.game.run.stats.power')==before[3]
    key('3');ev('ink.valley.step(3)');key('p');click('#result [data-home]');key('Escape')
    assert ev(snap)==before
    key('Escape');p.locator('#gallery').wait_for()
    p.reload(timeout=90000);p.locator('.populated').first.wait_for(timeout=90000);resume(0)
    assert ev(snap)==before
    assert ev('ink.g.travel.lastTier')==2
    # A separate, disposable import fills every valid slot/rank pile and
    # makes one large stack. Never alter the supplied archive or its slot.
    key('Escape');p.locator('#gallery').wait_for()
    original=read(0)
    packed=json.loads(gear.read_text('utf-8-sig'))
    kit=packed['kit']
    kit['piles']=[[1,1,1,1] for _ in range(6)]
    kit['piles'][5][0]=400
    kit['fieldDrops']=sum(map(sum,kit['piles']))-sum(kit['runs'])-1
    click('.manage')
    with p.expect_file_chooser() as pick:click('.slot:not(.populated) .act')
    pick.value.set_files({'name':'packed.json','mimeType':'application/json','buffer':json.dumps(packed).encode()})
    p.locator('.slot.populated').nth(1).wait_for();click('.manage');resume(1);key('Tab')
    def entries():
        assert p.locator('.bagGrid > button,.bagGrid > .vacancy').count()==20
        return p.locator('.bagGrid [data-entry]').evaluate_all('xs=>xs.map(x=>x.dataset.entry)')
    # Initial focus follows the equipped sword, which can be on page 2.
    if p.locator('[data-page="-1"]').is_enabled():click('[data-page="-1"]')
    front=entries()
    assert len(front)==20
    click('[data-page="1"]');back=entries()
    assert len(back)==7 and len(set(front+back))==27
    assert set(back)=={f'gear-5-{q}' for q in range(4)}|{'weapon-sun','weapon-stream','weapon-moon'}
    click('[data-entry=weapon-moon]');click('[data-apply]')
    assert ev('ink.g.p.weapon.id')=='moon'
    assert ev('ink.g.travel.book.piles')==kit['piles']
    if entries()==back:click('[data-page="-1"]')
    assert entries()==front
    click('[data-sort]')
    assert entries()[:6]==[f'gear-{i}-3' for i in range(6)]
    click('[data-sort]')
    if p.locator('[data-page="-1"]').is_enabled():click('[data-page="-1"]')
    assert entries()[0]=='gear-5-0'
    assert '400' in p.locator('.bagGrid [data-entry=gear-5-0]').inner_text()
    click('[data-page="1"]');click('[data-filter=weapon]')
    assert set(entries())==set(back)
    key('Escape');key('Escape');p.locator('#gallery').wait_for()
    assert read(0)==original
    p.reload(timeout=90000);p.locator('.slot.populated').nth(1).wait_for(timeout=90000);resume(1)
    assert ev('ink.g.p.weapon.id')=='moon'
    assert ev('ink.g.travel.book.piles')==kit['piles']
    assert not errors,errors
    print(json.dumps({'engine':engine,'version':b.version,'stats':before,'checks':'import, slots, filters, gear ranks, mixed outfit, all weapons, no duplicate/heal, field and trial -7/+7, abandon, reload, 20+7 stacks, order, slot isolation','errors':errors}))
    b.close()
