"""Check the shipping game without a probe, an injected clock or an input driver.
Usage: python tests/wardrobe-live.py msedge [dist/Inkbound.html]
"""
import json
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
channel = sys.argv[1] if len(sys.argv) > 1 else 'chrome'
game = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else root/'dist/Inkbound.html'
failures = []
looks = ['青竹','丹枫','暮燕','云鹤','月兔','苍狼','灵鹿','醒狮','纸鸢','潮轮','悬丝','天仪']
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=channel, headless=True, args=['--mute-audio'])
    for reduced in [False, True]:
        p = browser.new_page(offline=True, viewport={'width':1440,'height':860},
                             reduced_motion='reduce' if reduced else 'no-preference')
        p.on('pageerror', lambda e: failures.append(str(e)[:180]))
        p.on('request', lambda r: failures.append(r.url[:70]) if r.url.startswith(('http:', 'https:', 'ws:', 'wss:')) else None)
        p.set_default_timeout(12000)
        p.goto(game.as_uri())
        p.wait_for_selector('#scroll[data-ready="1"]')
        assert p.evaluate('!window.ink && !window.sealTest && !localStorage.length')
        key = p.keyboard.press

        # Give the guest a real save to leave alone, without importing a fixture.
        p.locator('.entry').first.click()
        key('Escape')
        p.locator('#gallery').wait_for()
        saved = p.evaluate('JSON.stringify(localStorage)')
        assert 'inkbound.scroll.hero.0' in saved
        p.locator('.showcase').click()
        p.locator('#page[data-ready="1"][data-scene="bag"]').wait_for()
        figure = p.locator('#figure')
        expect(p.locator('#lookName')).to_contain_text('醒狮')
        expect(p.locator('#bagTotal')).to_contain_text('76 格')
        p.wait_for_timeout(350)
        first = figure.evaluate('el=>el.toDataURL()')
        p.wait_for_timeout(650)
        assert (first == figure.evaluate('el=>el.toDataURL()')) == reduced

        seen = set()
        for j in range(12):
            row = (7 + j) % 12
            expect(p.locator('#lookName')).to_contain_text(looks[row])
            # Look at actual rendered source pixels, including the mask and weapon.
            for i in range(6):
                q = p.locator(f'#slot-{i} ink-gear')
                expect(q).to_have_attribute('data-row',str(row))
                expect(q).to_have_attribute('data-part',str(i))
            tiles = p.locator('#sockets ink-gear canvas')
            expect(tiles).to_have_count(6)
            p.wait_for_timeout(70)
            stamps = tiles.evaluate_all('''els=>els.map(el=>{
                const data=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
                let count=0;
                for(let j=3;j<data.length;j+=4)if(data[j]>128)count++;
                return [count,el.toDataURL()];
            })''')
            for area, stamp in stamps:
                assert area>240, (row,area)
                seen.add(stamp)
            key('d')
        assert len(seen)==72
        key('a')
        expect(p.locator('#lookName')).to_contain_text('灵鹿')
        key('d')
        key('Tab')
        p.locator('#maple').wait_for(state='hidden')
        key('f')
        p.locator('#page[data-scene="home"]').wait_for()
        expect(p.locator('[data-tier="2"]')).to_be_enabled()
        key('3')
        key('f')
        p.locator('#page[data-scene="intro"]').wait_for()
        key('Space')
        p.locator('#page[data-scene="fight"]').wait_for()
        expect(p.locator('#guide')).to_contain_text('吞日剑')
        key('2')
        key('h')
        p.wait_for_timeout(280)
        key('p')
        p.locator('#page[data-scene="paused"]').wait_for()
        p.locator('#result [data-home]').click()
        p.locator('#page[data-scene="home"]').wait_for()
        p.locator('#gate [data-leave]').click()
        p.locator('#maple').wait_for(state='hidden')
        key('b')
        expect(p.locator('#lookName')).to_contain_text('醒狮')
        expect(p.locator('#modelTag')).to_contain_text('吞日剑')
        key('Escape')
        key('Escape')
        p.locator('#gallery').wait_for()
        assert p.evaluate('JSON.stringify(localStorage)')==saved
        key('1')
        key('b')
        p.locator('#room').wait_for()
        expect(p.locator('[data-look]')).to_have_count(0)
        expect(p.locator('#bagTotal')).to_contain_text('3 格')
        p.close()
    browser.close()
assert not failures,failures
print(json.dumps(dict(channel=channel,looks=len(looks),unique_icons=len(seen),
                      reduced_and_live=True,guest_isolated=True,errors=failures)))
