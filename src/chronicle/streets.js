// Native-alpha house plates. Each rect excludes the transparent gutters of
// the atlas. Streets, streamers, lamps, shadows and footprints are separate.
import {DEPTH,TAU,clamp,ease} from '../math.js';
import {line,oval,glow,poly} from '../paint.js';
import {drawSprite,drawChest} from '../jianghu/atlas.js';
import {stamp} from './ink.js';
import {errandAt,hours} from '../jianghu/settlements.js';
const plates=[[39,0,551,396],[650,48,584,347],[35,417,560,402],[649,398,587,418],[40,832,556,417],[645,827,596,422]];
let sheet;
export async function prepareTownArt(url){sheet=new Image();sheet.src=url;await sheet.decode()}
const {sin,cos,abs,min}=Math;
const font='"Scroll Brush",KaiTi,STKaiti,serif';
const themes=['#ab3325','#218579','#49549a','#b67b30'];
const lantern=(c,x,y,t,lit=true)=>{
  c.save();c.translate(x,y);c.rotate(sin(t*1.8+x)*.073);
  if(lit)glow(c,0,22,44,'#ffae42',.46);
  line(c,[[0,0],[0,46]],'#62412b',2.5);
  oval(c,0,21,11,13,lit?'#c93b1e':'#99422d');oval(c,-2,20,5,10,lit?'#ffc966':'#d88148');
  for(const h of [8,34])line(c,[[-5,h],[5,h]],'#593622',3);
  line(c,[[0,36],[1,48]],'#b52914',3);c.restore();
};
function kite(c,x,y,t){
  c.save();c.translate(x,y);
  const dx=14*sin(t*.92),dy=-144+10*cos(t*1.3);
  c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(35+dx,-60,dx,dy);c.lineWidth=1.9;c.strokeStyle='#972d1d';c.stroke();
  c.translate(dx,dy);c.rotate(.24+sin(t)*.11);
  poly(c,[[0,-27],[27,-4],[0,34],[-27,-4]],'#932d1f');
  poly(c,[[0,-23],[-22,-4],[0,25]],'#ffe3a6');poly(c,[[2,-23],[22,-4],[2,23]],'#de6235');
  line(c,[[-21,-4],[22,-4]],'#5f3523',2);line(c,[[0,30],[8,37],[4,45],[19,52]],'#a6341f',2.4);c.restore();
}
function sign(c,x,y,name,color){
  c.save();c.translate(x,y);c.rotate(-.034);
  line(c,[[1,4],[0,-88]],'#634629',7);line(c,[[2,2],[1,-88]],'#ca985d',2.2);
  const w=11+name.length*11;
  const p=[[-w,-77],[w-4,-78],[w+4,-67],[w,-46],[-w+6,-45],[-w-4,-57]];
  poly(c,p,'#253e38');line(c,p.concat([p[0]]),'#ffe3a4',1.5);
  c.fillStyle='#fff1c4';c.font='22px '+font;c.textAlign='center';c.fillText(name,0,-54);
  c.fillStyle=color;c.fillRect(w-7,-48,6,15);c.restore();
}
function bell(c,x,y,t){
  c.save();c.translate(x,y);c.rotate(.09*sin(t*2.1));
  line(c,[[0,-31],[0,13]],'#8c321e',3);
  poly(c,[[-14,8],[-9,1],[-7,-13],[0,-17],[8,-13],[10,1],[15,8]],'#61482a');
  poly(c,[[-11,5],[-7,0],[-5,-12],[-2,-14],[3,-12],[6,3]],'#d9a958');
  line(c,[[-12,5],[12,5]],'#f8d48b',2);oval(c,0,11,3,4,'#7e381e');c.restore();
}
function bankArt(c,g,s,x,y,t){
  const stage=g.passage.stage,log=g.saga.log;
  c.save();c.translate(x,y);
  const water=c.createRadialGradient(0,0,10,0,0,178);
  water.addColorStop(0,'#307f80da');water.addColorStop(.68,'#6cafa6b5');water.addColorStop(1,'#84b9ad00');
  c.save();c.scale(1.21,.52);oval(c,0,0,179,179,water);c.restore();
  if(s.id==='bank.bridge'){
    for(let i=-5;i<=5;i++){
      if(!stage&&Math.abs(i)<2)continue;
      const u=i*24,yy=i*i*.57-13;
      const plank=[[u-12,yy-17],[u+11,yy-17],[u+12,yy+25],[u-12,yy+26]];
      poly(c,plank,i%2?'#ad8052':'#c09967');
      line(c,plank.concat([plank[0]]),'#61492f',1.85);
      line(c,[[u-5,yy-13],[u-4,yy+21]],'#dfbd87',1.8);
      if(stage&&Math.abs(i)<2)oval(c,u,yy+4,7,4,'#69512b');
      if(i%2)for(const sign of [-1,1]){
        const sy=yy+sign*23;line(c,[[u,sy+5],[u,sy-34]],'#694226',6);oval(c,u,sy-34,4,2,'#ecd9ac');
      }
    }
    for(const side of [-1,1])for(const f of [-1,1]){
      const stop=stage?0:72;
      line(c,[[f*120,side*23-29],[f*79,side*23-39],[f*stop,side*23-(stage?47:39)]],'#835333',4);
    }
    if(stage)lantern(c,-120,-79,t);
  }else if(s.id==='bank.eye'){
    for(const f of [-1,1]){
      const u=f*58;
      for(let i=0;i<4;i++){
        const a=i*1.43+t*(stage>=2?.28:1.22)*f;
        c.beginPath();c.ellipse(u,2,21+7*i,6+4*i,0,a,a+4.8);
        c.strokeStyle=i%2?'#dbf4daae':'#285f5f99';c.lineWidth=2+(i%2);c.stroke();
      }
      if(stage>=2){glow(c,u,0,43,'#fcf8bb',.66);oval(c,u,0,10,8,'#1e8883');oval(c,u-3,-3,5,3,'#c7fff1')}
    }
  }else{
    for(let i=-2;i<4;i++){
      const u=-117+21*i;
      poly(c,[[u,-21],[u+20,-22],[u+21,19],[u,19]],i%2?'#9b744e':'#bc9660');
      line(c,[[u,-21],[u,18]],'#53422d',2);
    }
    const sway=stage>=3?sin(t*1.17)*2:0;
    c.translate(26,sway);oval(c,0,10,95,20,'#122e3548');
    poly(c,[[-100,-17],[-64,-4],[53,-6],[98,-23],[72,7],[42,17],[-60,19],[-82,9]],'#604027');
    poly(c,[[-84,-10],[-19,-17],[62,-15],[86,-19],[46,-3],[-59,-1]],'#9c784c');
    line(c,[[-94,-14],[-62,2],[52,-1],[91,-18]],'#edc991',3);
    line(c,[[-42,1],[-29,-30],[0,-40],[35,-32],[47,-4]],'#695432',7);
    poly(c,[[-45,-3],[-29,-30],[0,-40],[35,-32],[46,-4]],'#b78c51');
    for(let i=0;i<5;i++)line(c,[[-40+i*22,-5],[-26+i*14,-28]],'#714c2f',2);
    line(c,[[60,0],[61,-77],[82,-74]],'#584427',4);
    if(log.has('bellHome')||log.get('side9')===0)bell(c,78,-44,t);
    if(stage>=3||log.get('side6')===1)lantern(c,-63,-67,t);
    else line(c,[[-63,3],[-99,6],[-137,-10]],'#6a482b',2.3);
  }
  c.restore();
}
function townLife(c,g,town,x,y,t){
  const j=g.jianghu,l=g.saga.log;
  if(town.id==='pine'){
    const lit=l.has('wayfarer')||Array.from(j.notes.values()).some(v=>v.code==='fire');
    const u=x-94,v=y+81;
    if(lit){glow(c,u,v-21,93,'#ffad34',.52+.08*sin(5*t));lantern(c,x+336,y-55,t)}
    drawSprite(c,lit?'fire_lit':'fire_laid',u,v,{width:87});
    drawSprite(c,'camp_wood',u-58,v+4,{width:51});
    const tea=x+(l.get('side4')===1?-257:-385);
    drawSprite(c,'camp_tent',tea,y+122,{width:144});
    drawSprite(c,'camp_pot',tea+68,y+125,{width:65});
    if(l.has('pineWalk')){
      line(c,[[tea+28,y+130],[tea+39,y+63],[tea+56,y+66]],'#56391d',5);
      line(c,[[tea+29,y+124],[tea+39,y+65]],'#cc965c',1.75);
      lantern(c,tea-65,y+46,t);
    }
  }
  if(town.id==='bell'){
    const n=g.passage.stage;
    if(n>=2)for(const f of [-1,1]){glow(c,x+f*74,y+61,46,'#63e2bf',.55);oval(c,x+f*74,y+61,12,6,'#429a87')}
    if(n>=3||l.has('bellHome')){
      line(c,[[x+182,y+91],[x+178,y-36],[x+234,y-36]],'#5c4024',6);
      bell(c,x+219,y-5,t);lantern(c,x+178,y-38,t);
    }
  }
  if(town.id==='forge'){
    const hot=l.has('join'),u=x-113,v=y+67;
    oval(c,u,v,55,14,'#4e443d5c');poly(c,[[u-29,v],[u-14,v-31],[u+14,v-31],[u+29,v]],'#664637');
    poly(c,[[u-55,v-43],[u+47,v-43],[u+31,v-27],[u-17,v-24]],'#374e4b');
    line(c,[[u-53,v-43],[u+45,v-43]],hot?'#ffd682':'#9faea1',5);
    if(hot){
      for(let i=0;i<5;i++)lantern(c,x-250+i*129,y-114,t);
      glow(c,u,v-46,93,'#ff8336',.46+.12*sin(3.2*t));
      for(let i=0;i<11;i++){
        const a=(i*.73+t*.51)%1;oval(c,u+sin(i*4+a)*28,v-44-a*68,1.9,2.7,'#ffd269');
      }
      drawSprite(c,'fire_lit',x+91,y+64,{width:81});
    }
    if(l.has('forgeSign')){sign(c,x+317,y+53,'小火工坊','#af3924');lantern(c,x+378,y+7,t)}
  }
}
function street(c,t){
  const size=t.size,span=t.r*(size===2?.93:.86);
  c.save();c.translate(t.x,t.y*DEPTH);c.scale(1,DEPTH);
  const wash=c.createRadialGradient(0,0,span*.18,0,0,span*1.2);
  wash.addColorStop(0,'#e2c59ac4');wash.addColorStop(.56,'#dec295a3');wash.addColorStop(1,'#cfb38400');
  oval(c,0,0,span*1.21,span*.96,wash);
  for(const vertical of [false,true]){
    if(vertical)c.rotate(Math.PI/2);
    const d=span*(vertical?.71:1.06);
    const ramp=c.createLinearGradient(-d,0,d,0);
    ramp.addColorStop(0,'#d6b88d00');ramp.addColorStop(.18,'#ead6adeb');ramp.addColorStop(.82,'#decca3ec');ramp.addColorStop(1,'#d6b88d00');
    c.fillStyle=ramp;c.fillRect(-d,-72,d*2,144);
    for(const sign of [-1,1])line(c,[[-d*.92,sign*69],[-d*.17,sign*72],[d*.84,sign*67]],'#785c372d',3);
    if(size)for(let i=-Math.floor(d/59);i<d/59-1;i++){
      const x=i*59;for(let j=0;j<3;j++){
        const y=41*j-61,dx=x+(j&1)*22;
        c.fillStyle=sin(i*21+j*3)>0?'#6b67421a':'#fff8ce30';c.fillRect(dx,y,56,39);
        line(c,[[dx+1,y],[dx+54,y],[dx+56,y+38]],'#684f3724',1.25);
      }
    }
  }
  c.restore();
}
function platform(c,x,y,t,w){
  c.save();c.translate(x,y);
  for(let k=3;k>=0;k--){
    const r=102+k*6;
    const points=Array.from({length:8},(_,i)=>[cos(i*Math.PI/4+.39)*r,sin(i*Math.PI/4+.39)*r*DEPTH+k*6]);
    poly(c,points,k%2?'#655b47':'#baae89');line(c,points.concat([points[0]]),'#fff3cb',1.7);
  }
  for(let k=0;k<2;k++){
    c.strokeStyle=k?'#fff2c4':'#4a4432';c.lineWidth=k?1.3:3;c.beginPath();c.ellipse(0,0,64+k*6,(64+k*6)*DEPTH,0,0,TAU);c.stroke();
  }
  for(let i=0;i<7;i++){const a=i*TAU/7+t*.3;glow(c,cos(a)*69,sin(a)*42,10,'#fff7bd',.85)}
  stamp(c,0,0,30,'河象星天'[w],true);c.restore();
}
export function queueTowns(c,g,queue){
  const m=g.jianghu.towns;if(!m)return;
  const cam=g.cam,t=g.fx.reduced?0:g.time,log=g.saga.log,w=m.world;
  const inView=(p,extra)=>abs(p.x-cam.x)<=cam.halfW+extra&&abs(p.y-cam.y)<=cam.halfH+extra;
  for(const town of m.local){
    if(!inView(town,town.r+251))continue;
    street(c,town);
    const x=town.x,y=town.y*DEPTH;
    if(!w)townLife(c,g,town,x,y,t);
    if(town.id==='city')platform(c,x,y-107*DEPTH,t,w);
    const sx=x+(town.id==='post'?-190:town.size===2?-104:-town.r*.88),sy=y+(town.id==='post'?-65:town.size===2?271:28);
    queue.push({streetSign:{x:sx,y:sy,name:town.name,color:themes[w]},y:sy/DEPTH});
    if(town.id==='post'||town.id==='reed'){
      const d=m.site(town.id==='post'?'post.spool':'reed.seeker');
      if(town.id==='post'){
        const open=log.has('spool')||g.saga.skip>=2;
        const ready=g.saga.battle?.id==='spool'&&g.saga.battle.count===2;
        if(!w&&(open||ready)){
          if(ready)glow(c,d.x,d.y*DEPTH-22,86,'#ffdc76',.64+.12*sin(t*4));
          const bloom=g.jianghu.bloom;
          drawChest(c,2,d.x,d.y*DEPTH,88,open,bloom?.id===d.id?Math.max(0,1-(bloom.elapsed||0)):0);
        }else drawSprite(c,'cargo_bags',d.x,d.y*DEPTH,{width:68});
      }
      if(!w&&(!log.has('spool')||town.id==='reed'||log.get('side0')===1))kite(c,d.x+30,d.y*DEPTH-18,t);
    }
    if(town.id==='bell'&&(w||g.passage.stage>0)){
      for(let i=-4;i<5;i++){
        const u=x+town.r*.76+i*28;
        poly(c,[[u,y+117],[u+31,y+117],[u+29,y+168],[u,y+169]],i%2?'#9e7752':'#b28762');
        line(c,[[u,y+118],[u,y+166]],'#483629',1.7);
      }
      if(g.passage.done)lantern(c,x+town.r*.76,y+76,t);
    }
    if(town.id==='lamp'||!w&&town.id==='city'&&log.has('side16')){
      const f=log.get('side10')?1:-1;
      for(const i of [1,2,3]){const xx=x+f*i*92;line(c,[[xx,y+116],[xx,y+27]],'#5f4932',5);lantern(c,xx,y+26,t,!!w||log.has('side10'))}
    }
    if(!w&&town.id==='city'&&log.get('side12')===0){const u=x-745;line(c,[[u,y+128],[u,y+39]],'#593822',4);oval(c,u,y+41,43,25,'#af412c');oval(c,u,y+42,3,2,'#fbe1a6')}
    if(!w&&town.id==='forge'&&log.get('side8')===1)drawSprite(c,'camp_tent',x+297,y+152,{width:103});
    if(!w&&town.id==='maple'&&log.has('mapleSeal'))for(let i=0;i<12;i++)drawSprite(c,'item-4',x+sin(i*2.4)*218,y+cos(i*2.6)*66,{width:19,alpha:.78});
  }
  for(const b of m.near)if(inView(b,660)){
    oval(c,b.x+4,b.y*DEPTH-5,b.w*.47,b.w*.063,'#28332b3d');queue.push({house:b,y:b.y});
  }
  for(const p of m.visible)if(!p.actor&&inView(p,140)){
    const x=p.x,y=p.y*DEPTH;
    if(p.role==='shore')bankArt(c,g,p,x,y,t);
    if(p.role==='trace'){
      if(p.id==='wind.flag'){
        line(c,[[x,y],[x-9,y-158]],'#594326',5);
        poly(c,[[x-9,y-150],[x+84,y-152+sin(t)*4],[x+65,y-129],[x+81,y-106],[x-6,y-103]],log.get('windSeal')?'#496e64':'#ab4936');
        c.fillStyle='#ffecbc';c.font='32px '+font;c.fillText('風',x+14,y-116);
      }else if(p.id.startsWith('verse'))stamp(c,x,y-20,25,'一二三四五六七八九'[+p.id.slice(5)],true);
      else if(p.id==='forgeCart'){drawSprite(c,'cart_broken',x,y,{width:158});drawSprite(c,'cart_wheel',x+46,y+8,{width:49})}
      else if(p.id==='tidalLamp'){line(c,[[x,y],[x-4,y-96],[x+31,y-99]],'#5d4226',5);lantern(c,x+21,y-99,t)}
      else if(p.id==='tidalStair'||p.id==='forgeDrain'){
        oval(c,x,y-8,79,32,'#498b8085');
        for(let i=-2;i<=2;i++)oval(c,x+28*i,y-10-6*i,25,13,i%2?'#948363':'#c0ad82');
        line(c,[[x-46,y-2],[x-3,y-11],[x+38,y-17]],'#eeedc3',2);
      }else if(p.id==='windStone'||p.id==='windPapers'){
        poly(c,[[x-26,y],[x-23,y-81],[x-6,y-94],[x+24,y-84],[x+32,y-2]],'#566158');
        line(c,[[x-22,y-4],[x-18,y-76],[x-6,y-88],[x+22,y-78]],'#dac792',3);
        stamp(c,x,y-52,15,'行',true);drawSprite(c,'item-10',x+19,y+5,{width:42});
      }else if(p.id==='windQuiver'){
        drawSprite(c,'cargo_grain',x,y,{width:101});
        for(let i=-2;i<3;i++)line(c,[[x+8*i,y-14],[x+15*i,y-73],[x+15*i-4,y-64]],'#5f4626',3);
      }
      else{glow(c,x,y-18,78,'#1d343e',.87);drawSprite(c,p.id.startsWith('rift')?'item-11':'item-4',x,y-6,{width:80})}
    }
  }
}
export function paintStreet(c,g,obj){
  if(obj.streetSign){const s=obj.streetSign;sign(c,s.x,s.y,s.name,s.color);return}
  const b=obj.house,[sx,sy,sw,sh]=plates[b.k],h=b.w*sh/sw;
  const px=g.p.x-b.x,py=(g.p.y-b.y)*DEPTH,y=b.y*DEPTH,t=g.fx.reduced?0:g.time;
  const fade=ease(abs(px),b.w*.58,b.w*.3)*ease(py,-h-36,-h*.71)*ease(py,28,-8);
  c.save();c.globalAlpha*=1-.72*fade;
  if(sheet?.complete)c.drawImage(sheet,sx,sy,sw,sh,b.x-b.w/2,y-h,b.w,h);
  const night=hours(g.jianghu.clock)==='灯夜';
  if(night||b.k===4||b.k===2&&g.saga.log.has('join')){
    const d=b.w*(b.k===4?.2:.37);
    for(const sign of [-1,1])lantern(c,b.x+sign*d,y-h*(b.k===4?.51:.47),t);
  }
  if(b.k===2&&(g.saga.log.has('join')||g.saga.visit))glow(c,b.x+.16*b.w,y-h*.29,67,'#ff8b2c',.37+sin(t*3)*.09);
  c.restore();
}
export function marker(c,g,s,x,y){
  const m=g.jianghu.towns,side=errandAt(g,s),main=m.main?.place===s.id||m.active?.place===s.id;
  const pending=side&&!g.saga.log.has(side.id);
  if(!main&&!pending&&g.jianghu.focus?.id!==s.id)return;
  const v=y-(s.actor?108:78)+(g.fx.reduced?0:sin(g.time*2.8)*3);
  if(main){glow(c,x,v,39,'#f0b342',.45);stamp(c,x,v,17,'叙',true)}
  else if(pending&&side.requires){glow(c,x,v,39,'#fde4a0',.55);stamp(c,x,v,16,'访',false)}
  else if(pending){c.save();c.translate(x,v+4);c.rotate(.785);c.fillStyle='#225548';c.fillRect(-9,-9,18,18);c.strokeStyle='#ffefba';c.lineWidth=1.7;c.strokeRect(-9,-9,18,18);c.restore()}
}
export function worldMood(c,g,w,h){
  const m=g.jianghu?.towns;if(!m)return;
  const night=hours(g.jianghu.clock)==='灯夜',realm=m.world,t=g.fx.reduced?0:g.time;
  if(!realm&&!night)return;
  c.save();c.resetTransform();
  if(night){c.fillStyle='#12294529';c.fillRect(0,0,w,h)}
  if(realm){
    c.fillStyle=['','#eba75c0e','#27326426','#f4c25716'][realm];c.fillRect(0,0,w,h);
    for(let i=0;i<31;i++){
      const x=((i*.431+t*.006)%1)*w,y=((i*.763+(realm===2?-1:1)*t*.013%1+1)%1)*h;
      const r=1.8+1.3*sin(i*234+t*1.1);
      if(realm===2){line(c,[[x,y-r*3],[x,y+r*3]],'#e1edffd1',1);line(c,[[x-2*r,y],[x+2*r,y]],'#edf8ffcc',1.2)}
      else oval(c,x,y,r*1.6,r*.8,realm===1?'#f7db9db3':'#fff9e1c9');
    }
  }
  c.restore();
}
