// The grid of paving joints is fixed to the ground, not the camera.
// Both actors have the same projected size, camera and displacement.
export const W=1440,H=560,hz=120,duration=6;
const {cos,sin,PI}=Math;
const mod=(n,m)=>((n%m)+m)%m;
function line(c,points,color,width=1){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();
  for(const p of points)c.lineTo(p[0],p[1]);c.stroke();
}
function disc(c,x,y,r,col){
  c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,PI*2);c.fill();
}
function rng(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
function ridge(c,w,base,h,seed,top,foot){
  const rand=rng(seed),gradient=c.createLinearGradient(0,base-h,0,base+36);
  gradient.addColorStop(0,top);gradient.addColorStop(1,foot);
  const pts=[];
  for(let x=-4;x<w+5;x+=3){
    const t=x/w,slope=Math.pow(Math.abs(t-.5)*2,1.48);
    const y=base-h*(.12+.88*slope)*(.72+.24*sin(15*t+seed)+.18*cos(34*t+seed)
      +.062*sin(118*t+seed)+.031*sin(225*t)+.036*rand());
    pts.push([x,y]);
  }
  c.beginPath();c.moveTo(-4,base+50);
  for(const pt of pts)c.lineTo(...pt);
  c.lineTo(w+4,base+50);c.closePath();c.fillStyle=gradient;c.fill();
  c.save();c.clip();
  for(let k=0;k<430;k++){
    const [x,y]=pts[Math.floor(rand()*pts.length)],size=8+rand()*44;
    line(c,[[x,y],[x-4,y+size*.35],[x-12-rand()*9,y+size]],'#3d65550c',rand()*2);
  }
  c.restore();
}
export function landscape(c,w=W){
  const rand=rng(9201);
  const wash=c.createLinearGradient(0,0,0,H);
  wash.addColorStop(0,'#e6e9de');wash.addColorStop(.58,'#f8f4e4');wash.addColorStop(1,'#e4decb');
  c.fillStyle=wash;c.fillRect(0,0,w,H);
  const sun=w*.823;
  disc(c,sun,126,40,'#d9754c90');
  for(let i=0;i<7;i++){
    const x=sun-80+rand()*104,y=133+rand()*31;
    line(c,[[x,y],[x+27,y-1],[x+85+rand()*32,y]],'#f9f1ddae',1+rand()*3.6);
  }
  ridge(c,w,332,225,19,'#89a6a293','#cedbd022');
  ridge(c,w,373,181,11,'#68888383','#b1c0b612');
  ridge(c,w,417,119,3,'#48685f88','#b1c0a90a');
  for(let n=0;n<4;n++){
    const x=w*.68+21*n,y=149+10*sin(n*1.6),s=3+n*.7;
    line(c,[[x-s,y-1.9],[x,y+.95],[x+s,y-3.3]],'#3756579c',1.24);
  }
  for(let k=0;k<12500;k++){
    const x=rand()*w,y=rand()*H;
    c.fillStyle=k%2?'#564c3910':'#fffef566';c.fillRect(x,y,rand()*1.62,.78);
  }
}
export function ground(c,p,w,y,scale){
  // In the game an actor unit projects through HERO_SCALE and DEPTH.
  const stride=scale/.75,dx=p.x*stride,dy=p.y*stride*.74;
  c.save();c.beginPath();c.rect(0,y-28,w,H-y+28);c.clip();
  const g=c.createLinearGradient(0,y-27,0,H);
  g.addColorStop(0,'#a5afa000');g.addColorStop(.36,'#8c937f21');g.addColorStop(1,'#8a978a09');
  c.fillStyle=g;c.fillRect(0,y-27,w,H-y+27);
  const tile=59*stride,row=19*stride;
  for(let j=-2;j<=2;j++){
    const top=y+18+j*row-mod(dy,row);
    line(c,[[0,top],[w,top]],'#6c796433',1.1);
    line(c,[[0,top+1.5],[w,top+1]],'#fffcef95',1.2);
    const rand=rng(342+j+Math.floor(dy/row)),shift=mod((j+Math.floor(dy/row))*tile*.5-dx,tile);
    for(let x=shift-tile;x<w+tile;x+=tile){
      line(c,[[x,top],[x+2,top+row*.4],[x-1,top+row]],'#5c675b42',1.38);
      line(c,[[x+4,top+2],[x+5,top+row-3]],'#fff8deae',1);
      for(let k=0;k<7;k++){
        const a=x+mod(27+k*83,tile-23),b=top+7+mod(16+k*13,row-12);
        line(c,[[a,b],[a+10+k*1.7,b-1]],'#777c6950',.78+rand()*.24);
      }
    }
  }
  c.restore();
}
function label(c,number,title,newer){
  const color=newer?'#a53020':'#63736c';
  c.fillStyle=color;c.fillRect(35,34,33,35);
  c.fillStyle='#fff6de';c.textAlign='center';c.font='22px KaiTi,serif';c.fillText(number,51.5,59);
  c.fillStyle='#263e39';c.textAlign='left';c.font='30px brush,KaiTi,serif';c.fillText(title,82,62);
}
export function reel(original,revised,options){
  const pair=original&&options.compare;
  const models=pair?[original.model(options),revised.model(options)]:[revised.model(options)];
  const w=pair?W/2:W;
  let frame=0,starts=models.map(p=>p.mark());
  function advance(n){
    for(let i=0;i<n;i++){
      frame++;
      for(const p of models)p.step((frame/hz)%duration);
      if(frame===hz*duration){frame=0;starts=models.map(p=>p.mark())}
    }
  }
  function seek(n){
    if(n<frame){models.forEach((p,i)=>p.restore(starts[i]));frame=0}
    advance(n-frame);
  }
  function paint(c,art){
    const side=cos(options.angle),heavy=options.weapon===1;
    const depth=Math.abs(sin(options.angle));
    const base=heavy?2.52:options.mode==='sequence'?2.63:3.01;
    const size=Math.min(base*(pair?1:1.09),3.05-.59*depth-(options.clothes?.19:0));
    const align=(options.mode==='still'||heavy?-.074:options.mode==='sequence'?0:.052)*Math.min(720,w)*side;
    const y=(pair?455:476)-38*depth;
    models.forEach((p,i)=>{
      c.save();c.translate(i*w,0);c.beginPath();c.rect(0,0,w,H);c.clip();
      c.drawImage(art,0,0,w,H);
      ground(c,p,w,y,size);
      p.draw(c,w*.5+align,y,size,options.bones);
      label(c,pair&&i===0?'旧':'新',pair&&i===0?'原版':'修订版',!pair||i===1);
      c.restore();
    });
    if(pair){
      line(c,[[w,0],[w,H]],'#6f756069',1.6);
      line(c,[[w+2,0],[w+2,H]],'#fffbebcf',1.2);
    }
  }
  return {advance,seek,paint,get frame(){return frame},w};
}
