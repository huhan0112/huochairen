"""Test the desktop collection from an old scroll and in the isolated try-on room.
Usage: python tests/atelier-desktop.py msedge [path/to/Inkbound.html]
"""
from pathlib import Path
import sys, json, subprocess
from playwright.sync_api import sync_playwright, expect

repo=Path(__file__).resolve().parents[1]
browser_name=sys.argv[1] if len(sys.argv)>1 else 'msedge'
game=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else repo/'dist/Inkbound.html'
fixture=json.loads(subprocess.check_output(['node',str(repo/'tests/maple-fixture.mjs')],cwd=repo))
# Version five import with an actual lion outfit and one missing armillary crown.
stacks=[['mask-%d-3'%i,1] for i in range(6)]
stacks.extend([['mohist-%d-3'%i,1] for i in range(1,6)])
stacks.extend([['gear-0-0',3],['gear-1-1',4],['gear-2-2',3],['gear-5-3',2]])
fixture.update(schema=5,hp=79,kit={
    'stacks':stacks,'worn':['mask-%d-3'%i for i in range(6)],'materials':[['maple-herb',2]],
    'runs':[0,0,0],'dry':0,'forced':0,'rarePity':0,'repeat':0,'fieldTime':123,
    'fieldDrops':sum(n for _,n in stacks),'fitted':True,'rest':[]})
sizes=[(1024,600),(1152,720),(1280,720),(1366,768),(1440,900),(1920,1080),(2560,1080)]
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=browser_name,headless=True,args=['--mute-audio'])
    p=browser.new_page(offline=True,viewport={'width':1440,'height':860})
    p.on('pageerror',lambda e:errors.append(str(e)[:140]))
    p.on('console',lambda m:errors.append(m.text[:140]) if m.type=='error' else None)
    p.on('requestfailed',lambda r:errors.append(str(r.failure)[:110]))
    p.on('request',lambda r:errors.append(r.url[:110]) if r.url.startswith(('http:','https:','ws:','wss:')) else None)
    p.set_default_timeout(9000)
    key=p.keyboard.press
    ev=p.evaluate
    def click(s):p.locator(s).first.click()
    def read():
        data=ev('(k)=>JSON.parse(localStorage.getItem(k))',slot_key)
        assert data and data['schema']==8 and data['scroll']['mode']=='normal'
        return data
    def resume():
        key('1')
        p.wait_for_function('()=>!!ink.g')
    def start():
        p.goto(game.as_uri()+'?gallery&probe',timeout=90000)
        p.locator('#scroll[data-ready="1"]').wait_for(state='attached',timeout=90000)
    start()
    slot_key=('inkbound.preview.scroll.' if p.locator('meta[name="inkbound-preview"]').count() else 'inkbound.scroll.')+'v8.hero.0'
    assert ev('localStorage.length')==0
    click('.manage')
    with p.expect_file_chooser() as fc:click('.act')
    fc.value.set_files({'name':'atelier-v5.json','mimeType':'application/json','buffer':json.dumps(fixture).encode()})
    p.locator('.populated').wait_for();click('.manage');resume();key('Tab')
    p.locator('#page[data-ready="1"][data-scene="bag"]').wait_for()
    before=ev('JSON.stringify([ink.g.run.stats,ink.g.p.hp,ink.g.p.school,ink.g.travel.gear,ink.g.travel.series])')
    assert read()['passage']['layout']==1 and read()['scroll']['layout']==1
    key('c')
    expect(p.locator('#collectionBook')).to_be_visible()
    assert p.locator('[data-design]').count()==24
    assert not p.locator('[data-sample]').count()
    click('[data-series="2"]');click('[data-design="mohist-0-3"]')
    expect(p.locator('[data-buy]')).to_be_disabled()
    expect(p.locator('[data-paint-row]')).to_be_disabled()
    for w,h in sizes:
        p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(120)
        report=p.locator('#room').evaluate("""el=>{
          const doc=el.getRootNode(),paper=el.closest('.paper');
          const selectors=['#atelierTab','#perform','[data-series="2"]','[data-design="mohist-0-3"]','[data-wish]','[data-salvage]','[data-buy]','[data-paint-row]'];
          const misses=selectors.filter(s=>{
            const b=doc.querySelector(s),r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
            return !r.width||!r.height||r.top<0||r.bottom>innerHeight+1||r.left<0||r.right>innerWidth+1||!b.contains(doc.elementFromPoint(x,y));
          });
          const overflow=[paper,doc.getElementById('collectionBook'),doc.getElementById('inkDesk')].map(n=>[n.scrollWidth-n.clientWidth,n.scrollHeight-n.clientHeight]);
          return {misses,overflow}
        }""")
        assert not report['misses'] and max(v[0] for v in report['overflow'])<=2,(w,h,report)
    p.set_viewport_size({'width':1440,'height':860});p.wait_for_timeout(120)
    click('[data-wish]');assert read()['kit']['workshop']['wish']==2
    assert read()['passage']['layout']==1 and read()['scroll']['layout']==1
    pending=read()
    key('x');expect(p.locator('#trade')).to_be_visible()
    key('Enter');assert read()==pending
    key('x');key('Escape');assert read()==pending
    click('[data-salvage]');key('Tab');key('Enter')
    assert ev('ink.g.travel.book.crystals')==40
    assert read()['kit']['workshop']['salvaged']==[2,3,2,1]
    assert all(v==1 for _,v in read()['kit']['stacks'])
    expect(p.locator('[data-salvage]')).to_be_disabled()
    click('[data-buy]');click('[data-no]');assert ev('ink.g.travel.book.crystals')==40
    click('[data-buy]');click('[data-yes]')
    assert ev('ink.g.travel.book.crystals')==0
    expect(p.locator('[data-paint-row]')).to_be_enabled()
    click('[data-paint-row]');assert read()['kit']['glamour']==['mohist-%d-3'%i for i in range(6)]
    assert before==ev('JSON.stringify([ink.g.run.stats,ink.g.p.hp,ink.g.p.school,ink.g.travel.gear,ink.g.travel.series])')
    assert ev('ink.g.p.parts')==[12]*6
    assert read()['kit']['fieldDrops']==fixture['kit']['fieldDrops']
    assert read()['kit']['materials']==fixture['kit']['materials']
    assert read()['kit']['workshop']['redeemed']==['mohist-0-3']
    key('Tab');key('Tab');key('f')
    expect(p.locator('#page[data-scene="home"]')).to_be_visible()
    key('3');key('f');key('Space')
    assert ev('ink.valley.game.p.parts')==[12]*6 and ev('ink.valley.game.p.school')==1
    key('2');ev('ink.valley.step(4)')
    assert ev('ink.valley.game.p.weapon.twoHanded && ink.valley.game.p.glamourBlade')
    key('p');click('#result [data-home]');key('Escape');key('Escape')
    p.locator('#gallery').wait_for();saved=read()
    p.reload(timeout=90000);p.locator('#scroll[data-ready="1"]').wait_for(state='attached',timeout=90000);resume()
    assert before==ev('JSON.stringify([ink.g.run.stats,ink.g.p.hp,ink.g.p.school,ink.g.travel.gear,ink.g.travel.series])')
    assert ev('ink.g.p.parts')==[12]*6 and ev('ink.g.travel.book.wish')==2
    assert ev('ink.g.travel.book.crystals')==0 and read()['kit']==saved['kit']
    key('Tab');key('c');click('[data-unpaint]');assert 'glamour' not in read()['kit']
    assert ev('ink.g.p.parts')==[8]*6
    key('Escape');key('Tab');key('Escape');p.locator('#gallery').wait_for()
    saved=ev('JSON.stringify(localStorage)')
    click('.showcase');p.locator('#lookName').wait_for();click('#atelierTab');click('[data-sample]')
    click('[data-salvage]');click('[data-yes]');click('[data-buy]');click('[data-yes]');click('[data-paint-row]')
    expect(p.locator('#perform')).to_contain_text('摘星');key('Space')
    assert ev('ink.g.p.parts')==[8]*6
    key('Tab');key('Tab');key('Escape')
    p.locator('#gallery').wait_for()
    assert ev('JSON.stringify(localStorage)')==saved
    assert not errors,errors
    print(json.dumps({'browser':browser_name,'version':browser.version,'layouts':len(sizes),'schema':'5 to 8','crystalBalance':[0,40,0],
        'loadout':'unchanged','trial':'armillary over lion','isolated':True,'errors':errors}))
    browser.close()
