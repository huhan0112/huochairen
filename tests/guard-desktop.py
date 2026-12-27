"""Headless, offline desktop regression for the ten guard rooms.

python tests/guard-desktop.py chrome dist/preview-integration/Inkbound.html dist/checks/guards/chrome
Use msedge as the first argument to run the Edge channel. The temporary gallery
tour never opens a real save. All combat goes through the game's input method.
"""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ZONES = dict(field="wolf", hills="ape", forest="chief", bowl="scorpion", bamboo="bamboo")

# Observe the actual draw calls. A non-null move or the presence of an atlas
# entry alone would also pass if the layer were missing from the renderer.
OBSERVE = """
(rects => {
  let seed = 90371;
  Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const plates = new WeakMap(), proto = CanvasRenderingContext2D.prototype, draw = proto.drawImage;
  const log = window.guardArt = {loaded:[], drawn:[]};
  proto.drawImage = function(image, ...args) {
    const result = draw.call(this, image, ...args);
    if (args.length === 8 && image.naturalWidth === 2172 && image.naturalHeight === 724) {
      const id = rects[args.slice(0,4).join(',')];
      if (id) { plates.set(this.canvas, id); log.loaded.push(id); }
    }
    const id = plates.get(image);
    if (id && this.globalAlpha > .001) {
      const [x,y,w,h] = args.slice(-4), t = this.getTransform();
      const cx = x+w/2, cy = y+h/2, px = t.a*cx+t.c*cy+t.e, py = t.b*cx+t.d*cy+t.f;
      if (px >= 0 && py >= 0 && px <= this.canvas.width && py <= this.canvas.height)
        log.drawn.push({id, alpha:this.globalAlpha, x:Math.round(px), y:Math.round(py)});
    }
    return result;
  };
})(%s);
"""

DRIVER = """
() => {
  %s
  const room = () => ink.expedition.game;
  const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  window.guardTest = {
    state() {
      const g=room(), b=g.waves.boss, p=g.p;
      return {time:g.time, status:g.status, actor:b.actor, rank:b.rank, name:g.rule.name,
        width:g.arena.width, height:g.arena.height, remaining:g.waves.remaining,
        x:p.x, y:p.y, hp:p.hp, hits:g.stats.hits, injuries:g.stats.hurt, kills:g.stats.killed,
        distance:dist(p,b), enemies:g.foes.map(e=>e.id), alert:g.waves.alert,
        pursuing:g.foes.every(e=>!e.withdraw&&!e.dummy), camera:[g.cam.x,g.cam.y]};
    },
    walk(n, approach) {
      const g=room();
      for (let i=0;i<n && ink.expedition.fighting;i++) {
        if (approach && dist(g.p,g.waves.boss)<=175) break;
        ink.step(1,null,false);
      }
      ink.draw();return this.state();
    },
    pilot(n, stop) {
      const g=room(), b=g.waves.boss;
      for (let i=0;i<n && ink.expedition.fighting;i++) {
        if (stop==='hit' && g.stats.hits) break;
        if (stop==='wind' && b.state==='wind' && b.timer>=.19 && b.timer<=b.move.wind*.59) break;
        ink.step(1,tideInput(g),false);
      }
      if (ink.expedition.fighting) ink.draw();
      return this.state();
    },
    stage(which) {
      const g=room(), b=g.waves.boss, m=b.move;
      if (which==='wind') {
        if (!m || b.state!=='wind') throw Error('no committed windup');
        this.move=m;
        this.lock=[m.x,m.y,m.a,m.length];
        this.before=g.stats.hurt;
      } else {
        for(let i=0;i<240 && ink.expedition.fighting;i++) {
          if (which==='hit' && b.state==='rush' && b.timer<=this.move.active*.56) break;
          if (which==='fade' && b.state==='recover' && b.timer<=this.move.rest*.79) break;
          ink.step(1,{},false);
        }
      }
      const telegraph=this.move;
      guardArt.drawn.length=0;ink.draw();
      return {phase:b.state, time:g.time, kind:telegraph.kind, hp:g.p.hp, timer:b.timer,
        lock:[telegraph.x,telegraph.y,telegraph.a,telegraph.length], contact:b.contact,
        injuries:g.stats.hurt-this.before, landing:b.landing, drawn:guardArt.drawn.slice()};
    }
  };
}
"""


def require(condition, *details):
    if not condition:
        raise AssertionError(details)


def run(page, report, game, out):
    ev, press = page.evaluate, page.keyboard.press
    pilot = (ROOT/'tests/tide-input.mjs').read_text('utf-8').replace('export function', 'function')
    frames = json.loads((ROOT/'art/jianghu/effect/effect.json').read_text('utf-8'))['frames']
    rects = {','.join(map(str, f['rect'])): f['id'] for f in frames}
    page.add_init_script(OBSERVE % json.dumps(rects))
    page.goto(game.as_uri()+'?probe&gallery', wait_until='domcontentloaded', timeout=120000)
    page.locator('#scroll[data-ready="1"]').wait_for(state='attached', timeout=120000)
    page.locator('#gallery .jianghu').click()
    page.wait_for_function('window.ink?.g?.jianghu?.demo && ink.journey')
    ev(DRIVER % pilot)
    loaded = ev('guardArt.loaded')
    require(set(loaded) == set(rects.values()), 'missing effect sheets', loaded)
    report['effects_loaded'] = sorted(set(loaded))

    def shot(name):
        page.mouse.move(5, 5)
        page.screenshot(path=out/(name+'.png'), animations='disabled')
        report['screenshots'].append(name+'.png')

    def walk(key, ticks, approach=False):
        page.keyboard.down(key)
        try:
            return ev('a=>guardTest.walk(...a)', [ticks, approach])
        finally:
            page.keyboard.up(key)

    def action():
        return ev('ink.journey.current?.model?.actions?.[0]?.id')

    def pause(key):
        before = ev('ink.expedition.game.time')
        press(key)
        require(ev('ink.expedition.scene') == 'paused', 'pause', key)
        ev('ink.step(150,{},false)')
        require(ev('ink.expedition.game.time') == before, 'clock advanced during pause')
        press('Enter')
        require(ev('ink.expedition.fighting'), 'resume', key)

    for zone, actor in ZONES.items():
        for variant in ('a', 'b'):
            site = 'guard_'+zone+'_'+variant
            entry = {'id': site}
            report['rooms'].append(entry)
            require(ev('id=>ink.journey.visit(id)', site), site, 'visit')
            require(ev('ink.g.jianghu.focus?.site?.id') == site, site, 'wrong field focus')
            press('f')
            require(action() == 'enter', site, action())
            press('1')
            if ev("ink.expedition.scene==='intro'"):
                require(zone == 'bamboo' and not ev('!!ink.expedition.game'), site, 'early combat')
                press('Space')
            page.wait_for_function('ink.expedition.fighting && ink.expedition.game?.arena')
            initial = entry['start'] = ev('guardTest.state()')
            require(initial['actor'] == actor and not initial['alert'], site, initial)
            require((initial['width'], initial['height']) ==
                    ((1280, 920) if variant == 'a' else (1600, 1100)), site, initial)
            pause('p' if variant == 'a' else 'Escape')
            close = entry['engage'] = walk('w', 200, True)
            retreat = entry['retreat'] = walk('s', 140)
            side = entry['sidestep'] = walk('d', 96)
            require(close['distance'] <= 175 and close['alert'], site, close)
            require(retreat['distance'] > close['distance']+45, site, close, retreat)
            require(side['x'] > retreat['x']+148 and side['pursuing'], site, side)
            hit = entry['counter'] = ev("guardTest.pilot(480,'hit')")
            require(hit['hits'] and hit['alert'] and hit['enemies'] == initial['enemies'], site, hit)

            # Let the next attack run unopposed to inspect all three rendered
            # layers. A parry can legitimately skip the contact or fade frame.
            ev("guardTest.pilot(960,'wind')")
            phases = entry['effects'] = {}
            for phase, expected in [('wind', 'wind'), ('hit', 'rush'), ('fade', 'recover')]:
                state = phases[phase] = ev('name=>guardTest.stage(name)', phase)
                fx = ('bandit' if actor == 'chief' else actor)+'-'+phase
                require(state['phase'] == expected, site, phase, state)
                if actor == 'bamboo' and initial['rank'] >= 2:
                    require(not any(call['id'].startswith('bamboo-') for call in state['drawn']),
                            site, 'legacy thrust overlay on the animated rig', state)
                    require(ev("!!guardTest.move.bamboo"), site, 'missing bamboo move')
                else:
                    require(any(call['id'] == fx for call in state['drawn']), site, 'missing paint', fx, state)
                require(state['lock'] == phases['wind']['lock'], site, 'retargeted')
                require(state['injuries'] <= 1, site, 'multiple hits', state)
                if variant == 'a' or phase == 'wind':
                    shot(site+'-'+phase)
            require(phases['fade'].get('landing'), site, 'no landing')

            end = entry['result'] = ev("guardTest.pilot(120*75,'complete')")
            # Retrying uses the regular defeat dialog without editing health,
            # gear, coordinates, the encounter roster, or the player's save.
            if end['status'] == 'lost':
                press('f')
                page.wait_for_function('ink.expedition.fighting')
                end = entry['retry'] = ev("guardTest.pilot(120*75,'complete')")
            require(end['status'] == 'won' and end['remaining'] == 0, site, end)
            require(ev('ink.expedition.scene') == 'won', site, 'victory overlay')
            if site == 'guard_field_a':
                shot(site+'-won')
            press('f')
            require(not ev('ink.expedition.active'), site, 'did not return to the field')
            require(ev('id=>ink.g.jianghu.clears.has(id)&&!ink.g.jianghu.notes.has(id)', site),
                    site, 'guard or treasure settled in the wrong order')
            press('f')
            require(action() == 'open', site, 'expected chest', action())
            press('1')
            entry['receipt'] = ev('id=>ink.g.jianghu.notes.get(id)?.code', site)
            require(entry['receipt'] and entry['receipt'].startswith(('loot', 'bonus')), site, entry)
            if site == 'guard_field_a':
                shot(site+'-reward')
            press('Escape')
            require(not ev('ink.journey.active'), site, 'reward dialog stayed open')
            require(not report['errors'], site, report['errors'])
            print(site, end['status'], entry['receipt'], flush=True)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('channel', choices=['chrome', 'msedge'])
    cli.add_argument('html', type=Path)
    cli.add_argument('output', type=Path)
    args = cli.parse_args()
    game, out = args.html.resolve(strict=True), args.output.resolve()
    out.mkdir(parents=True, exist_ok=True)
    report = {'channel':args.channel, 'file':game.name, 'errors':[], 'rooms':[],
              'screenshots':[], 'passed':False}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel, headless=True, args=['--mute-audio'])
        report['version'] = browser.version
        page = browser.new_page(viewport={'width':1536, 'height':900}, offline=True)
        page.set_default_timeout(18000)
        page.on('pageerror', lambda e:report['errors'].append(str(e)[:500]))
        page.on('console', lambda m:report['errors'].append(m.text[:500]) if m.type=='error' else None)
        page.on('request', lambda r:report['errors'].append(r.url[:200])
                if r.url.startswith(('http:', 'https:', 'ws:', 'wss:')) else None)
        try:
            run(page, report, game, out)
            require(len(report['rooms']) == 10 and not report['errors'], report['errors'])
            report['passed'] = True
        except Exception as error:
            report['failure'] = str(error)[:1500]
            if not page.is_closed():
                page.screenshot(path=out/'failure.png', timeout=5000)
            raise
        finally:
            (out/'results.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), 'utf-8')
            browser.close()
    print(args.channel, '10 rooms passed, screenshots:', len(report['screenshots']))


if __name__ == '__main__':
    main()
