"""Use isolated offline browser profiles. Simulate context loss without terminating
the user's graphics process. Check the visible, paused and upgrade flows.
"""
from pathlib import Path
import sys,json
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
game=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'dist/Inkbound.html'
engine=sys.argv[2] if len(sys.argv)>2 else 'chrome'
out=game.parent/'checks';out.mkdir(exist_ok=True,parents=True)
report=[];errors=[]
with sync_playwright() as w:
    b=w.chromium.launch(channel=engine,headless=True,args=['--mute-audio'])
    p=b.new_page(viewport=dict(width=1440,height=810),offline=True)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script("""let z=4211;Math.random=()=>((z=(1664525*z+1013904223)>>>0)/4294967296);""")
    p.goto(game.as_uri()+'?probe&gallery&seed=Jade')
    p.wait_for_selector('canvas[data-ready="1"]')
    key=p.keyboard.press
    evaluate=p.evaluate
    def shot(name):
        evaluate("()=>document.querySelector('#notice').hidden=true")
        p.screenshot(path=out/(name+'.jpg'),quality=91)
    def restore(scene):
        evaluate("""()=>{
          const node=document.querySelector('#scroll');
          window.viewBefore=ink.renderer;
          window.signature=()=>JSON.stringify([{...ink.status(),ground:undefined},ink.renderer?.goalZoom,ink.g?.run.snapshot(),
             ink.g?.waves.snapshot(),ink.ceremony?.choice,ink.ceremony?.time,ink.valley?.scene,
             ink.g?.p.pose.blade.tip,ink.g?.fx.trails,ink.g?.stats,ink.g?.foes]);
          window.oldState=signature();
          node.dispatchEvent(new Event('contextlost'));
          if(ink.g){
            const c=node.getContext('2d');c.resetTransform();c.clearRect(0,0,node.width,node.height);
            const mask=ink.renderer.art.mask0.base;
            mask.getContext('2d').clearRect(0,0,mask.width,mask.height);
          }
          ink.step(120,{mx:1,auto:true,evade:'roll'});
        }""")
        key('Tab');key('e');key('Space');key('3')
        assert evaluate('oldState===signature()'),scene
        evaluate("document.querySelector('#scroll').dispatchEvent(new Event('contextrestored'))")
        p.wait_for_function("document.querySelector('#notice').innerText.includes('画面已恢复')",timeout=10000)
        assert evaluate('oldState===signature()'),scene
        assert evaluate("""()=>{
          if(!ink.renderer)return true;
          const mask=ink.renderer.art.mask0.base;
          const alpha=mask.getContext('2d').getImageData(0,0,mask.width,mask.height).data;
          return ink.renderer!==viewBefore&&alpha.some((v,i)=>i%4===3&&v>220);
        }"""),scene
        report.append(scene)
    restore('gallery');key('1')
    assert abs(evaluate('ink.renderer.zoom')-.73/1.1)<1e-8
    evaluate('ink.step(160,{},true)')
    shot('opening')
    p.mouse.move(1033,420);p.mouse.wheel(0,580);p.wait_for_timeout(80)
    assert abs(evaluate('ink.renderer.goalZoom')-.73/1.1)<1e-8
    p.mouse.wheel(0,-180);p.wait_for_timeout(80)
    assert evaluate('ink.renderer.goalZoom')>.75
    key('e');p.keyboard.down('d');evaluate('ink.step(84)');p.keyboard.up('d')
    restore('live')
    key('Tab');evaluate('ink.step(185)');restore('profile');key('Tab')
    key('p');restore('pause');key('p')
    evaluate('ink.g.run.earn(210);ink.step(95)');assert evaluate('!!ink.ceremony')
    restore('unopened choice')
    key('2');evaluate('ink.step(5)');restore('chosen, leaving')
    evaluate('ink.step(185)');assert evaluate('ink.g.run.level===2 && !ink.ceremony')
    key('Escape');key('1');assert evaluate('ink.g.run.level===2')
    key('Escape')
    save=json.loads((root/'examples/Inkbound-100.json').read_text(encoding='utf8'))
    evaluate("(d)=>localStorage.setItem('inkbound.scroll.hero.1',JSON.stringify(d))",save)
    p.reload();p.wait_for_selector('canvas[data-ready="1"]');key('2')
    assert evaluate('ink.status().level===100')
    evaluate("""()=>{
       const g=ink.g;g.p.immune=100;g.waves.phase=3;g.waves.left=14;g.started=true;
       ink.step(5);ink.step(700,{auto:true});ink.step(20,{auto:true});
    }""")
    shot('crowd')
    evaluate("ink.g.p.hp=ink.g.p.maxHP*.28;ink.step(2,{auto:true})");shot('health')
    assert evaluate('ink.g.difficulty.cap===19&&ink.g.foes.filter(e=>!e.dead).length<=ink.g.difficulty.cap')
    # Committed attacks finish, then stragglers retreat during the short rest.
    # Wait for the actual clear rather than relying on a fixed animation time.
    evaluate('''()=>{
      const g=ink.g;
      for(let i=0;i<1200;i++){
        if(g.waves.phase===4&&g.foes.length===0)break;
        const d=e=>Math.hypot(e.x-g.p.x,e.y-g.p.y);
        const e=g.foes.filter(e=>!e.dead).sort((a,b)=>d(a)-d(b))[0];
        const a=e?Math.atan2(e.y-g.p.y,e.x-g.p.x):0,move=e&&d(e)>98;
        ink.step(8,{auto:true,mx:move?Math.cos(a):0,my:move?Math.sin(a):0},false)
      }
      ink.draw();
    }''')
    assert evaluate('ink.g.waves.phase===4&&ink.g.foes.length===0')
    shot('quiet')
    assert evaluate("JSON.parse(localStorage.getItem('inkbound.scroll.hero.0')).run.history.length===1")
    b.close()
assert not errors,errors
print(json.dumps(dict(browser=engine,passed=report,errors=errors),ensure_ascii=False))
