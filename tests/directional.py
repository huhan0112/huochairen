"""Send keyboard and mouse events through the real file's input path.
Only the clock, room clutter and haste fixture are controlled by the test."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys,hashlib
game=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'dist/Inkbound.html'
engine=sys.argv[2] if len(sys.argv)>2 else 'chrome'
results=[];errors=[];network=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=engine,headless=True,args=['--mute-audio'])
    p=browser.new_page(viewport={'width':1366,'height':768})
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('request',lambda r:network.append(r.url[:10]) if r.url.startswith(('http:','https:','ws:','wss:')) else None)
    p.add_init_script("let seed=917;Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)")
    p.goto(game.as_uri()+'?probe&quiet&seed=Jade')
    p.wait_for_selector('canvas[data-ready="1"]')
    p.evaluate("""()=>{
      const {g}=ink;
      g.land.stream=()=>{};g.land.tree.clear();g.land.props=[];g.land.animals=[];
      window.press=(dir)=>{
        const {g,step}=ink,p=g.p;
        const out={blade:p.weapon.id,haste:g.run.stats.speed,direction:dir,wrongWay:0,
          badAim:0,turnError:0,frozen:0,start:p.x,forms:[],ticks:480,maxTwist:0};
        for(let i=0;i<out.ticks;i++){
          const x=p.x,prev=p.action;step(1,null,false);
          const ac=p.action,c=p.pose.c;
          if((p.x-x)*dir<0)out.wrongWay++;
          if(Math.abs(p.x-x)<.01)out.frozen++;
          if(!ac||ac.kind!=='attack'||Math.cos(ac.dir)*dir>-.94)out.badAim++;
          if(ac!==prev&&ac)out.forms.push(ac.cut.id);
          const twist=Math.abs(Math.atan2(Math.sin(c.feet-c.hip),Math.cos(c.feet-c.hip)))*180/Math.PI;
          out.maxTwist=Math.max(out.maxTwist,twist);
          if(twist>120)out.turnError++;
          if(i%28===0)ink.draw();
        }
        ink.draw();out.end=p.x;out.maxTwist=+out.maxTwist.toFixed(2);
        return out;
      };
    }""")
    for blade,k in enumerate(['stream','sun','moon']):
        for rate in [100,166,250]:
            for name,d in [('a',-1),('d',1)]:
                p.evaluate('rate=>{ink.g.run.stats.speed=rate;ink.step(380,null,false)}',rate)
                p.keyboard.press(str(blade+1))
                p.keyboard.down(name)
                p.evaluate('ink.step(90)')
                p.mouse.move(1214 if name=='a' else 152,366)
                p.mouse.down()
                result=p.evaluate('d=>press(d)',d)
                assert result['blade']==k and result['haste']==rate,result
                assert result['wrongWay']==result['frozen']==result['badAim']==result['turnError']==0,result
                assert result['forms'][0]=='retreat' and len(set(result['forms']))>=5,result
                assert (result['end']-result['start'])*d>1150
                results.append(result)
                p.mouse.up();p.keyboard.up(name)
                p.evaluate('ink.step(132)')
    # Hold a real mouse button while E is enabled, then give control back.
    p.keyboard.press('e');p.mouse.move(1240,381);p.mouse.down()
    assert p.evaluate('''()=>{const q=ink.input();return q.fire&&!q.auto&&Math.abs(q.aim)<.1}''')
    p.mouse.up();assert p.evaluate('ink.input().auto')
    p.keyboard.press('e')
    assert not p.evaluate('ink.input().auto')
    p.keyboard.press('1');p.keyboard.down('d');p.keyboard.press('Shift')
    p.mouse.down();p.evaluate('ink.step(19)')
    assert p.evaluate("ink.g.p.action.cut.id==='dash'")
    p.evaluate('ink.step(55)')
    p.keyboard.up('d');p.keyboard.down('a');p.keyboard.press('Space')
    rolling=p.evaluate("""()=>{
      let roll=false;
      for(let i=0;i<100;i++){
        ink.step(1,null,false);
        const a=ink.g.p.action;
        if(a?.kind==='roll')roll=true;
        if(roll&&a?.kind==='attack')return a.cut.id;
      }
    }""")
    assert rolling=='roll',rolling
    p.mouse.up();p.keyboard.up('a')
    p.evaluate('ink.step(140)')
    assert p.evaluate('ink.g.p.action===null&&ink.g.fx.trails.length===0')
    browser.close()
assert not errors and not network,(errors,network)
print(json.dumps({'engine':engine,'game':hashlib.sha256(game.read_bytes()).hexdigest(),'rows':results,
      'mouseOverridesAuto':True,'evades':['dash','roll'],'errors':errors,'requests':len(network)},indent=2))
