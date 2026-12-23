import {glow,gleam,oval,poly} from '../../src/paint.js';
import {DEPTH,clamp,TAU,ease,mix} from '../../src/math.js';
import {qualities,slots} from './掉落.js';
const {sin,cos,PI}=Math;
// The reward has already been committed. This drawing cannot issue, reroll,
// or lose a drop. It plays above the final combat frame without advancing it.
export function treasureFlight(view,items,u,reduced,atlas){
  const g=view.game,c=view.c,r=view.ratio;
  const focus=g.feedback.focusView(g),s=view.scale*r*focus.zoom;
  const origin=g.waves.fallAt||g.p;
  const fly=ease(u,.49,1),rise=ease(u,0,.27);
  c.save();
  const w=c.canvas.width,h=c.canvas.height;
  c.setTransform(s,0,0,s,w*.5-s*g.cam.x-r*view.scale*focus.dx,h*.5-s*g.cam.y*DEPTH-r*view.scale*focus.dy);
  const targetX=g.p.x,targetY=g.p.y*DEPTH-37;
  const x0=clamp(origin.x,-214,214);
  let y0=clamp(origin.y*DEPTH,-92,193);
  if(Math.abs(targetX-x0)<147&&Math.abs(targetY-(y0-51))<93){
    y0=targetY<35?targetY+151:targetY-69;
  }
  items.forEach(({i,q},j)=>{
    const split=(j-(items.length-1)/2)*136;
    const x=mix(x0+split*rise,targetX,fly),y=mix(y0-51*rise,targetY,fly)-sin(fly*PI)*(reduced?0:68);
    const ink=qualities[q].light,alpha=ease(u,0,.095)*ease(u,1,.938);
    c.save();c.translate(x,y);c.globalAlpha=alpha;
    glow(c,0,39,47,ink,.85,.28);glow(c,0,-3,58+q*6,ink,.93,1.11);
    const beam=c.createLinearGradient(0,40,0,-72);
    beam.addColorStop(0,ink+'ef');beam.addColorStop(1,ink+'00');
    poly(c,[[-2,40],[-17,-72],[16,-72],[2,40]],beam);
    if(!reduced){
      for(let z=0;z<8+q*3;z++){
        const a=z*2.4+u*2.6,v=(u*1.8+z*.39)%1;
        const dx=cos(a)*(27-v*4),dy=36-84*v+cos(a)*5;
        oval(c,dx,dy,1.36,.9+sin(PI*v)*2.1,ink,a*.4);
      }
    }
    const cellW=atlas.naturalWidth/3,cellH=atlas.naturalHeight/2,size=63-47*fly;
    c.save();c.rotate(PI*.25);c.fillStyle='#243830da';c.strokeStyle=ink;c.lineWidth=1.45;
    c.fillRect(-size*.34,-size*.34,size*.68,size*.68);
    c.strokeRect(-size*.34,-size*.34,size*.68,size*.68);c.restore();
    c.drawImage(atlas,i%3*cellW,Math.floor(i/3)*cellH,cellW,cellH,-size/2,-size/2,size,size);
    gleam(c,size*.34,-size*.17,11+sin(u*TAU*3)*2,u*2,ink);
    if(u<.77){
      c.globalAlpha*=ease(u,.77,.46)*ease(u,0,.12);
      c.font='20px "Maple Ink",KaiTi,serif';c.textAlign='center';c.textBaseline='middle';
      c.strokeStyle='#19221dea';c.lineJoin='round';c.lineWidth=4.4;
      c.strokeText(slots[i].name,0,-46);c.fillStyle=ink;c.fillText(slots[i].name,0,-46);
    }
    c.restore();
  });
  c.restore();
}
