"""Offline playtest for the live outfit and its shared portrait.

python tests/attire.py dist/Inkbound.html msedge [original-build.html]
The optional third path enables a frame-for-frame gameplay comparison.
"""
from pathlib import Path
import hashlib
import json
import sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
game = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else root / 'dist/Inkbound.html'
engine = sys.argv[2] if len(sys.argv) > 2 else 'msedge'
original = Path(sys.argv[3]).resolve() if len(sys.argv) > 3 else None
out = game.parent / 'checks' / 'clothing'
out.mkdir(parents=True, exist_ok=True)
errors, network = [], []

# Keep exact floating point values for every step, not just a final score.
TRACE = """() => {
  const g=ink.g,p=g.p,rows=[],audio=[];
  // AudioBus uses the real device clock to throttle identical samples and
  // varies playback pitch randomly. Record each gameplay cue upstream of
  // that nondeterministic boundary, identically in both browser builds.
  ink.sound.play=(...args)=>audio.push([g.time,...args]);
  let crouches=0,slides=0,stops=0;
  const cuts=new Set();
  for (let i=0;i<2200;i++) {
    const a=i*.014,walk=i>67&&i%420<359;
    const o={mx:walk?Math.cos(a):0,my:walk?Math.sin(a):0,auto:true,
       evade:i%357===85?'roll':i%315===164?'dash':null,
       sword:i%240===0?Math.floor(i/240)%3:null};
    if(i%390>=285){o.auto=false;o.fire=true;o.aim=a+Math.PI}
    ink.step(1,o,false);
    if(g.run.choices)throw Error('unexpected shard screen');
    const f=p.action,q=p.pose;
    if(f?.cut)cuts.add(f.cut.id);
    if(f?.kind==='roll')crouches++;
    if(f?.kind==='dash')slides++;
    if(p.freeze>0)stops++;
    rows.push([g.time,p.clock,p.x,p.y,p.hp,p.immune,p.freeze,p.rollCD,p.dashCD,p.weapon.id,
      f?.kind,f?.cut?.id,f?.t,q.blade.hand,q.blade.guard,q.blade.tip,q.blade.tipWind,
      q.L[2],q.R[2],g.stats.hits,g.stats.strikes,g.stats.killed,g.stats.hurt,
      g.fx.trails.length,g.fx.particles.length,g.fx.shake,g.fx.light,g.fx.ghosts.length,
      g.feedback.criticalHits,g.foes.reduce((v,e)=>v+e.hp,0)]);
    if(!(i%19))ink.draw();
  }
  return {rows:JSON.stringify([rows,audio]),cues:audio.length,cuts:cuts.size,crouches,slides,stops,hits:g.stats.hits};
}"""

with sync_playwright() as w:
    browser = w.chromium.launch(channel=engine, headless=True, args=['--mute-audio'])

    def load(source, gallery=False):
        p = browser.new_page(viewport={'width': 1600, 'height': 900}, offline=True)
        p.set_default_timeout(10000)
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('request', lambda r: network.append(r.url[:120]) if r.url.startswith(('http:', 'https:', 'ws:', 'wss:')) else None)
        p.add_init_script("""let z=12792;Math.random=()=>((z=(1664525*z+1013904223)>>>0)/4294967296);""")
        suffix = '?probe&seed=Jade' + ('&gallery' if gallery else '&quiet')
        p.goto(source.as_uri() + suffix)
        p.wait_for_selector('canvas[data-ready="1"]')
        return p

    def sample(source):
        p = load(source, True)
        data = json.loads((root / 'examples/Inkbound-100.json').read_text('utf8'))
        p.evaluate("d=>localStorage.setItem('inkbound.scroll.hero.0',JSON.stringify(d))", data)
        p.reload()
        p.wait_for_selector('canvas[data-ready="1"]')
        p.keyboard.press('1')
        p.wait_for_function('ink.g && ink.g.run.level===100 && ink.sound.bank.size===28')
        p.evaluate("""()=>{let v=3721;Math.random=()=>((v=(1664525*v+1013904223)>>>0)/4294967296)}""")
        d = p.evaluate(TRACE)
        assert min(d[k] for k in ['crouches', 'slides', 'stops', 'hits']) > 0
        d['trace'] = hashlib.sha256(d.pop('rows').encode()).hexdigest()
        p.close()
        return d

    page = load(game)
    key, evaluate = page.keyboard.press, page.evaluate
    checks = []

    def click(i):
        coords = evaluate("""i=>{
          const {areas,layout:l}=ink.profile,r=areas[i];
          return [(r.x+r.w/2)*innerWidth/l.w,(r.y+r.h/2)*innerHeight/l.h]
        }""", i)
        page.mouse.click(*coords)

    def shot(name):
        page.mouse.move(212, 19)
        evaluate('ink.draw()')
        page.screenshot(path=out/(name+'.jpg'), quality=95)

    def mask():
        return evaluate('ink.g.p.look')

    assert mask() == 31
    evaluate('ink.step(110,{aim:1.22})')
    shot('field')
    key('Tab')
    evaluate('ink.step(130)')
    shot('tab')
    evaluate("""()=>{
       window.state=()=>JSON.stringify([ink.status().time,ink.g.cam,ink.g.p.pose,ink.g.p.hp,
       ink.g.p.weapon.id,ink.g.run.snapshot(),ink.g.run.stats,ink.g.stats,ink.g.foes]);
       window.initial=state()
    }""")
    click(13)
    evaluate('ink.step(180)')
    assert evaluate('ink.profile.actor.pose.lift>.94')
    shot('raised')
    click(12)
    assert mask() == 0
    key('c')
    assert mask() == 31
    for i in range(5):
        click(i)
        assert mask() == 31 ^ (1 << i)
        key('c')
        assert mask() == 0
        key('c')
        assert mask() == 31 ^ (1 << i)
        click(i)
        assert mask() == 31
    # Run through every combination via actual button press/release events.
    prev = 31
    for n in range(32):
        current = n ^ (n >> 1)
        for bit in range(5):
            if (current ^ prev) & (1 << bit):
                click(bit)
        assert mask() == current
        assert evaluate('state()===initial')
        evaluate('ink.step(12)')
        if current in [0, 1, 2, 4, 8, 16, 30]:
            shot('piece'+str(current))
        key('Tab')
        assert evaluate('!ink.profile && ink.g.p.look') == current
        evaluate('ink.draw()')
        key('Tab')
        evaluate('ink.step(54)')
        prev = current
    checks.append('32 masks, both views, paused controls, stats and bone invariance')
    for i in range(5):
        if not mask() & (1 << i):
            click(i)
    assert mask() == 31
    for x,y in [(390,844),(600,880),(1024,768),(1280,720),(2560,1080)]:
        page.set_viewport_size({'width': x, 'height': y})
        page.wait_for_function('ink.profile.layout.w===innerWidth')
        evaluate('ink.step(80)')
        click(12)
        assert mask() == 0
        click(12)
        assert mask() == 31
        if x in (390, 1280):
            shot('viewport'+str(x))
    page.set_viewport_size({'width': 1600, 'height': 900})
    page.wait_for_function('ink.profile.layout.w===innerWidth')
    key('Tab')
    # The character can be hit while a pose is frozen. Only the ink on the
    # figure should brighten, and it must clear even without a new pose.
    assert evaluate("""() => {
      const p=ink.g.p,save=p.wound;
      function read(wound){
        p.wound=wound;ink.draw();
        const cell=[...ink.renderer.costumes.actor.values()].find(a=>a.pose===p.pose);
        const {width,height}=cell.canvas;
        const data=cell.pen.getImageData(0,0,width,height).data;
        let inked=0,total=0;
        for(let i=0;i<data.length;i+=4){
          if(data[i+3]===255){inked++;total+=data[i]+data[i+1]+data[i+2]}
        }
        return [inked,total];
      }
      const before=read(0),lit=read(.16),after=read(.105);
      p.wound=save;ink.draw();
      return before[0]>0&&before[0]===lit[0]&&lit[1]>before[1]*1.1&&
        before[0]===after[0]&&before[1]===after[1];
    }""")
    checks.append('flash lights the clothed silhouette and clears on the same pose')
    evaluate('ink.step(10,{fire:true,aim:.2,mx:-1})')
    key('c')
    assert mask() == 0 and evaluate("ink.g.p.action.kind==='attack'")
    evaluate('ink.step(9,{fire:true,aim:.2,mx:-1})')
    key('c')
    assert mask() == 31
    evaluate('ink.step(80,{})')
    page.keyboard.down('d')
    key('Shift')
    evaluate('ink.step(11)')
    assert evaluate("ink.g.p.action.kind==='dash' && ink.g.fx.ghosts.some(f=>f.look===31)")
    evaluate('ink.step(70)')
    key('Space')
    evaluate('ink.step(21)')
    assert evaluate("ink.g.p.action.kind==='roll'&&ink.g.p.pose.c.crouch>.8")
    page.keyboard.up('d')
    evaluate('ink.step(70)')
    key('v')
    key('Tab')
    evaluate('ink.step(610)')
    assert evaluate('!ink.profile.actor.pose.lift')
    key('r')
    evaluate('ink.step(180)')
    assert evaluate('ink.profile.actor.pose.lift>.9')
    key('Tab')
    evaluate('ink.g.run.earn(210);ink.step(90)')
    key('c')
    key('Tab')
    assert mask() == 31 and evaluate('!!ink.ceremony && !ink.profile')
    checks.append('resize, toggling mid-swing, sprint ghosts, roll, reduced mode, level-up priority')
    page.close()
    trace = sample(game)
    if original:
        previous = sample(original)
        assert trace == previous, (trace, previous)
        checks.append('2,200 gameplay ticks match the pre-outfit binary')
    browser.close()
assert not errors and not network, (errors, network)
report = dict(browser=engine, checks=checks, trace=trace, errors=errors, network=network)
(out/(engine+'.json')).write_text(json.dumps(report,indent=2),encoding='utf8')
print(json.dumps(report))
