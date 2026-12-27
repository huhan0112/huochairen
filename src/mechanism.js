import {line,oval,poly} from './paint.js';
import {keyframe,proj} from './math.js';
import {ink,gold,paper,cut,seam,bead,ring,metal,stitch,wash} from './attire-ink.js';
const {PI,sin,cos}=Math;
function spar(c,x,y,X,Y,w=6){
  const a=[[x,y],[X,Y]];
  line(c,a,ink,w+4);line(c,a,'#9b5c2e',w+1);line(c,[[x,y-1],[X,Y-1]],gold,w*.47);
  bead(c,X,Y,w*.84,metal(c));
}
function kite(c,t,small,m){
  for(const j of [-1,1]){
    c.save();c.scale(j,1);c.translate(25,35);c.rotate(.086*sin(1.71*t+.4*j)-(m?.wing||0)*(.32+.14*j));
    cut(c,'M0 0 L112 7 Q147 56 170 113 Q68 76 29 95Z',wash(c,0,0,75,96,'#f3d69f','#fff8e4','#e7d0ba'));
    for(const [x,y] of [[112,7],[29,95],[170,113],[0,0]])spar(c,75,50,x,y,3.1);
    spar(c,0,0,112,7,4.7);spar(c,112,7,170,113,4.7);spar(c,112,7,88,90,3);
    if(!small){stitch(c,9,114,62,.92,.61);stitch(c,9,44,55,.8,-.72)}
    c.restore();
  }
}
function wheel(c,t,small,m){
  c.save();c.translate(79,66);c.rotate(-.21+.035*sin(1.29*t));c.scale(.58,1);
  const brass=metal(c,128);
  oval(c,37,0,124,124,'#115768');ring(c,35,0,123,123,7,brass);
  oval(c,5,0,117,117,wash(c,-36,-115,112,97,'#123948','#218e9d','#9decf3','#0c667b'));
  for(let j=0;j<10;j++){
    const a=j*PI/5+t*.41-(m?.spin||0),x=cos(a)*119,y=sin(a)*119;
    if(!small){
      c.save();c.translate(cos(a)*93,sin(a)*93);c.rotate(a+PI/2);
      stitch(c,10,0,0,1.07);c.restore();
    }
    spar(c,-29,0,x-29,y,5.5);spar(c,x-29,y,x+38,y,5.7);
  }
  ring(c,-29,0,119,119,8,brass);ring(c,-29,0,70,70,5,brass);
  bead(c,-29,0,26,brass);bead(c,-29,0,13,'#0f5759');c.restore();
}
// Unlike the three-quarter portrait, the travelling wheel turns through
// edge-on. Two projected rims keep their thickness even at that angle.
const circle=Array.from({length:41},(_,i)=>[cos(i*PI/20),sin(i*PI/20)]);
export function wornWheel(c,m,t){
  const {side,up,axis,depth,anchors,tuck}=m,hub=proj(m.center);
  const face=depth>=0?1:-1;
  const at=(x,y,z)=>[hub[0]+tuck*(side[0]*x+up[0]*y+axis[0]*z),
    hub[1]+tuck*(side[1]*x+up[1]*y+axis[1]*z)];
  const rim=(r,z)=>circle.map(([x,y])=>at(x*r,y*r,z));
  const rod=(a,b,w)=>{
    line(c,[a,b],ink,w+1.45);line(c,[a,b],'#e6aa53',w);
  };
  c.save();
  for(const anchor of anchors)rod(anchor,hub,1.8);
  const rear=rim(18,-face*3.3),front=rim(18,face*3.3);
  // The near half of the drum connects both faces. Draw the slats before
  // the front rim so the spokes never protrude through the brass lip.
  poly(c,rear,'#184951');line(c,rear,ink,3.1);line(c,rear,'#c58438',1.55);
  const spin=t*.75;
  for(let j=0;j<10;j++){
    const a=spin+j*PI/5,x=cos(a)*18,y=sin(a)*18;
    rod(at(x,y,-3.3),at(x,y,3.3),1.35);
  }
  const z=face*3.3,origin=at(0,0,z);
  poly(c,front,wash(c,hub[0]-9,hub[1]-14,hub[0]+7,hub[1]+17,'#123948','#2a959e','#a3eff3','#0c667b'));
  for(let j=0;j<5;j++){
    const a=spin+j*PI/5,x=cos(a)*18,y=sin(a)*18;
    rod(at(-x,-y,z),at(x,y,z),1.06);
  }
  line(c,front,ink,3.6);line(c,front,'#ffc767',1.92);
  line(c,rim(10.4,z),ink,2);line(c,rim(10.4,z),'#f9d581',1.08);
  bead(c,...origin,2.8*tuck,'#ffcd66');
  oval(c,...origin,1.48*tuck,1.48*tuck,'#0f5759');
  c.restore();
}
function puppets(c,t,small,m){
  const lift=sin(1.47*t)*8;
  for(const j of [-1,1]){
    c.save();c.scale(j,1);const h=lift*j;
    const pull=m?(j>0?m.pull:m.wing*.82-m.pull*.61):0;
    const A=[88+pull*6,-33+h-28*pull],B=[153-11*pull,7+h*1.6-68*pull],D=[176+4*pull,70-h-54*pull];
    spar(c,0,13,...A,7);spar(c,...A,...B,7);
    spar(c,0,53,92,22-h,8);spar(c,92,22-h,...D,8);
    // In the portrait the upper string carries the load. Keep its length
    // fixed and let the crystal trail the moving crossbar below the knot.
    const sway=.067*sin(2.17*t-j*.56)+.033*j*sin(1.47*t-.64)+pull*.17;
    const x=small?153+sin(2.17*t-j*.56)*10:B[0]+149*sin(sway);
    const y=small?156+h*.64+4*cos(2.63*t+j):B[1]+149*cos(sway);
    for(const src of [A,B,D])line(c,[src,[x,y]],'#37202b',small?3:1.43);
    if(m&&!m.weak&&Math.abs(pull)>.03){
      c.save();c.globalAlpha=Math.min(.75,Math.abs(pull));
      for(let k=0;k<3;k++){
        c.beginPath();c.moveTo(x-15-k*6,y+23);c.quadraticCurveTo(x-28-k*12,y+65,x-74-k*7,y+88);
        c.strokeStyle=k===1?'#fffbed':'#964c87';c.lineWidth=k===1?3:1.35;c.stroke();
      }
      c.restore();
    }
    c.translate(x,y);c.rotate(small?.13*sin(t*2.3+j)+h*.009:-sway-.49*pull+.064*sin(2.17*t-j*.56-1.1));
    bead(c,0,0,6.6,'#ad72b6');
    cut(c,'M-9 17 L0 8 9 17 7 56 0 94 -8 57Z',wash(c,-9,0,9,0,'#662389','#e0a9ff','#9841c7','#ffcfff'),'#582776');
    seam(c,'M0 14 V85 M-7 20 L0 27 7 20','#f7d8ff',1.79);
    seam(c,'M-14 13 Q-17 6 -7 7 L0 14 7 7 Q16 6 14 13',ink,7.2);seam(c,'M-14 13 Q-17 6 -7 7 L0 14 7 7 Q16 6 14 13',gold,4.2);
    c.restore();
  }
}
function orrery(c,t,small,m){
  c.save();c.translate(29,-33);c.rotate(.037*sin(t*1.11));
  const metalwork=metal(c,110),turn=m?.spin||0;
  c.rotate(-turn*.25);
  ring(c,0,0,115,115,8,metalwork);ring(c,0,0,108,108,2.5,gold);
  for(let i=0;i<4;i++){
    c.rotate(PI*.5);
    cut(c,'M-6 -112 L0 -155 6 -112Z',metalwork);
    seam(c,'M0 -147 V-119',paper,1.8);
    bead(c,0,-113,8,metalwork);
  }
  if(!small)for(let i=0;i<60;i++){
    c.rotate(PI/30);line(c,[[0,-112],[0,i%5?-108:-102]],'#7c4318',i%5?1.4:2.6);
  }
  c.rotate(turn*.25);
  ring(c,0,0,91,91,4,gold);
  ring(c,0,0,96,41+sin(t*.58)*13,5,metalwork,-.65+t*.17-turn);
  ring(c,0,0,103,15+cos(t*.73)*10,7,metalwork,.94-t*.11+turn*.5);
  ring(c,0,0,115,13,6,metalwork,.16*sin(t*.49));
  for(let j=0;j<3;j++){
    const a=t*.72+j*2*PI/3-turn;
    bead(c,91*cos(a),91*sin(a),6.4,gold);
  }
  c.restore();
}
// The silk, its selvedge and the embroidery use one travelling centreline.
// A stitch therefore follows both the position and tangent of its own fold.
const scarfKeys=[[0,0,9,11],[.28,-39,48,14],[.52,-88,113,17],[.79,-156,143,19],[.94,-193,171,11],[1,-205,199,0]];
const scarfCuts=Array.from({length:29},(_,i)=>keyframe(scarfKeys,i/28));
function veil(c,t,side){
  const nodes=scarfCuts.map(([x,y,w],i)=>{
    const u=i/28,phase=2.52*t+side-6.4*u;
    return [x+u*6*sin(phase+.84),y+u*(10*sin(phase)+4*sin(phase*1.6)),w*(1+.1*sin(phase-.3))];
  });
  const edges=[],lining=[],thread=[];
  for(const [i,[x,y,w]] of nodes.entries()){
    const a=nodes[Math.max(0,i-1)],b=nodes[Math.min(28,i+1)];
    const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
    const at=k=>[x-k*w*sin(angle),y+k*w*cos(angle)];
    edges.push(at(-1));lining.push(at(1));thread.push(at(.72));
  }
  const shape=[...edges,...lining.reverse()];
  poly(c,shape,side<0?'#d6aedda8':'#e5c5e6cf');
  line(c,[...shape,shape[0]],'#905387',2);
  line(c,thread,'#fff0ffb3',2.2);
  for(const i of [14,21]){
    const [x,y]=nodes[i],b=nodes[i+1];
    stitch(c,7,x,y,.69,Math.atan2(b[1]-y,b[0]-x)-2.36);
  }
}
export function backPiece(c,s,t,small=false,m=null){
  if(s===9)kite(c,t,small,m);
  if(s===10)wheel(c,t,small,m);
  if(s===11)puppets(c,t,small,m);
  if(s===12)orrery(c,t,small,m);
  if(s===7)for(const j of [-1,1]){
    c.save();c.translate(-19,24);c.rotate(j*.12+.058*sin(1.94*t+j));
    if(!small){veil(c,t,j);c.restore();continue}
    const shift=12*sin(t*2.7+j);
    cut(c,`M0 0 C-59 8 -59 112 -132 120 Q-197 123 -203 ${196+shift} Q-186 165 -153 166 Q-72 142 -31 71 L11 23Z`,'#d6aedda8','#905387',2);
    seam(c,'M-8 12 Q-58 126 -145 138','#fff0ffb3',2);
    for(const [x,y] of [[-91,119],[-144,144]])stitch(c,7,x,y,.71,.15);
    c.restore();
  }
  if(s===3)for(const j of [-1,1]){
    c.save();c.translate(-9,92);c.rotate(.14*j+.067*sin(2.25*t+j));
    cut(c,'M0 0 C-33 -19 -94 -19 -139 35 Q-96 12 -77 33 L-90 42 Q-20 13 0 22Z',j>0?'#7c5596':'#56385f');
    seam(c,'M-4 6 Q-87 -13 -122 26','#e6c5e1',2.7);c.restore();
  }
}
