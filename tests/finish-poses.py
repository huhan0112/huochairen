"""Force a hit at the exact boundary between an active boss pose and death.
Only the synthetic trial is touched. The rendering and payout path is real.
python tests/finish-poses.py [chrome|msedge] [offline.html]
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,json
root=Path(__file__).resolve().parents[1]
engine=sys.argv[1] if len(sys.argv)>1 else 'chrome'
game=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else root/'dist/Inkbound.html'
errors=[];cases=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=engine,headless=True,args=['--mute-audio'])
    p=b.new_page(viewport={'width':1280,'height':720},offline=True)
    p.on('pageerror',lambda e:errors.append(str(e)[:150]))
    p.on('request',lambda r:errors.append(r.url[:64]) if r.url.startswith(('http:','https:','ws:','wss:')) else None)
    p.goto(game.as_uri()+'?gallery&probe')
    p.wait_for_selector('#scroll[data-ready="1"]',state='attached')
    ev=p.evaluate;key=p.keyboard.press
    for typ in ('charge','quake','sweep'):
        for state in ('wind','rush'):
            p.locator('.visit').click()
            p.keyboard.down('w');ev('ink.step(96)');p.keyboard.up('w')
            key('f');p.wait_for_selector('#page[data-ready="1"]')
            key('2');key('f');key('Space')
            result=ev('''([kind,pose])=>{
              const a=ink.valley;
              if(a.scene!=='fight')throw Error(a.scene);
              const g=a.game,w=g.waves;
              const finish=e=>{
                e.hp=.0001;
                const dir=Math.atan2(e.y-g.p.y,e.x-g.p.x);
                g.startAttack(dir);g.hit(e,dir,[e.x,e.y,40],g.p.action);
                if(!e.dead)throw Error('fixture did not land');
              };
              a.step(92);for(const e of g.foes)if(!e.dead)finish(e);
              a.step(176);
              const e=w.boss;
              if(!e)throw Error('missing boss');
              e.x=-108;e.y=0;e.timer=0;e.state='chase';
              g.p.x=g.p.y=0;w.nextTell=0;
              w.phaseTwo=kind==='sweep';w.step=kind==='quake'?1:0;
              if(!w.direct(g,e,108)||e.move.kind!==kind)throw Error(kind);
              e.state=pose;e.timer=e.move[pose==='wind'?'wind':'active']*.4;
              a.draw();finish(e);a.draw();
              if(!w.defeated||a.scene!=='fight')throw Error('missing finishing pose');
              a.step(118);
              return [a.scene,a.state.book.total,g.stats.killed,localStorage.getItem('inkbound.scroll.hero.0')];
            }''',[typ,state])
            assert result==['won',1,3,None],(typ,state,result,errors)
            key('f');key('Escape');p.locator('#gallery').wait_for()
            cases.append([typ,state])
    b.close()
print(json.dumps({'engine':engine,'cases':cases,'errors':errors}))
assert len(cases)==6 and not errors