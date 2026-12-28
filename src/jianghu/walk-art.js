import {paperFoot,rhythm} from '../locomotion.js';
import {mix} from '../math.js';
import {line,poly} from '../paint.js';
import {drawSprite,definition} from './atlas.js';

// Local coordinates are relative to the ground pin, at 200 units tall.
// Follow the actual hem of each coat, including hanging blades and bags.
// A second contour isolates a loose sleeve or weapon at its shoulder.
const costumes={
  merchant:['#434345','#d2bc99','#292324',24,88,[-60,-85,-23,-76,0,-56,18,-49,43,-62,69,-54,96,-73]],
  wanderer:['#383946','#797777','#20232a',24,85,[-45,-113,-22,-101,-22,-71,-4,-62,9,-46,33,-58,61,-51,86,-47],
    [-11,-116,-11,-104,-22,-91,-29,-76,-46,-79,-26,-122,-10,-129]],
  outlaw:['#43393a','#c5ac85','#634426',30,89,[-110,-126,-46,-124,-24,-103,-20,-88,4,-64,17,-59,42,-72,72,-82],
    [-32,-120,-24,-103,-39,-80,-47,-68,-65,-47,-79,-34,-111,-33,-106,-64,-59,-90,-49,-126]],
  healer:['#41413b','#d9c4a9','#262222',24,84,[-60,-63,-25,-68,-8,-55,21,-50,55,-78],
    [-17,-116,-16,-102,-32,-80,-58,-70,-56,-100,-31,-129]],
  villager:['#72614f','#cebb9c','#785633',27,82,[-56,-75,-26,-61,-7,-67,23,-76,34,-56,50,-43,95,-37],
    [27,-117,29,-80,43,-42,94,-29,88,-84,48,-124,28,-131]],
  broker:['#2f2630','#cbb496','#231e25',21,78,[-60,-52,-45,-44,-14,-29,5,-21,24,-31,58,-50,90,-31]],
  disciple:['#45444b','#a3a49d','#242329',20,83,[-47,-41,-15,-35,8,-30,40,-39,63,-51,99,-47],
    [-19,-113,-19,-83,-28,-70,-45,-69,-41,-102,-30,-119]],
  renegade:['#282023','#4d423d','#1c191b',23,82,[-62,-73,-40,-62,-21,-43,-12,-31,5,-23,16,-38,40,-40,52,-16,97,-28,120,-6]],
  outlaw_ready:['#483b3e','#b8a082','#573d2b',35,86,[-110,-124,-39,-125,-15,-112,-22,-89,-6,-84,11,-61,37,-63,60,-76,86,-77],
    [-22,-133,-10,-120,-22,-99,-30,-92,-36,-80,-49,-63,-59,-39,-75,-23,-108,-10,-104,-51,-68,-83,-40,-142]],
  wanderer_ready:['#383945','#817c79','#23232a',26,84,[-105,-118,-28,-114,-15,-95,-16,-78,-25,-70,0,-58,19,-43,36,-55,56,-41,75,-49],
    [-16,-124,-9,-111,-20,-94,-27,-84,-33,-67,-40,-66,-78,-25,-95,-21,-85,-57,-46,-92,-34,-130]],
  disciple_ready:['#393943','#99978b','#202027',20,89,[-58,-32,-43,-27,-26,-26,-9,-17,17,-17,50,-30,68,-48,79,-39]],
  renegade_ready:['#241c21','#49383a','#1c191a',24,88,[-49,-67,-36,-65,-21,-51,-17,-23,-2,-14,3,-26,15,-17,27,-37,47,-25,65,-7,90,-14]],
  chief_ready:['#47312a','#ac8a65','#452d29',34,85,[-160,-135,-53,-122,-32,-102,-28,-95,-16,-91,0,-64,10,-62,18,-39,28,-62,45,-57,59,-56,89,-58],
    [-37,-136,-25,-120,-43,-102,-42,-89,-60,-74,-65,-68,-85,-46,-106,-26,-158,-28,-157,-66,-82,-95,-61,-134]],
  bamboo_ready:['#343639','#d6c29c','#312922',23,85,[-115,-123,-29,-119,-11,-113,-19,-79,-4,-84,5,-73,23,-79,34,-64,64,-61],
    [-15,-132,-9,-121,-21,-99,-23,-83,-25,-43,-47,-31,-92,3,-125,3,-108,-28,-53,-91,-34,-126]]
};

function contour(c,points){
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
}
function upperBody(c,id,frame,hem,sleeve,swing){
  const paint=()=>drawSprite(c,id,0,0,{scale:200/frame.referenceHeight});
  c.save();c.beginPath();c.moveTo(-300,-330);c.lineTo(-300,hem[1]);
  contour(c,hem);c.lineTo(300,hem[hem.length-1]);c.lineTo(300,-330);c.closePath();c.clip();
  if(!sleeve){paint();c.restore();return}
  // Keep the handle and blade on one rigid layer. Overlap the shoulder
  // seam so it cannot detach while the arm swings through the elbow.
  const [x,y]=sleeve;
  c.save();c.beginPath();c.rect(-300,-340,600,450);c.moveTo(x,y);
  contour(c,sleeve);c.closePath();c.clip('evenodd');paint();c.restore();c.restore();
  c.save();c.translate(x,y);c.rotate(swing);c.translate(-x,-y);
  c.beginPath();c.moveTo(x,y);contour(c,sleeve);c.closePath();c.clip();
  paint();c.restore();
}

function trouser(c,hip,knee,w,col,shade){
  const a=Math.atan2(knee[1]-hip[1],knee[0]-hip[0]),d=Math.hypot(knee[0]-hip[0],knee[1]-hip[1]);
  c.save();c.translate(...hip);c.rotate(a);c.scale(1,w/24);
  const shape=[[-5,-9],[d*.63,-13],[d+1,-10],[d+6,-6],[d+5,8],[d-2,11],[d*.6,13],[-5,10]];
  line(c,[...shape,shape[0]],'#201d1e',2.8);poly(c,shape,col);
  poly(c,[[0,6],[d*.72,0],[d-4,7],[d,9],[d*.55,12],[-3,8]],'#130f1680');
  line(c,[[d*.24,-8],[d*.76,-5],[d-4,-8]],'#f2d59e45',1.25);
  line(c,[[d-2,-9],[d+2,0],[d-1,9]],shade,1.4);c.restore();
}
function boot(c,knee,ankle,pitch,w,cloth,shoe){
  const edge='#211d1e',a=Math.atan2(ankle[1]-knee[1],ankle[0]-knee[0]);
  const d=Math.hypot(ankle[0]-knee[0],ankle[1]-knee[1]),b=w*.256;
  c.save();c.translate(...knee);c.rotate(a);
  line(c,[[0,0],[d,0]],edge,b*2+3);line(c,[[0,0],[d,0]],cloth,b*2);
  for(let i=6;i<d-2;i+=6){
    line(c,[[i-3,-b],[i+2,b]],'#342728b8',1.5);
    line(c,[[i-1,b],[i+2,-b]],'#39262272',1);
  }
  c.restore();c.save();c.translate(...ankle);c.rotate(pitch);
  const sole=[[-18,4],[-16,2],[-10,1],[-6,-2],[-5,-6],[5,-5],[6,1],[7,5],[5,8],[-13,8],[-17,7]];
  line(c,[...sole,sole[0]],edge,2.6);poly(c,sole,shoe);
  line(c,[[-13,3],[-9,2],[-5,0],[-1,1]],'#cea87586',1.1);
  line(c,[[-5,-4],[0,-2],[5,-3]],'#edcf9770',1.35);
  line(c,[[-17,5],[-12,7],[5,7]],'#bf996d',1.55);
  c.restore();
}
export function drawWalker(c,id,x,y,height,flip,r,time=0){
  const style=costumes[id.endsWith('-stride')?id.slice(0,-7):id],frame=definition(id);
  if(!style||!frame||!r)return false;
  const [pants,wrap,shoe,w,hipHeight,hem,arm]=style;
  const face=flip?-1:1,{swing,sink}=rhythm(r);
  const feet=[1,-1].map(s=>paperFoot(r,s,face,200,17));
  // A foreshortened painted leg can rotate out of the picture plane. Drive
  // the coat from the gait, never from the maximum of two ankle heights.
  const length=hipHeight-6;
  const waist=-hipHeight+1.6+200*sink+Math.sin(time*2.34)*.85*(1-r.amount);
  c.save();c.translate(x,y);c.scale(face*height/200,height/200);
  c.lineCap='round';c.lineJoin='round';
  for(let j=0;j<2;j++){
    const f=feet[j],hip=[j?-5:5,waist],ankle=[f.x,f.y-8];
    const dx=ankle[0]-hip[0],dy=ankle[1]-hip[1]-f.depth,d=Math.hypot(dx,dy)||1;
    const slack=length-d;
    const bend=Math.sqrt(length*.25*(slack+Math.hypot(slack,1.4)));
    const knee=[hip[0]+dx*.49-dy/d*bend,waist+(dy+f.depth)*.49+dx/d*bend];
    boot(c,knee,ankle,f.pitch,w,wrap,shoe);
    trouser(c,hip,knee,w,pants,j?'#251f1d':'#18151c');
    if(!j)line(c,[hip,knee,ankle],'#15122535',w*.58);
  }
  c.translate(0,waist);c.rotate(.015*swing-.065*r.fast*r.amount);c.translate(0,hipHeight);
  // The long bamboo blade starts just above the floor. Carry it higher
  // in motion so neither the downstroke nor the hip dip buries its tip.
  const angle=id==='bamboo_ready'?.17*r.amount+.079*swing:swing*mix(.096,.16,r.fast);
  upperBody(c,id,frame,hem,arm,angle);
  c.restore();return true;
}

// A small sway about the feet keeps a waiting figure grounded. Painted
// story beats, attacks, hit reactions and fallen poses remain unmodified.
export function waiting(c,id,x,y,scale,flip,time){
  c.save();c.translate(x,y);c.rotate(.012*Math.sin(time*2.21));
  drawSprite(c,id,0,0,{scale,flip});c.restore();
}
