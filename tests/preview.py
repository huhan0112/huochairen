"""Exercise the offline outfit preview in a temporary browser context.

Run from the project root with python tests/preview.py chrome (or msedge).
"""
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
url = (root / '设计提案/画中行·丹枫与行囊.html').as_uri()
engine = sys.argv[1] if len(sys.argv) > 1 else 'chrome'
errors = []

with sync_playwright() as w:
    browser = w.chromium.launch(channel=engine, headless=True)
    page = browser.new_page(viewport={'width': 1440, 'height': 900}, offline=True)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(4500)
    press = page.keyboard.press
    find = page.locator

    def enter(fragment=''):
        page.goto(url + fragment)
        page.wait_for_selector('#book.ready')

    def check_set(pieces):
        expect(find('#details .setTitle span')).to_have_text(f'{pieces} / 6 件')
        expect(find('#details .pair.active')).to_have_count(max(0, pieces - 2))
        expect(find('#pockets .cell')).to_have_count(20)

    enter('#look')
    expect(find('#charView')).to_be_visible()
    toggle = find('.poseButtons [data-action="look"]')
    expect(toggle).to_have_text('卸下全套')
    toggle.click()
    expect(toggle).to_have_text('试穿全套')
    press('q')
    check_set(0)
    toggle.click()
    check_set(6)
    expect(find('#blade')).to_have_text('素铁剑')
    press('q')
    press('r')
    # An active pose must animate the sword arm in the middle-right of the portrait.
    page.evaluate('''() => {
        const c = document.querySelector('#hero')
        const ctx = c.getContext('2d')
        window.arm = () => Array.from(ctx.getImageData(c.width*.555, c.height*.39, 48, 96).data)
        window.firstArm = arm()
    }''')
    page.wait_for_function('arm().some((a,i) => Math.abs(a-firstArm[i])>100)')
    press('2')
    press('q')
    check_set(5)
    expect(find('#blade')).to_have_text('落日')
    expect(find('#pockets [data-item="5"]')).to_have_count(1)
    find('[data-action="reset"]').click()
    check_set(3)
    expect(find('#tryState')).to_contain_text('尚未生效')
    find('#compare').click()
    expect(find('#tryState')).to_contain_text('3 / 6')
    find('#compare').click()
    press('e')
    check_set(4)
    find('#pockets [data-item="4"]').click()
    press('e')
    check_set(5)
    press('Tab')
    expect(find('#valley')).to_be_visible()
    for _ in range(4):
        press('f')
    check_set(5)
    expect(find('#tryState')).to_contain_text('试穿中 · 素铁剑')
    expect(find('#details .delta')).to_contain_text('150 → 155')
    press('e')
    check_set(6)
    press('Tab')
    press('f')
    check_set(6)
    # Claiming the same tree twice cannot put a second sword in the bag.
    expect(find('#pockets [data-item="5"]')).to_have_count(0)
    find('#sockets [data-slot="1"]').click()
    press('e')
    check_set(5)
    expect(find('#pockets [data-item="1"] .qty')).to_have_text('×2')
    find('footer [data-action="rules"]').click()
    expect(find('#rules')).to_be_visible()
    press('Escape')
    expect(find('#rules')).to_be_hidden()
    for width, height in [(1280, 720), (1024, 768), (2560, 1080), (600, 880), (390, 844)]:
        page.set_viewport_size({'width': width, 'height': height})
        expect(find('#wear')).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        check_set(5)
    assert page.evaluate('localStorage.length===0 && sessionStorage.length===0')
    browser.close()

assert not errors, errors
print(engine, 'OK: pose, outfit, slots, original sword, one-off gift, 20 cells, mobile, no storage')
