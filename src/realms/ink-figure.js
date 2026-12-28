import style from '../../art/portable/style.json' with {type:'json'};
import specs from '../../art/portable/combat-actors.json' with {type:'json'};
import shapes from '../../art/portable/guard-shapes.json' with {type:'json'};
const P=style.palette;
const {PI}=Math;
const line=(c,a,b,w=1,col=P.ink)=>{c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.lineWidth=w;c.strokeStyle=col;c.stroke()};
const chain=(c,pts,w=1,col=P.ink)=>{c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);c.lineWidth=w;c.strokeStyle=col;c.stroke()};
const poly=(c,pts,fill,stroke=P.ink,w=.85)=>{c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}};
const disk=(c,p,r,fill,stroke=null,w=.7)=>{c.beginPath();c.arc(p[0],p[1],r,0,PI*2);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}};
export function mapRigPose(p,Pf){return {pelvis:Pf(p.pelvis),chest:Pf(p.chest),head:Pf(p.head),arms:p.arms.map(a=>a.map(Pf)),legs:p.legs.map(a=>a.map(Pf)),grip:Pf(p.grip),tip:Pf(p.tip),butt:Pf(p.butt),offTip:Pf(p.offTip)}}
export function mapYanPose(q,proj){return {pelvis:proj(q.hip),chest:proj(q.neck),head:proj(q.head),arms:[q.left,q.right].map(a=>a.map(proj)),legs:[q.L,q.R].map(a=>a.map(proj)),grip:proj(q.left[2]),tip:proj(q.tip),butt:proj(q.butt),offTip:proj(q.ferrule)}}
// Calibrate once against the standing rig. Never rescale a crouch or an airborne pose.
export function figureScale(role){
  const height=specs.restHeight[role]??specs.restHeight.regular;
  return specs.roles[role].scale*specs.referenceHeight/height;
}
function limb(c,points,near,weight){
  const [root,bend,end,toe]=points;
  const ink=near?P.ink:P.far;
  chain(c,[root,bend,end],weight,ink);
  if(toe)line(c,end,toe,weight*1.12,ink);
}
function face(c,[x,y],side,r){
  disk(c,[x,y],r,P.ink);
  line(c,[x+side*r*.23,y-.4],[x+side*r*.63,y-1.6],1.65,P.paper);
}
const anchored=(points,pose,side)=>points.map(([joint,dx,dy])=>
  [pose[joint][0]+side*dx,pose[joint][1]+dy]);
// Front edge follows the chest, the back hem follows the pelvis. Keep the gap between the legs open.
function coat(c,pose,spec,side){
  const [x,y]=pose.chest,[u,v]=pose.pelvis,w=spec.shoulder??8.6;
  const a=(dx,dy)=>[x+side*dx,y+dy],b=(dx,dy)=>[u+side*dx,v+dy];
  const ink=P[spec.coat],wash=P[spec.secondaryInk||'far']+'90';
  const shape=shapes[spec.feature];
  if(shape?.coat){
    const tones={main:ink,wash,light:P.paper+'35'};
    for(const [tone,points] of shape.coat)
      poly(c,anchored(points,pose,side),tones[tone],tone==='light'?null:P.ink);
  }else if(spec.feature==='mantle'){
    // Two hanging, bevelled flanks leave the hammer arm and the knees free.
    poly(c,[a(-w,-3),a(-8,0),b(5,-4),b(-9,18),b(-14,13),b(-25,16),b(-20,-3)],wash);
    poly(c,[a(-w,2),a(-3,-4),a(w,1),a(w+3,12),a(9,9),b(15,9),b(2,6),b(-8,0),a(-14,9),a(-w-3,12)],ink);
    poly(c,[a(-w,2),a(-3,-4),a(w,1),a(6,5),a(-10,6)],P.paper+'35',null);
  }else{
    if(shape?.cape)poly(c,anchored(shape.cape,pose,side),wash);
    if(spec.feature==='halfCape'){
      poly(c,[a(-w,0),a(3,3),b(-6,11),b(-25,17),b(-21,8),b(-30,9)],wash);
    }
    if(spec.feature==='shield'){
      poly(c,[a(-w,-2),a(5,0),b(6,10),b(-15,7),b(-12,-4),a(-w-4,10)],wash);
    }
    const shoulder=spec.shoulder?[a(-w-2,9),a(-w,0),a(-5,-4),a(w,2),a(w+2,9),a(8,7)]:[a(-w,4),a(-3,0),a(w,4)];
    poly(c,[...shoulder,b(6,-3),b(10,5),b(-1,2),b(-11,6),b(-7,-4)],ink);
    if(spec.shoulder)poly(c,[a(-w,1),a(-5,-4),a(w,2),a(6,5),a(-7,3)],P.paper+'35',null);
  }
  poly(c,[a(-6,1),a(5,3),b(-5,-4)],P.paper+'35',null);
  line(c,b(-7,-3),b(7,-5),2.3,P[spec.trim]);
}
export function windBanner(c,[x,y],side,signal=0,torn=false){
  const span=torn?13:49+9*signal,dy=torn?3:7-24*signal;
  const pt=(u,v)=>[x-side*span*u,y+dy*u+v];
  poly(c,[pt(0,-1),pt(.4,-7),pt(.77,-5),pt(1,-11),pt(.82,0),pt(1.06,2),pt(.69,7),pt(.36,3),pt(0,5)],P.far+'88');
  poly(c,[pt(0,0),pt(.37,-4),pt(.74,-2),pt(.96,-7),pt(.75,2),pt(.4,0),pt(0,4)],P.fold,null);
}
function gear(c,pose,spec,side,banner){
  const [x,y]=pose.chest,[u,v]=pose.pelvis;
  const back=(dx,dy)=>[x-side*dx,y+dy];
  switch(spec.feature){
    case 'quiver':poly(c,[back(6,16),back(21,-12),back(14,-15),back(1,12)],P.jade);break;
    case 'sash':poly(c,[[u,v-4],[u-side*23,v+6],[u-side*13,v+7],[u-side*16,v+11]],P.red,null);break;
    case 'pennants':
      line(c,back(6,6),back(14,-22),1.4);
      poly(c,[back(14,-21),back(31,-15),back(17,-10)],P.fold);break;
    case 'sack':disk(c,back(12,6),10,P.tea,P.ink,.9);break;
    case 'reel':disk(c,back(12,5),10,P.dark,P.ink);disk(c,back(12,5),4,P.paper);break;
    case 'tails':if(banner)windBanner(c,banner.pin,side,banner.signal,banner.torn);break;
  }
}
function shield(c,[x,y],spec,side){
  const at=(dx,dy)=>[x+side*dx*spec.weaponMass,y+dy*spec.weaponMass];
  poly(c,[at(-6,-12),at(5,-16),at(13,-10),at(11,9),at(4,17),at(-6,10)],P.dark);
  poly(c,[at(5,-15),at(12,-10),at(10,9),at(4,16)],P.paper+'35',null);
}
function weapon(c,pose,spec,side){
  const {grip:a,tip:b,butt:tail}=pose,m=spec.weaponMass??1;
  if(spec.weapon==='bow'){
    const [x,y]=a,top=[x-side*7,y-24],bottom=[x-side*7,y+24];
    c.beginPath();c.moveTo(...top);c.quadraticCurveTo(x+side*8,y,...bottom);c.strokeStyle=P.ink;c.lineWidth=2.4;c.stroke();
    chain(c,[top,pose.arms[1][2],bottom],.95,P.tea);return;
  }
  if(spec.weapon==='coal'){disk(c,a,5.5,P.fold,P.ink);return}
  if(spec.weapon==='hook'){
    line(c,a,b,1.6);chain(c,[b,[b[0]+side*6,b[1]+6],[b[0]+side*10,b[1]-2]],2.4);return;
  }
  const shape=shapes[spec.feature];
  if(shape?.blade){
    const d=Math.hypot(b[0]-a[0],b[1]-a[1]);
    c.save();c.translate(...a);c.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));
    line(c,[-10,0],[5,0],3);line(c,[4,-5],[4,5],2);
    poly(c,shape.blade.map(([t,x,y])=>[t*d+x,y*m]),P[shape.bladeFill]);
    c.restore();return;
  }
  const heavy=spec.weapon==='hammer'||spec.weapon==='shield';
  line(c,tail,spec.weapon==='saber'?a:b,heavy?3.2*m:2.5*m);
  c.save();c.translate(...b);c.rotate(Math.atan2(b[1]-tail[1],b[0]-tail[0]));
  if(heavy){
    const k=spec.weapon==='shield'?.51:.85;c.scale(k*m,k*m);
    poly(c,[[-9,-11],[-6,-14],[6,-14],[9,-10],[9,11],[5,14],[-7,14],[-10,9]],P.dark);
    poly(c,[[-9,-11],[-6,-14],[6,-14],[9,-10],[5,-7],[-6,-7]],P.paper+'55',null);
    poly(c,[[5,-7],[9,-10],[9,11],[5,14]],P.jade,null);
  }else if(spec.weapon==='saber'){
    const d=Math.hypot(b[0]-a[0],b[1]-a[1]);
    poly(c,[[-d,0],[-d*.36,-m],[0,-2*m],[-d*.24,2*m],[-d,3*m]],P.jade);
  }else{
    poly(c,[[0,0],[-13*m,-3*m],[-19*m,0],[-13*m,3*m]],P.jade);
    poly(c,[[0,0],[-13*m,-3*m],[-18*m,0]],P.paper,null);
  }
  c.restore();
}
export function drawInkFigure(c,pose,role,{flash=0,banner,showRig=false,facing,rank,shadow=true}={}){
  const spec=specs.roles[role],side=facing??(pose.head[0]>=pose.chest[0]?1:-1);
  const weight=spec.tier==='boss'?3.9:spec.tier==='elite'?3.6:3.3;
  c.save();c.lineCap=c.lineJoin='round';
  if(shadow){c.beginPath();c.ellipse(0,1,spec.shoulder?26:18,4,0,0,2*PI);c.fillStyle=P.ink+'38';c.fill()}
  for(const [i,leg] of pose.legs.entries())limb(c,leg,i,weight+.4);
  gear(c,pose,spec,side,banner);
  if(role==='saber')line(c,pose.arms[1][2],pose.offTip,2.7);
  limb(c,pose.arms[1],false,weight);
  coat(c,pose,spec,side);
  limb(c,pose.arms[0],true,weight);
  weapon(c,pose,spec,side);
  for(const arm of pose.arms)disk(c,arm[2],weight*.82,P.ink);
  if(spec.feature==='shield'||spec.feature==='shoulderPlate')shield(c,pose.arms[1][2],spec,side);
  const r=role==='forge'?8.3:9.6;
  line(c,pose.chest,pose.head,weight+1);
  face(c,pose.head,side,r);
  const hat=shapes[spec.feature]?.hat;
  if(hat&&rank===4)poly(c,anchored(hat,pose,side),P.jade);
  if(flash>.035)disk(c,pose.head,r,P.paper+'66');
  if(showRig)for(const links of [...pose.legs,...pose.arms,[pose.head,pose.chest,pose.pelvis],[pose.butt,pose.tip]]){
    chain(c,links,1,P.paper);for(const p of links)disk(c,p,1.7,P.red);
  }
  c.restore();
}
