import {TILE} from './world-scale.js';
import {greatTree} from './seal/grove.js';
import {DEPTH,abs,hypot,ease,max} from './math.js';

// Every solid in a generated chunk is inset by at least 28 + its radius.
// Place the seal on a four-way crossing and the trunk on the north path.
// This stays walkable even if felled trees regrow or a legacy tile is loaded.
const ROOT=94;
export function site(land,zone){
  const cx=Math.floor(zone.x/TILE),cy=Math.floor(zone.y/TILE);
  let best,score=Infinity;
  for(let i=cx-1;i<=cx+1;i++)for(let j=cy-1;j<=cy+1;j++){
    const x=(i+.5)*TILE,y=(j+.5)*TILE;
    if(land.atlas.sample(x,y).zone.key!==zone.key)continue;
    const bank=max(land.river(x,y),land.river(x,y-ROOT),land.river(x,y+64));
    const rank=(zone.x-x)**2+(zone.y-y)**2+max(0,bank+183)*13000;
    if(rank<score){score=rank;best={id:zone.key,x,y}}
  }
  return best;
}

// Only the local set of shrine coordinates is retained. Looking for a distant
// shrine must never stream chunks, disturb sleeping props, or consume game RNG.
const areas=new WeakMap(),canopies=new WeakMap();
export function nearbyShrines(land,x,y){
  const u=Math.round(x/TILE),v=Math.round(y/TILE);
  let area=areas.get(land);
  if(!area||u!==area.u||v!==area.v){
    const key=land.atlas.sample(u*TILE,v*TILE).zone.key;
    if(area?.key===key){area.u=u;area.v=v}
    else{
      const [a,b]=key.split(',').map(Number),list=[];
      for(let r=0;r<=6;r++){
        for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
          if(max(abs(i),abs(j))!==r)continue;
          const cell=land.atlas.cell(a+i,b+j);
          if(cell.type!=='maple')continue;
          const s=site(land,cell);
          if(s)list.push(s);
        }
        if(r>=2&&list.length)break;
      }
      if(!list.length){
        const cell=land.atlas.wide?[...land.atlas.opening].find(([,type])=>type==='maple')[0].split(',').map(Number):[0,-1];
        list.push(site(land,land.atlas.cell(...cell)));
      }
      area={key,u,v,list};areas.set(land,area);
    }
  }
  const d=s=>(x-s.x)**2+(y-s.y)**2;
  return area.list.sort((a,b)=>d(a)-d(b)||(a.id<b.id?-1:a.id>b.id?1:0));
}

// The trunk is slightly north of the interaction anchor. Preserve the
// original coordinates (including old scrolls and their individual timers).
export function drawShrine(c,g,art,shrine,remaining=0){
  const {x,y}=shrine,{cam,p,fx}=g;
  if(abs(x-cam.x)>cam.halfW+539||y<cam.y-cam.halfH-150||y>cam.y+cam.halfH+670)return;
  const t=fx.reduced?0:g.time;
  const rootY=(y-54)*DEPTH,near=ease(hypot(p.x-x,p.y-y),486,125);
  const glow=remaining?0:.22+near*.78,options={leafCount:fx.reduced?0:23};
  const windows=[];
  // Only clear the silhouette directly in front of a live body. A fox at
  // one tip of the canopy must not make the distant seal or trunk disappear.
  const behind=(e,hero=false)=>{
    if(e.dead||e.y>y)return;
    const dx=e.x-x,dy=e.y*DEPTH-rootY;
    if(dx< -530||dx>408||dy< -347)return;
    const k=ease(dy,-340,-271)*ease(dy,47,1);
    if(k>0)windows.push([dx,dy-(hero?40:e.r+7),hero?114:e.elite?101:69,k*(hero?.91:.77)]);
  };
  behind(p,true);
  for(const foe of g.foes)behind(foe);
  if(!windows.length){greatTree(c,art,x,rootY,815,t,glow,options);return}
  let layer=canopies.get(c);
  if(!layer){
    const sheet=document.createElement('canvas');
    sheet.width=1060;sheet.height=595;
    layer=sheet.getContext('2d');canopies.set(c,layer);
  }
  layer.clearRect(0,0,1060,595);
  layer.save();layer.translate(567,441);
  greatTree(layer,art,0,0,815,t,glow,options);
  layer.globalCompositeOperation='destination-out';
  for(const [cx,cy,r,opacity] of windows){
    const mask=layer.createRadialGradient(cx,cy,r*.29,cx,cy,r);
    mask.addColorStop(0,'#000');mask.addColorStop(.38,'#000c');mask.addColorStop(1,'#0000');
    layer.fillStyle=mask;layer.globalAlpha=opacity;layer.fillRect(cx-r,cy-r,r*2,r*2);
  }
  layer.restore();
  c.drawImage(layer.canvas,x-567,rootY-441);
}
