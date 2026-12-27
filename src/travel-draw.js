// The field painter works in the rig's local three-dimensional coordinates.
// Reduce the brushwork at battle scale. The inventory icons never enter here.
import {PI,DEPTH,HEIGHT,mix,clamp,sin,cos,proj,blend,atan2,hypot,add,offset} from './math.js';
import {line,oval,poly,spear} from './paint.js';
import {mapleLeaf,stitch,pendant} from './attire-ink.js';
import {dyes} from './attire.js';
import {HEAD_SCALE} from './proportions.js';
import {headwear} from './headwear.js';
import {backPiece,wornWheel} from './mechanism.js';
import {dressAxes,wheelMount} from './drape.js';

const ink='#172622',dark='#344940',red='#c63314';
const palettes=dyes.map(({base,shadow,rim,detail,silk})=>({
  shade:rim,grey:shadow,flax:base,cloth:base,deep:shadow,edge:detail,red:silk
}));
const between=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
const shift=(a,b,s)=>[a[0]+b[0]*s,a[1]+b[1]*s];
const place=(p,o,f,s,h)=>[
  p[0]+o.front[0]*f+o.side[0]*s+o.up[0]*h,
  p[1]+o.front[1]*f+o.side[1]*s+o.up[1]*h,
  p[2]+o.front[2]*f+o.side[2]*s+o.up[2]*h];
const near=p=>p[1]*HEIGHT+p[2]*DEPTH;
function finish(c,fill,outline=ink,width=1.6){
  c.closePath();c.fillStyle=fill;c.fill();
  if(outline){c.strokeStyle=outline;c.lineWidth=width;c.stroke()}
}
function axis(a,b){
  const dx=b[0]-a[0],dy=b[1]-a[1],d=hypot(dx,dy);
  return d>.001?[-dy/d,dx/d]:[1,0];
}
// Rounded, tapered cloth section. The broad edge carries ink and the small
// fold is taken from the actual, projected segment instead of a frame atlas.
function taper(c,a,b,r,s,col,rim=ink,lw=1.42){
  const n=axis(a,b),u=[n[1],-n[0]];
  const a1=shift(a,n,r),a2=shift(a,n,-r),b1=shift(b,n,s),b2=shift(b,n,-s);
  c.beginPath();c.moveTo(...a1);c.lineTo(...b1);
  c.quadraticCurveTo(...shift(b,u,s*.94),...b2);c.lineTo(...a2);
  c.quadraticCurveTo(...shift(a,u,-r*1.21),...a1);finish(c,col,rim,lw);
}
function band(c,a,b,t,width,col,size,skew=0){
  const n=axis(a,b),from=between(a,b,t-skew),to=between(a,b,t+skew);
  line(c,[shift(from,n,-width),shift(to,n,width)],col,size);
}
function boots(c,leg,close,ghost,style=0){
  const {shade,grey,flax,cloth,deep,edge,red}=palettes[style];
  const [,k,a,t]=leg.map(proj);
  const b=between(k,a,.31),toe=between(a,t,1.21),r=close?4.7:4.3;
  if(ghost){line(c,[b,a,toe],ghost,7);return}
  taper(c,b,a,r,3.6,close?shade:ink);
  taper(c,between(a,t,-.19),toe,4,2.45,ink,ink,1.17);
  const n=axis(a,toe),up=n[1]>0?-1:1;
  line(c,[shift(a,n,-up*2.24),shift(toe,n,-up*1.46)],'#cbad76',1.18);
  const b2=between(b,a,.78);
  if(style>=3){
    const leather=[4,8,12].includes(style)?'#282320':cloth;
    taper(c,b,a,r,3.1,leather,ink,1.2);
    taper(c,between(a,t,-.1),toe,3.7,2.32,leather,ink,1.13);
    band(c,b,b2,.06,r,edge,1.9);
    band(c,b,b2,.53,3.42,shade,2.1,.13);
    line(c,[shift(a,n,-up*2.24),shift(toe,n,-up*1.46)],edge,1.27);
    if(style%4===3)line(c,[toe,shift(toe,n,up*2.6)],edge,1.6);
    return;
  }
  if(style===2){
    taper(c,b,b2,r-.25,3.4,'#382923',ink,1);
    band(c,b,b2,.29,4,'#fa5a2a',1.8,.18);band(c,b,b2,.61,3.6,'#ff672a',1.64,-.2);
    band(c,b,b2,.05,3.96,'#ffca80',1.23);return;
  }
  taper(c,b,b2,r-.25,3.4,close?cloth:grey,ink,1);
  band(c,b,b2,.33,3.66,deep,1.18,.11);band(c,b,b2,.57,3.37,shade,1.74,-.23);
  band(c,b,b2,.74,3.27,edge,1,-.12);
  oval(c,...shift(between(b,b2,.54),n,1.6),1.32,1.33,red);
}
function pants(c,leg,close,hasBoot,ghost){
  const [root,knee,foot,toe]=leg.map(proj);
  if(ghost){line(c,[root,knee,foot,toe],ghost,9.25);return}
  const base=close?'#243833':'#182726';
  taper(c,root,knee,6.45,5.15,base,ink,1.7);
  taper(c,knee,foot,5.08,3.37,base,ink,1.47);
  const n=axis(root,knee);
  spear(c,...shift(between(root,knee,.23),n,3.8),...shift(knee,n,2.3),1.18,'#677363');
  band(c,knee,foot,.08,3.44,'#586459',1.3,-.07);
  if(!hasBoot)line(c,[foot,toe],ink,6.1);
}
function cuff(c,arm,nearSide,hasCoat,ghost,style=0){
  const {shade,grey,flax,cloth,deep,edge,red}=palettes[style];
  const [,e,h]=arm.map(proj),start=between(e,h,hasCoat&&!style?.52:.24),end=between(e,h,.92);
  if(ghost){line(c,[start,h],ghost,7.5);return}
  if(style){
    const col=style===4||style===8||style===2?'#312521':style===10?'#258291':cloth;
    taper(c,start,end,4.68,3.62,col,ink,1.43);
    for(const t of [.08,.89])band(c,start,end,t,3.69,style>=8?'#f7c067':shade,1.72,-.04);
    if(style%4===1)band(c,start,end,.48,3.65,deep,1.56,.21);
    else oval(c,...between(start,end,.47),1.62,1.51,edge);
    return;
  }
  taper(c,start,end,4.74,3.55,nearSide?cloth:grey,ink,1.54);
  band(c,start,end,.18,3.8,shade,1.85,-.14);
  band(c,start,end,.47,3.62,deep,1,.14);
  band(c,start,end,.81,3.12,ink,1.65,-.07);
  oval(c,...between(start,end,.42),1.38,1.32,red);
}
function sleeve(c,chain,nearSide,pull,braced,ghost,style=0){
  const {shade,grey,flax,cloth,deep,edge,red}=palettes[style];
  const [s,e,h]=chain.map(proj);
  const elbow=chain[1],wrist=chain[2],shoulder=chain[0];
  const spread=hypot(wrist[0]-shoulder[0],wrist[1]-shoulder[1],wrist[2]-shoulder[2]);
  const bend=clamp((44-spread)/21);
  const fraction=(braced?.5:.73)-bend*.084;
  const end=proj(blend(elbow,wrist,fraction)),n=axis(s,e),v=axis(e,h);
  const open=proj(pull);
  const drop=shift(e,open,.55),gather=shift(end,open,.42);
  if(ghost){line(c,[s,drop,gather],ghost,11.4);line(c,[end,h],ghost,5.8);return}
  const light=nearSide?flax:style===2?'#87442f':'#e1d7b7',shadow=nearSide?grey:style===2?'#522e25':'#a0977e';
  line(c,[e,h],ink,6.42);
  const w=6.28+bend*.92;
  oval(c,...drop,w+.79,w+.84,ink);
  taper(c,s,drop,6.18,w,light,ink,1.75);
  // A single line of shadow at the armhole, then a small crescent of light.
  const foldCenter=between(s,drop,.29);
  c.beginPath();c.moveTo(...shift(foldCenter,n,-5.6));
  c.quadraticCurveTo(...between(s,drop,.11),...shift(foldCenter,n,5.8));
  c.strokeStyle=shadow;c.lineWidth=1.52;c.stroke();
  spear(c,...shift(between(s,drop,.68),n,-5.85),...shift(between(s,drop,.18),n,-3.9),2.3,shadow);
  // A held fold is anchored to the elbow. The free lip lags behind the
  // forearm, while the wrist, guard and point remain on their original rig.
  const outer=shift(drop,open,.3);
  taper(c,outer,gather,w,5.78,light,ink,1.66);
  oval(c,...drop,w-.37,w-.25,light);
  const cross=(e[0]-s[0])*(h[1]-e[1])-(e[1]-s[1])*(h[0]-e[0]);
  const inner=cross<0?-1:1;
  const corner=shift(between(drop,gather,.27),v,inner*5.5);
  spear(c,...corner,...shift(between(drop,gather,.47),v,-inner*4.5),1.05+2.2*bend,shadow);
  line(c,[shift(between(drop,gather,.54),v,-5.3),shift(between(drop,gather,.66),v,-1)],shadow,1.35);
  band(c,drop,gather,.92,5.03,shade,2.84,-.042);
  band(c,drop,gather,.78,5.08,edge,1.13,-.054);
}
function arm(c,p,chain,close,ghost,limb){
  const outfit=p.outfit;
  if(outfit.body&&!p.style)sleeve(c,chain,close,p.fabric.cuffs[chain===p.pose.right?1:0],!!outfit.arms,ghost,0);
  else{
    limb(c,chain,close?4.42:4.18,close,ghost,false);
    if(outfit.body&&(p.style<=4||p.style===6||p.style===7||p.style===11||p.style===8)){
      const [a,b]=chain.map(proj),d=dyes[p.style];
      const end=shift(between(a,b,.61),proj(p.fabric.cuffs[chain===p.pose.right?1:0]),.35);
      const fur=p.style===6,armor=p.style===8;
      taper(c,a,end,6.65,7.62,ghost||(armor?'#dda448':close?d.base:d.shadow),ghost?null:ink,1.31);
      if(!ghost){
        band(c,a,end,.91,6.77,fur?'#efdfc7':armor?'#ffca58':d.rim,fur?3.9:2.3);
        if(!fur)stitch(c,p.style,...between(a,end,.56),.19,.19);
      }
    }
  }

  if(outfit.arms)cuff(c,chain,close,!!outfit.body,ghost,p.parts?.[2]??p.style);
  if(!ghost)oval(c,...proj(chain[2]),3.05,3.14,ink);
}
function leg(c,p,chain,close,ghost,limb){
  const outfit=p.outfit;
  if(outfit.body&&!p.style)pants(c,chain,close,!!outfit.feet,ghost);
  else limb(c,chain,close?5.08:4.82,close,ghost,true,!!outfit.feet);
  if(outfit.feet)boots(c,chain,close,ghost,p.parts?.[3]??p.style);
}
// A flared envelope around the hips and knees. At any yaw the forward half
// of the elliptical waist faces the camera. Evaluate the two silhouettes
// and fold centres in 3D, then project the resulting hem onto the scroll.
export function skirtPoints(q,fabric){
  const o=dressAxes(q.c,q.c.hip),tuck=q.c.crouch;
  const hip=q.hip,belt=blend(hip,q.neck,.13);
  const angle=atan2(o.sideDepth,o.frontDepth);
  const step=(leg,i)=>(leg[1][i]-hip[i])*.26*(1-tuck);
  const ends=fabric.panels;
  function rim(a){
    const side=sin(a),toward=cos(a),amount=Math.abs(side),k=side<0?0:2,leg=side<0?q.L:q.R;
    const kick=(1-tuck)*Math.min(1,Math.abs(leg[1][2]-leg[0][2]+23)/23);
    const width=15.7-2.8*tuck+kick*1.45;
    const v=place(hip,o,toward*(11.4-2*tuck)-1,side*width,-21.1+7*tuck+1.7*side*side);
    for(let i=0;i<3;i++){
      v[i]+=mix(ends[1][i],ends[k][i],amount);
      if(i!==2)v[i]+=step(leg,i)*amount;
    }
    v[2]=Math.max(1.5,v[2]);
    return proj(v);
  }
  const rimA=angle-PI*.5,rimB=angle+PI*.5;
  const waist=a=>proj(place(belt,o,cos(a)*7.05,sin(a)*8.45,0));
  const centre=proj(belt),across=axis(proj(q.neck),centre);
  // Both panels start under the sash. During a tuck the projected pelvis
  // can face away from the camera, so use its own orientation there.
  const lo=between(shift(centre,across,-7.4),waist(rimA),tuck);
  const hi=between(shift(centre,across,7.4),waist(rimB),tuck);
  const left=rim(rimA),ml=rim(angle-.78),mid=rim(angle),mr=rim(angle+.78),right=rim(rimB);
  const rear=rim(angle+PI);
  const seam=.77,show=Math.max(0,cos(angle-seam));
  return {lo,hi,left,ml,mid,mr,right,rear,show,front:waist(seam),split:rim(seam+.16)};
}
function skirt(c,q,fabric,ghost,style=0){
  const {shade,grey,flax,cloth,deep,edge,red}=palettes[style];
  const {lo,hi,left,ml,mid,mr,right,rear,show,front,split}=skirtPoints(q,fabric);
  // Inner surface first, so a forward roll shows the lining, never a hole.
  c.beginPath();c.moveTo(...lo);c.lineTo(...left);c.quadraticCurveTo(...rear,...right);
  c.lineTo(...hi);finish(c,ghost||deep,ghost?null:ink,1.64);
  // A continuous tangent runs through the middle control, so the fabric
  // never forms a sharp point when the two outside corners move apart.
  const tangent=[mr[0]-ml[0],mr[1]-ml[1]];
  const p1=shift(mid,tangent,-.19),p2=shift(mid,tangent,.19);
  c.beginPath();c.moveTo(...lo);c.quadraticCurveTo(...between(lo,ml,.39),...left);
  c.bezierCurveTo(...ml,...p1,...mid);c.bezierCurveTo(...p2,...mr,...right);
  c.quadraticCurveTo(...between(hi,mr,.41),...hi);finish(c,ghost||cloth,ghost?null:ink,1.85);
  if(ghost)return;
  c.save();c.clip();
  const base=between(lo,hi,.64);
  poly(c,[hi,right,mr,between(base,mid,.21),between(hi,right,.54)],grey);
  const fold=between(lo,hi,.22);
  poly(c,[lo,fold,between(left,ml,.36),left],deep);
  spear(c,...fold,...ml,1.8,edge);
  spear(c,...between(lo,hi,.6),...between(mr,mid,.5),1.3,'#bdb096');
  const raised=p=>between(p,base,.125);
  c.beginPath();c.moveTo(...raised(left));
  c.bezierCurveTo(...raised(ml),...raised(p1),...raised(mid));
  c.bezierCurveTo(...raised(p2),...raised(mr),...raised(right));
  c.lineWidth=style?1.55:.87;c.strokeStyle=shade;c.stroke();
  if(style)stitch(c,style,...between(base,mr,.69),.235,-.35);
  if(show>.01){
    c.globalAlpha*=clamp(show*3.2);
    const bend=between(between(front,split,.46),mid,.19);
    c.beginPath();c.moveTo(...front);c.quadraticCurveTo(...bend,...split);
    c.strokeStyle=shade;c.lineWidth=3.18;c.stroke();
  }
  c.restore();
}
function jacket(c,q,ghost,style=0){
  const {shade,grey,flax,cloth,deep,edge,red}=palettes[style];
  const s=proj(q.neck),h=proj(q.hip),waist=between(h,s,.13);
  const n=axis(s,waist),r=10.7,low=7.45;
  const a=shift(s,n,-r),b=shift(s,n,r),d=shift(waist,n,low),e=shift(waist,n,-low);
  const o=dressAxes(q.c,q.c.chest),front=clamp((o.frontDepth+.16)*1.67);
  c.beginPath();c.moveTo(...a);c.quadraticCurveTo(...shift(s,[n[1],-n[0]],-6.1),...b);
  c.quadraticCurveTo(...shift(between(s,waist,.63),n,7.75),...d);
  c.lineTo(...e);c.quadraticCurveTo(...shift(between(s,waist,.63),n,-7.75),...a);
  finish(c,ghost||(style===4?'#28221f':flax),ghost?null:ink,1.82);
  if(ghost)return;
  c.save();c.clip();
  poly(c,[a,e,between(e,d,.41),between(s,waist,.8),between(a,e,.67),between(s,a,.45)],grey);
  spear(c,...b,...between(d,e,.38),2.3,'#d3c8a8');
  if(front>.01){
    c.globalAlpha*=front;
    const cross=between(s,waist,.37);
    line(c,[between(b,s,.25),cross],shade,3.14);
    line(c,[between(a,s,.29),cross,between(d,e,.12)],shade,4.33);
    line(c,[between(a,s,.44),shift(cross,n,.93),between(d,e,.21)],edge,1.17);
  }else{
    spear(c,...between(a,b,.32),...between(d,e,.43),1.68,'#c0b99f');
    line(c,[between(a,e,.31),between(b,d,.36)],'#b9ae90',1.05);
  }
  c.restore();
}
function sash(c,q,frame,outfit,ghost,style=0,t=0){
  const {red}=palettes[style];
  const o=dressAxes(q.c,q.c.hip),h=blend(q.hip,q.neck,.13),touch=q.c.crouch;
  const knot=place(h,o,5,6.9,0),jade=place(h,o,5,-6.5,0);
  const centre=proj(h),across=axis(proj(q.neck),centre);
  const pin=v=>{
    const [x,y]=proj(v),m=outfit.body?6.85:4.42;
    return shift(centre,across,clamp((x-centre[0])*across[0]+(y-centre[1])*across[1],-m,m));
  };
  const start=pin(knot),j=pin(jade);
  if(outfit.body){
    const x=shift(centre,across,-7.36),y=shift(centre,across,7.36);
    const tip=proj(add(place(knot,o,-2.7,4.7,-22+touch*11),frame.sash));
    const mid=proj(offset(place(knot,o,-2.1,2.1,-12+touch*6),frame.sash,.29));
    if(near(knot)>near(h)-1){
      c.beginPath();c.moveTo(...start);c.quadraticCurveTo(...mid,...tip);
      c.lineWidth=3.84;c.strokeStyle=ghost||ink;c.stroke();
      if(!ghost){c.lineWidth=2.11;c.strokeStyle=dark;c.stroke()}
    }
    if(ghost)return;
    const curve=shift(centre,[across[1],-across[0]],.71);
    line(c,[x,curve,y],ink,5.32);line(c,[x,curve,y],'#ac4025',1.31);
    if(near(knot)>near(h)-1)oval(c,...start,2.52,2.44,'#e74b1f');
  }
  if(!ghost&&outfit.charm&&near(jade)>near(h)-1.5){
    const ring=proj(add(place(jade,o,2,-1.2,-9+touch*5),frame.jade));
    const end=proj(add(place(jade,o,1,-1.8,-17.8+touch*9),frame.tassel));
    if(style){
      line(c,[j,ring,end],ink,3.05);line(c,[j,ring,end],red,1.8);
      c.save();c.translate(...ring);c.scale(.254,.254);pendant(c,style,t);c.restore();return;
    }
    line(c,[j,ring],red,1.6);line(c,[ring,end],'#134c44',2.24);
    oval(c,...ring,3.55,3.44,ink);oval(c,...ring,2.76,2.72,'#def3ce');oval(c,...ring,1.18,1.14,'#46665d');
  }
}
export function travelBody(c,p,ghost,limb){
  const q=p.pose,o=p.outfit;
  const rightNear=near(q.right[0])>near(q.left[0]),rNear=near(q.R[1])>near(q.L[1]);
  const first=rightNear?q.left:q.right,last=rightNear?q.right:q.left;
  const wheel=o.body&&!ghost&&p.style===10?wheelMount(q):null;
  if(wheel){
    if(wheel.depth<=0)wornWheel(c,wheel,p.clock);
  }else if(o.body&&!ghost&&(p.style===3||p.style===7||p.style>=9)){
    // Follow the same rolled chest frame as the sash. Fold the frame when
    // tucked, and foreshorten its span when it turns side-on to the camera.
    const basis=dressAxes(q.c,q.c.chest),up=proj(basis.up);
    const scale=.212*(1-.52*q.c.crouch);
    const base=proj(place(q.neck,basis,-6,0,0)),lag=proj(p.fabric.sash);
    c.save();c.translate(...base);c.rotate(atan2(up[0],-up[1])+lag[0]*.007);
    c.scale(scale*(.6+.4*Math.abs(basis.frontDepth)),scale);
    backPiece(c,p.style,p.clock||0,true);c.restore();
  }
  arm(c,p,first,false,ghost,limb);
  leg(c,p,rNear?q.L:q.R,false,ghost,limb);leg(c,p,rNear?q.R:q.L,true,ghost,limb);
  if(o.body){
    if(p.style!==7)skirt(c,q,p.fabric,ghost,p.style);
    jacket(c,q,ghost,p.style);
    line(c,[proj(q.neck),proj(q.head)],ghost||ink,8.6);
  }else{
    line(c,[proj(q.hip),proj(q.neck),proj(q.head)],ghost||ink,7.75);
    if(!ghost)band(c,proj(q.hip),proj(q.neck),.16,5.64,red,2.9);
  }
  if(o.body||o.charm)sash(c,q,p.fabric,o,ghost,p.parts?.[4]??p.style,p.clock);
  if(wheel?.depth>0)wornWheel(c,wheel,p.clock);
  arm(c,p,last,true,ghost,limb);
}

// The crown and brim stay perpendicular to the head's up vector, including
// during a somersault. If we see the underside, the head occludes it.
function hatFrame(q){
  const a=dressAxes(q.c,q.c.face),tuck=q.c.crouch;
  const tilt=.24-.1*tuck-.19*q.c.dash-.29*(q.c.nod||0);
  const normal=offset(a.up,a.front,-tilt);
  const axis=proj(normal),r=18.2-tuck*3;
  const centre=proj(offset(q.head,normal,(11.65-3.2*tuck)*HEAD_SCALE));
  const facing=near(normal)/Math.sqrt((DEPTH*DEPTH+HEIGHT*HEIGHT)*(1+tilt*tilt));
  return {a,centre,r,facing,angle:atan2(axis[0],-axis[1]),height:hypot(...axis)*11.2};
}
export function hatUnder(q){return hatFrame(q).facing<0}
export function fieldHat(c,p,ghost){
  const style=p.parts?.[0]??p.style??0;
  const q=p.pose,{centre,r,facing,angle,height}=hatFrame(q);
  if(style>=5){
    c.save();c.translate(...proj(q.head));c.rotate(angle);
    const k=.254*HEAD_SCALE*(1-.26*q.c.crouch);
    c.scale(k,k);
    if(ghost)oval(c,0,-37,43,21,ghost);
    else headwear(c,style,p.clock||0,true);
    c.restore();return;
  }
  const ry=clamp(Math.abs(facing)*r,.91,r);
  c.save();c.translate(...centre);c.rotate(angle);
  if(ghost){oval(c,0,0,r,ry,ghost);poly(c,[[-r,0],[0,-height],[r,0]],ghost);c.restore();return}
  const z=Math.max(ry*.88,height);
  const col=['#d7b77b','#e8c589','#a95532','#45304e','#241d1d'][style];
  oval(c,0,.8,r+1.3,ry+1.06,ink);
  oval(c,0,0,r,ry,facing>=0?'#b38947':'#5d4c30');
  if(facing>=0||height>ry){
    c.beginPath();c.moveTo(-r,0);c.quadraticCurveTo(-6,-height*.63,-2.3,-height);
    c.quadraticCurveTo(0,-height-1,2.3,-height);
    c.quadraticCurveTo(8,-height*.55,r,0);
    c.ellipse(0,0,r,ry,0,0,PI);finish(c,col,'#3a3021',1.38);
    if(ry>height*.72){
      oval(c,0,-.4,r-.94,ry-.96>0?ry-.96:.12,col);
    }
    const top=-height*.78;
    c.beginPath();c.moveTo(0,top);c.lineTo(-r,.12);c.ellipse(0,0,r,ry,0,PI,2.15,true);
    finish(c,style>=2?'#30212a':'#ad894e',null);
    poly(c,[[0,top],[r*.49,ry*.71],[r*.33,ry*.85]],'#f5db995f');
    const f=Math.max(0,clamp((ry-height*.72)/6));
    for(let i=0;i<7;i++){
      const a=i*PI/6;
      const x=cos(a)*r,y=sin(a)*ry;
      line(c,[[0,top],[x*.6,top*.43+y*.53],[x,y-.25]],i%2?'#8f7042':'#7b6038',.89);
      if(f>.16)line(c,[[0,top],[x*.95,-y*.9]],'#976934',f);
    }
    c.beginPath();c.ellipse(0,.3,r-.8,Math.max(.6,ry-.74),.01,.25,2.67);
    c.strokeStyle=style?dyes[style].detail:'#fbe49f';c.lineWidth=style?2.11:1.34;c.stroke();
    c.beginPath();c.ellipse(0,top*.28,r*.67,ry*.65,0,.08,2.98);
    c.strokeStyle='#8f6c39';c.lineWidth=.94;c.stroke();
    if(style===2){
      mapleLeaf(c,8,top+.3,5,.2);
    }else if(style===3||style===4){
      stitch(c,style,3,top*.45,.38,-.32);
    }else if(style===1){
      const swing=1.3*sin((p.clock||0)*3);
      line(c,[[0,top],[-r+2,1],[-r-4,4],[-r-7+swing,12]],'#69512c',1.43);
      oval(c,-r+2,1,2.1,2.07,'#ecb653');
    }
    oval(c,0,top,2.73,1.89,'#624622');
    oval(c,-.32,top-.8,1.98,1.27,'#ffe198');
  }
  if(facing<0){
    oval(c,0,0,r+1.1,ry+.94,ink);
    oval(c,0,0,r-.86,Math.max(.55,ry-.7),'#866c42');
    line(c,[[-r*.82,0],[0,-z*.3],[r*.82,.5]],'#573b21',1.06);
  }
  c.restore();
}
export function hatTies(c,q){
  const o=dressAxes(q.c,q.c.face);
  if(o.frontDepth<-.2)return;
  const knot=proj(place(q.head,o,4.8,0,-8.5));
  const left=proj(place(q.head,o,.5,-9.2,5.5)),right=proj(place(q.head,o,.5,9.2,5.5));
  line(c,[left,knot,right],'#b0894d',1.05);
  oval(c,...knot,1.7,1.6,'#b3371b');
}
