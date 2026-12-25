import {PI,TAU,cos,sin,proj,blend,DEPTH,HEIGHT,HERO_SCALE,clamp,mix,abs,hypot,atan2,ease,smooth,max,min} from './math.js';
import {line,oval,poly,glow,gleam,spear,sprite} from './paint.js';
import {pigment} from './brush-pigment.js';

export function groundFx(c,g,art){
  for(const e of g.fx.stains){
    const x=e.x,y=e.y*DEPTH;
    c.globalAlpha=ease(e.life/e.max,0,.69);
    if(e.typ==='cut'){
      for(let j=-2;j<=2;j++)spear(c,x+j*3,y,x+j*4+2,y-5-j,1.06,'#597542ab');
    }else if(e.typ==='dust')glow(c,x,y,e.size*1.66,e.col,.49,.54);
    else if(e.typ==='chip'){
      const s=e.size;
      poly(c,[[x-s,y],[x-.23*s,y-s*.6],[x+s,y+s*.13],[x+s*.25,y+.49*s]],e.col+'b6');
    }else if(e.size<10)oval(c,x,y,e.size,e.size*.57,e.col+'83',e.a);
    else{
      c.save();c.translate(x,y);c.scale(1,.61);c.rotate(e.a);
      c.globalAlpha*=.46;
      sprite(c,art.bloom,e.size*2.68,e.size*2.15);
      sprite(c,art.splat,e.size*3.8,e.size*3.36);
      c.restore();
    }
  }
  c.globalAlpha=1;
  const p=g.p;
  const oldest=g.fx.ghosts.find(q=>q.dash);
  if(oldest){
    const f=clamp(oldest.life/.069);
    c.save();c.translate(oldest.x,oldest.y*DEPTH+3);
    c.scale(1,DEPTH);c.rotate(oldest.dir);
    const d=hypot(p.x-oldest.x,p.y-oldest.y);
    c.globalAlpha=.47*f;
    sprite(c,art.splat,97,54);
    for(const side of [-1,1]){
      spear(c,d,side*20,-34,side*16,3,oldest.weapon.color);
      spear(c,d+18,side*23,-12,side*25,1.64,'#fffbe1');
    }
    c.restore();
  }
  for(const f of g.fx.flashes)glow(c,f.x,f.y*DEPTH,f.r*1.65,f.color,.58*f.life/f.max,.65);
  for(const t of g.fx.trails){
    if(!t.path.length)continue;
    const v=t.path[t.path.length-1].tip;
    glow(c,v[0],v[1]*DEPTH,95,t.w.edge,.53*clamp(1-(t.age-t.path[t.path.length-1].time)/t.life),.65);
  }
  if(p.hp<p.maxHP*.6)glow(c,p.x,p.y*DEPTH,45,'#c92316',.24+.15*cos(g.time*6),.63);
}
function thrust(c,t,strength){
  const q=t.path[t.path.length-1],w=t.w;
  const a=proj(q.guard),b=proj(q.outer),angle=atan2(b[1]-a[1],b[0]-a[0]);
  const l=hypot(b[0]-a[0],b[1]-a[1]);
  const s=Math.max(.1,Math.sin(clamp((q.t-.18)/.69)*PI));
  c.save();c.translate(...a);c.rotate(angle);c.globalAlpha*=strength*s;
  glow(c,l*.62,0,l*.76,w.edge,.89,.27);
  poly(c,[[-26,0],[l*.26,-14],[l+21,0],[l*.22,15]],w.color+'90');
  for(let j=-1;j<2;j+=2){
    spear(c,-37,12*j,l+12,0,4,w.edge);
    spear(c,-9,17*j,l*.91,1*j,1.8,'#ffffed');
    spear(c,10,19*j,l*.55+8,24*j,1.51,w.color);
  }
  poly(c,[[-18,0],[l*.34,-7],[l+28,0],[l*.34,7]],'#fffef7');
  gleam(c,l-4,0,38,.03,w.edge);
  c.strokeStyle=w.edge;c.lineWidth=2.1;
  c.beginPath();c.ellipse(l*.59,0,7,27*s,-.05,0,TAU);c.stroke();
  c.restore();
}
// Short, tapering strokes at the two projected blade crossings. They stay
// anchored in world space when the player keeps moving through the cut.
function crossing(c,t){
  const mark=t.notch;
  if(!mark)return;
  const opacity=ease(t.age-mark.at,t.life*.91,t.life*.18);
  if(!opacity)return;
  const stroke=(m,side,weight)=>{
    const pt=proj(m.point);
    c.save();c.translate(...pt);
    c.rotate(atan2(sin(m.a)*DEPTH,cos(m.a))+side*.72);
    c.globalAlpha*=opacity*weight;
    const d=51*t.w.length/91;
    spear(c,-d,-.5,d+14,0,4.1,t.w.color+'b3');
    spear(c,-d-7,-.5,d+17,-.5,2,t.w.edge);
    spear(c,-d*.7,-1,d+10,0,1.22,'#fffef1');
    spear(c,-d,5,d*.7,2,.93,t.w.color+'bb');
    c.restore();
  };
  if(t.first)stroke(t.first,1,.81);
  stroke(mark,t.pass?-1:1,.96);
}
// Every strip samples the historical weapon segment, including its projected
// pitch, travelled distance, and any delay from local hit-stop.
export function slash(c,t,g,wash=1){
  const path=t.path,w=t.w;
  if(path.length<2)return;
  const last=path[path.length-1],opacity=ease((t.age-last.time)/t.life,1,.12);
  c.save();
  c.globalAlpha*=opacity*(g.fx.reduced?.72:1);
  if(t.cut.thrust){
    thrust(c,t,.98);
  } else {
    const cut=t.cut;
    const width=cut.twin?.41:cut.low?.53:cut.counter?.64:cut.brace?1.13:
      cut.lift?.77:cut.id==='return'?.68:cut.turn?.83:1;
    const rows=path.map((q,i)=>{
      const u=i/(path.length-1);
      const tail=clamp(1-(t.age-q.time)/t.life);
      const gate=ease(q.t,t.window[0]-.04,t.window[0]+.065)*
        ease(q.t,t.window[1]+.10,t.window[1]-.025);
      const band=width*Math.pow(tail,.75)*gate*ease(u,0,.28);
      const p=proj(q.guard),o=proj(q.outer);
      // Use blade time, not the changing row index, to anchor the torn nib
      // when old samples drop out of the trail or a hit freezes the blade.
      return {x:p[0],y:p[1],dx:o[0]-p[0],dy:o[1]-p[1],band,u,
        tooth:.64*sin(q.t*179)+.36*cos(q.t*397),split:sin(q.t*81+2.7)};
    });
    // Separate bristles start and run out of ink at different points. Both
    // sides converge at the ends of a short stroke rather than being capped.
    const strip=(a,b,col,rough=0,phase=0,from=0,to=1)=>{
      const first=Math.floor(from*(rows.length-1)),last=Math.ceil(to*(rows.length-1));
      const center=(a+b)*.5,half=(b-a)*.5,ca=cos(phase),sa=sin(phase);
      c.beginPath();
      for(let side=-1;side<=1;side+=2){
        let px,py;
        for(let j=0;j<=last-first;j++){
          const {x,y,dx,dy,band,u,tooth,split}=rows[side<0?first+j:last-j];
          const fade=(from?clamp((u-from)*8):1)*(to<1?clamp((to-u)*8):1);
          const drift=rough*(ca*tooth+sa*split);
          const ratio=.89+(center-.89+drift+side*half*fade*(1+drift*3))*band+.086*(1-u);
          const bx=x+dx*ratio,by=y+dy*ratio;
          if(!j)c.lineTo(bx,by);
          else if(j>1)c.quadraticCurveTo(px,py,(px+bx)*.5,(py+by)*.5);
          px=bx;py=by;
        }
        c.lineTo(px,py);
      }
      c.closePath();c.fillStyle=col;c.fill();
    };
    const strength=c.globalAlpha,sun=w.id==='sun',moon=w.id==='moon',plain=w.id==='plain';
    const tooth=moon?.064:sun?.095:.134;
    // Keep the ground visible through the belly. The amber blade burns
    // darker, the willow lays a thin glaze, the straight blades run dry.
    c.globalAlpha=strength*wash*(moon?.68:sun?.97:plain?.71:.82);
    strip(.13,1.03,pigment(c,w.color),tooth);
    strip(.59,1.01,w.color+(sun?'87':'54'),tooth*.41,1,.21);
    strip(.73,1.048,w.edge+'9b',.026,2,.09);
    c.globalAlpha=strength;
    strip(.795,.947,w.edge+(moon?'93':'89'),.029,2,.23);
    strip(.91,1.012,'#fffef4',.012,2,.11);
    strip(1.019,1.047,w.color+'e2',.013,1);
    strip(.56,.595,w.color+'9b',tooth*.65,4,.07,.84);
    strip(.712,.739,'#fffde6ce',.044,1,.32,.97);
    if(!g.fx.reduced){
      if(cut.twin)crossing(c,t);
      if(cut.low||cut.lift){
        strip(-.065,-.018,w.color+'b6',.034,1,.14,.91);
        strip(.005,.032,'#fffeeabe',.017,4,.03,.79);
      }else if(cut.brace){
        strip(.096,.26,'#1d292b66',.106,1,.13,.82);
        strip(.29,.34,'#ffeab5dd',.074,5,.23,.87);
        strip(.37,.44,'#472e2177',.125,8,.42,.98);
      }
      strip(.34,.377,w.color+'84',tooth,2,.27,.94);
      strip(.38,.407,w.edge+'c4',tooth*.73,2,.08,.67);
      strip(.197,.218,w.color+'9b',tooth*.8,4,.03,.54);
      strip(.835,.866,'#fffdefdb',.021,4,.08,.72);
      strip(1.068,1.081,'#fffde7da',.017,0,.03,.76);
      strip(1.09,1.108,w.color+'85',.025,3,.48,.95);
      strip(1.125,1.139,w.color+'7b',.032,3,.07,.51);
    }
  }
  // Multiple shutter samples, not a uniform full-screen blur.
  if(!g.fx.reduced)for(let j=path.length-2;j>=Math.max(0,path.length-8);j-=2){
    const q=path[j],a=proj(q.guard),b=proj(q.tip);
    c.save();c.globalAlpha*=(t.cut.twin?.18:.33)*(1-(path.length-1-j)/9);
    line(c,[a,b],w.color,5.2);line(c,[a,b],'#ecfffe',2.46);c.restore();
  }
  if(t.age-last.time<.052){
    const end=proj(last.tip);
    glow(c,...end,37,w.edge,.7);
  }
  c.restore();
}
// Put the high-energy part of a flash under the actor. Stacked hits otherwise
// obscure the head during a point-blank counter. Keep a thin accent on top.
export function flashLayer(c,g){
  const p=g.p,head=proj(p.pose.head);
  for(const f of g.fx.flashes){
    const u=f.life/f.max;
    const x=f.x,y=f.y*DEPTH-f.z*HEIGHT;
    const d=min(hypot(x-p.x-head[0],y-p.y*DEPTH-head[1]),hypot(x-p.x,y-p.y*DEPTH+37));
    f.clearance=ease(d,12,76);
    const r=f.r*(.35+.78*u)*mix(.74,1,f.clearance);
    c.save();c.globalAlpha=clamp(u*1.93)*(g.fx.reduced?.42:.89);
    glow(c,x,y,r,f.color,u*.64);
    gleam(c,x,y,r,f.a,f.color);
    gleam(c,x,y,r*.61,f.a+1.17,'#fff1b4');c.restore();
  }
}
export function frontFx(c,g){
  for(const r of g.fx.rings){
    const u=1-r.life/r.max,rad=r.r*(1-(1-u)**2)+.1;
    c.globalAlpha=(1-u)*.88;
    c.beginPath();c.ellipse(r.x,r.y*DEPTH-r.z*HEIGHT,rad,rad*(r.z?.72:.42),r.tilt*.13,0,TAU);
    c.strokeStyle=r.col;c.lineWidth=1+2.4*(1-u);c.stroke();
  }
  for(const e of g.fx.particles){
    const u=e.life/e.max,s=e.size*(.5+.5*u);
    const x=e.x,y=e.y*DEPTH-e.z*HEIGHT;
    const dx=x-g.p.x,dy=y-g.p.y*DEPTH+57*HERO_SCALE;
    c.globalAlpha=clamp(u*3)*(.29+.71*ease(dx*dx+dy*dy*.24,268,1757));
    // Keep dark drops from forming an opaque spot over the mask on the
    // very first frames. Fast splashes fade in as they leave the impact.
    if(e.kind==='ink'){
      const age=e.max-e.life;
      const spread=hypot(e.vx,e.vy*DEPTH-e.vz*HEIGHT)*age;
      c.globalAlpha*=.075+.925*max(ease(spread,5,25),ease(age,.089,.176));
    }
    const col=e.color;
    if(e.kind==='spark'){
      const a=x-e.vx*.041*u,b=y-(e.vy*DEPTH-e.vz*HEIGHT)*.041*u;
      spear(c,x,y,a,b,s,col);
      oval(c,x,y,s*.62,s*.62,'#fffef2');
    }else if(e.kind==='leaf'){
      const cosR=cos(e.rot),sinR=sin(e.rot);
      const dx=s*cosR*2,dy=s*sinR*2;
      const fx=s*sinR,fy=-s*cosR;
      poly(c,[[x+dx,y+dy],[x+fx,y+fy],[x-dx,y-dy],[x-fx,y-fy]],col);
    }else if(e.kind==='grit'||e.kind==='shard'){
      const dx=cos(e.rot)*s,dy=sin(e.rot)*s;
      poly(c,[[x-dx*1.6,y-dy*1.6],[x+dx*.95,y+dy*.95],[x-1.16*dy,y+1.16*dx]],col);
    }else if(e.kind==='dust'){
      c.globalAlpha*=.43;oval(c,x,y,s*1.37,s*.56,col,e.rot);
    }else{
      oval(c,x,y,s*1.46,s*.76,col,e.rot);
      oval(c,x-e.vx*.016,y-e.vy*.012,s*.38,s*.31,col);
    }
  }
  c.globalAlpha=1;
  for(const f of g.fx.flashes){
    const u=f.life/f.max;
    c.save();c.globalAlpha=clamp(u*2)*(g.fx.reduced?.19:.42)*(.4+.6*f.clearance);
    const x=f.x,y=f.y*DEPTH-f.z*HEIGHT,r=f.r*(.19+.63*u)*(.51+.49*f.clearance);
    c.translate(x,y);c.rotate(f.a);
    spear(c,0,0,r,0,r*.048,'#fffdf0');spear(c,0,0,-r,0,r*.048,'#fffdf0');
    c.restore();
  }
}
