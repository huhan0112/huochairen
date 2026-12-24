import {line,oval,spear,poly,glow} from './paint.js';
import {cut,seam,mapleLeaf,paper,gold,ink,bead} from './attire-ink.js';
import {sin,cos,ease,PI,mix} from './math.js';
import {windowed} from './portrait-motion.js';

function bird(c,id,u){
  const crane=id===4;
  const beat=sin(2*PI*u*(crane?1.54:2.82));
  const color=crane?'#fffae9':'#3f294b';
  c.save();c.rotate(-.22-.27*beat);c.scale(crane?1.22:.78,crane?1.22:.78);
  for(const j of [-1,1]){
    c.save();c.rotate((j<0?.15:.58)+.54*beat);
    c.scale(j,.65+.38*beat);
    cut(c,'M-3 0 Q0 -23 36 -35 L27 -24 34 -26 22 -15 25 -16 Q12 0 -3 3Z',color,ink,1.6);
    cut(c,'M14 -23 L36 -35 27 -24 34 -26 22 -15 25 -16 16 -9 21 -19Z',crane?ink:'#8c648d',null);
    c.restore();
  }
  if(crane){
    seam(c,'M-21 3 Q3 7 14 -4 Q21 -12 32 -9',ink,5.4);
    seam(c,'M-21 3 Q3 7 14 -4 Q21 -12 32 -9',paper,3.1);
    oval(c,30,-10,4,3,'#ba301d');spear(c,33,-9,47,-9,1.8,ink);
  }else cut(c,'M-5 2 L-33 -6 -17 2 -34 17 -5 7 Q10 8 14 0 L23 -3 Q11 -8 -5 2Z',color,ink,1.3);
  c.restore();
}

// In unmirrored wardrobe space. During the hold the leaf is measured from
// the live wrist, including the small motion left by breathing and posture.
export function flourish(c,q,hand,n){
  const a=q.prop;
  if(!a)return;
  const {id,u,weak}=a;
  const [x,y]=hand;
  c.save();
  if(id===7||id===2){
    const deer=id===7,arrive=deer?.432:.4,leave=deer?.69:.66;
    const fall=1-ease(u,.058,arrive),rise=ease(u,leave,.94);
    const px=mix(x,n[0]+143,ease(u,leave,.775))+12+fall*(42+34*sin(19*u))+rise*66;
    const py=mix(y,n[1]-21,ease(u,leave,.775))-13-fall*(deer?311:177)-144*rise+117*rise*rise+fall*12*cos(23*u);
    c.globalAlpha=(a.fade??1)*windowed(u,.085,.19,.81,.93);
    c.translate(px,py);
    c.rotate(.47+3.9*fall+rise*4.4+.15*sin(u*17));
    c.scale(1-.38*fall*sin(31*u),1);
    mapleLeaf(c,0,-3,deer?18:16,0,deer?'#df5928':'#d03917');
  }else if(id===3||id===4){
    const crane=id===4,v=ease(u,crane?.47:.54,.956);
    c.globalAlpha=(a.fade??1)*windowed(u,.33,.47,.797,.952);
    const free=ease(u,crane?.47:.54,.689);
    c.translate(mix(x,n[0]+138,free)+15+61*v,mix(y,n[1]-46,free)-19-(crane?106:126)*v-13*sin(PI*v));
    c.scale(1-v*.36,1-v*.36);bird(c,id,v);
  }else if(id===11||id===9){
    c.globalAlpha=(a.fade??1)*windowed(u,.26,.39,.69,.82);
    const end=id===11?[n[0]+153-11*a.pull,n[1]+10-68*a.pull]:[n[0]+140,n[1]+44-35*a.wing];
    c.beginPath();c.moveTo(x+11,y-6);c.quadraticCurveTo(x+17,y+9,...end);
    c.strokeStyle=id===11?'#a45181':'#853d20';c.lineWidth=1.6;c.stroke();
    bead(c,x+10,y-6,3.8,id===11?'#e4a5dd':gold);
  }else if(id===12||id===10){
    const star=id===12;
    c.globalAlpha=(a.fade??1)*windowed(u,.32,.456,.63,.78);
    const r=star?9:6;
    if(!weak)glow(c,x+10,y-11,31,star?'#ffba32':'#81fcff',.53);
    bead(c,x+10,y-11,r,star?'#ffbe34':'#95f2ff');
    if(star&&!weak){
      for(let i=0;i<4;i++)spear(c,x+10,y-11,x+10+cos(i*PI/2)*18,y-11+sin(i*PI/2)*22,2.4,paper);
    }
  }
  c.restore();
}

// Both costumes use the same live joints and sword. Clear only the new side
// of the moving edge: the old antlers / wings cannot show through gaps.
export function costumeWipe(c,p,q,paint){
  const {before,wipe,weak}=q.action;
  if(wipe===0){paint(before);return}
  if(wipe===1){paint(p);return}
  paint(before);
  const boundary=i=>{
    const y=i*22;
    return [1340-1040*wipe+(y-350)*.25+31*sin(i*.16+wipe*4)+4*sin(4.78*i),y];
  };
  const edge=Array.from({length:33},(_,k)=>boundary(k));
  c.save();c.beginPath();c.moveTo(1400,0);
  for(const pt of edge)c.lineTo(...pt);
  c.lineTo(1400,710);c.closePath();c.clip();
  c.clearRect(378,0,1024,712);paint(p);c.restore();
  if(weak)return;
  const strength=windowed(wipe,.12,.36,.68,.879);
  c.save();c.globalAlpha=.65*strength;
  const left=edge.slice(6,29);
  const right=left.map(([x,y],i)=>[x+(12+8*sin(i*4))*sin(i*PI/22),y]);
  poly(c,[...left,...right.reverse()],'#3e2e25b5');
  line(c,left,'#382a23aa',1.56);
  for(let i=0;i<22;i++){
    const [x,y]=left[i],z=sin(i*32.45);
    spear(c,x+12*z,y,x+32*z,y+53*z,1.6+z,'#4b31227a');
    oval(c,x+46*z,y-7,1.82+z,2+z,'#201b1c92');
  }
  c.restore();
}
