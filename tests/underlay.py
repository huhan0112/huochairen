"""Idle drawing must neither advance a run nor mix the tiles of two saves."""
from pathlib import Path
from hashlib import sha256
import json,sys,base64,io
from PIL import Image,ImageChops,ImageStat
def pixels(encoded):
    raw=base64.b64decode(encoded.split(',')[1])
    return Image.open(io.BytesIO(raw)).convert('RGB')
def compare(a,b):
    # Canvas can round antialiased grass and river edges differently when
    # commands are submitted in one batch vs split across several frames.
    d=ImageChops.difference(a,b)
    h=d.histogram()
    mae=sum(ImageStat.Stat(d).mean)/3
    outliers=sum(n for m,n in enumerate(h) if m%256>8)/(a.width*a.height*3)
    assert mae<.015 and outliers<.0001,(mae,outliers)
    return dict(meanError=round(mae,7),over8=round(outliers,8),peak=max(i%256 for i,n in enumerate(h) if n))
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
game=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'dist/Inkbound.html'
saved=[json.loads((root/'examples'/('Inkbound-'+str(level)+'.json')).read_text('utf8')) for level in (40,100)]
# Distinct seeds at the same coordinates are an intentional worst case.
saved[0].update(x=0,y=0,seed='brush')
saved[1].update(x=0,y=0,seed='crane')
rows=[];errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
    for w,h in ((603,879),(1440,810)):
        references={}
        for target,hover in [(1,1),(2,2),(3,3),(1,2),(2,3),(3,1)]:
            page=browser.new_page(viewport={'width':w,'height':h})
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.add_init_script("""let seed=152;
              Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
              ("""+json.dumps(saved)+""").forEach((s,i)=>localStorage.setItem('inkbound.scroll.hero.'+i,JSON.stringify(s)));
              window.initial=JSON.stringify(localStorage);""")
            page.goto(game.as_uri()+'?gallery&probe&seed=Jade')
            page.wait_for_selector('canvas[data-ready="1"]')
            # Ignore audio noise, whose samples also use Math.random.
            page.evaluate('ink.sound.unlock=()=>{}')
            button=page.locator('.entry').nth(hover-1)
            if hover==3:button.focus()
            else:button.hover()
            page.wait_for_timeout(780)
            assert page.evaluate('ink.g===null&&initial===JSON.stringify(localStorage)')
            page.keyboard.press(str(target))
            sample=page.evaluate("""async ()=>{
              const g=ink.g,p=ink.renderer.ground;
              const canvas=document.querySelector('#scroll');
              const tiles=[...p.cache].filter(([key])=>['-1|-1','-1|0','0|-1','0|0'].includes(key)).map(([key,t])=>[key,t.ripples]).sort();
              const state=JSON.stringify([tiles,g.land.props.map(e=>[e.kind,e.x,e.y]),g.land.seed]);
              const map=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(state))),
                  v=>v.toString(16).padStart(2,'0')).join('');
              return {seed:p.land.seed,shared:p.land===g.land,level:g.run.level,x:g.p.x,y:g.p.y,
                map,tile:p.cache.get('0|0').floor.toDataURL(),screen:canvas.toDataURL()};
            }""")
            assert sample['shared'] and sample['seed']==['brush','crane','Jade'][target-1],sample
            assert sample['level']==[40,100,1][target-1] and sample['x']==sample['y']==0
            images={k:pixels(sample.pop(k)) for k in ('tile','screen')}
            delta={}
            if hover==target:references[target]=sample,images
            else:
                other,baseline=references[target]
                assert sample==other,(sample,other)
                delta={k:compare(images[k],baseline[k]) for k in images}
            rows.append(dict(width=w,height=h,hover=hover,target=target,delta=delta,**sample))
            page.close()
        assert len({r['map'] for r,_ in references.values()})==3
    browser.close()
assert not errors,errors
print(json.dumps({'game':sha256(game.read_bytes()).hexdigest(),'cases':rows,'errors':errors},indent=2))
