// Full-height figure shared by the live Tab page and the fitting room.
// The camera looks towards the actor. The sword hand is on the viewer’s left.
import {portraitPoint as xy} from './portrait-rig.js';
import {portraitInk} from './portrait.js';
import {drawSword} from './swordsman.js';
import {oval,line,spear} from './paint.js';
import {mix,clamp} from './math.js';
const {tuft,gaze,pennant,wrapNeck,limb}=portraitInk;
const {sin,atan2,hypot}=Math;
const black='#1b211f',ink='#2b302a',crease='#4c4d416b',light='#fff9e7',ivory='#f3ecd6',rust='#a6331b';
const linen='#f3ecd8',linenShade='#d8d2bd',deep='#b9b49f',weave='#2c3934';
const strokes=new Map(),thread=new WeakMap();
// A repeating dry wash follows each panel's local grain. It is independent
// of the equipment icons and is generated once per actor surface.
function grain(c){
  let dye=thread.get(c);
  if(!dye){
    const tile=document.createElement('canvas');tile.width=tile.height=96;
    const b=tile.getContext('2d',{willReadFrequently:true});
    let seed=139;const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    for(let i=0;i<1170;i++){
      const x=r()*96,y=r()*96,l=.35+2.45*r();
      b.fillStyle=i%4===0?'#fff8d94d':i%2?'#31211119':'#60431a10';
      b.fillRect(x,y,i%3===0?l:.58,i%3===0?.48:l);
    }
    dye=c.createPattern(tile,'repeat');thread.set(c,dye);
  }
  return dye;
}
function curve(c,d,fill,stroke=ink,width=1.7){
  // Reuse fixed brush shapes. Wind-driven contours are transient.
  let p=strokes.get(d);
  if(!p){p=new Path2D(d);if(d.length<150&&!d.includes('.')&&strokes.size<230)strokes.set(d,p)}
  if(fill){
    c.fillStyle=fill;c.fill(p);
    if(fill===linen||fill===linenShade||fill===weave||fill===deep||fill==='#ceb37b'||fill===ivory){c.fillStyle=grain(c);c.fill(p)}
  }
  if(stroke){c.strokeStyle=stroke;c.lineWidth=Math.min(1.78,width);c.stroke(p)}
  return p;
}
const creaseLine=(c,d,col=crease,w=1.2)=>curve(c,d,null,col,w);
function wash(c,x1,y1,x2,y2,colors){
  const f=c.createLinearGradient(x1,y1,x2,y2);
  colors.forEach((color,i)=>f.addColorStop(i/(colors.length-1),color));return f;
}
function axis(c,a,b){
  const dx=b[0]-a[0],dy=b[1]-a[1];
  c.translate(a[0],a[1]);c.rotate(atan2(-dx,dy));return hypot(dx,dy);
}
function along(a,b,k){return [mix(a[0],b[0],k),mix(a[1],b[1],k)]}
function knot(c,x,y,r){
  oval(c,x+1,y+1,r*1.5,r*1.22,'#15140f99',.3);
  oval(c,x-r*.48,y,r*.7,r*1.16,'#8f2312',.73);
  oval(c,x+r*.5,y,r*.8,r*1.13,'#c34019',-.66);
  oval(c,x,y-r*.32,r*.65,r*.78,'#e05228',.14);
  oval(c,x-r*.19,y-r*.71,r*.27,r*.24,'#ffd99b');
}
// Semi-implicit, damped hinges. Cloth catches up after the wrist rises,
// the tied jade swings from its own pivot, and the hem reacts to the step.
const joints=new WeakMap();
function motion(p,q,t,reduced){
  const n=xy(q.neck),hip=xy(q.hip),w=xy(q.right[2]);
  const dx=w[0]-n[0],dy=w[1]-n[1];
  let a=joints.get(p);
  if(!a||t<a.t||t-a.t>.24){
    a={t,x:hip[0],dx,dy,hem:-5,hemV:0,left:-4,leftV:0,right:-6,rightV:0,tassel:0,tasselV:0,jade:0,jadeV:0,sleeve:0,sleeveV:0,sash:0,sashV:0};
    joints.set(p,a);
  }
  const dt=t-a.t;if(dt<1e-6)return a;
  const lift=clamp((a.dy-dy)/dt,-270,270),shift=clamp((hip[0]-a.x)/dt,-20,20);
  const wind=reduced?0:sin(t*1.91)+.42*sin(t*3.8+.66);
  const steps=Math.ceil(dt*120),h=dt/steps;
  function follow(key,goal,hz,damp){
    const v=key+'V';
    a[v]+=((goal-a[key])*hz*hz-2*damp*hz*a[v])*h;a[key]+=a[v]*h;
  }
  for(let i=0;i<steps;i++){
    follow('hem',6+wind*3.6+shift*.28+q.lift*3.1,7.8,.73);
    follow('left',4+wind*4.4+shift*.38+lift*.022,6.35,.66);
    follow('right',9+wind*5.9+shift*.65-lift*.015,5.1,.62);
    follow('tassel',a.jade*.79+wind*.075+shift*.019,5.84,.42);
    follow('jade',-shift*.015-wind*.065+lift*.00036,6.7,.38);
    follow('sleeve',.027*lift+wind*.9,13,.64);
    follow('sash',wind*6.1+shift*.6-lift*.026,6,.58);
  }
  Object.assign(a,{t,x:hip[0],dx,dy});return a;
}

function trousers(c,chain,side,boot){
  const [hip,knee,ankle]=chain.map(xy);
  c.save();
  const thigh=axis(c,hip,knee);c.scale(side,thigh/132);
  curve(c,'M-21 -8 Q-23 31 -22 66 Q-21 94 -16 118 L-17 127 Q-6 136 12 136 L17 129 Q19 111 18 94 Q22 62 25 6 Z',weave,black);
  curve(c,'M-20 36 Q-10 91 9 111 L-4 105 -14 88 -14 108 1 122 -16 114Z','#192420',null);
  curve(c,'M5 57 Q14 82 11 106 L16 99 15 116 18 101 21 51Z','#415049',null);
  creaseLine(c,'M-15 78 Q-13 103 2 112 M7 90 L9 105 M-12 106 L-4 114','#93a09260');
  c.restore();
  c.save();const l=axis(c,knee,ankle);c.scale(side,l/110);
  curve(c,'M-15 -11 Q-4 -7 16 -10 L17 -1 Q21 15 15 33 L10 82 12 91 9 106 -9 106 -13 91 -10 83 -15 35 Q-16 24 -13 12 L-19 2 Q-20 -5 -15 -11Z',weave,black,1.7);
  curve(c,'M-17 -5 Q-5 1 13 -3 L-8 6 4 4 -13 9Z M-13 14 Q-2 23 -5 55 L-11 33Z M-11 85 L10 89 -7 93Z','#19221e',null);
  curve(c,'M7 3 Q12 2 16 -3 L15 19 11 29 11 10Z','#536056',null);
  creaseLine(c,'M-13 -5 Q-8 -1 8 -4 M-10 8 L-1 9 M12 26 L8 58 M-8 82 L4 86','#9298888a',1.15);
  c.restore();
  if(!boot){
    c.save();c.translate(...ankle);c.scale(side,1);
    curve(c,'M-9 -10 Q-13 1 -8 9 L30 9 Q40 7 31 3 L10 -4 7 -10Z',black,black);
    c.restore();
  }
}
function boots(c,chain,side){
  const [,knee,foot]=chain.map(xy);
  const start=along(knee,foot,.26),base=along(knee,foot,.955);
  c.save();const l=axis(c,start,base);
  c.scale(side,l/80);
  curve(c,'M-16 -4 Q0 -8 16 -3 Q17 30 12 65 L11 84 -10 86 Q-13 70 -12 58 L-17 5Z',weave,black);
  curve(c,'M-16 -5 Q1 0 17 -6 L17 3 Q2 9 -16 1Z','#202e2a',black,1.32);
  creaseLine(c,'M-14 -4 Q-1 0 15 -4','#b3a785',1.25);
  // Two broad, uneven wraps with one diagonal tie. Leave the ankle clear.
  curve(c,'M-16 5 Q-2 12 16 6 L16 24 Q4 28 -15 22Z',linenShade,ink,1.14);
  curve(c,'M-15 22 Q-1 27 15 24 L14 39 Q1 47 -13 43Z',linen,ink,1.25);
  curve(c,'M-14 9 Q-12 28 -3 43 L-12 42Z M-10 30 L9 26 -6 33Z',deep,null);
  curve(c,'M-16 36 Q1 28 15 9 L16 17 Q5 32 -14 43Z',ivory,'#574e3e',1.38);
  creaseLine(c,'M-13 37 Q6 25 13 14 M-12 7 Q-4 11 10 9 M-9 25 L-3 26',light,1.4);
  creaseLine(c,'M-14 34 Q-6 41 13 33 M-12 41 L10 29','#38423a',2);
  knot(c,5,35,3.1);
  creaseLine(c,'M5 37 Q5 45 -1 48 M7 36 L11 43',rust,1.35);
  curve(c,'M-12 54 Q-3 61 10 57 L-6 63 4 64 -11 68Z','#19231f',null);
  creaseLine(c,'M-8 54 Q-3 58 5 56 M-6 68 L4 65','#a3a78c94',1);
  c.restore();
  // Pivot around the toe. A small fraction of the shin tilt raises the heel
  // while the stitched sole still meets the waterline through the breath.
  const angle=clamp(Math.abs(atan2(foot[0]-knee[0],foot[1]-knee[1]))*.34,.043,.145);
  c.save();c.translate(...foot);c.scale(side,1);c.translate(0,650.5-foot[1]-10-31*sin(angle));c.rotate(angle);
  curve(c,'M-11 -17 Q-6 -19 9 -17 C13 -7 21 -5 34 -5 Q43 -6 45 2 Q41 7 27 9 L-11 8 Q-14 -1 -11 -17Z',weave,black,1.65);
  curve(c,'M-11 -5 L17 -1 Q39 0 43 -3 L43 3 Q24 9 -10 5Z','#1c2723',null);
  curve(c,'M-12 4 Q6 7 29 4 Q41 3 44 0 L44 5 Q35 11 18 10 L-11 10Z','#b9af90',black,1.35);
  creaseLine(c,'M-8 6 Q26 9 41 4 M-7 -13 L5 -11 M11 -6 L20 -4','#e1d9b7',1.15);
  c.restore();
}
// These three pieces use screen-facing garment coordinates. Counter the
// portrait camera's lateral reflection locally to keep a right-overlap robe.
function hem(c,q,t,a){
  const h=xy(q.hip),lk=xy(q.L[1]),rk=xy(q.R[1]);
  const spread=clamp((rk[0]-lk[0])/120,.84,1.13);
  c.save();c.translate(...h);c.scale(-spread,1);
  const l=a.left-69,m=a.hem+1,r=a.right+64;
  const ly=72+1.6*sin(t*1.92)+a.left*.21,my=88+a.hem*.24,ry=71+1.7*sin(t*1.69+2.2)+a.right*.23;
  // Only the wearer's right side (screen left) opens. The pale outside
  // panel runs all the way across the other hip with a single ink border.
  curve(c,'M-31 -25 L30 -25 Q36 26 '+r+' '+ry+' Q'+m+' 103 '+l+' '+ly+' Q-33 12 -31 -25Z',linenShade,ink);
  curve(c,'M-29 -16 Q-42 36 '+l+' '+ly+' L'+(m-18)+' '+(my-2)+' Q-9 32 -20 -21Z',deep,ink,1.43);
  creaseLine(c,'M'+(l+6)+' '+(ly-4)+' L'+(m-21)+' '+(my-8)+' M-36 29 L'+(l+14)+' 62','#605d4e97',1.14);
  curve(c,'M-24 -25 L30 -31 Q37 15 '+(r-5)+' '+(ry-10)+' L'+r+' '+ry+' Q'+(r-23)+' '+(ry+13)+' '+m+' '+(my+3)+' L'+(m-17)+' '+(my+2)+' Q-37 54 -24 -25Z',linen,ink,1.76);
  curve(c,'M19 -5 Q26 37 '+(r-12)+' '+(ry-3)+' L'+r+' '+ry+' Q36 8 30 -15Z M7 9 Q13 53 '+(m+27)+' '+(my-10)+' L20 54 25 65 Q12 26 7 9Z',linenShade,null);
  curve(c,'M-16 -1 Q-14 37 '+(m+6)+' '+(my-4)+' L'+(m-13)+' '+(my-2)+' Q-24 54 -16 -1Z','#d5ceba',null);
  curve(c,'M-28 -18 L-20 -20 Q-19 46 '+(m-10)+' '+(my-1)+' L'+(m-18)+' '+(my+2)+' Q-40 42 -28 -18Z','#35423b',ink,1.2);
  creaseLine(c,'M-24 2 Q-24 38 '+(m-17)+' '+(my-4),'#9b9b83',1.35);
  creaseLine(c,'M'+(m-8)+' '+(my-4)+' Q'+(m+27)+' '+(my-7)+' '+(r-6)+' '+(ry-4)+' M32 9 Q38 38 '+(r-22)+' '+(ry-11)+' M0 16 L7 47 M20 50 L30 68',crease,1.13);
  creaseLine(c,'M-10 16 Q-4 53 '+(m+7)+' 77 M32 48 L40 63 M'+(m+7)+' '+(my-3)+' Q'+(m+25)+' '+(my-5)+' '+(r-8)+' '+(ry-2),light,1.65);
  spear(c,0,4,12,54,1.24,'#9b927f87');spear(c,15,0,37,49,.94,'#807a6959');
  c.restore();
}
function coat(c,q){
  const n=xy(q.neck),hip=xy(q.hip);
  c.save();const l=axis(c,n,hip);
  c.scale(-1-q.breath*.009,l/118);
  const sl=-4.9*q.lift,sr=1.85*q.lift;
  curve(c,'M-17 -10 Q-37 '+sl+' -39 '+(16+sl)+' Q-41 41 -32 64 L-33 78 -30 86 -32 97 -29 106 Q-5 114 29 104 L33 93 31 86 35 78 31 69 Q40 41 38 '+(16+sr)+' Q34 '+sr+' 12 -12Z',linen,ink,1.67);
  // Armholes separate the sleeve caps from the front panel. Only the
  // shoulder facing the raised sword takes the full upward displacement.
  for(const sign of [-1,1]){
    c.save();c.scale(sign,1);c.translate(0,sign<0?sl:sr);
    curve(c,'M28 0 Q39 14 35 42 L32 58 Q27 47 24 42 Q34 22 28 0Z',linenShade,null);
    creaseLine(c,'M27 0 C38 16 25 32 32 49 M33 56 L30 62','#5a594d',1.46);
    creaseLine(c,'M25 4 Q30 14 26 25','#fff9e4',1.29);c.restore();
  }
  curve(c,'M33 43 Q32 63 11 74 L31 69 19 81 -29 85 12 88 31 81 31 86 34 76 30 70Z M-33 38 L-22 58 -30 54Z',linenShade,null);
  // The underlap tapers into the throat. There is no continuation across
  // the ivory front below the crossing.
  curve(c,'M-22 -6 L21 -6 1 39 Q-14 22 -22 -6Z',black,'#141b19',1.21);
  curve(c,'M-24 -4 Q-13 11 6 37 L-1 44 Q-27 17 -32 1Z','#454d45',ink,1.3);
  curve(c,'M-22 -4 Q-15 10 4 34 L1 39 Q-18 19 -27 -3Z',ivory,'#7a7967',.94);
  curve(c,'M14 -11 L32 1 Q24 27 -24 93 L-33 85 Q-4 44 14 -11Z','#2e3b35',ink,1.62);
  curve(c,'M12 -10 L18 -10 Q7 29 -29 82 L-33 78 Q-8 37 12 -10Z',light,'#66695d',.9);
  creaseLine(c,'M28 2 Q21 28 -24 88 M-27 9 L-15 25','#b6af8e',1.33);
  curve(c,'M27 24 Q20 51 -10 79 Q15 58 27 24Z',linenShade,null);
  creaseLine(c,'M31 48 Q25 61 9 69 M28 67 L15 73 M-31 53 L-22 61 M-31 70 L-26 73 M-24 39 L-17 49',crease,1.25);
  curve(c,'M-30 83 Q-8 90 25 75 L18 83 31 78 Q22 92 -13 94 L-28 90Z','#b9b29a93',null);
  creaseLine(c,'M-27 86 Q-2 90 29 78 M-21 92 Q-2 93 18 87',light,1.72);
  spear(c,28,58,9,76,.93,'#807b6ab3');spear(c,30,66,16,73,.79,'#a59c88');
  c.restore();
}

function belt(c,q,a,cloth,charm,t){
  const hip=xy(q.hip),n=xy(q.neck);
  c.save();c.translate(...hip);
  c.rotate(atan2(n[0]-hip[0],hip[1]-n[1])*.63);c.scale(-1,1);
  if(cloth){
    c.save();c.translate(-23,-14);c.rotate(.051-a.sash*.012);
    curve(c,'M-6 0 Q-8 31 -17 64 L-10 59 -6 67 Q3 39 5 1Z','#34443d',black,1.49);
    creaseLine(c,'M-3 10 Q-4 37 -12 59','#9b9b82',1.18);
    c.rotate(-.132-a.sash*.01);
    curve(c,'M-5 -1 Q-3 21 -2 44 L5 41 9 48 Q11 17 6 -3Z',weave,ink,1.55);
    creaseLine(c,'M-1 9 Q1 28 4 36','#c4b99698',1.35);c.restore();
    curve(c,'M-31 -26 Q-5 -20 31 -30 L34 -16 31 -4 Q-1 3 -31 -5 L-34 -13Z',weave,black,1.72);
    curve(c,'M-32 -14 Q0 -9 31 -19 L30 -7 Q4 1 -31 -7Z',black,null);
    creaseLine(c,'M-30 -21 Q-9 -14 31 -25 M-26 -9 Q-4 -6 23 -14','#a8a58a',1.11);
    creaseLine(c,'M-32 -16 Q-13 -9 26 -17 L32 -19','#9e321a',1.69);
    creaseLine(c,'M-27 -16 Q-12 -10 14 -16','#ec8261',.76);
    knot(c,-23,-15,4.3);
  }else if(charm){
    curve(c,'M-12 -16 Q1 -11 13 -16 L12 -7 Q0 -5 -12 -9Z','#402821',black,1.42);
    creaseLine(c,'M-12 -12 L14 -12','#ca4a21',1.7);
  }
  if(charm){
    c.translate(cloth?20:8,-14);c.rotate(-.081+a.jade);
    creaseLine(c,'M0 0 Q-4 8 -2 18 M1 0 Q4 7 1 18','#8c2718',1.89);
    knot(c,0,12,2.85);
    oval(c,0,25,11.7,12.8,'#35392fbd');
    oval(c,-.6,24,10.2,11.35,wash(c,-8,14,8,36,['#e4eacc','#f7f3d8','#bec2a4','#788d77']));
    oval(c,-.7,24,4.2,4.25,'#6e705c');oval(c,0,24.5,3.5,3.52,'#efe5cc');
    creaseLine(c,'M-3 16 Q-10 20 -7 27 M5 31 Q10 25 6 20','#fffbe7',1.3);
    c.translate(0,35);c.rotate(a.tassel-a.jade*.52+.035*sin(t*3.4));
    for(let i=0;i<8;i++){
      const u=i/7-.5,tip=u*11+.32*a.sash;
      creaseLine(c,'M'+u*4+' 1 Q'+(u*6-2)+' 16 '+tip+' '+(29+Math.abs(i-4)*1.3),['#24473e','#486c62','#7c8d70'][i%3],1.62);
    }
    oval(c,0,3,3.95,3.6,'#253a36');creaseLine(c,'M-4 7 H4','#b79a58',1.7);
  }
  c.restore();
}
// The deltoid and armhole get separate contours. The hidden edge shortens
// in proportion to the actual angle between the forearm and upper arm.
function sleeve(c,chain,side,t,a,braced,q){
  const [socket,elbow,wrist]=chain.map(xy);
  const rise=side>0?-5.6*q.lift:1.83*q.lift;
  const shoulder=[socket[0]+side*19,socket[1]+8+rise];
  const ex=elbow[0]-shoulder[0],ey=elbow[1]-shoulder[1];
  const hx=wrist[0]-elbow[0],hy=wrist[1]-elbow[1];
  const cosAngle=(ex*hx+ey*hy)/Math.max(1,hypot(ex,ey)*hypot(hx,hy));
  const bend=clamp((1-cosAngle)*.83);
  const bright=side>0?linen:'#ebe5cf';
  c.save();const upper=axis(c,shoulder,elbow);
  c.scale(side*.838,upper/80);
  curve(c,'M-15 -7 Q-2 -17 10 -10 C24 -3 23 16 24 29 Q28 48 23 55 L26 61 Q27 74 16 84 Q0 89 -14 81 L-20 71 -18 59 -22 51 Q-17 22 -15 -7Z',bright,ink,1.78);
  curve(c,'M-14 -5 Q-4 -11 3 -10 Q-9 7 -7 24 Q-13 32 -5 44 L-15 38 -7 53 12 66 Q-4 64 -18 57 L-20 51Z',linenShade,null);
  curve(c,'M10 -5 C23 3 22 18 18 35 L13 41 16 24 6 11Z','#fffae782',null);
  creaseLine(c,'M-11 -5 Q-4 12 -15 33 M-15 34 L-18 42 M-15 45 Q-6 56 7 60 M7 48 Q19 48 23 40 M11 9 Q17 14 16 23',crease,1.48);
  creaseLine(c,'M-9 -4 Q-3 12 -12 30 M-14 43 Q-8 50 2 53 M20 43 L12 48',light,1.53);
  spear(c,-14,4,-13,31,2.28,'#56574b9b');spear(c,22,37,9,46,1.65,'#6a685857');
  if(bend>.02){
    c.globalAlpha=bend;
    curve(c,'M22 49 Q15 62 -12 57 L4 63 -4 69 23 57Z M16 69 L-14 68 3 76Z','#8f8b7a9c',null);
    creaseLine(c,'M-10 56 Q10 69 22 52 M-14 66 L-2 72',light,1.7);
  }
  c.restore();
  // The inside of the elbow compresses. Give that fabric to the outside
  // fold rather than scaling the whole sleeve like a rigid pipe.
  const hand=along(elbow,wrist,(braced?.473:.78)-bend*.047);
  c.save();const length=axis(c,elbow,hand);
  c.scale(side*.812,Math.max(.44,length/50));
  const slack=bend*9+(side>0?a.sleeve:sin(t*1.45))*.42;
  const v=21+slack,top=11+3*bend;
  curve(c,'M-16 -9 Q-22 7 -18 15 L-20 22 Q-16 36 -15 48 Q-2 57 16 50 C'+v+' 45 '+v+' 26 '+(v-2)+' 14 Q'+(v-1)+' -8 12 -'+top+' Q1 -15 -16 -9Z',bright,ink,1.62);
  c.save();c.globalAlpha=1-bend;
  curve(c,'M-16 -10 Q-3 -21 13 -13 L18 -6 Q6 -5 -11 3Z',bright,null);
  c.restore();
  curve(c,'M-17 -6 Q-2 3 16 -4 L6 3 0 7 -9 3Z M-16 12 Q-4 20 16 8 L4 18 -11 20Z M-17 29 L14 20 -10 34Z',linenShade,null);
  creaseLine(c,'M-15 -3 Q-4 4 11 -3 M-17 14 Q-10 22 12 11 M-17 24 Q-7 34 14 25 M20 4 Q15 15 7 16',crease,1.17);
  creaseLine(c,'M-14 3 Q-2 10 12 2 M-14 23 Q3 20 15 9',light,1.71);
  curve(c,'M-16 38 Q-1 44 19 34 L18 49 Q4 57 -15 51Z',weave,ink,1.37);
  creaseLine(c,'M-15 41 Q0 47 18 38','#d6ccae',1.65);
  curve(c,'M-15 50 Q-6 44 18 47 Q10 56 -3 55 Q-9 54 -15 50Z','#1c251f',ink,1.12);
  c.restore();
}
function wraps(c,chain,side,hasCoat){
  const [,elbow,wrist]=chain.map(xy);
  const root=along(elbow,wrist,hasCoat?.509:.235),tip=along(elbow,wrist,.88);
  c.save();const l=axis(c,root,tip);c.scale(side*.91,l/46);
  curve(c,'M-11 -3 Q2 -5 12 1 L9 46 Q3 49 -9 46Z',weave,black,1.37);
  curve(c,'M-10 0 Q-1 8 11 5 L11 16 Q-1 18 -10 9Z M-10 13 L11 25 10 34 -9 23Z M-9 27 L10 35 9 42 -9 37Z',linenShade,ink,1.05);
  creaseLine(c,'M-8 2 Q0 7 9 6 M-9 15 L9 26 M-7 30 L8 35',light,1.14);
  creaseLine(c,'M-11 18 Q0 23 10 16 M-9 26 L11 12 M-9 42 Q2 48 10 43','#302c25',1.78);
  knot(c,4,19,2.9);creaseLine(c,'M3 21 L6 29 M6 19 L10 25',rust,1.35);c.restore();
}
function glove(c,pos,sword,q){
  c.save();c.translate(...xy(pos));c.rotate(sword?-.46-1.21*q.turn:.18);
  oval(c,0,0,sword?8.35:7.2,sword?12.7:13.6,black);
  oval(c,sword?-5.7:4.5,3,4.4,7.37,black,-.57);
  creaseLine(c,'M-5 -8 Q0 -12 6 -8 M-4 -5 L1 -6','#616958',1.32);
  c.restore();
}
function hat(c,q,t,flutter){
  const head=xy(q.head);
  c.save();c.translate(...head);c.rotate(-.093+q.tip*.146+.008*sin(1.82*t)*flutter);
  // The knot sits between the brim and the scarf. Two short ends can drift
  // without ever following the long scarf through the collar.
  const sway=2.1*sin(t*2.2)*flutter;
  const cords='M-36 -16 C-36 0 -30 23 -5 32 M35 -15 C33 4 19 28 -5 32';
  creaseLine(c,cords,'#352e21',1.71);
  creaseLine(c,'M-35 -12 C-34 3 -29 22 -5 32 M34 -12 Q27 22 -5 32','#cfad74',1.37);
  creaseLine(c,'M-5 31 Q-7 40 '+(-18+sway)+' 47 M-5 31 Q0 38 '+(-7+sway)+' 51','#755439',1.55);
  knot(c,-5,32,3.46);
  // Lift only the brim. The chin knot stays against the jaw.
  c.translate(0,-6.3-1.25*q.tip);c.scale(.908,1);
  curve(c,'M-97 -6 Q-68 -25 0 -30 Q69 -29 97 -5 Q46 11 -6 9 Q-68 5 -97 -6Z','#40372a','#251e18',1.74);
  curve(c,'M-96 -8 Q-36 -42 -10 -67 Q-2 -76 12 -66 Q46 -37 96 -9 Q46 3 0 3 Q-52 2 -96 -8Z','#ceb37b','#30291e',1.75);
  curve(c,'M-94 -9 L-10 -65 Q-45 -28 -48 -4 L-72 -6 -64 -13Z M9 -64 Q26 -30 49 -2 L85 -7 68 -14Z','#98723e7d',null);
  curve(c,'M-5 -63 Q-15 -19 -25 -1 L-14 1 3 -44 12 -18 14 -3 25 1 6 -62Z','#edd6998a',null);
  for(let i=-3;i<=3;i++){
    const f=i/3,x=f*79,y=1-8*f*f,u=7*f;
    creaseLine(c,'M'+u+' -64 Q'+(.38*x)+' -37 '+x+' '+y,'#5b452bcc',1.53);
    creaseLine(c,'M'+(u+1.9)+' -61 Q'+(.37*x+1)+' -38 '+(x+1)+' '+(y-3),'#fff2c181',1.04);
  }
  for(let j=0;j<5;j++){
    const k=(j+1)/6,w=7+81*k*k*.29+61*k,base=-65+65*k;
    creaseLine(c,'M'+(-w)+' '+(base-5*k)+' Q0 '+(base+6*k)+' '+w+' '+(base-5*k),'#5b422e72',j%2?.97:1.22);
  }
  curve(c,'M-97 -10 Q-10 5 94 -11 L98 -6 Q35 8 -23 6 Q-73 2 -97 -6Z','#9c7d48','#30291e',1.64);
  creaseLine(c,'M-93 -8 Q-5 6 94 -9','#f3d594',1.53);
  curve(c,'M-13 -65 Q-10 -74 -3 -74 L6 -74 Q12 -72 13 -65 Q0 -60 -13 -65Z','#d0ae6b','#30281f',1.43);
  creaseLine(c,'M-12 -65 Q0 -62 11 -66','#775c39',1.12);c.restore();
}
export function dressFigure(c,p,q,t,span,reduced){
  const n=xy(q.neck),head=xy(q.head),hip=xy(q.hip),flutter=reduced?.24:1;
  const o=p.outfit||{},robe=!!o.body,wrists=!!o.arms,boot=!!o.feet;
  const a=motion(p,q,t,reduced);
  c.save();c.lineCap='round';c.lineJoin='round';
  pennant(c,n,t,false,flutter,span);
  pennant(c,n,t,true,flutter,span);
  for(const [leg,side] of [[q.R,1],[q.L,-1]]){
    if(robe)trousers(c,leg,side,boot);else limb(c,leg,true,!boot);
    if(boot)boots(c,leg,side);
  }
  line(c,[hip,n,head],black,19.7);
  if(robe)hem(c,q,t,a);
  function arm(chain,side){
    limb(c,chain);
    if(robe)sleeve(c,chain,side,t,a,wrists,q);
    if(wrists)wraps(c,chain,side,robe);
    if(side<0)glove(c,chain[2],false,q);
  }
  arm(q.left,-1);
  if(robe)coat(c,q);
  if(robe||o.charm)belt(c,q,a,robe,!!o.charm,t);
  arm(q.right,1);
  if(o.head){
    // Tie the hair low enough to emerge naturally under the tilted brim.
    c.save();c.translate(...head);c.rotate(.04*q.tip);
    const wave=4.5*flutter*sin(t*2.3);
    curve(c,'M-27 -19 C-62 -41 -74 '+(-11+wave)+' -99 -18 C-128 -26 -143 -31 -168 -9 Q-149 -22 -133 -18 Q-152 -12 -160 -2 Q-146 -13 -117 -11 C-76 2 -61 -33 -30 -14Z','#141514',null);
    curve(c,'M-30 -19 Q-67 -17 -91 '+(-2+wave)+' Q-127 8 -141 -9 Q-118 6 -95 -8 Q-47 -32 -30 -19Z','#121413',null);
    oval(c,0,-2.4,37.8,40.3,black);
    creaseLine(c,'M-35 -9 Q-35 15 -22 25 M34 -3 Q33 10 27 17','#4d5850',1.38);
    gaze(c,q,t,reduced,true);
    c.restore();hat(c,q,t,flutter);
  }else tuft(c,head,q,t,flutter);
  wrapNeck(c,n,t);
  drawSword(c,q,p.weapon,t,null,false,{project:xy,scale:q.scale,sway:q.sway});
  glove(c,q.right[2],true,q);c.restore();
}
