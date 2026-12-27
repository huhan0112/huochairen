// The ink is laid down once. Only rain follows the study clock, so a seek
// or a paused frame always shows the same landscape.
const W=1440,H=810;
let paper;
function randomStream(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function wash(c,y,h,stops){
  const g=c.createLinearGradient(0,y,0,y+h);
  for(const [at,color] of stops)g.addColorStop(at,color);
  c.fillStyle=g;c.fillRect(0,y,W,h);
}
function bloom(c,x,y,w,h,color){
  c.save();c.translate(x,y);c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
function stroke(c,x,y,u,v,ink,width=1){
  c.strokeStyle=ink;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function leaf(c,x,y,u,v,width,bend,ink){
  const dx=u-x,dy=v-y,len=Math.hypot(dx,dy)||1;
  const nx=-dy/len,ny=dx/len;
  c.beginPath();c.moveTo(x,y);
  c.quadraticCurveTo(x+dx*.34+nx*(bend+width),y+dy*.34+ny*(bend+width),u,v);
  c.quadraticCurveTo(x+dx*.55+nx*(bend-width),y+dy*.55+ny*(bend-width),x,y);
  c.fillStyle=ink;c.fill();
}

// Vary both the contour and the broken washes descending from its crest.
function mountains(c,r,peaks,base,tint){
  const crest=[],top=Math.min(...peaks.map(p=>p[1]));
  let ragged=0;
  for(let i=1;i<peaks.length;i++){
    const [x0,y0]=peaks[i-1],[x1,y1]=peaks[i];
    for(let x=x0;x<x1;x+=2){
      const t=(x-x0)/(x1-x0);
      ragged=ragged*.79+(r()-.5)*5;
      const y=y0+(y1-y0)*t*t*(3-2*t)+ragged+4*Math.sin(x*.096)+2*Math.sin(x*.211);
      crest.push([x,y]);
    }
  }
  c.save();c.beginPath();c.moveTo(0,base);
  for(const [x,y] of crest)c.lineTo(x,y);
  c.lineTo(W,base);c.closePath();c.clip();
  wash(c,top-12,base-top+12,[[0,tint+'9d'],[.52,tint+'46'],[1,tint+'00']]);
  for(const [x,y] of crest){
    const h=(base-y)*(.12+r()*.55);
    leaf(c,x,y-3,x-h*(.18+r()*.32),y+h,2+r()*15,8-r()*25,tint+(r()<.4?'14':'09'));
    if(r()<.3)stroke(c,x,y+2,x-5-r()*14,y+6+r()*25,'#fffdf31f',1+r()*4);
  }
  c.restore();
}

function spray(c,r,x,y,dx,dy,size){
  const bow=size*(.25+r()*.65);
  c.lineWidth=Math.max(.65,size*.045);c.strokeStyle='#37594dd4';
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*.45,y+dy*.5-bow,x+dx,y+dy);c.stroke();
  const dir=Math.sign(dx);
  for(let j=0;j<5;j++){
    const t=.23+j*.19;
    const a=x+dx*t*(.9+.1*t),b=y+dy*t-2*bow*t*(1-t);
    const flip=j%2===0?-1:1,twig=dir*size*(.35+r()*.51),rise=flip*size*(.22+r()*.45);
    stroke(c,a,b,a+twig,b+rise,'#36564bcc',Math.max(.48,size*.022));
    const n=j===4?3:2;
    for(let k=0;k<n;k++){
      const f=.56+k*.29,l=size*(.56+r()*.85),angle=(k-.55)*.62+flip*.39+r()*.36+.18;
      const u=a+twig*f,v=b+rise*f;
      leaf(c,u,v,u+dir*Math.cos(angle)*l,v+Math.sin(angle)*l,l*(.072+r()*.087),
        dir*l*(r()*.36-.24),['#275948c0','#3c6451e3','#628063b9','#2b564bd9'][Math.floor(r()*4)]);
    }
  }
}

function culm(c,r,x,y,lean,width,alpha,near){
  c.save();c.globalAlpha=alpha;c.translate(x,y);c.rotate(lean);
  let bottom=0;
  const paint=c.createLinearGradient(-width/2,0,width/2,0);
  paint.addColorStop(0,'#345649');paint.addColorStop(.36,'#537561');
  paint.addColorStop(.72,'#799076');paint.addColorStop(1,'#405f53');
  for(let n=0;bottom>-610;n++){
    const top=bottom-(near?67:45)*(1+r()*.41),w=width*(1-n*.029)/2;
    c.fillStyle=paint;c.beginPath();c.moveTo(-w,bottom);
    c.quadraticCurveTo(-w*.77,(bottom+top)*.5,-w*.98,top);
    c.lineTo(w,top-.8);c.quadraticCurveTo(w*.84,(bottom+top)*.5,w,bottom);c.fill();
    if(near){
      stroke(c,-w*1.06,top,w*1.12,top-.7,'#233f35',1.9);
      stroke(c,-w,top+1.7,w*.92,top+1,'#e6e4beaa',1.1);
      stroke(c,-w*.77,bottom-3,-w*.79,top+4,'#153c363b',.8);
      const side=r()>.5?1:-1;
      stroke(c,w*side,top,w*side*1.42,top-4,'#365849',1.3);
    }
    if(top>-495&&n>0&&r()<(near?.53:.25)){
      const dir=r()>.5?1:-1;
      spray(c,r,0,top,dir*(near?60+r()*64:34+r()*45),-18-r()*44,(near?19:10)+r()*9);
    }
    bottom=top-1;
  }
  c.restore();
}

function pavilion(c){
  c.save();c.translate(1226,415);c.globalAlpha=.67;
  const timber='#4b655b',shade='#405954',light='#a5afa0';
  // A narrow walkway vanishes into the grove behind the pavilion.
  for(const x of [-46,-18,21,49,86,136,185]){
    const y=x<=49?28:28+(x-49)*.04;
    stroke(c,x,y,x,y+22,timber,3.7);
    stroke(c,x,y+12,x+(x<0?12:-12),y,timber,1.7);
  }
  for(let j=0;j<3;j++)stroke(c,28,17+j*5,235,27+j*4,timber,j===2?4:1.3);
  for(let i=0;i<12;i++)stroke(c,48+i*17,14+i*.8,48+i*17,28+i*.65,timber,1.4);
  for(const x of [-49,-27,19,49]){
    stroke(c,x,-40,x,25,timber,3.8);
    stroke(c,x+1,-32,x+1,23,light,.9);
    stroke(c,x,-24,x+(x<0?10:-10),-35,shade,2.2);
    stroke(c,x-3,22,x+3,22,shade,3);
  }
  for(const y of [7,11,21,24,28])stroke(c,-56,y,58,y-.5,timber,y<20?1.4:2.6);
  for(let x=-48;x<=50;x+=8)stroke(c,x,7,x,21,timber,1.3);
  c.fillStyle=shade;c.beginPath();c.moveTo(-82,-47);
  c.quadraticCurveTo(-46,-42,-23,-72);c.lineTo(23,-72);
  c.quadraticCurveTo(47,-42,80,-49);c.quadraticCurveTo(50,-31,0,-35);
  c.quadraticCurveTo(-56,-31,-82,-47);c.fill();
  c.lineWidth=2.2;c.strokeStyle=shade;c.beginPath();c.moveTo(-30,-78);
  c.bezierCurveTo(-26,-71,24,-71,30,-78);c.stroke();
  for(let j=-10;j<=10;j++){
    const t=j/10;
    c.beginPath();c.moveTo(22*t,-71);c.quadraticCurveTo(35*t,-47,71*t,-40-t*t*6);
    c.strokeStyle='#e3e9d950';c.lineWidth=.85;c.stroke();
  }
  for(const d of [-1,1]){
    stroke(c,72*d,-45,83*d,-51,shade,1.8);
    stroke(c,41*d,-34,41*d,-14,timber,.9);
    c.beginPath();c.ellipse(41*d,-21,3.2,5.3,0,0,Math.PI*2);c.fillStyle='#ab5635';c.fill();
  }
  c.restore();
}

function bank(c,r,x,y,span){
  // A few broken stones and reeds anchor the posts in the shallows.
  for(let i=0;i<52;i++){
    const a=x+(r()-.5)*span,b=y+r()*16;
    const w=4+r()*24,h=2+r()*11;
    leaf(c,a-w,b,a+w,b+1,h*.84,-h,'#46675866');
    stroke(c,a-w*.55,b-h*.73,a+w*.38,b-h*.82,'#e8ece5ab',1.05);
    if(i%4===0)for(let j=-1;j<2;j++){
      const dx=j*9+r()*8,dy=-13-r()*21;
      leaf(c,a,b,a+dx,b+dy,1.6,dx*.42,'#345c48ab');
    }
    stroke(c,a-w,b+3,a+w*1.4,b+3.35,'#fffdeeab',1);
  }
}

function flagstones(c,r){
  wash(c,492,205,[[0,'#eaeadd00'],[.23,'#dfdfd1'],[.63,'#eae8db'],[1,'#f4efe3']]);
  const rows=[518,532,554,589,643,725];
  for(let i=0;i<rows.length-1;i++){
    const y=rows[i],h=rows[i+1]-y,span=102+i*48;
    for(let x=-span*r();x<W;x+=span){
      const u=x+(x-724)*h*.00084;
      stroke(c,x,y+1,u,y+h-1,'#63786736',.94);
      stroke(c,x+2,y+1,u+2,y+h-1,'#fffff984',1.1);
      stroke(c,x,y,x+span-3,y+(r()-.5)*1.6,'#64796d38',1.2);
      stroke(c,x,y+1.5,x+span-2,y+1.6,'#ffffef96',1.1);
      bloom(c,x+span*r(),y+h*.52,span*.93,h*.66,r()<.6?'#718d811f':'#fffef94a');
    }
  }
  for(let i=0;i<95;i++){
    const x=r()*W,y=520+r()*136,l=8+62*r();
    leaf(c,x,y,x+l,y-.3,1.2+r()*3,r()*3-1.5,i%3?'#58796919':'#fffefa90');
  }
  for(let j=0;j<28;j++){
    const x=j<20?(j%2?0:W)+(j%2?1:-1)*r()*232:r()*W,y=521+r()*116;
    const dx=(r()-.5)*54,dy=(r()-.5)*16;
    leaf(c,x,y+2,x+dx,y+dy+2,4,3,'#425f502b');
    leaf(c,x,y,x+dx,y+dy,2+r()*3,3,j%4?'#526e51a8':'#a07a39a4');
  }
}

function backdrop(c){
  const r=randomStream(5723);
  c.lineCap='round';
  wash(c,0,H,[[0,'#f4efe2'],[.24,'#e0e8e2'],[.54,'#f3f2e7'],[1,'#f4efe3']]);
  for(let j=0;j<44;j++)bloom(c,W*r(),120+320*r(),70+r()*250,20+r()*84,j%3?'#fdfcf440':'#69918b12');
  mountains(c,r,[[0,310],[220,266],[310,273],[438,214],[507,231],[576,169],[598,181],[629,157],
    [677,213],[720,226],[779,196],[825,237],[897,259],[980,246],[1079,267],[1232,194],[1440,276]],394,'#8faaa8');
  mountains(c,r,[[0,265],[180,233],[300,325],[403,302],[535,335],[605,300],[657,266],[695,278],
    [760,225],[792,232],[849,295],[934,330],[1090,292],[1210,308],[1440,230]],425,'#72948b');
  for(let j=0;j<22;j++)bloom(c,W*r(),265+r()*159,112+r()*235,20+r()*58,'#faf9eead');
  for(let j=0;j<50;j++){
    const x=r()*W,edge=Math.abs(x-W*.5)/(W*.5);
    culm(c,r,x,484+r()*15,(r()-.5)*.29,2+r()*5,.032+edge**4*.16,false);
  }
  wash(c,60,470,[[0,'#eaece6de'],[.26,'#f4f1e700'],[.67,'#eaf0e96c'],[.96,'#f8f6ea'],[1,'#ebeddf']]);
  for(let i=0;i<75;i++){
    const x=r()*W,y=460+r()*55;
    stroke(c,x,y,x+10+80*r(),y-.5,i%2?'#7a94862b':'#fffef8ba',.4+r()*1.4);
  }
  for(const x of [323,1003])bloom(c,x,383,273,240,'#fffdf2a0');
  for(const side of [0,W]){
    for(let i=0;i<16;i++){
      const x=side+(side?-1:1)*r()*245;
      culm(c,r,x,472+r()*33,(r()-.5)*.35,3+r()*7,.09+r()*.13,false);
    }
  }
  pavilion(c);
  for(let j=0;j<80;j++){
    const x=j%2?r()*275:W-r()*320,y=462+r()*38;
    bloom(c,x,y,16+r()*86,6+r()*20,'#48705c29');
  }
  const shore=randomStream(3003);
  bank(c,shore,53,477,264);bank(c,shore,1328,460,322);
  for(const [x,lean,w,a] of [[173,-.17,8,.28],[73,.21,10,.48],[5,.05,24,.7],[107,-.13,17,.68],
    [11,.35,7,.54],[1304,.18,10,.46],[1387,-.09,14,.45],[1434,-.12,19,.76]]){
    culm(c,r,x,510+r()*17,lean,w,a,true);
  }
  for(const [x,y,u,v,s,a] of [[-6,307,193,-65,36,.76],[106,250,149,-53,34,.79],[217,211,132,-40,33,.58],
    [73,165,168,-25,32,.77],[1450,314,-158,-61,33,.9],[1370,232,-142,-31,32,.72],[1254,205,-129,-32,30,.61]]){
    c.globalAlpha=a;spray(c,r,x,y,u,v,s);
  }
  c.globalAlpha=1;
  wash(c,433,98,[[0,'#f2f3e500'],[.92,'#f0f0dfc9'],[1,'#e7e9dd']]);
  flagstones(c,r);
  wash(c,0,186,[[0,'#f6f2e9'],[.54,'#f5f1e6eb'],[1,'#f1f2e600']]);
  wash(c,589,221,[[0,'#f4efe300'],[.46,'#f4efe3f9'],[1,'#f4efe3']]);
  for(let i=0;i<23500;i++){
    c.fillStyle=i%2?'#52462e10':'#fffef768';
    c.fillRect(r()*W,r()*H,.54+r()*1.88,.42+r()*.64);
  }
}

const drops=(()=>{
  const r=randomStream(755);
  return Array.from({length:102},()=>[r()*(W+100),r()*542,225+160*r(),9+r()*19]);
})();
export function drawBambooSetting(ctx,seconds,reduced=false){
  if(!paper){
    paper=document.createElement('canvas');paper.width=W;paper.height=H;
    backdrop(paper.getContext('2d'));
  }
  ctx.drawImage(paper,0,0);
  if(reduced)return;
  ctx.save();ctx.beginPath();ctx.rect(0,119,W,492);ctx.clip();
  for(let layer=0;layer<2;layer++){
    ctx.beginPath();
    for(let i=layer;i<drops.length;i+=2){
      const [x0,y0,speed,length]=drops[i];
      const y=88+((y0+seconds*speed)%542+542)%542,x=x0-y*.135;
      ctx.moveTo(x,y);ctx.lineTo(x-length*.135,y+length);
    }
    ctx.lineWidth=layer?.94:.75;ctx.strokeStyle=layer?'#fffffa99':'#60878236';ctx.stroke();
  }
  ctx.restore();
}
