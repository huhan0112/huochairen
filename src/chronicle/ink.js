// Original brushwork drawn at presentation scale. The animation never writes
// to the play clock, battle effects or the encounter random stream.
const gold='#f2cc8a',jade='#9ed7c5',paper='#fff3d1',red='#c14e32';
const {PI,cos,sin,min,max}=Math;
const sat=n=>max(0,min(1,n));
function ink(c,points,col,w=1){
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();
  for(const [x,y] of points)c.lineTo(x,y);
  c.stroke();
}
function wash(c,x,y,r,fill){
  c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill();
}
export function stamp(c,x,y,r,glyph,square=false){
  c.save();c.translate(x,y);c.rotate(-.057);c.scale(r/18,r/18);
  c.fillStyle=red;c.strokeStyle='#ffe7bf';c.lineWidth=1.1;
  if(square){c.fillRect(-17,-17,34,34);c.strokeRect(-15,-15,30,30)}
  else {wash(c,0,0,17,red);c.beginPath();c.arc(0,0,14.5,0,2*PI);c.stroke()}
  c.fillStyle='#fff5d9';c.font='bold 21px "Scroll Brush",KaiTi,serif';
  c.textAlign='center';c.textBaseline='middle';c.fillText(glyph,0,1,25);
  c.fillStyle='#f5d7a7';c.fillRect(13,-12,3,1);c.fillRect(-14,9,2,1);c.restore();
}
function ridges(c,a,tint){
  for(let k=0;k<3;k++){
    const pts=[];
    for(let i=0;i<=100*a;i++){
      const x=(i-50)*10.2,y=35+k*7-(sin(i*.23+k*23)+sin(i*.48+2*k)*.47+sin(i*1.7)*.14)*13;
      pts.push([x,y]);
    }
    ink(c,pts,tint[k],1.1+k*.41);
  }
}
function leaf(c,x,y,a){
  c.save();c.translate(x,y);c.rotate(a);c.fillStyle='#d77040';
  c.beginPath();for(let i=0;i<10;i++){const u=i*.2*PI,r=i%2?4:11;c.lineTo(cos(u)*r,sin(u)*r)}
  c.fill();ink(c,[[-9,0],[5,0]],gold,1);c.restore();
}
// The first three transitions echo the objects handled in the field. The
// motifs are drawn in the margins so the rank stays legible at any width.
function relic(c,id,u,spread){
  c.save();c.translate(273,-5);c.globalAlpha*=spread;
  if(id==='ink'){
    c.rotate(sin(u*3)*.12*(1-spread));
    c.fillStyle='#173936';c.strokeStyle=gold;c.lineWidth=2;
    c.beginPath();c.moveTo(-25,21);c.bezierCurveTo(-12,12,-27,-23,0,-23);
    c.bezierCurveTo(27,-23,12,12,25,21);c.quadraticCurveTo(0,14,-25,21);c.fill();c.stroke();
    ink(c,[[-6,-22],[-5,-29],[5,-29],[6,-22]],gold,2);
    ink(c,[[-18,10],[0,7],[18,10]],gold);ink(c,[[-16,-6],[0,-9],[16,-6]],gold);
    wash(c,0,21,4,gold);
    for(let i=0;i<3;i++){
      const k=(u*.41+i/3)%1;c.save();c.globalAlpha*=1-k;
      c.beginPath();c.ellipse(0,30,18+42*k,3+6*k,0,0,PI*2);c.strokeStyle=jade;c.stroke();c.restore();
    }
  }else if(id==='breath'){
    ink(c,[[12,-34],[-7,36]],paper,3);wash(c,12,-34,3.5,gold);
    const top=[],hem=[];
    for(let i=0;i<=32;i++){
      const x=i*2,y=sin(i*.21-u*2)*i*.25;
      top.push([10+x,-27+y]);hem.unshift([2+x,6+y-i*.41]);
    }
    const edge=[...top,[53,-13+sin(u)*4],...hem];
    ink(c,edge,gold,1.4);c.fillStyle='#af422ccb';c.fill();
    ink(c,[[14,-17],[29,-12],[21,-7],[38,-10]],paper,2.3);
    ink(c,[[12,-32],[3,-28],[-9,-31+sin(u)*4],[-18,-22]],paper,2);
  }else if(id==='listen'){
    const flame=sin(u*4)*4;
    ink(c,[[-24,-16],[-18,18],[-11,24],[11,24],[18,18],[24,-16]],gold,2.5);
    ink(c,[[-26,-14],[0,-10],[26,-14]],gold,3);
    ink(c,[[-18,9],[0,14],[18,9]],jade,1.4);
    ink(c,[[-12,24],[-16,32],[16,32],[12,24]],gold,2);
    c.fillStyle='#e97839';c.beginPath();c.moveTo(-13,-13);c.quadraticCurveTo(-19,-28,-8,-34);
    c.quadraticCurveTo(-10,-25,-4,-24);c.quadraticCurveTo(3,-30,2+flame,-41);
    c.quadraticCurveTo(24,-18,11,-12);c.closePath();c.fill();
    wash(c,1,-17,6,gold);wash(c,0,1,4,paper);
  }
  c.restore();
}
export function realmPainting(c,r,t,fast=false,tall=false,world=0){
  const a=fast?1:sat(t/1.75),u=fast?0:t*1.55,spread=1-(1-a)**3;
  c.save();if(tall)c.scale(.38,.76);
  c.lineCap='round';c.lineJoin='round';
  ridges(c,spread,['#63938540','#75cab64f','#b9cec450']);
  for(const sign of [-1,1]){
    c.save();c.scale(sign,1);c.translate(120,0);
    for(let k=0;k<3;k++){
      const path=[];
      for(let j=0;j<=84*spread;j++){
        const v=j/84,x=12+364*v;
        let y=sin(v*5+u*.5+k*.45)*12+8*k;
        switch(r.id){
          case 'ink':y+=cos(v*9-u)*v*23;break;
          case 'breath':y=sin(v*10-u+k*.6)*18;break;
          case 'listen':y=sin(v*22+k*.34-u)*16*(1-v)+k*5;break;
          case 'mountain':y=-Math.abs(sin(v*7+2*k))*41+cos(v*44)*3+20;break;
          case 'seal':y=cos(v*PI*2+u+k*1.57)*17;break;
          case 'heart':y=sin(v*PI+u*.18)*19+cos(v*9)*8+4*k;break;
          case 'delusion':y=(v<.46?13:-9)+cos(v*8+u)*9+6*k;break;
          case 'truth':y=Math.round(sin(v*6)*3)*7+k*4;break;
          case 'break':case 'creator':y=(v-.5)**2*125-16+k*7;break;
        }
        path.push([x,y]);
      }
      ink(c,path,[gold,'#f1ce9147','#91d0b285'][k],k===0?1.7:.9);
      if(k||!path.length)continue;
      for(let i=0;i<5;i++){
        const n=Math.floor(((i/5+.93-u*.055)%1+1)%1*path.length),[x,y]=path[n];
        if(r.id==='breath')leaf(c,x,y,u*.5+i);
        else if(r.id==='listen'){c.strokeStyle='#a4dec783';c.beginPath();c.ellipse(x,y,13+i,7+i,0,0,PI*2);c.stroke()}
        else if(r.id==='heart'){wash(c,x,y-7,4,jade);ink(c,[[x-6,y+7],[x,y-2],[x+6,y+7]],jade,1.4)}
        else if(r.id==='delusion')ink(c,[[x-7,y+11],[x+9,y-12]],paper,1.5);
        else wash(c,x,y,r.id==='truth'?4.1:1.6+i*.44,i%2?jade:paper);
      }
    }
    if(!world&&['ink','breath','listen'].includes(r.id))relic(c,r.id,u,spread);
    if(r.id==='break'||r.id==='creator'){
      const x=147+spread*54;
      ink(c,[[x,38],[x,-37],[x+90,-37],[x+90,38]],gold,2);
      ink(c,[[x-15,-34],[x+45,-57],[x+105,-34]],gold,2.4);
    }
    c.restore();
  }
  const margin=tall?465:244;
  c.globalAlpha*=sat(.2+a*2);stamp(c,-margin,2,23,r.id==='seal'?'风':r.seal,true);
  stamp(c,margin,2,23,r.id==='seal'?'炉':r.seal,true);
  c.restore();
}
// Sky, silhouette and scroll edges move independently as the old page folds.
export function crossing(c,w,h,t,from,to,still){
  const a=still?1:sat(t/3.8),q=1-(1-a)**3;
  c.save();c.resetTransform();c.fillStyle='#0c2629';c.fillRect(0,0,w,h);
  c.translate(w/2,h/2);const scale=min(w/1080,h/640);c.scale(scale,scale);
  const sun=c.createRadialGradient(0,-100,10,0,-100,365);
  sun.addColorStop(0,'#efdcaa74');sun.addColorStop(1,'#1c4a4700');wash(c,0,-100,365,sun);
  wash(c,0,-117,65,'#ffe3a1d6');
  for(const s of [-1,1]){
    c.save();c.scale(s,1);c.translate(50+q*370,0);c.fillStyle='#e6d19e';
    c.fillRect(0,-226,11,453);c.fillStyle='#926039';c.fillRect(3,-248,5,497);
    for(let i=0;i<4;i++)ink(c,[[18+i*11,-197],[18+i*11,197]],'#cfbe8b62',2-i*.35);
    c.restore();
  }
  c.save();c.translate(0,-42);ridges(c,q,['#9ab5aa44','#95b4a897','#e6c58ba0']);c.restore();
  const x=1-q;
  ink(c,[[-130*x,195],[70*x,55],[0,-82*q]],'#cf5836',2.5);wash(c,0,-82*q,8,'#172823');
  c.textAlign='center';c.fillStyle=gold;c.font='21px KaiTi,serif';c.fillText(from,0,-244);
  c.globalAlpha=sat((a-.2)*3);c.fillStyle=paper;c.font='65px "Scroll Brush",KaiTi,serif';c.fillText(to,0,83,690);
  c.font='19px KaiTi,serif';c.fillStyle=gold;c.fillText('故人仍在旧卷。到界门，随时可以回去。',0,145);
  c.globalAlpha=1;c.font='16px KaiTi,serif';c.fillStyle=paper;c.fillText('空格或点击 · 继续',0,262);c.restore();
}
