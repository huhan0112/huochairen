import {threshold} from './chronicle/realms.js';
import alea from 'alea';
import {createNoise2D} from 'simplex-noise';
import {GRID,landmarkKey,titleOf,rankOf,cellKey} from './passage.js';
import {clamp} from './math.js';
import {offscreen} from './paint.js';
import {gateMark} from './realms/landmark.js';
import {chartGuide} from './chronicle/guide.js';
import {samePage} from './jianghu/settlements.js';
const {floor,ceil,abs,max,min,round}=Math;
const font='STXingkai,KaiTi,serif';
// Original circular marker from the signed-off map. The small cinnabar
// pointer follows the direction of travel; the miniature stays upright.
const badge='<svg viewBox="-40 -40 80 80" width="100%" height="100%"><circle r="24" fill="#fcf5d9" stroke="#24423d" stroke-width="2"/><circle r="28" stroke="#fff9df" stroke-width="2" fill="none"/><path d="M-6 -26L0 -38 6 -26Z" fill="#b83f25" stroke="#fff8e3" stroke-width="1.5" transform="rotate(@)"/><g stroke="#192825" stroke-linecap="round" fill="none" stroke-width="3.7"><path d="M0 -3L-1 8L-9 16M-1 8L8 15M-11 5L0 -2 10 4"/><circle cy="-9" r="7.5" fill="#192825"/></g><path d="M-6 -4Q-14 -9 -23 -4 Q-15 -6 -9 0 L5 0 6 -4Z" fill="#be321d"/><path stroke="#fff" stroke-width="2" d="M0 -10v3m5 -3v3"/></svg>';
const cache=new Map();
function cloud(w,h){
  const key=w+','+h;
  if(cache.has(key))return cache.get(key);
  const im=offscreen(w/2,h/2),c=im.getContext('2d');
  const noise=createNoise2D(alea('mist'));
  const raw=c.createImageData(im.width,im.height);
  for(let j=0,k=0;j<im.height;j++)for(let i=0;i<im.width;i++,k+=4){
    const n=14*noise(i/127,j/46)+9*noise(i/52,j/16)+4*noise(i/21,j/6)+2.4*noise(i/4,j/3);
    raw.data[k]=221+n*1.12;raw.data[k+1]=224+n;raw.data[k+2]=213+.74*n;raw.data[k+3]=255;
  }
  c.putImageData(raw,0,0);
  if(cache.size>=3)cache.delete(cache.keys().next().value);
  cache.set(key,im);return im;
}
// Tile a softly mottled sheet, mirrored at the seams. Its grain stays fixed
// to the ground through pans. The haze above it is a separate opaque layer.
let paper;
function baseWash(c,x,y,z,w,h){
  if(!paper){
    const side=384,block=offscreen(side,side),g=block.getContext('2d');
    const raw=g.createImageData(side,side),rng=alea('scroll-paper'),n=createNoise2D(rng);
    for(let j=0,k=0;j<side;j++)for(let i=0;i<side;i++,k+=4){
      const v=n(i/78,j/52)*9+n(i/19,j/8)*5+n(i/5,j/2)*5+8*(rng()-.5);
      const moss=Math.max(0,n(i/94,j/77)*1.4-.38);
      raw.data[k]=240+v-24*moss;raw.data[k+1]=222+v-9*moss;raw.data[k+2]=183+v-5*moss;raw.data[k+3]=255;
    }
    g.putImageData(raw,0,0);
    paper=offscreen(side*2,side*2);
    const a=paper.getContext('2d');
    a.translate(side,side);
    for(const i of [-1,1])for(const j of [-1,1]){
      a.save();a.scale(i,j);a.drawImage(block,0,0);a.restore();
    }
  }
  c.save();
  const scale=clamp(z*3.55,.52,1.9);
  c.translate(x,y);c.scale(scale,scale);c.fillStyle=c.createPattern(paper,'repeat');
  c.fillRect(-x/scale,-y/scale,w/scale,h/scale);c.restore();
}
function water(c,left,right,z){
  const ring=left.concat(right.slice().reverse());
  c.save();c.beginPath();
  for(const [x,y] of ring)c.lineTo(x,y);
  c.closePath();c.lineJoin='round';
  c.strokeStyle='#756e4840';c.lineWidth=max(3,z*66);c.stroke();
  c.strokeStyle='#f8e7bcee';c.lineWidth=max(1.6,z*36);c.stroke();
  c.fillStyle='#70a9a0e8';c.fill();
  c.strokeStyle='#486b59a3';c.lineWidth=max(1,z*6);c.stroke();
  c.clip();c.strokeStyle='#effadfa3';c.lineWidth=max(1.1,z*11);c.stroke();
  c.beginPath();
  for(let j=0;j<left.length;j++){
    const [x,y]=left[j],dx=right[j][0]-x;
    c.moveTo(x+dx*.5,y);c.lineTo(x+dx*.5,y+max(3,round(30*z)));
  }
  c.lineWidth=z*33;c.strokeStyle='#236c731f';c.stroke();
  c.beginPath();
  for(let j=0;j<left.length;j++){
    const [x,y]=left[j],dx=right[j][0]-x,at=x+dx*(.48+Math.sin(y*3.13)*.34);
    c.moveTo(at,y);c.quadraticCurveTo(at+dx*.12,y-1,at+dx*.29,y);
  }
  c.strokeStyle='#feffedb5';c.lineWidth=max(.6,z*3.3);c.stroke();c.restore();
}
function landscape(c,a,x,y,w){
  const h=w*a.height/a.width;
  c.drawImage(a,x-w/2,y-h/2,w,h);
}
export class Chart{
  constructor(host,g,art,select,guide=chartGuide(g)){
    this.host=host;this.g=g;this.art=art;this.select=select;
    this.guide=guide;
    this.layer=this.guide.goal?'story':'all';
    this.canvas=host.querySelector('canvas');this.legend=host.querySelector('.landmarks');
    this.x=g.p.x;this.y=g.p.y;this.homeZoom=this.zoom=clamp(.51*host.clientHeight/Math.max(host.clientWidth,1),.29,.42);
    this.land=offscreen(1,1);this.stencil=offscreen(1,1);
    const point=e=>{const r=this.canvas.getBoundingClientRect();return [(e.clientX-r.left)/r.width*this.w,(e.clientY-r.top)/r.height*this.h]};
    this.canvas.onpointerdown=e=>{
      if(e.button!==0)return;
      this.canvas.setPointerCapture(e.pointerId);
      this.drag=[...point(e),this.x,this.y];
    };
    this.canvas.onpointermove=e=>{
      if(!this.drag)return;
      const [a,b,x,y]=this.drag,[i,j]=point(e);
      this.x=x+(a-i)/this.z;this.y=y+(b-j)/this.z;this.request();
    };
    this.canvas.onlostpointercapture=this.canvas.onpointerup=this.canvas.onpointercancel=()=>this.drag=null;
    host.onwheel=e=>{
      if(e.ctrlKey)return;e.preventDefault();
      this.scale(Math.exp(-clamp(e.deltaY*(e.deltaMode?18:1),-180,180)*.0022),...point(e));
    };
    this.legend.onclick=e=>{const b=e.target.closest('[data-site]');if(b)this.select(b.dataset.site)};
  }
  sites(){
    const {towns,marks,list}=this.guide;
    if(this.layer==='gates')return marks;
    if(this.layer==='towns')return towns;
    if(this.layer==='visits'||this.layer==='loot')return [];
    return list;
  }
  destroy(){cancelAnimationFrame(this.raf);this.host.onwheel=null}
  request(){if(!this.raf)this.raf=requestAnimationFrame(()=>{this.raf=0;this.draw()})}
  focus(p=this.g.p,zoom=this.zoom){this.x=p.x;this.y=p.y;this.zoom=zoom;this.draw()}
  overview(){
    // Centre the explored bounds, including remote islands. The zoom floor
    // keeps the page query bounded for scrolls that travelled exceptionally far.
    let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
    for(const [key,rows] of this.g.passage.pages){
      const [x,y]=key.split(',').map(Number);
      if(!samePage(this.g,{x:(x+.5)*GRID*16}))continue;
      for(let j=0;j<16;j++)if(rows[j]){
        const v=rows[j],u=x*16;
        l=min(l,u+31-Math.clz32(v&-v));r=max(r,u+32-Math.clz32(v));
        t=min(t,16*y+j);b=max(b,16*y+j+1);
      }
    }
    if(l===Infinity)return;
    const z=min(this.w*.81/((r-l)*GRID),this.h*.74/((b-t)*GRID));
    this.focus({x:(l+r)*GRID/2,y:(t+b)*GRID/2},clamp(z,.015,this.homeZoom));
  }
  scale(by,i=this.w/2,j=this.h/2){
    const next=clamp(this.zoom*by,.015,.66);
    this.x+=(i-this.w/2)/this.z*(1-this.zoom/next);
    this.y+=(j-this.h/2)/this.z*(1-this.zoom/next);
    this.zoom=next;this.draw();
  }
  draw(){
    const {host,g,art,legend,canvas}=this,pass=g.passage,atlas=g.land.atlas;
    const w=this.w=1216,h=this.h=max(380,round(w*host.clientHeight/(host.clientWidth||1)));
    const z=this.z=this.zoom,X=x=>(x-this.x)*z+w/2,Y=y=>(y-this.y)*z+h/2;
    if(w!==canvas.width||h!==canvas.height)for(const el of [canvas,this.land,this.stencil]){el.width=w;el.height=h}
    const out=canvas.getContext('2d'),c=this.land.getContext('2d'),m=this.stencil.getContext('2d');
    c.clearRect(0,0,w,h);m.clearRect(0,0,w,h);m.fillStyle='#fff';
    out.drawImage(cloud(w,h),0,0,w,h);
    const zones=new Map(),squares=[],chunks=new Set();
    const span=GRID*z;
    // Iterate visible page keys, independent of how long this scroll has been explored.
    const firstX=floor((this.x-w*.5/z)/(GRID*16)),firstY=floor((this.y-h*.5/z)/(GRID*16));
    const lastX=floor((this.x+w*.5/z)/(GRID*16)),lastY=floor((this.y+h*.5/z)/(GRID*16));
    for(let u=firstX;u<=lastX;u++)for(let v=firstY;v<=lastY;v++){
      if(!samePage(g,{x:(u+.5)*GRID*16}))continue;
      const rows=pass.pages.get(cellKey(u,v));if(!rows)continue;
      for(let j=0;j<16;j++){
        if(!rows[j])continue;
        const y=(v*16+j)*GRID,sy=Y(y);
        if(sy>h+span||sy< -span*2)continue;
        for(let i=0;i<16;i++){
          if(!(rows[j]&(1<<i)))continue;
          const x=(u*16+i)*GRID,sx=X(x);
          if(sx>w+span||sx< -span*2)continue;
          m.fillRect(floor(sx),floor(sy),ceil(span)+1,ceil(span)+1);
          const a=x+GRID/2,b=y+GRID/2;
          const id=cellKey(floor(a/640),floor(b/640));
          if(!chunks.has(id)){
            chunks.add(id);const zone=atlas.sample(a,b).zone;
            let q=zones.get(zone.key);
            if(!q)zones.set(zone.key,q={zone,spots:[]});
            q.spots.push({x:a,y:b});
          }
          squares.push([x,y]);
        }
      }
    }
    baseWash(c,X(0),Y(0),z,w,h);
    // Small landscape mosaics go on independent world coordinates. They use
    // the actual biome and elevation and do not stream simulation chunks.
    const marks=[],labels=[],parts=art.landscape.parts;
    const raw=(key,x,y,width)=>{
      const a=art[key]?.base;if(!a)return;
      const height=width*a.height/a.width;
      c.drawImage(a,x-width*.5,y-height*.85,width,height);
    };
    for(const [id,{zone}] of zones){
      const shapes=parts[zone.type],r=alea(g.land.seed,id,'scroll');
      const w0=atlas.span;
      for(let i=0;i<(atlas.wide?32:11);i++){
        const x=zone.x+(r()-.5)*w0*1.26,y=zone.y+(r()-.5)*w0*1.26;
        // Give villages and pavilions one anchor per region. Smaller stamps
        // contain reeds, woods and rock, so the same cottage never tiles.
        const prominent=i<3;
        const extent=(prominent?1850+r()*800:770+r()*1130)*(atlas.wide?1:.67);
        const start=zone.type==='maple'?2:zone.type==='bamboo'&&!prominent?2:zone.type==='field'&&!prominent?1:0;
        const chosen=start+floor(r()*(shapes.length-start));
        const a=shapes[zone.type==='bamboo'&&i<2?i:chosen];
        // Keep narrow tree studies at the same scale as the main landscape.
        const width=min(extent,a.width*(zone.type==='bamboo'?3.25:5.45),1580*a.width/a.height);
        if(abs(X(x)-w/2)>w/2+width*z*.6||abs(Y(y)-h/2)>h/2+width*z*.6||atlas.sample(x,y).zone.key!==id)continue;
        if(zone.type==='field'&&i>0&&a===shapes[0])continue;
        if(zone.type==='bamboo'&&i>1&&a===shapes[0])continue;
        if(marks.some(m=>(m.x-x)**2+(m.y-y)**2<(.35*width)**2))continue;
        marks.push({a,x,y,width,flip:r()<.42});
      }
    }
    c.globalAlpha=.83;
    for(const q of marks.sort((a,b)=>a.y-b.y)){
      c.save();c.translate(X(q.x),Y(q.y));if(q.flip)c.scale(-1,1);
      landscape(c,q.a,0,0,q.width*z);c.restore();
    }
    c.globalAlpha=1;
    // Draw the true river band (the same periodic bend as the collision
    // field), including its shoals. Vertical samples share a single path.
    const pitch=g.land.pitch,middle=this.x+g.land.riverShift(this.y);
    const margin=(w+h*abs(g.land.drift))/(2*z)+980;
    for(let i=floor((middle-margin)/pitch);i<=ceil((middle+margin)/pitch);i++){
      const left=[],right=[];
      for(let yy=-12;yy<h+24;yy+=max(3,round(30*z))){
        const y=this.y+(yy-h/2)/z,base=pitch*i-g.land.riverShift(y);let x=base;
        for(let k=0;k<3;k++)x=base-g.land.bend(x,y);
        const radius=max(17,g.land.river(x,y));
        left.push([X(x-radius),yy]);right.push([X(x+radius),yy]);
      }
      water(c,left,right,z);
    }
    if(z>=.035){
      // Repeating ink accents feather the larger motifs into the riverbanks.
      c.globalAlpha=.85;
      for(const [x,y] of squares){
        const grove=g.land.noise(x/724+9,y/610);
        const r=alea('brush',g.land.seed,x,y);if(r()>.108+max(0,grove)*.29)continue;
        const dx=x+r()*GRID,dy=y+r()*GRID,zone=atlas.sample(dx,dy).zone;
        const wet=g.land.river(dx,dy)>-24;
        if(wet&&r()>.23)continue;
        const type=wet?'lotus':zone.type==='hills'&&r()<.29?'ridge':
          zone.type==='field'&&r()<.78?'plume':r()<.17?'rocks':zone.trees[floor(r()*zone.trees.length)];
        const width=type==='ridge'?407:type==='plume'||type==='lotus'?131:160;
        raw(type,X(dx),Y(dy),width*z*(.57+r()*.77));
      }
      c.globalAlpha=1;
    }
    const near=[];
    for(const s of this.guide.marks){
      const key=landmarkKey(s);
      const x=X(s.x),y=Y(s.y);
      if(x< -520||x>w+520||y< -480||y>h+480)continue;
      near.push({key,s,x,y});
      const size=clamp(z*(s.kind==='bell'?1520:1650),70,685);
      if(s.kind==='wind'||s.kind==='forge')gateMark(c,s.kind,x,y,clamp(size/320,.27,1.24));
      else landscape(c,parts[s.kind][s.kind==='bell'?1:0],x,y-size*.126,size);
    }
    const radius=clamp(span*.57+2,3,46);
    // All unmapped cells remain fully opaque. The feather is clipped back
    // inside the binary mask so zooming never exposes a sliver of a new POI.
    c.save();c.globalCompositeOperation='destination-in';c.filter='blur('+radius+'px)';
    // Erode only the fringe. Four passes bring a half-covered edge down to
    // six per cent opacity without revealing any uncharted terrain.
    for(let j=0;j<4;j++)c.drawImage(this.stencil,0,0);
    c.filter='none';c.drawImage(this.stencil,0,0);c.restore();
    out.drawImage(this.land,0,0);
    const px=X(g.p.x),py=Y(g.p.y);
    const markup=[];
    const fits=(x,y,rx,ry)=>x>rx&&x<w-rx&&y>ry&&y<h-ry&&labels.every(b=>abs(b.x-x)>b.rx+rx||abs(b.y-y)>b.ry+ry);
    const place=(x,y,rx,ry)=>labels.push({x,y,rx,ry});
    place(px,py,38,43);place(196,124,196,124);place(w-55,65,46,58);
    place(w-50,h-132,46,132);place(123,h-38,120,39);
    const at=(x,y)=>'left:'+100*x/w+'%;top:'+100*y/h+'%;';
    if(px>-44&&px<w+44&&py>-44&&py<h+44){
      const dir=(g.p.run>.1?g.p.moveA:g.p.a)*180/Math.PI+90;
      markup.push('<div class="marker" style="'+at(px,py)+'">'+badge.replace('@',dir)+'</div>');
    }
    const {target,name,towns}=this.guide;
    const routeMark=(p,key,text,story)=>{
      const x=X(p.x),y=Y(p.y);
      if(x<0||x>w||y<0||y>h)return;
      const rx=story?109:78;
      const offset=[[0,-88],[0,87],[124,0],[-124,0],[117,-65],[-117,65],[0,-143],[0,142]]
        .find(([a,b])=>fits(x+a,y+b,rx,29));
      if(!offset)return;
      const [dx,dy]=offset;
      place(x+dx,y+dy,rx,29);
      const chosen=this.selected===key||(!story&&g.jianghu.towns.pinned===p);
      out.save();out.beginPath();out.moveTo(x,y);out.lineTo(x+dx,y+dy);
      out.strokeStyle=story?'#a33a22':'#4a665b';out.lineWidth=1.6;out.stroke();
      out.fillStyle=story?'#a33a22':'#194e40';out.strokeStyle='#fff8dc';out.lineWidth=2;
      out.beginPath();out.arc(x,y,6,0,2*Math.PI);out.fill();out.stroke();out.restore();
      const label=story?'主线 · '+text.slice(0,6):text;
      markup.push('<button data-site="'+key+'" class="spot '+(story?'storyMark':'townMark')+(chosen?' selected':'')+'" style="'+at(x+dx,y+dy)+'">'+label+'</button>');
    };
    if(target)routeMark(target,'quest',name||'此处',true);
    const pinned=g.jianghu?.towns?.pinned;
    if(this.layer==='visits'){
      for(const row of this.guide.errands)if(row.target)routeMark(row.target,'errand:'+row.id,(row.visit?'访 · ':'托 · ')+row.who.split(' · ').pop(),false);
    }
    for(const town of towns){
      const key='town:'+town.id;
      if(this.layer==='all'||this.layer==='towns'||this.selected===key||pinned===town||
        (this.layer==='story'&&(town.id===target?.town||Math.hypot(g.p.x-town.x,g.p.y-town.y)<town.r)))routeMark(town,key,town.name,false);
    }
    for(const {key,s,x,y} of near.sort((a,b)=>(b.key===this.selected)-(a.key===this.selected))){
      if(x<0||x>w||y<0||y>h)continue;
      if(this.layer!=='all'&&this.layer!=='gates'&&key!==this.selected&&pass.focus!==key)continue;
      const bell=s.kind==='bell';
      const [ax,ay]=[[0,-clamp(z*587,62,132)],[0,68],[95,-40],[-95,-40],[108,32],[-105,39],[0,-112]].find(([a,b])=>fits(x+a,y+b,83,26))||[0,0];
      if(!ax&&!ay&&abs(px-x)<33&&abs(py-y)<34)continue;
      const mini=!ax&&!ay;
      if(!mini)place(x+ax,y+ay,82,26);
      const color=this.selected===key||pass.focus===key?' selected':'';
      markup.push('<button data-site="'+key+'" class="spot'+color+(mini?' mini':'')+'" title="'+titleOf(s)+'" style="'+at(x+ax,y+ay)+'">'+(mini?'◆':titleOf(s)+' <small>'+threshold(rankOf(s))+'</small>')+'</button>');
      if(!mini&&Math.hypot(px-x,py-y)>33){
        out.beginPath();out.moveTo(x+ax,y+ay);out.lineTo(x,y);out.strokeStyle='#6d4a23';out.lineWidth=1.4;out.stroke();
        out.save();out.translate(x,y);out.rotate(Math.PI/4);out.fillStyle=bell?'#9c341d':'#214e44';
        out.strokeStyle='#fff7d6';out.lineWidth=2;out.fillRect(-6,-6,12,12);out.strokeRect(-6,-6,12,12);out.restore();
      }
    }
    out.textAlign='center';out.textBaseline='middle';
    out.font='30px '+font;out.lineWidth=5;out.lineJoin='round';out.strokeStyle='#fff4d5b5';out.fillStyle='#263833';
    const named=new Set();
    for(const {zone,spots} of [...zones.values()].sort((a,b)=>b.spots.length-a.spots.length)){
      if(named.has(zone.type)||z<.045&&spots.length<4)continue;
      if(near.some(({s,x,y})=>s.kind==='maple'&&s.id===zone.key&&x>0&&x<w&&y>0&&y<h))continue;
      const mid=spots.reduce((q,p)=>({x:q.x+p.x/spots.length,y:q.y+p.y/spots.length}),{x:0,y:0});
      const options=[mid,...spots].sort((a,b)=>Math.hypot(a.x-mid.x,a.y-mid.y)-Math.hypot(b.x-mid.x,b.y-mid.y));
      const choices=options.flatMap(q=>[[X(q.x),Y(q.y)],[X(q.x),Y(q.y)+68],[X(q.x),Y(q.y)-66]]);
      const pt=choices.find(([x,y])=>{
        if(!fits(x,y,76,22))return false;
        return [-42,0,42].every(a=>{
          const u=this.x+(x+a-w/2)/z,v=this.y+(y-h/2)/z;
          return pass.seen(u,v)&&atlas.sample(u,v).zone.key===zone.key;
        });
      });
      if(!pt)continue;
      const [x,y]=pt;place(x,y,76,22);named.add(zone.type);out.strokeText(zone.name,x,y);out.fillText(zone.name,x,y);
    }
    if(!squares.length){
      out.fillStyle='#435850';out.font='27px KaiTi,serif';out.fillText('云 雾 未 散',w/2,h/2-13);
      out.font='19px KaiTi,serif';out.fillText('按空格回到侠客身边',w/2,h/2+28);
    }
    legend.innerHTML=markup.join('');
    const steps=[5,10,20,50,100,200,500,1000].find(q=>q*10*z>=68)||1000;
    host.querySelector('.ruler b').style.width=steps*10*z/w*100+'cqw';
    host.querySelector('.ruler span').textContent=steps+' 步';
  }
}
