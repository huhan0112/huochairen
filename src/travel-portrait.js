// Fitting-room foreground. Each garment has its own local coordinates and
// socket. The camera mirrors the skeleton, never the stitched front of a robe.
import {portraitPoint as xy} from './portrait-rig.js';
import {portraitInk} from './portrait.js';
import {dyes} from './attire.js';
import {HEAD_SCALE} from './proportions.js';
import {headwear} from './headwear.js';
import {backPiece} from './mechanism.js';
import {oval,line,spear} from './paint.js';
import {clamp,mix,ease} from './math.js';
import {flourish} from './portrait-flourish.js';
import {cut,seam,bead,metal,stitch,wash,ring,tassel,pendant,ink,paper,red,gold} from './attire-ink.js';
const {sin,cos,atan2,hypot}=Math;
const {pennant,wrapNeck,weapons,tuft,gaze}=portraitInk;
const screen=p=>[1672-p[0],650-p[2]];
const between=(a,b,u)=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];
function axis(c,a,b){
  const dx=b[0]-a[0],dy=b[1]-a[1];
  c.translate(...a);c.rotate(atan2(-dx,dy));return hypot(dx,dy);
}
// Evaluate a travelling wave at successively delayed times. This keeps the
// lining, pendants and strings moving continuously across a preview change.
function clothMotion(t,q){
  const gust=q.action?.id===-1?lag=>(q.action.weak?.8:2.2)*sin(10*q.action.u-lag)*q.motion.flick:()=>0;
  const wind=lag=>sin(2.19*t-lag)+.44*sin(3.83*t-lag*1.36)+q.weight*.63+gust(lag);
  return {flap:wind(.6)*.061,lining:wind(1.36)*.086,cord:wind(1.6)*.13,
    tail:wind(2.4)*.16,plume:wind(.91)*.035};
}
function shoe(c,chain,side,s){
  const [,knee,ankle]=chain.map(screen),{base,shadow,rim}=dyes[s];
  const indigo=s===6||s===10,wrap=!s||s===1||s===5||s===9,curl=s===3||s===7||s===11;
  const leather=wrap?base:indigo?'#344868':curl?base:'#292527';
  const sole=wrap?'#cca879':curl?'#e0b5d1':s===2||s===6?'#d3b592':gold;
  c.save();c.translate(...ankle);c.scale(side,1);
  // The shin rotates inside the ankle. The sole below it never rotates.
  c.save();c.rotate(atan2(side*(knee[0]-ankle[0]),ankle[1]-knee[1]));
  cut(c,'M-12 2 L-15 -29 -19 -47 Q-4 -52 18 -48 L14 -32 10 -3Z',wash(c,-16,0,16,0,shadow,leather,leather,shadow));
  cut(c,'M-19 -49 Q0 -46 18 -49 L17 -41 Q0 -37 -18 -42Z',wrap?base:sole);
  seam(c,'M-16 -47 Q0 -44 15 -47',paper,1.26);
  if(wrap||s===2){
    const d='M-13 -40 L12 -24 -10 -11 M13 -40 L-12 -26 9 -12';
    seam(c,d,ink,5.8);seam(c,d,wrap?paper:red,3.5);
  }else if(indigo){
    seam(c,'M-13 -24 L14 -29',ink,11);seam(c,'M-13 -24 L14 -29','#775036',7);
    cut(c,'M-5 -30 L6 -32 8 -23 -3 -21Z','#4a3127',s===10?gold:paper,2.5);
  }else{
    stitch(c,curl?3:s,-1,-26,.72,-.54);
    seam(c,'M-9 -13 Q1 -16 10 -13',sole,3.2);
  }
  c.restore();c.translate(0,650-ankle[1]);
  cut(c,'M-11 -20 Q0 -15 11 -21 Q15 -15 26 -14 Q38 -13 38 -5 Q32 1 9 0 H-11 Q-15 -9 -11 -20Z',wash(c,-10,-17,12,1,leather,leather,shadow));
  cut(c,'M-12 -6 Q6 -3 37 -7 L38 -4 Q28 1 -12 0Z',sole,ink,1.78);
  seam(c,'M-8 -16 Q3 -13 13 -17 M11 -13 Q26 -13 31 -10',wrap?'#ab9275':'#fff5df85',1.7);
  if(curl){
    cut(c,'M11 -6 Q36 -6 33 -21 Q48 -16 36 -5 Q29 1 12 0Z',base);
    seam(c,'M14 -1 Q39 0 38 -15',sole,2);
  }
  if(s===9)seam(c,'M6 -17 L14 -6 M14 -15 L21 -6',rim,3.2);
  c.restore();
}
function cuff(c,chain,s){
  const [,e,h]=chain.map(screen),a=between(e,h,.23),b=between(e,h,.836);
  const {base,shadow,rim}=dyes[s],wrap=!s||s===1||s===5||s===9;
  const metalwork=s===4||s===8||s>=10;
  const body=s===10?'#268698':s===4||s===2||s===8?'#332625':s===7?'#eedbdf':base;
  c.save();const length=axis(c,a,b);c.scale(1,Math.max(.42,length/45));
  cut(c,'M-12 -2 Q1 -5 12 -2 L10 43 Q1 48 -10 43Z',wash(c,-12,0,11,0,shadow,body,body,shadow));
  if(wrap){
    const crossings='M-11 5 L11 15 M-10 17 L10 26 M-9 28 L10 37 M11 5 L-11 22';
    seam(c,crossings,ink,3.9);seam(c,crossings,paper,2.3);
    if(s===5||s===9)bead(c,7,12,3.7,s===5?red:gold);
  }else if(s===6||s===2){
    for(const y of [8,30]){
      line(c,[[-11,y],[10,y-2]],ink,8);line(c,[[-11,y],[10,y-2]],s===6?'#486897':'#775236',5.7);
      bead(c,2,y,2.5,s===2?gold:paper);
    }
  }else stitch(c,s===7?3:s,0,21,s===12?.71:.65,-.93);
  const trim=metalwork?metal(c):s===3||s===7?'#dbc4e8':s===2?'#c98950':rim;
  for(const y of s===11?[0,15,30,44]:[0,44]){
    c.save();c.translate(0,y);c.scale(y===0?1:.91,1);
    cut(c,'M-13 -3 Q0 0 13 -3 V2 Q0 6 -13 2Z',trim,ink,1.72);
    seam(c,'M-10 -1 Q0 1 10 -1','#fff8ddc9',1.26);c.restore();
  }
  c.restore();
}
function sleeve(c,chain,s,side,m,heavy){
  if(s>=5&&s!==7&&s!==11)return;
  const [root,elbow]=chain.map(screen),{base,shadow,rim}=dyes[s];
  const start=[root[0]+side*10,root[1]+6];
  c.save();const l=axis(c,start,elbow);c.scale(side*(heavy?.83:1),clamp(l/73,heavy?.49:.66,heavy?.79:1.08));c.rotate(m.flap*.41);
  cut(c,'M-18 -6 Q10 -20 23 1 Q26 19 30 44 Q5 61 -24 44Z',wash(c,-22,0,31,0,shadow,base,base,shadow));
  cut(c,'M-24 44 Q1 34 30 44 Q9 60 -24 44Z',shadow);
  seam(c,'M-21 40 Q6 31 27 39',rim,3.4);
  seam(c,'M-16 37 Q7 28 24 36 M-10 4 L-12 24','#fff3d394',1.57);
  if(s)stitch(c,s,4,14,.9,-.09);
  c.restore();
}
function panels(c,s,m){
  const {base,shadow,rim}=dyes[s],plate=s===8||s===12,light=s===6||s===7||s===11;
  c.save();c.scale(light?.72:1,light?.45:s===9?.72:1);
  c.save();c.rotate(m.lining);
  cut(c,'M-25 -12 L-64 54 Q-15 88 65 48 L25 -14Z',shadow);
  c.restore();
  for(const j of [-1,1]){
    c.save();c.scale(j,1);c.rotate(m.flap*j-.023);
    const d='M-9 -11 L26 -13 Q34 5 78 45 Q49 49 14 74 Q7 40 -9 -11Z';
    cut(c,d,wash(c,4,-2,65,28,shadow,base,base,shadow));
    cut(c,'M17 0 Q19 31 33 58 L25 37 25 46Z M29 -3 L60 38 47 31Z','#25151732',null);
    seam(c,'M-4 -3 L16 68 Q44 49 72 43',rim,3.4);
    seam(c,'M1 4 L18 62 Q41 47 65 42','#fff4db9a',1.7);
    if(plate){
      for(let k=0;k<3;k++){
        const x=14+k*15;line(c,[[8+k*9,0],[x+4,57-k*6]],ink,2);
        bead(c,x+8,53-6*k,2.2);
      }
    }else if(s!==5&&s!==9&&!light)stitch(c,s,36,35,1.16,-.32);
    c.restore();
  }
  if(s===4){
    cut(c,'M13 3 L23 35 37 12 32 39 49 36 28 51 9 71 17 47 2 30 15 34Z',paper,ink,1.65);
    seam(c,'M22 42 L32 24 M18 53 L27 45','#bd9162',1.85);
  }
  if(plate||s===9||s===10){
    cut(c,'M-18 -9 H17 L25 47 -23 52Z',base,rim,3.3);
    if(s===12||s===10)stitch(c,s,0,26,.96);
  }
  c.restore();
}
function tunic(c,n,h,s,q,m){
  const {base,shadow,rim}=dyes[s];
  c.save();const l=axis(c,n,h);c.scale(1+.012*q.breath,l/115);
  if(s===7)c.scale(1,.79);
  const b=s===4?'#2c2425':base;
  cut(c,'M-14 -5 Q-31 -2 -36 15 L-26 69 -30 82 -25 98 Q-16 106 27 101 L32 84 28 70 36 13 Q25 -9 -14 -5Z',
    wash(c,-36,12,34,28,shadow,b,b,shadow));
  cut(c,'M-35 18 L-16 62 -25 52 -17 71 -27 66Z M31 27 L9 70 24 60 14 78 30 70Z M-28 78 Q-7 91 28 75 L16 88 -27 86Z','#18100e44',null);
  seam(c,'M-25 69 Q-6 82 22 68 M15 59 L22 43 M-25 32 L-21 49','#fff4de67',1.7);
  cut(c,'M-23 3 L21 1 1 42Z',ink);
  const crossed='M-26 1 Q-8 33 18 69 M24 4 Q8 47 -27 79';
  seam(c,crossed,ink,12);seam(c,crossed,s===5||s===9?paper:rim,8.3);
  seam(c,crossed,s===5||s===9?'#ba9274':'#fff0bf95',1.6);
  if(s===6||s===10){
    seam(c,'M-28 75 L30 12',ink,14);seam(c,'M-28 75 L30 12','#805538',9.4);
    cut(c,'M-12 43 L-1 32 11 42 -1 55Z','#443027',gold,3.5);
  }
  if(s===8||s===12){
    for(let y=28;y<84;y+=20){
      if(s===8){
        cut(c,`M-25 ${y} Q0 ${y+6} 25 ${y} L28 ${y+16} Q0 ${y+21} -28 ${y+16}Z`,base);
        for(const x of [-17,0,17])bead(c,x,y+10,2.3);
      }else{seam(c,`M-13 ${y} H13`,gold,3);bead(c,1,y,3.2)}
    }
  }
  if(s===1||s===11||s===7)stitch(c,s,11,63,.91,-.2);
  c.restore();
  c.save();c.translate(...h);c.rotate(.036*q.weight);
  if(s!==7)panels(c,s,m);
  const belt=s===5||s===9?red:s===1?'#576151':'#50332a';
  cut(c,'M-29 -23 Q0 -18 30 -23 L31 -5 Q8 1 -30 -4Z',belt);
  seam(c,'M-26 -19 Q0 -14 28 -19 M-26 -7 Q4 -3 29 -8',s===5?red:rim,2.3);
  cut(c,'M-8 -21 L7 -20 8 -6 -9 -5Z',ink,s===3||s===7?paper:gold,3.5);
  line(c,[[-3,-13],[7,-13]],paper,1.8);
  if(s===2||s===10||s===9||s===1){
    c.save();c.translate(-28,-2);c.rotate(.34+m.lining);
    if(s===1){bead(c,0,11,14,'#bb8a56');ring(c,0,11,11,11,2.2,'#f1d09f')}
    else{
      const long=s===9||s===10;
      if(s===10)for(let j=-1;j<2;j++)line(c,[[j*9,-16],[j*7,8]],gold,5);
      cut(c,long?'M-16 -1 H13 V49 H-16Z':'M-17 1 Q-2 -6 17 -1 L16 23 Q-1 30 -19 23Z','#7a4b33');
      seam(c,'M-15 2 L-14 9 Q0 16 13 9','#c6885c',4);bead(c,0,10,3.8);
    }
    c.restore();
  }
  if(s===5||s===1||s===8){
    c.save();c.translate(s===1?0:-24,-10);c.rotate((s===1?.14:.84)+m.lining);
    const col=s===1?rim:red;
    cut(c,'M-6 0 Q-3 28 -13 61 L-1 58 Q9 20 4 0Z M2 1 Q10 41 7 86 L20 82 Q19 24 8 0Z',col);
    seam(c,'M10 12 L13 75 M-1 15 L-6 52','#ffe9bd6b',2.1);
    c.restore();
  }
  c.restore();
}
function shoulder(c,n,s,m){
  c.save();c.translate(...n);c.rotate(.45*m.flap);
  if(s===6){
    cut(c,'M-32 7 Q43 -15 130 91 L112 87 127 107 Q37 89 -32 7Z',wash(c,6,22,78,98,'#384969','#426c95','#25334f'));
    stitch(c,6,77,58,1.42,.63);
    cut(c,'M-44 33 Q-30 -13 2 6 C36 21 45 63 94 71 Q123 76 135 106 L113 99 120 108 Q90 91 69 92 L75 98 Q36 91 18 51 L20 62 Q3 24 -18 23 L-37 36 -31 24Z',
      wash(c,0,8,10,59,paper,'#cfc7b9','#f1e6d8'));
    for(let i=0;i<9;i++)spear(c,7+i*12,20+8*i,17+i*12,41+7*i,3.1,'#6b656080');
  }else if(s===7){
    cut(c,'M-8 1 Q-51 -3 -72 53 L-49 45 -59 78 Q-16 69 5 30 Q29 68 65 46 Q42 14 28 1Z','#77436d');
    seam(c,'M-55 74 Q-22 65 5 24 Q36 66 61 44','#f6d6d9',4.6);
    stitch(c,7,-24,42,1.11);bead(c,5,21,6.3,'#985582');
  }else if(s===8){
    c.translate(35,30);c.rotate(.41);
    cut(c,'M-31 -12 Q-20 -34 12 -25 Q47 -21 48 15 L38 7 Q32 32 3 39 L-18 32 Q-6 13 -27 22 L-19 8Z',metal(c,31));
    cut(c,'M-15 9 Q-34 10 -27 -10 L-21 -4 Q-12 -19 2 -8 L24 -12 Q41 -1 31 7 L11 12 Q24 23 30 15 Q24 32 1 24Z','#a96023');
    stitch(c,8,-15,-13,1.13);stitch(c,8,14,16,1.29);
    bead(c,12,-1,5,ink);bead(c,31,4,4.5,ink);
  }
  c.restore();
}
function jewelry(c,n,h,s,robe,t,m){
  if(s<=4){
    const a=between(n,h,.55);
    line(c,[[n[0]-18,n[1]+7],a,[n[0]+18,n[1]+7]],ink,4.4);
    line(c,[[n[0]-18,n[1]+7],a,[n[0]+18,n[1]+7]],gold,1.8);
    c.save();c.translate(...a);pendant(c,s,t,m.cord*.62);c.restore();
  }
  c.save();c.translate(h[0]+(robe?22:5),h[1]-11);c.rotate(m.cord);
  const y=robe?(s===6||s===7||s===11?53:83):37;
  const col=dyes[s].silk;
  line(c,[[0,0],[2,y]],ink,5.1);line(c,[[0,0],[2,y]],col,2.9);
  bead(c,2,y-7,4.1,col);c.translate(2,y+8);c.rotate(m.tail*.46);
  if(s>4)pendant(c,s,t);else bead(c,0,0,6.8,col);
  if(s!==6)tassel(c,0,s>4?18:10,1.06,col,m.tail,5*sin(t*2.38-1.4));
  c.restore();
}
export function dressFigure(c,p,q,t,span,reduced){
  const o=p.outfit||{},style=i=>p.parts?.[i]??p.style??0,s=style(1);
  const n=screen(q.neck),h=screen(q.hip),head=screen(q.head),m=clothMotion(t,q);
  c.save();c.lineCap=c.lineJoin='round';
  // The two tails start together; their crests propagate at different phases.
  c.save();c.translate(...xy(q.neck));c.scale(.88,.58);
  pennant(c,[0,0],t,false,reduced?0:1,span);pennant(c,[0,0],t,true,reduced?0:1,span);c.restore();
  c.save();c.translate(1672,0);c.scale(-1,1);
  if(o.body){
    const lean=atan2(n[0]-h[0],h[1]-n[1]);
    c.save();c.translate(...n);c.rotate(.78*lean+m.flap*.2);backPiece(c,s,t,false,q.prop?.id===s?q.prop:null);c.restore();
  }
  for(const [leg,side] of [[q.R,-1],[q.L,1]]){
    const [a,b,d]=leg.map(screen);
    line(c,[a,b,d],'#131315',8.4);
    if(o.feet)shoe(c,leg,side,style(3));
    else{
      line(c,[d,[d[0],645],[d[0]+side*31,645]],'#141416',8);
      oval(c,d[0]+side*9,643,13,5.42,'#141416');
    }
  }
  line(c,[h,n,head],'#131315',13.2);
  function arm(chain,side,forearm=false){
    const a=chain.map(screen);
    const reaching=side===1&&q.free;
    line(c,forearm?a.slice(1):reaching?a.slice(0,2):a,'#121215',7.1);
    if(!forearm&&o.body)sleeve(c,chain,s,side,m,q.twoHanded);
    if(reaching&&!forearm)return;
    if(o.arms)cuff(c,chain,style(2));
    if(side===1&&(!q.twoHanded&&!q.offBlade||q.free)){
      const open=mix(q.release,q.motion?.open??0,ease(q.free,0,.88));
      c.save();c.translate(...a[2]);c.scale(.82,.82);c.rotate(mix(-.45+m.flap-q.release*.56,q.motion?.turn??0,q.free));
      oval(c,0,0,12.8-open*2,13.3,'#131215');
      oval(c,-8,-3+open*3,5,7,'#161517',-.2);
      for(const j of [-1,0,1])line(c,[[j*5,4],[j*(5+2*open),8+(13-Math.abs(j)*3)*open]],'#131215',6.8);
      c.restore();
    }
  }
  if(!q.twoHanded||q.free)arm(q.left,1);
  if(o.body){tunic(c,n,h,s,q,m);shoulder(c,n,s,m)}
  if(o.charm)jewelry(c,n,h,style(4),!!o.body,t,m);
  if(q.offBlade&&q.motion?.brace){
    const seat=q.motion.brace;
    c.save();c.globalAlpha*=seat*(q.action?.steel??1);
    c.translate(h[0]+21,h[1]-15);
    const loop=[[0,-4],[19,-4],[29,3],[26,9],[8,3],[0,1]];
    line(c,loop,ink,6);line(c,loop,'#87442e',3.6);
    bead(c,6,-2,3.7,gold);ring(c,28,4,7,10,3.3,gold,.68);c.restore();
  }
  if(q.twoHanded&&!q.free)arm(q.left,1);
  arm(q.right,-1);
  c.restore();
  if(o.head){
    c.save();c.translate(...xy(q.head));c.rotate(q.tip*.19);c.scale(HEAD_SCALE,HEAD_SCALE);
    oval(c,0,0,52.3,52.8,wash(c,-32,-39,38,43,'#202020','#0e0e10','#181617'));
    seam(c,'M-46 19 Q-41 34 -25 43 M46 -12 Q51 0 48 9','#342f2e',1.3);
    c.save();c.scale(1.43,1.62);gaze(c,q,t,reduced,style(0)<=4);c.restore();
    const hat=style(0);
    c.scale(-1,1);c.rotate(m.plume*.48);
    if(hat<=4)c.translate(0,-2.6);
    if(hat===5||hat===6)c.translate(2,-4);
    headwear(c,hat,t,false,q.prop?.id===hat?q.prop:null);c.restore();
  }else tuft(c,xy(q.head),q,t,reduced?0:1);
  c.save();c.translate(...xy(q.neck));c.scale(1.13,.94);wrapNeck(c,[0,0],t);c.restore();
  if(q.free){
    c.save();c.translate(1672,0);c.scale(-1,1);
    arm(q.left,1,true);
    flourish(c,q,screen(q.left[2]),n);
    c.restore();
  }
  weapons(c,p,q,t);c.restore();
}
