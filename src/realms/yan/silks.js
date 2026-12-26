import {proj,mix,clamp,sin,PI} from '../../math.js';
import {duration} from './score.js';

// Vector motifs use local coordinates. On cloth the control points of each
// stroke follow the simulated strand, so embroidery and fabric move together.
const paths=new Map(),commands=new Map();
function parse(d){
  if(!commands.has(d)){
    const parts=d.match(/[MLQCZ][^MLQCZ]*/g).map(s=>{
      const nums=s.slice(1).trim().split(/\s+/).map(Number),points=[];
      for(let i=0;i+1<nums.length;i+=2)points.push([nums[i],nums[i+1]]);
      return [s[0],points];
    });
    commands.set(d,parts);
  }
  return commands.get(d);
}
export function pen(c,map){
  return (d,fill,stroke,w=.55)=>{
    let path;
    if(map){
      path=new Path2D();
      for(const [op,pts] of parse(d)){
        const xy=pts.map(p=>map(...p));
        if(op==='M')path.moveTo(...xy[0]);
        else if(op==='L')path.lineTo(...xy[0]);
        else if(op==='C')path.bezierCurveTo(...xy[0],...xy[1],...xy[2]);
        else if(op==='Q')path.quadraticCurveTo(...xy[0],...xy[1]);
        else path.closePath();
      }
    }else{
      if(!paths.has(d))paths.set(d,new Path2D(d));
      path=paths.get(d);
    }
    if(fill){c.fillStyle=fill;c.fill(path)}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.lineJoin=c.lineCap='round';c.stroke(path)}
  };
}

function strand(points){
  const pts=points.map(proj),[x,y]=pts[0],last=pts.length-1;
  return u=>{
    const t=clamp(u)*last,i=Math.min(last-1,Math.floor(t)),k=t-i;
    return [mix(pts[i][0],pts[i+1][0],k)-x,mix(pts[i][1],pts[i+1][1],k)-y];
  };
}
// Wine silk has a sewn shoulder, three torn tongues, a dark reverse, and
// one continuous embroidered wind curl on the intact upper fold.
export function mantle(c,q){
  const at=strand(q.silk),phase=PI*2*(q.windTime??q.t)/duration;
  const taut=Math.max(0,q.signal||0),drop=Math.max(0,-q.signal||0);
  const side=q.flow??1;
  c.save();c.translate(...proj(q.pin));
  const warp=(x,y)=>{
    const u=x/126,[dx,dy]=at(u);
    const wave=sin(phase*4-7*u)*u;
    const gust=q.displayStance?1:.36+taut*.82;
    const lift=gust*(u*22+13*u*u);
    return [dx*(.44-drop*.21)-side*x*(.73+.16*gust-drop*.44)+wave*y*.11,
      dy*(.47-taut*.22)+y*(1.03+.1*wave)+wave*(5.4-taut*3.2)-lift+drop*(72*u+10*u*u)];
  };
  const p=pen(c,warp);
  if(q.torn){
    p('M -3 0 Q 9 -7 26 -5 L 20 -2 L 31 -1 L 24 2 L 37 9 L 19 5 L 23 10 Q 12 5 -3 3Z','#782d25','#3e1915',1);
    p('M 0 0 Q 9 -5 22 -3 L 14 0 L 25 5 Q 8 1 0 0Z','#ac4d35');
    p('M 4 1 Q 14 0 22 3',null,'#f6cd7c',.79);c.restore();return;
  }
  const hem='M -2 0 C 12 -12 29 -5 49 -12 C 62 -17 69 -16 79 -17 L 77 -15 C 91 -20 96 -24 101 -25 L 99 -23 L 110 -29 L 108 -27 Q 115 -31 123 -31 L 112 -27 L 116 -27 Q 112 -26 109 -23 L 106 -23 L 107 -22 Q 105 -19 100 -18 L 102 -18 C 97 -12 91 -11 84 -8 C 100 -11 107 -9 114 -9 L 113 -8 L 122 -8 L 128 -5 L 118 -6 L 119 -4 L 111 -4 L 113 -3 Q 107 -4 105 0 L 102 -1 L 98 2 L 96 1 L 93 2 L 96 3 Q 91 6 80 6 C 92 9 95 16 99 17 L 97 17 L 101 19 L 101 20 L 108 21 L 102 22 L 112 29 L 105 26 L 108 29 L 102 25 L 98 22 L 98 25 L 94 20 Q 89 17 85 18 L 83 16 L 76 16 L 77 14 Q 73 16 64 11 L 68 17 Q 58 13 50 12 C 28 10 17 3 0 3 Z';
  p(hem,'#592222','#361b1c',.94);
  if(taut+drop>.32)p(hem,null,taut>drop?'#ffda77':'#fff3ce',1.72);
  p('M 0 1 Q 25 -2 44 3 C 57 7 69 2 83 9 Q 92 11 102 21 Q 92 14 80 15 Q 71 14 60 9 L 65 14 Q 56 9 42 10 Q 26 8 0 1Z','#75302a');
  p('M 3 0 C 24 0 28 11 53 5 Q 68 1 87 12 C 67 8 63 11 53 7 Q 30 11 3 0Z','#421b1d');
  p('M 5 -1 C 17 -12 40 -4 55 -13 Q 68 -17 77 -15 Q 98 -22 111 -28 C 96 -18 95 -10 70 -7 Q 46 -4 5 -1Z','#88372b');
  p('M 14 -4 C 37 -4 41 -3 57 -11 C 73 -18 86 -13 99 -22 Q 87 -10 71 -9 Q 39 0 14 -4Z','#af503a');
  p('M 2 0 C 22 -8 39 5 62 -6 C 80 -14 97 -6 117 -7 Q 102 -2 92 0 Q 78 5 61 2 C 39 0 38 11 2 0Z','#93392b');
  p('M 2 0 Q 17 -6 33 0 C 50 5 70 -11 93 -8 Q 77 -6 66 -3 C 51 6 26 5 2 0Z','#b4573d');
  p('M 5 2 C 38 -1 37 10 63 3 Q 74 0 91 2 C 79 2 72 11 57 7 Q 40 11 5 2Z','#682622');
  p('M 10 -2 C 26 -5 40 1 54 -6 M 83 -13 Q 101 -19 106 -25 M 73 11 Q 91 14 97 18',null,'#e49260a0',.46);
  p('M 40 2 Q 51 3 58 -3 Q 65 -10 73 -6 C 82 -1 73 4 68 1 C 65 -1 71 -4 72 -1 M 58 -3 Q 47 0 51 -3 Q 56 -6 61 -5 Q 69 -13 80 -8 M 63 -3 C 55 7 75 9 78 2 Q 81 -4 92 -4 Q 84 -5 78 -3',null,'#e2aa60',.83);
  p('M 34 1 Q 50 5 58 0 Q 59 6 71 6 M 58 -4 Q 65 -13 75 -9 M 81 -1 Q 88 -2 92 -4 M 39 -1 L 43 -2',null,'#ffdb88',.4);
  p('M 68 -3 C 74 -6 78 0 73 1 C 76 -1 73 -4 68 -3Z M 58 1 Q 45 8 36 3 Q 50 6 58 1Z','#ffcf76');
  p('M 60 -4 C 73 -11 85 -5 83 -2 C 82 .2 77 .1 78 -1.5 M 68 -7 C 53 -1 65 7 76 3 M 64 1 C 60 -3 64 -5 66 -3 M 76 4 Q 86 -2 95 -1 M 60 -1 Q 54 5 43 4',null,'#f9cc80',.53);
  p('M 86 -13 L 99 -20 L 94 -16 L 89 -14Z M 95 14 L 102 20 L 99 19Z M 107 -6 L 116 -6 L 109 -5Z','#ad5d41');
  p('M 78 -12 Q 88 -15 93 -18 Q 88 -13 78 -12Z M 96 -2 L 104 -4 L 99 -2 Z M 64 9 L 71 12 L 65 10Z','#431b19');
  c.restore();
}

export function plume(c,q){
  const at=strand(q.hair),a=2*PI*(q.windTime??q.t)/duration;
  c.save();c.translate(...proj(q.helm));
  const p=pen(c,(x,y)=>{
    const u=x/87,[dx,dy]=at(u);
    const w=q.displayStance?1:.56;
    return [.43*dx-(.69+.28*w)*x*(q.flow??1),y*1.1+.69*dy-u*3+(2+3*w)*u*sin(a*5-u*10+y*.12)];
  });
  p('M 0 1 C 3 -13 11 -17 26 -15 C 46 -13 46 -24 66 -21 Q 79 -19 86 -28 C 83 -20 78 -16 65 -14 C 54 -12 56 -8 48 -7 Q 61 -6 73 -9 C 68 -3 58 -1 47 -2 C 33 -3 32 6 22 6 Q 10 6 0 1Z','#baa799','#584334',.73);
  p('M 0 0 Q 6 -15 23 -14 C 46 -12 49 -22 62 -21 Q 77 -17 85 -26 C 76 -12 64 -20 54 -12 Q 37 1 20 -5 Q 6 -6 0 0Z','#fffaf0');
  p('M 1 0 C 15 -15 28 1 47 -10 Q 63 -17 73 -12 C 60 -17 57 -7 47 -6 Q 38 -3 24 -4 C 48 -2 49 2 69 -7 C 59 2 43 -5 35 1 Q 20 11 1 0Z','#f3eadd','#917764',.42);
  p('M 1 0 C 9 -18 29 -4 46 -15 C 22 -6 13 -22 1 0Z M 6 1 Q 17 -4 30 1 Q 40 4 48 -1 Q 33 10 6 1Z','#fffef9');
  p('M 3 -1 C 14 -13 27 -5 45 -12 C 61 -21 70 -14 79 -20 M 5 1 Q 24 -3 35 0 Q 50 3 61 -6 M 6 -4 C 17 -17 31 -8 44 -16',null,'#b89f86',.52);
  p('M 4 2 C 20 -1 21 11 39 1 Q 54 -6 61 -3 C 46 -2 45 8 26 7 Q 13 3 4 2Z','#fffaf0','#af967c',.53);
  p('M 13 -6 Q 27 -12 41 -7 C 53 -6 61 -18 76 -14 Q 63 -17 51 -9 Q 42 -5 27 -8Z','#fbf7ee');
  p('M 7 3 Q 19 -1 25 2 Q 32 6 40 1 M 14 -6 C 29 -12 39 -4 54 -11 M 43 -4 C 54 -3 58 -9 67 -11',null,'#bda994',.39);
  p('M 5 -4 C 13 -23 30 -12 40 -18 M 10 3 C 28 12 39 -3 53 3 M 45 -16 C 67 -32 74 -16 88 -33',null,'#856953',.48);
  p('M 5 -1 Q 12 -10 24 -7 Q 38 -5 48 -12 M 3 -1 C 21 5 30 -4 47 -1 M 53 -16 Q 64 -21 73 -18',null,'#fffdfa',.89);
  c.restore();
}

export function tassel(c,q){
  const pts=q.fringe.map(proj),n=pts.length-1;
  // Independent fibres taper along the metal socket's moving centreline.
  const edge=(i,s,extra)=>{
    const a=pts[Math.max(0,i-1)],b=pts[Math.min(n,i+1)],t=i/n;
    const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;
    const w=s*(1.4+3.3*sin(t*PI)**.8)*(1-t**5)+extra*t**3;
    return [pts[i][0]-dy*w/d,pts[i][1]+dx*w/d];
  };
  for(const [a,b,off,col] of [[-1,1,0,'#725746'],[-.88,.8,0,'#f3ead7'],[-.9,-.46,-3,'#fffefa'],[-.19,.1,1,'#c1aa90'],[.25,.92,4,'#fff9e8'],[.68,.81,4,'#ac947b']]){
    c.beginPath();
    for(let i=0;i<=n;i++)c.lineTo(...edge(i,a,off));
    for(let i=n;i>=0;i--)c.lineTo(...edge(i,b,off));
    c.closePath();c.fillStyle=col;c.fill();
  }
}
