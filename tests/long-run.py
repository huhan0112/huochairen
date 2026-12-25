"""Real time, no simulation jumps. Input and observation in an empty browser.
python tests/long-run.py [seconds=1200] [chrome|msedge] [offline.html]
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys,time,hashlib
root=Path(__file__).resolve().parents[1]
seconds=int(sys.argv[1]) if len(sys.argv)>1 else 1200
engine=sys.argv[2] if len(sys.argv)>2 else 'chrome'
game=Path(sys.argv[3]).resolve() if len(sys.argv)>3 else root/'dist/Inkbound.html'
out=root/'dist/checks/endurance'/engine
out.mkdir(parents=True,exist_ok=True)
log={'engine':engine,'sha256':hashlib.sha256(game.read_bytes()).hexdigest(),'errors':[],'segments':[],'wins':0,'losses':0,'retries':0}
errors=log['errors']
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=engine,headless=True,args=['--mute-audio'])
    p=b.new_page(viewport={'width':1120,'height':680},offline=True)
    p.set_default_timeout(20000)
    p.on('pageerror',lambda e:errors.append(str(e)[:120]))
    p.on('console',lambda m:errors.append(m.text[:120]) if m.type=='error' else None)
    p.on('request',lambda r:errors.append(r.url[:70]) if r.url.startswith(('http:','https:','ws:','wss:')) else None)
    p.goto(game.as_uri()+'?inspect&gallery')
    p.wait_for_selector('canvas[data-ready="1"]',state='attached')
    ev=p.evaluate;key=p.keyboard.press
    def visit():
        p.locator('.visit').click()
        p.keyboard.down('w')
        p.wait_for_function('Math.hypot(ink.g.p.x-ink.shrine.x,ink.g.p.y-ink.shrine.y)<112')
        p.keyboard.up('w');key('f');p.wait_for_selector('#page[data-ready="1"]')
        key('2');key('f')
        p.wait_for_function('ink.valley.scene==="fight"')
    visit()
    pilot=(root/'tests/duel-input.mjs').read_text('utf8').replace('export function','function')
    # Only send keys. The page runs its own clock, state and renderer.
    ev('()=>{'+pilot+''';
        window.runRound=(mode)=>{
          const key=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
          const held=new Set(),s={};let last=-1;
          const trial=ink.valley.game;
          function frame(){
            if(ink.valley.scene!=='fight'||ink.valley.game!==trial){
              for(const k of held)key(k,false);return;
            }
            if(trial.time-last>.049){
              const {mx,my,evade}=duelInput(trial,mode,s);last=trial.time;
              for(const [k,value] of Object.entries({KeyJ:true,KeyW:my<-.38,KeyS:my>.38,KeyA:mx<-.38,KeyD:mx>.38})){
                if(value!==held.has(k)){key(k,value);if(value)held.add(k);else held.delete(k)}
              }
              if(evade){key('ShiftLeft',true);key('ShiftLeft',false)}
              else if(!trial.p.action){
                const slot=!trial.p.cooldown.e?'KeyE':!trial.p.cooldown.q?'KeyQ':null;
                if(slot){key(slot,true);key(slot,false)}
              }
            }
            requestAnimationFrame(frame)
          }
          requestAnimationFrame(frame)
        }
    }''')
    ev("""()=>{
      window.metrics={frames:0,max:0,slow:0,prev:0};
      function sample(t){let m=metrics;if(m.prev){m.max=Math.max(m.max,t-m.prev);m.slow+=t-m.prev>160}m.prev=t;m.frames++;requestAnimationFrame(sample)}
      requestAnimationFrame(sample)
    }""")
    start=time.monotonic();nextAt=30;lastTime=-1;stalled=0;rounds=0
    log['rounds']=[]
    def play():
        assert not p.locator('#auto').count()
        key(str(1+rounds%3))
        ev('runRound('+str([2,0,2,1,2][rounds%5])+')')
    play()
    while time.monotonic()-start<seconds:
        dt=time.monotonic()-start
        st,elapsed,hp,foes,killed,hits,prizes=ev('''()=>{
          const v=ink.valley,g=v.game;
          return [v.scene,g?.time||0,g?.p.hp||0,g?.foes.filter(e=>!e.dead).length||0,
            g?.stats.killed||0,g?.stats.hurt||0,v.state.book.total]
        }''')
        assert not errors,errors
        if st=='fight':
            stalled=stalled+1 if abs(elapsed-lastTime)<.0001 else 0
            assert stalled<16,(dt,st,errors)
            assert foes<=2 and hp>=0,(dt,st,foes,hp)
            lastTime=elapsed
        elif st in ('lost','won'):
            log['rounds'].append([round(dt,1),st,round(elapsed,2),killed,hits,prizes])
            rounds+=1
            if st=='lost':
                assert prizes==0
                log['losses']+=1;log['retries']+=1;key('f')
                p.wait_for_function('ink.valley.scene==="fight"')
            else:
                assert prizes==1 and killed==3
                log['wins']+=1;key('f')
                p.wait_for_function('ink.valley.scene==="away"')
                assert ev('ink.g.travel.book.total===1')
                key('Escape');p.locator('#gallery').wait_for()
                visit()
            play()
        elif st=='paused':key('p');play()
        if dt>=nextAt:
            info=ev("""()=>{const m=metrics;window.metrics={frames:0,max:0,slow:0,prev:0};
                return {frames:m.frames,slow:m.slow,gap:Math.round(m.max),heap:Math.round((performance.memory?.usedJSHeapSize||0)/1048576),
                storage:localStorage.getItem('inkbound.scroll.hero.0')!==null}}""")
            row={'s':round(dt,2),'state':st,'clock':round(elapsed,1),'hp':round(hp),'foes':foes,**info}
            assert not info['storage'] and info['frames']>25,row
            log['segments'].append(row);nextAt+=30
            (out/'status.json').write_text(json.dumps(log,ensure_ascii=False,indent=2),'utf8')
            if len(log['segments'])%10==0:p.screenshot(path=out/('at-'+str(round(dt))+'.jpg'),quality=87)
        p.wait_for_timeout(148)
    log['seconds']=round(time.monotonic()-start,2)
    log['storage']=ev('localStorage.getItem("inkbound.scroll.hero.0")')
    log['version']=b.version
    p.screenshot(path=out/'finish.jpg',quality=91)
    b.close()
(out/'result.json').write_text(json.dumps(log,ensure_ascii=False,indent=2),'utf8')
print(json.dumps({k:v for k,v in log.items() if k not in ('segments','rounds')},ensure_ascii=False))
assert not errors and log['storage'] is None and log['seconds']>=seconds
if seconds>=200:assert log['wins'] and log['losses']
