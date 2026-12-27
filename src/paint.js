import style from '../art/portable/style.json' with {type:'json'};
import {getStroke} from 'perfect-freehand';
import {TAU,PI,cos,sin,hypot,mix,clamp,min,max} from './math.js';
import garden from '../art/garden.png';
import peaks from '../art/peaks.png';
import silk from '../art/silk.png';
import masks from '../art/masks.png';
import marks from '../art/ink.png';
import fauna from '../art/fauna.png';
import mapleTree from '../art/shrine-tree.png';
import relics from '../art/seal-relics.png';
import spirits from '../art/spirits.png';
import readySpirits from '../art/spirits-ready.png';

export const {ink:INK,dark:DARK,paper:CREAM,red:RED}=style.palette;
export function offscreen(w,h){
  const c=document.createElement('canvas');
  c.width=Math.ceil(w);c.height=Math.ceil(h);return c;
}
// Bake a monochrome companion once per atlas sprite and ground tile.
// This keeps the cinematic hot path to plain GPU-accelerated image draws.
export function monochrome(source,factor=1){
  const plate=offscreen(source.width*factor,source.height*factor);
  const c=plate.getContext('2d',{willReadFrequently:true});
  c.filter='grayscale(1) contrast(1.06) sepia(.09)';
  c.drawImage(source,0,0,plate.width,plate.height);
  return plate;
}
export function oval(c,x,y,w,h,col,ang=0){
  c.beginPath();c.ellipse(x,y,Math.abs(w),Math.abs(h),ang,0,TAU);c.fillStyle=col;c.fill();
}
export function path(c,pts,close=false){
  c.beginPath();c.moveTo(pts[0][0],pts[0][1]);
  for(let j=1;j<pts.length;j++)c.lineTo(pts[j][0],pts[j][1]);
  if(close)c.closePath();
}
export function poly(c,pts,col){path(c,pts,true);c.fillStyle=col;c.fill()}
export function line(c,pts,col,w=1){
  path(c,pts);c.strokeStyle=col;c.lineWidth=w;c.lineJoin=c.lineCap='round';c.stroke();
}
export function ink(c,pts,col,w,tail=1){
  const data=pts.map(([x,y],j)=>[x,y,.85-.48*j/pts.length]);
  const vertices=getStroke(data,{size:w,smoothing:.43,streamline:.14,thinning:.58,
    simulatePressure:false,start:{taper:0},end:{taper:tail},last:true});
  if(vertices.length)poly(c,vertices,col);
}
export function spear(c,x,y,bx,by,w,col){
  const dx=bx-x,dy=by-y,s=w/(hypot(dx,dy)||1);
  const hx=x+.2*dx,hy=y+.2*dy;
  poly(c,[[x,y],[hx-dy*s,hy+dx*s],[bx,by],[hx+dy*s,hy-dx*s]],col);
}
const glows=new Map();
export function glow(c,x,y,r,col,opacity=.5,squash=1){
  let stamp=glows.get(col);
  if(!stamp){
    stamp=offscreen(160,160);const t=stamp.getContext('2d',{willReadFrequently:true});
    const g=t.createRadialGradient(80,80,0,80,80,80);
    for(const [d,alpha] of [[0,'fa'],[.19,'ce'],[.45,'72'],[.76,'1e'],[1,'00']])g.addColorStop(d,col+alpha);
    t.fillStyle=g;t.fillRect(0,0,160,160);glows.set(col,stamp);
  }
  const a=c.globalAlpha;c.globalAlpha=a*clamp(opacity);
  c.drawImage(stamp,x-r,y-r*squash,r*2,2*r*squash);c.globalAlpha=a;
}
export function gleam(c,x,y,r,a,col='#b9fff8'){
  c.save();c.translate(x,y);c.rotate(a);
  glow(c,0,0,r*.98,col,.56);
  for(let j=0;j<2;j++){
    const l=j?r*.48:r;
    const w=r*.068*(j?.68:1);
    poly(c,[[-l,0],[-w,-w*.58],[0,-w*1.55],[w,-w*.58],[l,0],[w,w*.58],[0,w*1.55],[-w,w*.58]],'#fffef0');
    c.rotate(PI/2);
  }
  c.restore();
}
// Keep the source atlases unchanged. Source rectangles and root anchors are
// specified separately because the pine and ginkgo are asymmetric.
const rects={
  peaks:{
    pine:[8,13,479,460,.50,.935],maple:[517,7,500,470,.457,.932],bamboo:[1055,3,473,471,.49,.952],
    gold:[2,520,504,471,.363,.927],peak:[525,519,443,491,.534,.88],ridge:[1025,524,509,478,.49,.863]
  },
  garden:{
    rock:[5,55,399,312,.5,.72],rocks:[411,24,419,357,.5,.727],pit:[833,27,417,368,.51,.51],
    grass:[0,430,407,355,.48,.921],plume:[410,422,429,368,.51,.94],lily:[845,420,408,378,.5,.925],
    lotus:[0,818,406,399,.5,.56],lamp:[452,799,306,433,.51,.9],fern:[800,815,454,420,.51,.88]
  },
  fauna:{deerBody:[8,203,747,397,.5,.5],deerHead:[766,0,535,649,.31,.86],
    hareBody:[7,744,705,449,.5,.52],hareHead:[743,651,566,548,.36,.82]},
  marks:{splat:[17,5,595,514,.42,.60],bloom:[621,3,633,556,.5,.55],
    wisp:[7,553,585,701,.455,.366],wreath:[615,574,639,680,.495,.516]},
  masks:{mask0:[123,18,548,684,.5,.5],mask1:[827,3,513,709,.5,.5],mask2:[1411,5,747,704,.5,.5]}
};
export async function loadArt(){
  const art={};
  const loadMaple=Promise.all(Object.entries({mapleTree,relics,spirits,readySpirits}).map(async([key,src])=>{
    const img=new Image();img.src=src;await img.decode();art[key]=img;
  }));
  await Promise.all(Object.entries({peaks,garden,masks,silk,marks,fauna}).map(async([name,uri])=>{
    const img=new Image();img.src=uri;await img.decode();
    if(name==='silk'){art.silk=img;return}
    if(name==='garden')art.garden=img;
    for(const [key,[x,y,w,h,u,v]] of Object.entries(rects[name])){
      const limit=key.startsWith('mask')||name==='fauna'?172:name==='garden'?248:name==='marks'?303:512;
      const s=Math.min(limit/Math.max(w,h),1);
      const base=offscreen(w*s,h*s);
      const bc=base.getContext('2d',{willReadFrequently:true});
      bc.imageSmoothingQuality='high';
      bc.drawImage(img,x,y,w,h,0,0,base.width,base.height);
      function tint(col){
        const t=offscreen(base.width,base.height),ctx=t.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(base,0,0);ctx.globalCompositeOperation='source-in';
        ctx.fillStyle=col;ctx.fillRect(0,0,t.width,t.height);
        return t;
      }
      art[key]={base,u,v,mono:monochrome(base),white:tint('#fffef5'),shade:tint('#174044')};
      if(key==='splat')art[key].cinnabar=tint('#be2512');
    }
  }));
  await loadMaple;
  return art;
}
export function sprite(c,s,w,h,version='base'){
  const a=version==='base'?c.inkWash:0;
  if(!a||a<.99)c.drawImage(s[version],-w*s.u,-h*s.v,w,h);
  if(a){
    const k=c.globalAlpha;
    c.globalAlpha=k*a;c.drawImage(s.mono,-w*s.u,-h*s.v,w,h);c.globalAlpha=k;
  }
}
