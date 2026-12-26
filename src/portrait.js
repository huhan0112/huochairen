import {PortraitMotion,gestures,signature} from './portrait-motion.js';
import {costumeWipe} from './portrait-flourish.js';
import {cos,sin,ease,keyframe} from './math.js';
import {line,oval,poly,spear,glow,offscreen} from './paint.js';
import {bladeLook} from './attire.js';
import {drawSword} from './swordsman.js';
import {drawOutfit} from './outfit.js';
import {portraitPoint as xy,portraitPose} from './portrait-rig.js';
import {HEAD_SCALE} from './proportions.js';

const INK='#100f0f';
function brush(c,color,x,y,...curves){
  c.beginPath();c.moveTo(x,y);
  for(const a of curves)c.bezierCurveTo(...a);
  c.fillStyle=color;c.fill();
}
// Two small brush cuts use the same warm paper colour as the battle eyes.
// Portrait space is mirrored. The gaze settles slightly towards the lead hand.
function gaze(c,q,t,reduced,covered){
  const peek=Math.max(0,Math.min(1,q.tip));
  const open=reduced?1:.05+.95*q.blink;
  c.save();
  c.translate(1.5+6.7*peek+q.glance*2.7-3.1*(q.motion?.look||0),(covered?12.3-3.7*peek:4-4*peek)+4*(q.motion?.dip||0));
  c.rotate(-.102*peek+.019*q.breath);
  for(const side of [-1,1]){
    c.save();
    c.translate(side*12.65,side*(-.65*peek));
    c.scale(side*(1-(side>0?.165:.05)*peek),open);
    brush(c,'#080f10',-8.8,2.9,[-4.5,-2.1,5.8,-5.8,10.7,-4.7],
      [8.1,2.9,1.6,6.2,-8.8,2.9]);
    brush(c,'#fff1c4',-7.85,1.85,[-5.5,-.9,3.8,-3.61,9.24,-3.67],
      [7.23,1.4,1.1,5.04,-7.85,1.85]);
    brush(c,'#fffcdf',-7.54,1.76,[-4.85,.18,2.4,-2.28,7.78,-3.21],
      [3.05,-1.35,1.45,1.45,-7.54,1.76]);
    c.restore();
  }
  c.restore();
}
function tuft(c,head,q,t,strength){
  c.save();c.translate(...head);c.rotate(.101*q.tip);c.scale(HEAD_SCALE,HEAD_SCALE);
  const a=sin(2.69*t)*strength,b=sin(2.27*t+1.9)*strength;
  const hair='#111112';
  brush(c,hair,-8,-40,[-15,-52,-14,-69,-36,-75],[-45,-78,-52,-77,-58,-74],
    [-44,-74,-44,-59,-71,-59],[-55,-47,-43,-54,-34,-53],[-24,-54,-21,-40,-17,-36]);
  brush(c,hair,-19,-50,[-71,-48,-75,-10+a*9,-119,-38+b*8],
    [-143,-55+b*8,-151,-24+a*14,-166,-16+b*6],
    [-139,-20+b*5,-142,-48+a*7,-117,-33+b*7],[-77,-4+a*11,-59,-45+b*6,-15,-46]);
  brush(c,hair,-21,-44,[-52,-47,-67,-22+b*4,-86,-28+b*10],
    [-104,-32+b*6,-116,-13+a*8,-118,-3+b*7],
    [-103,-29+a*8,-85,-16+b*9,-73,-24+b*9],[-62,-30+b*5,-38,-42,-19,-43]);
  brush(c,hair,-18,-42,[-43,-53,-72,-13+a*10,-98,-24+b*6],
    [-69,-17+a*5,-52,-48,-18,-45],[-18,-45,-15,-42,-18,-42]);
  for(let i=0;i<4;i++)spear(c,-132,-34+b*7,-154-i*3,-13+b*7,1.6,hair);
  oval(c,-18,-47,7.9,6.1,'#151618',-.39);
  oval(c,-18,-47,6.5,4.5,'#e9411f',-.39);
  oval(c,-16,-43,7.8,5.4,'#101011',-.39);
  const light=c.createLinearGradient(-42,-39,28,45);
  light.addColorStop(0,'#161616');light.addColorStop(.59,'#0d0d0e');light.addColorStop(1,'#161616');
  oval(c,0,0,40.3,42.45,light);
  c.beginPath();c.arc(1,.9,40.1,3.55,5.42);c.strokeStyle='#2d2c2a';c.lineWidth=1.26;c.stroke();
  gaze(c,q,t,strength<.5,false);
  c.restore();
}

// Two sheets of silk with different wind phase and a split dry-brush hem.
// Sample the ribbon in material space, so the folds pass down its length.
const far=[[0,0,0,9],[.19,62,2,11],[.4,140,24,13],[.64,221,2,21],[.82,292,-2,18],[.93,329,5,9],[1,354,17,.2]];
const near=[[0,0,-4,12],[.185,63,8,17],[.42,151,56,14],[.65,231,62,19],[.82,294,87,18],[.944,327,134,9],[1,339,170,.1]];
const sample=keys=>Array.from({length:62},(_,i)=>keyframe(keys,i/61));
const silk=[sample(far),sample(near)];
function pennant(c,neck,t,front,strength,span){
  const pts=silk[front?1:0],phase=front?1.38:0;
  const nodes=pts.map(([dx,dy,r],i)=>{
    const u=i/(pts.length-1),wind=(sin(t*2.17-u*7.6+phase)*12+cos(t*3.61-u*13+phase)*5)*strength;
    const x=neck[0]-span*dx+u*u*5.8*sin(t*2.8-6*u+phase)*strength;
    const y=neck[1]+dy+u*(wind+sin(t*.86+phase)*13*strength);
    return [x,y,r*(1+.17*sin(t*2.52-8.5*u+phase)*strength)];
  });
  const side=(amount,start=0,end=62,flutter=0)=>nodes.slice(start,end).map(([x,y,r],i)=>{
    const a=(i+start)/61;
    return [x,y+r*(amount+.14*sin(a*14-2.63*t+phase)+flutter*sin(a*27-3.6*t))+sin(i*14)*a*1.6];
  });
  const dye=c.createLinearGradient(neck[0]-320,0,neck[0],0);
  dye.addColorStop(0,'#e5351a');dye.addColorStop(.28,'#c8170e');dye.addColorStop(.56,front?'#ef341c':'#8f0f0a');
  dye.addColorStop(.77,front?'#b81710':'#dd2817');dye.addColorStop(1,'#79100c');
  poly(c,[...side(-1),...side(1).reverse()],dye);
  poly(c,[...side(-.81,5,56),...side(-.3,12,48,.14).reverse()],'#fc472352');
  poly(c,[...side(.68,5,50),...side(.91,5,50,.08).reverse()],'#650d0d70');
  line(c,side(-1.12,34,58,.06),'#d22518ca',2.3);
  line(c,side(.95,6,36,.13),'#791510bd',1.8);
  line(c,side(-.13,7,26,.14),'#ff572a91',1.5);
  line(c,side(.43,37,60,.12),'#f7422389',1.3);
  const [x,y]=nodes[47],tail=nodes[61];
  if(!front){
    brush(c,'#bd1c11',x,y,[x-27*span,y+11,tail[0]+19*span,tail[1]+15,tail[0]-1,tail[1]+61],
      [tail[0]+14,tail[1]+25,x+16,y+11,x+53*span,y+19]);
    brush(c,'#d02917',neck[0]-21,neck[1]-2,[neck[0]-77,neck[1]-21,neck[0]-108,neck[1]-12,neck[0]-154,neck[1]+4],
      [neck[0]-95,neck[1]-12,neck[0]-89,neck[1]+15,neck[0]-36,neck[1]+12]);
  }
  for(let i=0;i<24;i++){
    const k=40+i%20,u=i%2?1:-1,[x,y,r]=nodes[k],z=nodes[Math.min(61,k+2+i%5)];
    spear(c,x,y+r*u*(1.02+.29*cos(6.7*i)),z[0]-4,z[1]+r*u*(1.17+.32*sin(i*4.1)),.43+.63*(i%3),'#d02e1794');
  }
}
function wrapNeck(c,n,t){
  c.save();c.translate(...n);c.rotate(.023*sin(t*2.2));
  brush(c,'#8a100b',-28,1,[-51,-9,-43,-30,-19,-31],[10,-32,41,-16,31,-4],
    [25,6,28,27,13,15],[3,0,-15,7,-28,1]);
  brush(c,'#d01d13',-38,-10,[-48,-20,-32,-35,-18,-30],[11,-26,39,-19,31,-3],
    [6,-19,-10,-5,-38,-10]);
  brush(c,'#b51b12',-50,14,[-37,-20,26,-25,30,2],[26,8,29,23,15,14],
    [7,-13,-26,11,-50,14]);
  brush(c,'#ec381a',-66,15,[-44,2,-16,-17,8,-12],[-12,-10,-26,11,-66,15]);
  brush(c,'#701211',-32,-29,[-14,-31,9,-20,14,-13],[-6,-21,-26,-25,-32,-29]);
  brush(c,'#f44325',-16,-5,[5,-16,27,0,26,5],[16,-5,4,-5,-16,-5]);
  c.restore();
}
function limb(c,chain,leg=false,bareFoot=true){
  const [a,b,d]=chain.map(xy);
  line(c,[a,b,d],INK,leg?8.5:6.68);
  line(c,[a,b],INK,leg?9.25:7.24);
  oval(c,...b,leg?5.42:4.46,leg?5.76:4.68,'#0c0c0c',.28);
  if(leg&&bareFoot){
    c.save();c.translate(d[0],639);c.scale(.88,.77);
    const w=d[0]<820?31:44;
    brush(c,'#101011',-6,-12,[-11,-2,-19,12,-9,13],[5,14,w,17,w,11],
      [w,5,9,3,5,-7],[2,-10,-3,-11,-6,-12]);
    c.restore();
  }
}
function fist(c,pos,right,q){
  const blade=right||q.twoHanded?q.blade:q.offBlade;
  const grip=right?q.grip:q.supportGrip;
  c.save();c.translate(...xy(pos));c.scale(.8,.8);
  if(!blade){
    c.rotate(.18+.045*q.breath);oval(c,0,0,7.25,13.4,INK);oval(c,5,-2,4.3,7.5,INK,-.56);
  }else{
    c.rotate(Math.atan2(-blade.dir[2],blade.dir[0]));
    c.scale(1.15-.055*grip,(right?1:-1)*(1.26-.12*grip));
    oval(c,0,0,11.25,10.4,'#121314');
    for(let i=-1;i<=1;i++)oval(c,i*(5.2-.3*grip),-3,3.9,6.9-.7*grip,'#171916',.12);
    oval(c,4.8,4.9-.8*grip,6.4,4.7,'#101513',.39-.17*grip);
    line(c,[[-6,-6],[-4,-7],[-1,-6]],'#6a6654',1.3);
    line(c,[[1,-6],[3,-7],[5,-6]],'#5d5948',1.07);
    line(c,[[1,2],[5,1],[8,3]],'#5d5647',1.08);
  }
  c.restore();
}
// Mirror only the off-hand's local steel and knot. Both blades point down
// at rest, with matching outer cutting edges and separately moving wrists.
function weapons(c,p,q,t){
  if(q.action?.swap)p=q.action.shown;
  const w=bladeLook(p.weapon,p.parts?.[5]??p.style,p.glamourBlade),view={project:xy,scale:q.scale,sway:q.sway,raised:q.raised};
  c.save();c.globalAlpha*=q.action?.steel??1;
  if(q.offBlade){
    c.save();c.scale(-1,1);
    drawSword(c,{blade:q.offBlade},w,t+.48,null,false,
      {...view,project:v=>[-v[0],650-v[2]],sway:q.offSway});
    c.restore();
  }
  drawSword(c,q,w,t,null,false,view);
  c.restore();
  if((q.twoHanded||q.offBlade)&&!q.free)fist(c,q.left[2],false,q);
  fist(c,q.right[2],true,q);
}
function figure(c,p,q,t,span,reduced){
  const n=xy(q.neck),head=xy(q.head),hip=xy(q.hip),flutter=reduced?.26:1;
  c.save();c.lineCap=c.lineJoin='round';
  pennant(c,n,t,false,flutter,span);
  pennant(c,n,t,true,flutter,span);
  limb(c,q.R,true);limb(c,q.L,true);
  limb(c,q.left);if(!q.twoHanded&&!q.offBlade)fist(c,q.left[2],false,q);
  line(c,[[hip[0],hip[1]-1],n,head],INK,19.3);
  line(c,[[hip[0],hip[1]-4],[n[0],n[1]+6]],INK,20.5);
  limb(c,q.right);
  tuft(c,head,q,t,flutter);
  wrapNeck(c,n,t);
  drawOutfit(c,p,q,xy,t);
  weapons(c,p,q,t);
  c.restore();
}

// The illustration preview can supply a different figure painter while
// reusing the living pose, ink strokes and the exact water reflection.
export const portraitInk={tuft,gaze,pennant,wrapNeck,limb,fist,weapons};
export class Portrait{
  constructor(scale,paintFigure=figure){
    this.motion=new PortraitMotion();
    this.basePainter=figure;this.paintFigure=paintFigure;
    this.s=Math.max(.68,Math.min(1.85,scale*1.13));
    this.canvas=offscreen(842*this.s,698*this.s);
    this.c=this.canvas.getContext('2d');
  }
  perform(time){return this.motion.perform(time)}
  performanceName(p=this.motion.current){return gestures[signature(p)]}
  draw(c,p,time,span=1,reduced=false,compact=false,weak=false){
    const a=this.c,s=this.s,t=reduced?0:time;
    const action=this.paintFigure===figure?null:this.motion.sample(p,t,reduced,weak);
    const q=this.pose=portraitPose(t,action?.shown?.weapon??p.weapon,reduced,compact,action);
    a.resetTransform();a.clearRect(0,0,this.canvas.width,this.canvas.height);
    // Solver x increases towards the actor's right. In a frontal view the
    // sword hand appears on the viewer's left. Mirror the actor only, never
    // the painted scene, the labels or the crossed lapels.
    a.setTransform(-s,0,0,s,(1672-420)*s,0);
    if(action?.before)costumeWipe(a,p,q,look=>this.paintFigure(a,look,q,t,span,reduced));
    else this.paintFigure(a,p,q,t,span,reduced);
    // The same drawing supplies the reflection. Compress the vertical axis
    // and refract horizontal strips independently, anchored to both ankles.
    c.save();
    const delta=reduced?0:weak?.42:1;
    c.save();c.translate(0,651);c.scale(1,-1);
    const depth=i=>2.34*i+i*i*.0079;
    for(let i=0;i<151;i+=1.84){
      const drift=delta*(4.2*sin(t*2.4+i*.238)+2.34*sin(t*1.3+i*.58)+3.6*sin(t*1.65-i*.13));
      const wave=sin(i*2.37-t*2.9*(weak?.54:1));
      c.globalAlpha=(.48+.17*wave)*ease(i,166,48);
      const y=650-depth(i+1.99),slice=depth(i+1.99)-depth(i);
      c.drawImage(this.canvas,0,y*s,842*s,slice*s,420+drift,-i-2.08,842,2.08);
    }
    c.restore();
    c.globalAlpha=1;
    for(const leg of [q.L,q.R]){
      const [u]=xy(leg[2]),x=1672-u;
      glow(c,x-10,650,84,'#130f0c',.66,.088);
      for(let i=0;i<16;i++){
        const u=sin(77.357*i),v=cos(1.6*i);
        const drift=delta*3*sin(t*1.73+i*7.3);
        spear(c,x+u*73+drift,650+v*4.3,x+u*103+drift,650+v*4.3,.51+(i%3)*.41,'#19131170');
      }
    }
    c.drawImage(this.canvas,0,0,s*842,s*698,420,0,842,698);
    c.restore();
  }
}
