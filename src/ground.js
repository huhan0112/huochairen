import alea from 'alea';
import {sin,cos,TAU,PI,max,min,mix,clamp,ease,DEPTH,abs,frac} from './math.js';
import {offscreen,monochrome,oval,spear,poly,line,glow} from './paint.js';

const S=512,H=S*DEPTH,N=180;
export class Paper{
  constructor(art,ctx,land){
    this.art=art;this.land=land;
    this.cache=new Map();this.jobs=new Map();
    this.leaves=new WeakMap();
    // Avoid a synchronous GPU flush on every new tile. A CanvasPattern
    // created on the live canvas can stall for 25–40 ms when copied across
    // contexts. The same seamless paper is scaled once, then blitted locally.
    if(!art.weave){
      const sheet=art.weave=offscreen(art.silk.width*.94,art.silk.height*.86);
      sheet.getContext('2d',{willReadFrequently:true,alpha:false})
        .drawImage(art.silk,0,0,sheet.width,sheet.height);
    }
    const rng=alea(land.seed,'air');
    this.air=Array.from({length:123},()=>({x:rng(),y:rng(),a:rng()*TAU,z:rng(),s:rng()}));
  }
  // One-sample gutters keep the pigment / river continuous across chunk edges.
  *buildTile(i,j){
    const r=alea(this.land.seed,i,j,'stone'),sample=(a,b)=>mix(a,b,r());
    const tint=offscreen(N+2,N+2),tc=tint.getContext('2d',{willReadFrequently:true});
    const img=tc.createImageData(N+2,N+2),data=img.data;
    const ox=i*S,oy=j*S,n=this.land.noise;
    const river=this.land.river.bind(this.land);
    const ripples=[];
    // Twelve continuous samples across a tile keep the wash independent
    // of the object grid. Adjacent tiles sample the same pigment at the seam.
    const grid=[];
    for(let sy=-1;sy<=13;sy++)for(let sx=-1;sx<=13;sx++){
      const x=ox+sx*S/12,y=oy+sy*S/12;
      const {zone,other,blend,rim,radius}=this.land.atlas.sample(x,y);
      const c=zone.color.map((n,i)=>mix(n,other.color[i],blend));
      const depth=zone.type==='field'?.12:zone.type==='maple'?.55:.53;
      const alt=other.type==='field'?.12:other.type==='maple'?.55:.53;
      grid.push([...c,mix(depth,alt,blend),rim,radius]);
    }
    function read(p,i,a,b){
      return mix(mix(grid[p][i],grid[p+1][i],a),mix(grid[p+15][i],grid[p+16][i],a),b);
    }
    for(let v=-1;v<=N;v++){
      if(v>0&&v%17===0)yield;
      const y=oy+(v+.5)*S/N;
      for(let u=-1;u<=N;u++){
        const x=ox+(u+.5)*S/N,idx=((v+1)*(N+2)+u+1)*4;
        const d=river(x,y);
        const drift=n(x*.0023+131,y*.0028)+n(x*.0054-26,y*.0051)*.31;
        const grit=n(x*.029,y*.039);
        const z=d+grit*2.83;
        let red,green,blue,alpha;
        if(z>0){
          const t=ease(z,-2,79);
          const k=n(x*.015-37,y*.059)*9+grit*5;
          red=mix(151,41,t)+k;green=mix(204,135,t)+k;blue=mix(186,143,t)+k*.7;
          alpha=203+29*t;
          const surf=ease(z,10+grit*3,.6);
          const streak=ease(abs(z-16),3,.2)*ease(grit,.1,.6);
          const foam=clamp(surf+streak*.51);
          red=mix(red,243,foam);green=mix(green,251,foam);blue=mix(blue,218,foam);
          alpha=mix(alpha,221,foam);
        }else if(z>-31){
          const k=ease(z,-32,-3);
          const ink=ease(z,-26,-7)*(1-ease(z,-7,-.9));
          const surf=ease(z,-6,0);
          red=mix(mix(131,72,ink),243,surf);green=mix(mix(148,117,ink),251,surf);blue=mix(mix(99,90,ink),218,surf);
          alpha=mix(53,154+grit*32,k)+surf*61;
        }else{
          const meander=sin(y/241+x/630+2.1*n(x*.00156-12,y*.0018-11))*.5;
          const path=ease(abs(meander),.32,.03);
          const cool=clamp(.23+drift*.75+grit*.075);
          red=mix(247,73,cool);green=mix(230,149,cool);blue=mix(189,135,cool);
          alpha=54+cool*57+23*drift;
          const gx=(u+.5)/15+1,gy=(v+.5)/15+1;
          const ix=Math.floor(gx),iy=Math.floor(gy),a=gx-ix,b=gy-iy,idx=ix+iy*15;
          const margin=read(idx,4,a,b),contour=margin>.01?read(idx,5,a,b):0;
          const agate=margin*.35*ease(abs(sin(contour/32+grit*.16)),.5,.02);
          const depth=read(idx,3,a,b)*clamp(.81+.29*drift+.22*grit);
          red=mix(red,read(idx,0,a,b),depth);green=mix(green,read(idx,1,a,b),depth);
          blue=mix(blue,read(idx,2,a,b),depth);
          alpha+=depth*107+agate*119;
          red=mix(red,107,agate);green=mix(green,75,agate);blue=mix(blue,63,agate);
          if(path>0){
            red=mix(red,249,path);green=mix(green,229,path);blue=mix(blue,189,path);
            alpha=mix(alpha,139+13*grit,path);
          }
        }
        data[idx]=red;data[idx+1]=green;data[idx+2]=blue;data[idx+3]=alpha;
      }
    }
    tc.putImageData(img,0,0);
    const floor=offscreen(S,Math.ceil(H));
    const b=floor.getContext('2d',{willReadFrequently:true,alpha:false});
    const sheet=this.art.weave,sw=sheet.width,sh=sheet.height;
    const sx=((ox%sw)+sw)%sw,sy=((j*floor.height%sh)+sh)%sh;
    for(let y=-sy;y<floor.height;y+=sh)for(let x=-sx;x<S;x+=sw)b.drawImage(sheet,x,y);
    b.scale(1,floor.height/H);b.lineCap='round';
    b.drawImage(tint,1,1,N,N,0,0,S,H);
    // Dry-brush flecks, hair-thin grasses and drift on the river. These are
    // pigment in the ground wash; standing plants are separate cuttable objects.
    for(let m=0;m<660;m++){
      if(m>0&&m%140===0)yield;
      const x=r()*S,y=r()*H,d=river(ox+x,oy+y/DEPTH),size=sample(.29,1.65);
      if(d>3){
        const w=sample(1.8,21)*(d<8?1.4:1);
        oval(b,x,y,w,size*.49,r()<.78?'#ecfff052':'#214c5019',sample(-.07,.07));
        if(r()<.069)ripples.push([x+ox,y+oy*DEPTH,r()*TAU,sample(.68,1.36)]);
        continue;
      }
      const warm=r()<.24;
      oval(b,x,y,size*1.57,size*.83,warm?'#bf863349':'#43625839',sample(-.52,.3));
      if(m%5===0){
        const w=sample(3,10);
        for(let k=0;k<3;k++){
          const l=sample(1,5);
          spear(b,x+k*2,y,x+sample(-4,6)+k*3,y-l-w*.25,sample(.3,.92),warm?'#bd913958':'#3e624448');
        }
      }else if(m%9===0){
        oval(b,x-1,y-1,size,size*.56,'#fffaedb8',-.3);
      }
    }
    yield;
    return {floor,ripples,mono:monochrome(floor,.79)};
  }
  tile(i,j,time,blocking){
    const key=i+'|'+j;
    let patch=this.cache.get(key);
    if(!patch){
      let job=this.jobs.get(key);
      if(!job){job=this.buildTile(i,j);this.jobs.set(key,job)}
      let step=job.next();
      if(blocking)while(!step.done)step=job.next();
      if(!step.done)return;
      patch=step.value;this.cache.set(key,patch);this.jobs.delete(key);
    }
    patch.last=time;return patch;
  }
  // Fill a halo around the visible tiles in short pieces. Finishing a whole
  // 3-4 tile strip in the frame that crosses a river caused visible spikes.
  warm(x,y,w,h,g){
    // The archive has no player. Only prepare the visible paper for it.
    const ws=w*.5+(g?381:26),hs=h*.5+(g?312:26);
    const vx=g?g.p.vx:0,vy=g?g.p.vy:0,time=g?g.time:0;
    const end=performance.now()+(g?1.62:4);
    const a=Math.floor((x-ws)/S),b=Math.floor((x+ws)/S);
    const d=Math.floor((y-hs)/H),e=Math.floor((y+hs)/H);
    const missing=[];
    for(let j=d;j<=e;j++)for(let i=a;i<=b;i++){
      const patch=this.cache.get(i+'|'+j);
      if(patch)patch.last=time;
      else{
        const dx=abs((i+.5)*S-x-vx*.38)-S*.5-w*.5;
        const dy=abs((j+.5)*H-y-vy*.28)-H*.5-h*.5;
        missing.push([i,j,max(dx,dy)]);
      }
    }
    missing.sort((a,b)=>a[2]-b[2]);
    for(const [i,j] of missing){
      do{if(performance.now()>end)return false}while(!this.tile(i,j,time,false));
    }
    if(this.jobs.size>5)this.jobs.clear();
    return true;
  }
  draw(c,g,w,h){
    const x=g.cam.x,y=g.cam.y*DEPTH;
    let first=Math.floor((x-w*.5-26)/S),last=Math.floor((x+w*.5+26)/S);
    let top=Math.floor((y-h*.5-26)/H),bottom=Math.floor((y+h*.5+26)/H);
    const matrix=c.getTransform();
    const snapX=v=>(Math.round(v*matrix.a+matrix.e)-matrix.e)/matrix.a;
    const snapY=v=>(Math.round(v*matrix.d+matrix.f)-matrix.f)/matrix.d;
    for(let j=top;j<=bottom;j++)for(let i=first;i<=last;i++){
      const patch=this.tile(i,j,g.time,true);
      const l=snapX(i*S),t=snapY(j*H);
      const width=snapX((i+1)*S)-l,height=snapY((j+1)*H)-t;
      if(!c.inkWash||c.inkWash<.99)c.drawImage(patch.floor,l,t,width,height);
      if(c.inkWash){
        c.globalAlpha=c.inkWash;c.drawImage(patch.mono,l,t,width,height);c.globalAlpha=1;
      }
      for(const [rx,ry,phase,s] of patch.ripples){
        if(abs(rx-x)>w*.5+30||abs(ry-y)>h*.5+9)continue;
        const f=sin(g.time*2.6+phase);
        oval(c,rx+f*5,ry+cos(phase+g.time*2)*1.6,(8+6*f)*s,.85*s,'#e5fff1bc');
        oval(c,rx-8,ry+3,(4+3*f)*s,.53*s,'#ffffff90');
      }
    }
    this.warm(x,y,w,h,g);
    if(this.cache.size>34)for(const [k,v] of this.cache)if(v.last<g.time-.78)this.cache.delete(k);
  }
  scatter(c,e){
    if(e.mat!=='tree'&&e.kind!=='peak'&&e.kind!=='ridge')return;
    // A tree's scatter is seeded once and never moves. Cache just this
    // transparent layer, leaving each tree's sway and destruction live.
    let patch=this.leaves.get(e);
    const w=Math.ceil(e.w*.64+6),h=Math.ceil(e.w*.30+5);
    if(!patch){
      patch=offscreen(2*w,2*h);
      const b=patch.getContext('2d',{willReadFrequently:true});
      this.flecks(b,e,w,h);this.leaves.set(e,patch);
    }
    c.drawImage(patch,e.x-7-w,e.y*DEPTH-h);
  }
  flecks(c,e,w,h){
    const colored=e.kind==='maple'||e.kind==='gold';
    const palette=e.kind==='maple'?['#981d0b97','#f6772cd7','#ca321cc4']:e.kind==='gold'?['#b97822ab','#dc8814d6','#ffca29e0']:['#35625089','#60753963','#5f77618c'];
    for(let j=0;j<(colored?43:26);j++){
      const a=j*2.399+e.phase,r=e.w*(.17+.47*frac(e.phase+j*.721));
      const x=w+cos(a)*r,y=h+sin(a)*r*.46;
      const size=1.3+2.8*frac(j*.167+e.phase);
      oval(c,x,y,size,size*.40,palette[j%3],a+cos(j));
    }
  }
  airPass(c,g,w,h,front){
    const time=g.time,x0=g.cam.x,y0=g.cam.y*DEPTH;
    const zone=g.land.atlas.sample(g.p.x,g.p.y).zone.type;
    const weight=(g.fx.reduced?.35:1)*(zone==='hills'?.6:zone==='maple'?1.23:1);
    const spanW=w+136,spanH=h+136;
    for(let i=front?0:1;i<min(this.air.length,this.air.length*weight);i+=2){
      const a=this.air[i],t=time+a.a;
      const depth=.86+a.z*.35;
      const x=x0-spanW/2+frac(a.x+(-x0*depth-t*(29+a.z*66)+13*cos(t*1.7))/spanW)*spanW;
      const y=y0-spanH/2+frac(a.y+(-y0*depth+t*(14+a.z*27)+sin(t*1.8)*13)/spanH)*spanH;
      const size=(front?1.1:.8)*(.5+1.3*a.s);
      if(a.z<.44){
        const col=zone==='maple'?(i%2?'#c8290adc':'#f06521ed'):
          zone==='forest'||zone==='bamboo'?(i%2?'#4f773cc0':'#9f9836ab'):
          zone==='hills'?'#ffebc5ad':a.z<.168?'#ce4621ce':a.z<.29?'#f7ab2ed0':'#526e47a6';
        const k=t*1.52+sin(t*1.14)*2,s=cos(k),v=sin(k);
        const flip=sin(t*3.63)*size;
        poly(c,[[x-3.6*size*s,y-3.6*size*v],[x+v*flip,y-s*flip],
          [x+3*size*s,y+3*size*v],[x-v*flip,y+s*flip]],col);
      }else{
        const r=size*(.65+.44*sin(t*3));
        oval(c,x,y,r,r,'#fffde1d9');
        if(r>1.55)glow(c,x,y,6,'#ffdf7f',.28);
      }
    }
  }
}
