import {dyes,bladeLook} from '../../attire.js';
import {frames} from '../../icon-frames.js';
import {stitch,cut,seam,wash,pendant} from '../../attire-ink.js';
import {backPiece} from '../../mechanism.js';
import {ease} from '../../math.js';
const {sin,cos,PI}=Math, ink='#231c1a', black='#1e1b1b';
const fill=(c,d,col)=>cut(c,d,col,null);
function dot(c,x,y,r,col,h=r){c.beginPath();c.ellipse(x,y,r,h,0,0,PI*2);c.fillStyle=col;c.fill()}
function layer(w,h){const a=document.createElement('canvas');a.width=w;a.height=h;return a}
function random(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
// The wash lives in cloth coordinates, so its fibres never slide across a sleeve.
function pigment(){
  const w=768,h=768,a=layer(w,h),c=a.getContext('2d'),rnd=random(41);
  const buf=c.createImageData(w,h),p=buf.data;
  const fields=[3,9,21,54].map(n=>{const m=Math.ceil(w/n)+2;return [n,m,Float32Array.from({length:m*m},()=>rnd()-.5)]});
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(x+y*w)*4;
    let d=(rnd()-.5)*41+sin(.66*x+1.96*y)*3.6+sin(2.8*x-.44*y)*3.7;
    for(const [n,m,r] of fields){const f=x/n,g=y/n,b=f|0,j=g|0,u=f-b,v=g-j,k=j*m+b;
      d+=((1-v)*(r[k]*(1-u)+r[k+1]*u)+v*(r[k+m]*(1-u)+r[k+m+1]*u))*18}
    const tone=d>0?237:25;p[i]=tone+6;p[i+1]=tone-4;p[i+2]=tone-13;p[i+3]=Math.abs(d)*1.38;
  }
  c.putImageData(buf,0,0);return a;
}
function bake(grain,x,y,w,h,draw,intensity=1){
  const a=layer(w,h),c=a.getContext('2d');c.lineCap=c.lineJoin='round';c.save();c.translate(-x,-y);draw(c);c.restore();
  c.globalCompositeOperation='source-atop';c.globalAlpha=intensity;
  c.drawImage(grain,0,0,w,h,0,0,w,h);c.globalCompositeOperation='source-over';c.globalAlpha=1;
  return (ctx)=>ctx.drawImage(a,x,y);
}
// Preserve pale areas inside masks and fabric. Only lift the paper outside
// the ink outline. The game's catalogue provides the item coordinates.
function plate(images,s,slot){
  const [x,y,r,b]=frames[s-1][slot],w=r-x,h=b-y;
  const sprite=layer(w,h),c=sprite.getContext('2d',{willReadFrequently:true});
  c.drawImage(images['kit'+Math.floor((s-1)/4)],x,y,w,h,0,0,w,h);
  const buf=c.getImageData(0,0,w,h),a=buf.data,checked=new Uint8Array(w*h),queue=[];
  function visit(j){if(j<0||j>=w*h||checked[j])return;checked[j]=1;const i=j*4;
    const paper=Math.min(a[i]/240,a[i+1]/224,a[i+2]/205);
    if(paper<.79)return;
    a[i+3]*=Math.max(0,(.967-paper)/.177);
    if(paper>.856)queue.push(j);
  }
  for(let i=0;i<w;i++){visit(i);visit(w*(h-1)+i)}for(let j=0;j<h;j++){visit(j*w);visit(j*w+w-1)}
  while(queue.length){const j=queue.pop();visit(j+1);visit(j-1);visit(j+w);visit(j-w)}
  c.putImageData(buf,0,0);return sprite;
}
function maple(c,x,y,k,a,col){
  c.save();c.translate(x,y);c.rotate(a);c.scale(k,k);
  const d='M0 9 Q-15 14 -27 10 L-18 5 -33 0 -26 -2 -42 -17 -24 -16 -25 -21 -15 -15 -22 -36 -15 -32 -14 -43 -6 -29 0 -56 7 -32 12 -41 14 -28 22 -33 16 -15 32 -23 29 -16 46 -19 32 -6 37 -5 21 3 33 7 Q16 11 5 9 L9 25 6 26Z';
  cut(c,d,col,'#723825',1.6);
  seam(c,'M7 22 Q0 3 1 -43 M2 7 Q-8 -15 -18 -29 M3 7 Q6 -7 19 -25 M2 6 L-31 -12 M1 7 L33 -13 M-4 0 L-24 6 M6 5 L23 6','#f7ba78b5',1.5);
  fill(c,'M0 7 L0 -46 6 -22 11 -20 5 -12 6 1 25 -8Z','#78261550');c.restore();
}
function robe(c,s){
  const pal=dyes[s],{base,shadow,rim}=pal;
  if(!s){seam(c,'M-23 33 Q-55 228 -71 458 M-36 140 Q-135 169 -172 345 M-36 140 Q76 181 101 327',black,31);return}
  const body='M-100 60 Q-122 90 -197 132 C-223 150 -237 166 -255 214 Q-292 306 -327 387 L-317 398 -325 413 Q-260 439 -213 462 L-187 440 -197 500 Q-22 548 127 486 L123 444 Q182 435 225 417 L225 406 236 399 Q190 323 167 230 C156 183 137 161 119 149 Q89 130 51 120 L35 81Z';
  const outline=cut(c,body,wash(c,-243,340,199,120,shadow,base,shadow,base,base),ink,4.3);
  c.save();c.clip(outline);
  fill(c,'M-264 227 Q-214 167 -105 120 L-8 133 Q-193 157 -264 227 M-25 112 Q22 140 113 147 L41 203 Q-28 139 -126 165Z','#140e0d59');
  fill(c,'M-188 172 Q-165 190 -172 292 Q-169 245 -182 218 Q-197 262 -227 279 Q-201 255 -188 172 M-142 234 Q-165 288 -138 412 L-174 359 Q-167 395 -192 456 Q-182 312 -142 234 M-83 144 Q-45 211 -115 328 Q-56 224 -83 144 M16 160 Q-5 193 -8 248 L-28 200 Q-15 240 -56 320 Q3 259 16 160 M-22 450 Q35 353 37 235 Q8 394 -64 461Z','#110f1863');
  fill(c,'M103 149 C70 180 68 243 95 282 Q79 260 74 251 Q81 312 60 392 L63 416 11 479 148 492 97 337 123 235 158 183Z','#0f11175f');
  fill(c,'M116 151 Q139 167 159 225 Q177 289 230 398 Q202 408 138 394 Q132 349 116 326 Q97 298 98 245 Q86 170 116 151Z',wash(c,94,320,202,280,shadow,base,base,'#dfb57477'));
  fill(c,'M106 169 Q74 219 113 322 Q43 261 106 169 M160 231 Q154 300 209 361 Q164 339 157 298 L164 356 Q144 302 160 231 M128 249 Q126 318 175 382 Q112 330 128 249 M-193 191 Q-179 207 -200 260 L-244 363 Q-202 237 -193 191','#12121a68');
  fill(c,'M-160 153 Q-108 137 -59 141 Q-139 158 -188 205 Q-182 169 -160 153 M-58 161 L-5 182 -48 178 -95 216Z M14 162 Q47 148 89 151 Q46 167 16 235 Q31 186 14 162 M114 159 Q155 175 159 239 Q132 184 107 178 M138 225 Q142 289 159 333 Q117 277 138 225 M78 315 Q69 387 27 410 Q63 375 78 315','#ffdeb726');
  seam(c,'M120 155 Q74 172 92 254 M85 233 Q90 298 116 348 M59 354 Q62 333 80 288 M-159 199 Q-186 221 -182 267 M-183 304 L-189 399 M-133 452 Q-71 425 -51 389 M-213 256 Q-242 311 -244 346','#271c1db5',2.8);
  seam(c,'M96 224 Q94 164 122 159 M139 178 Q152 191 163 229 M-190 143 Q-168 131 -124 119 M-114 284 Q-76 215 -89 193 M-183 296 Q-185 277 -177 251','#f5daa754',2.4);
  // Variable pressure along the ink folds and tiny dry-brush strokes.
  const rnd=random(880);for(let i=0;i<145;i++){
    const x=rnd()*447-262,y=132+rnd()*285,l=6+26*rnd(),d=x>97?.41:x<-100?-.31:-.09;
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+d*l*.6-2,y+l*.37,x+l*d,y+l);c.strokeStyle=i%3?'#17121925':'#f8eac21b';c.lineWidth=.5+rnd()*1.46;c.stroke();
  }
  if(s===2){
    seam(c,'M-38 187 Q9 222 32 291 Q37 319 62 336 M28 279 Q45 249 40 211 M30 287 Q22 269 -25 256','#db9e61af',2.5);
    maple(c,42,230,.73,.5,'#bd5033');maple(c,-13,259,.92,-.87,'#b7492e');maple(c,28,306,.54,.3,'#e1894f');
    maple(c,136,238,.38,.26,'#ce623e');
  }else{c.save();c.globalAlpha=.86;stitch(c,s,9,254,2.58,-.33);stitch(c,s,134,231,.92,.26);c.restore()}
  for(const d of ['M-330 382 Q-262 407 -204 442','M131 434 Q171 382 227 394']){
    seam(c,d,ink,20);seam(c,d,rim,14);seam(c,d,'#fce5bb8f',3);
  }
  c.restore();seam(c,body,'#372321bb',3.4);
  seam(c,'M63 123 Q116 141 132 166 Q146 182 161 223 L182 290','#e4b671be',3.5);
}
function scabbard(c,p){
  const w=bladeLook(p.weapon,p.parts[5],p.glamourBlade),heavy=w.twoHanded;
  c.save();c.translate(-146,179);c.rotate(-.54);
  const sword=()=>{
    const size=heavy?1.26:w.dual?.79:1;c.save();c.scale(size,size);
    cut(c,'M-21 -52 L-18 301 Q0 310 20 301 L22 -52Z',wash(c,-22,0,22,0,'#1b191a','#573b2b','#714c35','#281e1b'),ink,4);
    cut(c,'M-13 -184 L-16 -66 17 -66 14 -183Z',w.hilt,ink,4);
    for(let i=0;i<10;i++){
      const y=i*11.3-178;
      seam(c,`M-13 ${y} L0 ${y+8} 14 ${y-2}`,i%2?w.spine:'#edd1a3ab',4.6);
      seam(c,`M-12 ${y+1} L0 ${y+8} 14 ${y-1}`,'#251b1688',1.55);
    }
    for(const [y,k] of [[-189,1],[-70,.87],[-35,1.2],[18,1.1],[192,1.1]]){
      c.save();c.translate(0,y);c.scale(k,1);cut(c,'M-20 -6 Q-2 -2 20 -6 L21 5 Q7 11 -21 6Z',wash(c,-21,0,21,0,'#815436',w.trim,'#ffdf93','#7b4624'),ink,2.7);c.restore();
    }
    cut(c,'M-16 -54 Q-65 -37 -67 -68 L-57 -60 Q-58 -69 -48 -72 Q-27 -56 -5 -68 Q10 -77 25 -65 Q40 -58 51 -72 Q62 -72 61 -61 L69 -68 Q65 -37 17 -54 Q5 -38 -16 -54Z',wash(c,0,-69,0,-39,'#825334',w.trim,'#956039'),ink,3.3);
    dot(c,0,-60,12,ink);dot(c,0,-60,9,w.trim);dot(c,0,-60,6,w.color);
    seam(c,'M-7 -182 Q-51 -211 -45 -156 Q-42 -131 -76 -111',ink,7);seam(c,'M-7 -182 Q-51 -211 -45 -156 Q-42 -131 -76 -111',w.tassel,4);
    cut(c,'M-75 -115 Q-82 -96 -125 -69 Q-105 -70 -89 -82 L-96 -73 Q-66 -90 -70 -113Z',w.tassel,ink,2.6);dot(c,-72,-111,6,w.trim);
    seam(c,'M-13 34 L-10 157','#dfb47969',3);c.restore();
  };sword();if(w.dual){c.translate(-52,26);c.rotate(-.32);sword()}c.restore();
}
function collar(c,s){
  const silk=dyes[s].silk;
  const d='M-114 62 Q-107 45 -86 55 C-60 74 38 105 82 72 Q96 80 92 98 Q99 107 87 123 C54 145 -37 133 -83 118 L-119 107 Q-132 91 -114 62Z';
  cut(c,d,wash(c,-78,113,94,70,'#421d1dbf',silk,silk,'#491c1b'),ink,3.9);
  fill(c,'M-120 66 Q-111 48 -81 60 Q3 104 83 73 Q65 93 7 95 Q-59 90 -93 76 L-65 89 Q-103 81 -120 66 M-87 88 Q-41 124 82 104 Q52 133 -51 112Z','#ffe4aa42');
  fill(c,'M-122 72 Q-92 91 -19 108 Q-72 103 -92 106 Q-68 115 1 129 Q-106 127 -120 102Z M77 89 Q99 84 87 111 Q81 119 33 127 L66 111 10 112 Q76 102 77 89','#230f1466');
  seam(c,'M-71 67 Q15 111 79 78 M-94 96 Q-28 120 21 119','#ffcea34d',2.3);
  seam(c,'M-93 85 Q-21 108 36 104 M51 109 Q79 105 92 94','#2814158a',2.4);
  cut(c,'M-107 64 Q-120 69 -139 72 L-148 102 Q-140 122 -115 125 Q-112 113 -99 108 Q-87 95 -107 64Z',wash(c,-136,74,-100,111,silk,silk,'#40171d'),ink,3.7);
  seam(c,'M-136 112 Q-125 87 -107 75 M-137 94 L-134 85','#ffe0b459',3);
}
function ribbon(c,s,t){
  c.save();c.translate(-120,97);const silk=dyes[s].silk;
  for(let k=1;k>=0;k--){
    const point=(u,side)=>[-u*(k?496:424),u*(k?88:23)+sin(u*7.7-t*1.9+k*.94)*u*32+sin(u*8.1+k*.74)*19+side*(1-u*.66)*(k?20:24)];
    const row=(a,b,lo=0,hi=1)=>{c.beginPath();for(let i=0;i<=39;i++){const u=lo+(hi-lo)*i/39;c.lineTo(...point(u,a))}for(let i=39;i>=0;i--)c.lineTo(...point(lo+(hi-lo)*i/39,b));c.closePath()};
    row(-1,1);c.fillStyle=wash(c,0,0,-325,68,'#421912',silk,silk,'#6c2a23');c.fill();c.strokeStyle='#371e1b';c.lineWidth=3;c.stroke();
    row(-.77,-.56,.03,.92);c.fillStyle='#fcc79656';c.fill();row(.18,.92,.01,.96);c.fillStyle='#280e1957';c.fill();
  }
  c.restore();
}
function face(c){
  const g=c.createRadialGradient(-59,9,15,-13,0,145);g.addColorStop(0,'#1c1a1a');g.addColorStop(.76,'#292322');g.addColorStop(.95,'#463530');g.addColorStop(1,'#925d3c');
  cut(c,'M-126 -13 Q-123 -109 -20 -124 Q67 -135 111 -71 C144 -19 114 57 78 83 Q39 114 -11 110 C-96 105 -130 59 -126 -13Z',g,ink,4.5);
  fill(c,'M95 17 Q106 -5 119 -11 Q116 13 95 17','#fff3cf');
  seam(c,'M117 15 Q108 60 78 82','#dfa36996',3);
}
function headgear(c,s,get){
  if(!s)return;
  if(s<=4){
    const hat=get(s,0);const top=[0,106,107,93,116][s];
    c.save();c.translate(3,-43);c.rotate([0,.442,.395,.32,.317][s]);
    const scale=560/hat.width;c.scale(scale,scale);c.translate(-hat.width/2,-top);
    // Cut along the lower brim. The chin ties are behind the traveller.
    const edge=['','M0 0 H284 V84 Q266 143 164 161 Q87 169 0 163Z','M0 0 H289 V88 Q243 133 170 145 Q65 167 0 163Z','M0 0 H302 V72 Q182 140 0 144Z','M0 0 H302 V106 Q191 171 0 176Z'][s];
    c.clip(new Path2D(edge));c.drawImage(hat,0,0);c.restore();
    return;
  }
  const [x,y,w,a]=[null,null,null,null,null,[0,-207,208,.30],[7,-182,245,.27],[-26,-222,285,.15],[-113,-193,306,.17],[-94,-158,217,.13],[-104,-130,249,.13],[-126,-208,301,.02],[-114,-190,257,.09]][s];
  const item=get(s,0);c.save();
  if(s>=5&&s<=8){
    const path='M-123 -21 Q-71 -1 102 -18';seam(c,path,ink,16);seam(c,path,dyes[s].silk,10);seam(c,path,'#fcddae66',2);
    c.translate(93,2);c.transform(.64,.08,-.05,1,0,0);c.translate(-64,-4);
  }
  c.translate(x,y);c.rotate(a);c.drawImage(item,0,0,w,w*item.height/item.width);c.restore();
}
export function shoulderView(images){
  const grain=pigment(),parts=new Map(),cache=new Map();
  function get(s,slot){const key=10*s+slot;if(!parts.has(key))parts.set(key,plate(images,s,slot));return parts.get(key)}
  function stamp(key,x,y,w,h,draw,n=1){if(!cache.has(key)){if(cache.size>=28)cache.delete(cache.keys().next().value);cache.set(key,bake(grain,x,y,w,h,draw,n))}return cache.get(key)}
  const head=stamp('head',-134,-136,275,255,face,.36);
  function draw(c,p,t,x,y,k,age,mood,wide,reduced){
    const [hat,body,arm,boot,orn,blade]=p.parts;
    const beat=reduced?0:sin(PI*ease(age,.03,1.34));
    const nod=(mood==='give'||mood==='farewell'||mood==='nod'?1:mood==='point'?.44:0)*beat;
    const breath=sin(t*1.95);c.save();c.translate(x,y);c.scale(k,k);c.lineCap=c.lineJoin='round';
    if(wide){
      for(const j of [-1,1]){
        c.save();c.translate(j*94-30,795);c.scale(j,1);
        seam(c,'M-37 -366 Q32 -151 -4 -98 L0 3',black,29);
        if(boot){const shoe=get(boot,3);c.drawImage(shoe,0,0,shoe.width,shoe.height,79,-98,-134,111)}else{seam(c,'M-2 1 L43 5',black,22)}c.restore();
      }
    }
    c.translate(3*nod,breath*1.64+nod*6);if(wide)c.scale(.78,1);c.rotate(-.025+nod*.025);
    const sway=reduced?0:.019*sin(t*1.26);const accent=body||0;
    if(wide){for(const j of [-1,1]){
      c.save();c.translate(-41+j*153,313);c.rotate(-j*.23+sway);seam(c,'M0 -20 Q-4 70 2 139',black,25);dot(c,0,147,18,black,24);
      if(arm){const item=get(arm,2);c.save();c.translate(0,106);c.rotate(.45);c.drawImage(item,-53,-54,106,110);c.restore()}c.restore()
    }}
    stamp('robe'+body,-340,47,594,500,ctx=>robe(ctx,body))(c);
    if(wide&&body){cut(c,'M-195 377 Q-36 401 122 373 L135 418 Q-40 453 -197 417Z','#4b3027',ink,5);if(orn){c.save();c.translate(97,421);c.scale(1.84,1.84);pendant(c,orn,t,.02);c.restore()}}
    if(body>=9||body===7){
      const [dx,dy,scale]=({7:[-10,131,1.9],9:[-27,137,1.64],10:[-156,198,1.59],11:[-47,221,1.69],12:[-111,318,1.69]})[body];
      c.save();c.translate(dx,dy);c.scale(scale,scale);backPiece(c,body,t,false);c.restore();
    }
    if(body||wide)stamp('weapon'+p.weapon.id+'-'+blade+'-'+p.glamourBlade,-394,-97,460,568,ctx=>scabbard(ctx,p),.86)(c);
    c.save();c.translate(5*nod,6*nod);c.rotate(.043+.105*nod+sway);
    if(hat>=1&&hat<=4){
      headgear(c,hat,get);
      c.save();c.clip(new Path2D('M-145 -73 Q-32 -83 146 -31 L163 155 H-160Z'));head(c);
      fill(c,'M-129 -97 L136 -45 Q128 -9 119 -3 Q2 -43 -123 -26Z','#1d151333');c.restore();
    }else {head(c);headgear(c,hat,get)}c.restore();
    ribbon(c,accent,t);stamp('fold'+accent,-163,37,279,122,ctx=>collar(ctx,accent),.91)(c);c.restore();
  }
  function arm(c,p,t,age,offer,art,reduced){
    const u=reduced?1:ease(age,.02,.83),x=(offer?773:691)-(1-u)*146,y=(offer?468:482)+154*(1-u)+sin(t*1.79)*2;
    const style=p.parts[1],s=p.parts[2],d=dyes[style];
    c.save();c.translate(x,y);c.rotate(-.08+.17*(1-u));
    const drape='M-622 113 Q-501 82 -402 88 Q-377 77 -298 57 Q-264 73 -237 113 Q-263 193 -345 223 L-576 279Z';
    if(style){cut(c,drape,wash(c,-306,53,-248,192,d.base,d.shadow,d.base,d.shadow),ink,4);
      seam(c,'M-329 64 Q-286 68 -268 151 M-340 68 Q-300 69 -283 157',d.rim,6);stitch(c,style,-368,125,1.53,-.28)}
    seam(c,'M-343 130 Q-180 62 -60 13',black,54);
    if(s){const item=get(s,2);c.save();c.translate(-183,66);c.rotate(.59);const k=237/Math.hypot(item.width,item.height);c.drawImage(item,-item.width*k/2,-item.height*k/2,item.width*k,item.height*k);c.restore()}
    if(offer){
      cut(c,'M-88 4 Q-60 -26 -35 -18 Q-19 -37 -8 -39 Q7 -39 -8 -19 L40 -26 Q72 -35 85 -24 Q102 -22 82 -9 L37 18 Q-14 48 -74 37Z','#282222',ink,4);
      art(c,'pouch',-96,-180,200,199);
      cut(c,'M-85 7 Q-77 -19 -48 -32 Q-20 -50 3 -39 Q12 -28 -21 -16 L-31 -6 Q28 3 69 -24 Q86 -36 94 -25 Q99 -16 87 -10 Q101 -3 81 9 Q55 37 27 36 Q-15 52 -76 38Z','#272121',ink,3.8);
      seam(c,'M83 -10 Q67 6 41 9 M79 10 Q50 25 38 24 M-68 -14 Q-29 -42 -6 -37','#68504a',2.9);
    }else{
      cut(c,'M-88 -4 Q-64 -31 -40 -32 L70 -46 Q94 -48 86 -29 L20 -10 Q48 -8 36 11 Q41 29 22 31 Q12 47 -3 42 Q-35 55 -76 34Z','#292423',ink,3.6);
      seam(c,'M-54 -22 L58 -37 M28 9 L-5 13 M18 28 L-2 32 M-43 -16 L1 -4','#77594b',3);
    }
    c.restore();
  }
  return {draw,arm};
}
