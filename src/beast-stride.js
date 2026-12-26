import {TAU,frac,clamp,ease} from './math.js';

// The source sheets have different ground pins. All the points in a rig
// below are in that painting's own space, with the pin at (0,0).
const {sin,cos,PI,abs,min}=Math;
function part(c,paint,outline,x=0,y=0,turn=0,px=0,py=0){
  c.save();c.translate(x+px,y+py);c.rotate(turn);c.translate(-px,-py);
  c.beginPath();
  for(let i=0;i<outline.length;i+=2)c.lineTo(outline[i],outline[i+1]);
  c.closePath();c.clip();paint();c.restore();
}
function step(r,offset,unit,reach,lift){
  const u=frac(r.phase+offset),contact=.59-.14*r.fast;
  const f=clamp((u-contact)/(1-contact));
  const travel=min(reach,r.span*unit*contact*.5);
  const follow=2*f*(1-f)*(1-2*f)*(1-contact)/contact;
  const along=(u<contact?2*u/contact-1:1-2*ease(f)+follow)*travel*r.amount;
  const up=sin(f*PI)**2*lift*(.74+.26*r.fast)*r.amount;
  return [along*(.16+.84*abs(r.dx))*r.forward,-up-along*r.dy*.4];
}
// Each paw, fist and shin keeps its own painted contour. Pivot from the
// joint and offset the pivot for the vertical component of the stride.
function plant(c,paint,outline,px,py,fx,fy,dx,dy,ox=0,oy=0){
  const a=-Math.asin(clamp(dx/(fy-py),-.56,.56));
  const k=1-cos(a);
  part(c,paint,outline,ox+k*(fx-px),oy+dy-(fx-px)*sin(a)+k*(fy-py),a,px,py);
}
// Project each forearm between the elbow and the paw. The two painted
// segments share a joint even when the raised foot folds back under it.
function link(c,paint,outline,x,y,fx,fy,ax,ay,bx,by){
  c.save();c.translate(ax,ay);c.rotate(Math.atan2(by-ay,bx-ax));
  c.scale(Math.hypot(bx-ax,by-ay)/Math.hypot(fx-x,fy-y),1);
  c.rotate(-Math.atan2(fy-y,fx-x));c.translate(-x,-y);
  part(c,paint,outline);c.restore();
}
const fore=[-60,-78,-39,-80,-33,-12,-42,2,-87,3,-84,-19,-62,-40];
const elbow=[-57,-145,-31,-143,-23,-95,-31,-84,-43,-76,-57,-71,-61,-92];
const haunch=[23,-151,55,-161,69,-141,65,-119,85,-77,91,-13,47,-14,50,-69,31,-90];
const hock=[-15,-149,14,-151,25,-132,21,-111,18,-100,20,-87,29,-66,10,-22,-24,-15,-23,-33,4,-50,-4,-86,-15,-97];
const chest=[-157,-213,135,-213,135,-46,92,-47,97,-72,83,-86,68,-103,60,-123,
  45,-128,28,-119,20,-124,1,-111,-21,-103,-24,-79,-38,-76,-59,-84,-65,-90,-92,-87,-157,-88];
function wolf(c,r,paint,bob){
  const a=step(r,0,200,34,24),b=step(r,.5,200,34,24);
  link(c,paint,hock,12,-123,-3,-24,25,-130+bob,8+a[0],-18+a[1]);
  plant(c,paint,haunch,48,-137,71,-19,b[0],b[1],-2,15);
  // The painted lead paw is already tucked. Use the grounded paw for
  // both sides, with independent elbows, instead of sliding that pose.
  for(const [i,[dx,dy]] of [b,a].entries()){
    const x=i?7:-7,y=i?1:-12;
    const ex=-46+x+dx*.32-dy*.27,ey=-72+dy*.28+y*.42+bob*.3;
    link(c,paint,fore,-50,-74,-64,-4,ex,ey,-59+x+dx,-4+dy+y);
    link(c,paint,elbow,-41,-126,-49,-76,-41+x,-126+bob,ex,ey);
  }
  part(c,paint,chest,0,bob,.023*sin(TAU*r.phase)*r.amount,0,-107);
}
function scorpion(c,r,paint,bob){
  const far=[-86,-43,-85,-66,-69,-102,-44,-125,-34,-120,-23,-84,-36,-84,-48,-109,-63,-98,-70,-74,-77,-42];
  const front=[-5,-64,24,-89,36,-81,47,-53,37,-19,28,-6,24,-11,31,-52,24,-68,11,-60];
  const back=[22,-78,53,-99,72,-87,90,-65,100,-27,91,-25,79,-56,60,-71,51,-84,36,-68];
  for(let i=3;i>=0;i--){
    const [dx,dy]=step(r,i*.21+.5,200,14,10);
    link(c,paint,far,-37,-103,-81,-48,-30+23*i,-88-7*i+bob,-81+23*i+dx,-42-7*i+dy);
  }
  for(let i=3;i>=0;i--){
    const [dx,dy]=step(r,i*.21,200,14,12);
    if(i>1)link(c,paint,back,44,-87,95,-32,37+(i-2)*19,-88-(i-2)*18+bob,
      95+(i-2)*21+dx,-32-(i-2)*19+dy);
    else link(c,paint,front,24,-77,28,-13,22+(i-1)*30,-76+(1-i)*6+bob,28+(i-1)*30+dx,-13+(1-i)*6+dy);
  }
  part(c,paint,[-170,-17,-170,-96,-87,-91,-57,-75,-37,-90,-6,-111,18,-123,4,-137,
    0,-208,122,-208,121,-129,71,-109,56,-94,34,-81,26,-76,18,-64,18,-49,
    8,-35,-13,-17,-64,3,-108,3,-96,-27,-65,-46,-57,-57,-84,-73,-105,-59,-152,-20],
    0,bob,.025*sin(TAU*r.phase)*r.amount,0,-78);
}

// Arm outlines include the wrist guards and knuckles. Rotate about each
// shoulder and plant the knuckles independently of the hind feet.
const stone={
  unit:200,reach:23,lift:14,
  body:[-110,-233,94,-233,88,-131,59,-117,34,-82,29,-59,12,-52,-9,-63,-19,-90,-49,-97,-62,-100,-84,-87,-100,-121],
  haunches:[
    [-14,-83,-31,-16,[-53,-10,-54,-44,-48,-80,-16,-95,25,-85,20,-56,-7,-50,-2,-15,-21,-10]],
    [78,-81,104,-10,[70,-92,91,-70,114,-47,129,-7,77,-6,85,-27,67,-47]]
  ],
  arms:[
    [-71,-116,-85,-9,[-79,-144,-64,-128,-58,-107,-43,-98,-62,-52,-52,-37,-54,4,-129,4,-130,-92,-94,-121]],
    [60,-121,39,-6,[30,-99,84,-158,115,-108,143,-35,104,-52,91,-60,78,-43,70,-21,74,4,5,4,6,-36,20,-46]]
  ]
};
const mountain={
  unit:413,reach:47,lift:29,
  body:[-180,-370,313,-370,313,-66,209,-100,174,-118,126,-152,82,-118,56,-77,
    21,-57,-14,-70,-46,-97,-83,-136,-107,-145,-150,-151],
  haunches:[
    [-32,-109,-54,-16,[-108,-11,-103,-80,-74,-119,-30,-131,6,-100,-5,-70,-22,-66,-14,-17,-70,-5]],
    [161,-110,211,-5,[141,-150,199,-125,251,-7,239,10,159,7,154,-44,143,-69]]
  ],
  arms:[
    [-136,-179,-155,28,[-196,-142,-144,-206,-109,-210,-100,-162,-91,-125,-116,-52,-85,53,-248,51,-230,-117]],
    [110,-166,47,41,[51,-72,67,-113,99,-172,136,-174,158,-132,148,-48,115,-23,110,73,-27,73,-12,11,29,-30]]
  ]
};
function ape(c,r,paint,bob,rig){
  for(const [i,[x,y,fx,fy,shape]] of rig.haunches.entries()){
    const [dx,dy]=step(r,i*.5,rig.unit,rig.reach,rig.lift);
    plant(c,paint,shape,x,y,fx,fy,dx,dy);
  }
  for(const [i,[x,y,fx,fy,shape]] of rig.arms.entries()){
    const [dx,dy]=step(r,(1-i)*.5,rig.unit,rig.reach,rig.lift*1.52);
    plant(c,paint,shape,x,y,fx,fy,dx,dy);
  }
  part(c,paint,rig.body,0,bob);
}
const cadence={ape:1.87,mountain:1.87,wolf:1.32,scorpion:2.85};
export function drawBeast(c,kind,travel,paint,flip=false){
  const pace=cadence[kind],r={...travel,phase:frac(travel.cycles*pace),span:travel.span/pace,
    forward:travel.dx*(flip?1:-1)<0?-1:1};
  const bob=sin(TAU*2*r.phase-.67)*r.amount;
  c.save();c.lineJoin=c.lineCap='round';
  const lift=bob*(.38+.47*r.fast);
  if(kind==='wolf')wolf(c,r,paint,lift*5);
  else if(kind==='scorpion')scorpion(c,r,paint,lift*2.5);
  else ape(c,r,paint,lift*(kind==='mountain'?8:4),kind==='mountain'?mountain:stone);
  c.restore();
}
