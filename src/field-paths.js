import {TILE} from './world-scale.js';
import {routes} from './jianghu/routes.js';
import {site as shrine} from './maple-shrine.js';
import {segmentT} from './math.js';

// Each segment is defined in world coordinates, including the half of a
// road on the other side of a tile. No neighbour has to be loaded first.
const crossing=x=>(Math.floor(x/TILE)+.5)*TILE;
const offsets={
  field:[[-135,0],[540,0]],hills:[[-160,0],[160,0],[0,185]],
  forest:[[0,258]],bowl:[[-225,0],[225,0]],bamboo:[[-172,0],[172,0],[0,160]]
};
const cache=new WeakMap();
function plan(land,zone){
  let plans=cache.get(land);
  if(!plans)cache.set(land,plans=new Map());
  const key=land.layout+'/'+zone.key;
  if(plans.has(key))return plans.get(key);
  const paths=[];
  const path=(x,y,u,v,r,kind='entry')=>paths.push({x,y,u,v,r,kind,
    left:Math.min(x,u)-r,right:Math.max(x,u)+r,top:Math.min(y,v)-r,bottom:Math.max(y,v)+r});
  for(const s of routes(land,zone)){
    // The center is an immutable four-way crossing. Reserve its southern
    // approach and every actual F stop, including the far end of the kite.
    path(s.x,s.y,s.x,s.y+TILE*.5,64);
    path(s.x,s.y,s.x,s.y,97);
    for(const [dx,dy] of offsets[s.kind]||[])path(s.x,s.y,s.x+dx,s.y+dy,64);
  }
  if(land.layout===2){
    const x=crossing(zone.x),y=crossing(zone.y),span=land.atlas.span*.40;
    switch(zone.type){
      case 'field':
        path(x-span,y,x+span,y,88,'field');break;
      case 'hills':
        path(x,y-span,x,y+span,56,'hills');
        for(let i=-Math.floor(span/288);i<=Math.floor(span/288);i++)
          path(x,y+i*288,x+(i%2?-1:1)*244,y+i*288,56,'hills');
        break;
      case 'forest':
        path(x,y-span,x,y+span,64,'forest');
        path(x,y,x,y,145,'forest');break;
      case 'bamboo':
        for(const side of [-1,1])path(x-span,y+side*span,x+span,y-side*span,56,'bamboo');
        break;
      case 'maple':{
        const tree=shrine(land,zone);
        if(tree)path(tree.x,tree.y,tree.x,tree.y+span,80,'maple');
        break;
      }
      case 'bowl':
        path(zone.x,zone.y,zone.x,zone.y,160,'bowl');
        path(zone.x-1350,zone.y-315,zone.x+1350,zone.y+315,80,'bowl');
        break;
    }
  }
  if(plans.size>=42)plans.delete(plans.keys().next().value);
  plans.set(key,paths);return paths;
}

export function reserveGround(land,ox,oy){
  const {atlas}=land,span=atlas.span,paths=[];
  const i=Math.round(ox/span),j=Math.round(oy/span);
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
    const zone=atlas.cell(a,b);
    if(Math.hypot(zone.x-ox,zone.y-oy)>span*.62+1180)continue;
    for(const q of plan(land,zone)){
      if(q.right<ox-455||q.left>ox+455||q.bottom<oy-455||q.top>oy+455)continue;
      paths.push(q);
    }
  }
  if(!paths.length)return null;
  return e=>{
    let edge=false;
    for(const s of paths){
      const t=segmentT(e.x,e.y,s.x,s.y,s.u,s.v);
      const gap=Math.hypot(e.x-s.x-t*(s.u-s.x),e.y-s.y-t*(s.v-s.y))-e.r-s.r;
      if(gap<0)return -1;
      if(gap<104&&e.mat==='rock'&&s.kind!=='maple'&&s.kind!=='entry')edge=true;
    }
    return edge?1:0;
  };
}
