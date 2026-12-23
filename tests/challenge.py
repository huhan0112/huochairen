"""Capture the real warnings in a crowd and then isolate their attack clocks.
The isolated scenes reuse an actual spawned spirit and the normal 120 Hz swarm.
"""
from pathlib import Path
import json,sys,hashlib
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
game=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'dist/Inkbound.html'
out=root/'dist/challenge';out.mkdir(exist_ok=True,parents=True)
raw=json.loads((root/'tests/jade.json').read_text('utf8'))['stats']['80']
errors=[];scenes={}
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
    p=b.new_page(viewport={'width':1440,'height':810})
    p.on('pageerror',lambda exc:errors.append(str(exc)))
    p.add_init_script("let rng=712;Math.random=()=>((rng=(1664525*rng+1013904223)>>>0)/4294967296)")
    p.goto(game.as_uri()+'?probe&seed=Jade')
    p.wait_for_selector('canvas[data-ready="1"]')
    p.evaluate("""({time,...stats})=>{
        const g=ink.g;
        g.run.history=Array.from({length:79},()=>[3,1]);g.run.stats=stats;
        g.age=g.time=time;g.p.hp=g.p.maxHP=stats.life;
        window.observed=new Set();
        window.conditions={};
    }""",raw)
    for i in range(4):
        sample=p.evaluate("""()=>{
          for(let i=0;i<6500;i++){
            const g=ink.g,t=g.age;
            ink.step(1,{auto:true,mx:Math.cos(.4*t),my:Math.sin(.4*t)},false);
            if(!conditions.elite&&g.foes.some(e=>e.elite))conditions.elite={...g.foes.find(e=>e.elite)};
            if(!conditions.fox&&g.foes.some(e=>e.kind===1))conditions.fox={...g.foes.find(e=>e.kind===1)};
            for(const e of g.foes)if(!e.dead&&e.move&&!observed.has(e.move.kind)&&e.state==='wind'&&e.timer<.245){
              observed.add(e.move.kind);ink.draw();
              return {kind:e.move.kind,time:g.age,foes:g.foes.length,hp:g.p.hp,tell:e.move.wind};
            }
          }
          return null;
        }""")
        if not sample: break
        scenes['crowd-'+sample['kind']]=sample
        p.screenshot(path=out/('crowd-'+sample['kind']+'.png'))
    for k,index in [('quake',0),('charge',1),('sweep',2),('pounce',3)]:
        def stage(reduce):
            result=p.evaluate("""({k,index,reduce})=>{
              const g=ink.g,hero=g.p,r=ink.renderer;
              Object.assign(hero,{action:null,wait:0,immune:0,down:0,hp:hero.maxHP,heal:0,x:0,y:0,vx:0,vy:0,kx:0,ky:0,freeze:0,rollCD:0,dashCD:0,queued:0,a:0});
              g.fx=new g.fx.constructor();g.fx.reduced=reduce;
              g.feedback=new g.feedback.constructor();g.lights=[];g.hurtFlash=0;
              g.cam.x=0;g.cam.y=-39;g.waves.reset();g.waves.moveIndex=index;
              g.time+=1;g.spawnIn=999;g.foes=[];
              ink.step(90,{},false);
              const e={...(index===3?conditions.fox:conditions.elite)};
              Object.assign(e,{state:'chase',x:index===1?285:175,y:32,a:Math.PI,hp:e.maxHp,dead:false,hurt:0,stun:0,move:null,restUntil:0});
              g.foes=[e];ink.step(2,{},false);
              if(e.move?.kind!==k)throw Error(k+' onset '+e.state+' '+e.move?.kind);
              ink.step(Math.floor(e.move.wind*120*.75),{});
              return {wind:e.move.wind,left:e.timer,age:g.age,kind:e.move.kind,hp:hero.hp,pos:[e.x,e.y],name:k};
            }""",{'k':k,'index':index,'reduce':reduce})
            return result
        initial=stage(False)
        p.screenshot(path=out/(k+'.png'))
        p.keyboard.press('p')
        assert p.evaluate("()=>{const t=ink.g.foes[0].timer;ink.step(170,{});return t===ink.g.foes[0].timer}")
        p.keyboard.press('p')
        p.evaluate("n=>ink.step(n,{})",round(initial['left']*120)+7)
        p.screenshot(path=out/(k+'-hit.png'))
        result=p.evaluate("""()=>{ink.step(90,{});return {hp:ink.g.p.hp,state:ink.g.foes[0].state,matched:ink.g.foes[0].move===null}}""")
        assert result['hp']<initial['hp'] and result['matched'],(k,initial,result)
        initial['result']=result
        reduced=stage(True)
        p.screenshot(path=out/(k+'-reduced.png'))
        escaped=p.evaluate("""()=>{ink.step(120,{my:-1,evade:'roll'});return {hp:ink.g.p.hp,shake:ink.g.fx.shake}}""")
        assert escaped['hp']==reduced['hp'] and not escaped['shake'],(k,escaped)
        initial['roll']=escaped;scenes[k]=initial
    b.close()
print(json.dumps({'game':hashlib.sha256(game.read_bytes()).hexdigest(),'scenes':scenes,'errors':errors},ensure_ascii=False,indent=2))
assert len(scenes)>=7 and not errors
