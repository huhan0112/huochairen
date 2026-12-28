import {drawPortrait} from '../hero-portrait.js';
import {clamp,ease} from '../../math.js';
import {mapleLeaf} from '../../seal/grove.js';
const {sin,cos,PI}=Math;
const ink='#163936',rust='#963d28',gold='#ab8346';
const serif='"KaiTi","STKaiti","楷体","SimSun",serif';
const display='"ScrollBrush","Scroll Brush","KaiTi","楷体",serif';
const face=(size,brush=false)=>`${size}px ${brush?display:serif}`;
function label(c,s,x,y,size,col,align='left',brush=false,spacing=0){
  c.fillStyle=col;c.font=face(size,brush);c.textAlign=align;c.textBaseline='middle';
  if(!spacing){c.fillText(s,x,y);return}
  const widths=Array.from(s,ch=>c.measureText(ch).width+spacing);
  const width=widths.reduce((a,b)=>a+b,0)-spacing;
  x-=align==='center'?width/2:align==='right'?width:0;
  c.textAlign='left';
  Array.from(s).forEach((ch,i)=>{c.fillText(ch,x,y);x+=widths[i]});
}
function stroke(c,col,w,...ps){
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(...ps[0]);
  for(const p of ps.slice(1))if(p.length===6)c.bezierCurveTo(...p);
  else if(p.length===4)c.quadraticCurveTo(...p);else c.lineTo(...p);
  c.stroke();
}
function oval(c,x,y,w,h,col,r=0){
  c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,r,0,2*PI);c.fill();
}
function mist(c,x,y,w,h,col,clear){
  c.save();c.translate(x,y);c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,clear);
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
function shadow(c,x,y,w,h,a=.35){
  mist(c,x,y,w,h,`rgba(49,34,20,${a})`,'rgba(62,42,22,0)');
}
function leaf(c,x,y,r,spin,tone){
  c.save();c.translate(x,y);c.rotate(spin);c.scale(r,r);
  c.fillStyle=tone;c.beginPath();c.moveTo(-1,0);c.bezierCurveTo(-.3,-.6,.62,-.43,1.1,0);
  c.quadraticCurveTo(.02,.67,-1,0);c.fill();
  stroke(c,'#6c301f89',.074,[-1.34,.2],[-.5,-.1,.77,-.02]);c.restore();
}
function reeds(c,t,x,y,scale,side,seed){
  c.save();c.translate(x,y);c.scale(side*scale,scale);c.lineCap='round';
  for(let i=0;i<17;i++){
    const phi=seed+i*73,dx=128*sin(phi*5.4),h=64+126*(.5+.5*cos(phi*.39)),b=dx+23+66*sin(phi*4)+7*sin(t*.93+phi);
    const color=['#666740','#999458','#797044','#586647','#abaa69'][i%5];
    stroke(c,color,2,[dx,14],[dx,-h*.44,b,-h]);
    for(let j=0;j<2;j++){
      const sign=j===0?-1:1,px=dx+sign*(42+51*cos(phi)),py=-h*(j?.68:.43);
      c.beginPath();c.moveTo(dx,5);c.quadraticCurveTo(dx+sign*8,py,px,py-6);
      c.quadraticCurveTo(dx+sign*18,py+14,dx,5);c.fillStyle=color;c.fill();
    }
    if(i%3)continue;
    const sway=.45*sin(t*.7+phi)+.44;
    c.save();c.translate(b,-h);c.rotate(sway);
    for(let j=0;j<18;j++){
      const f=j/17,sg=j%2?1:-1;
      const xt=sg*(2+sin(f*PI)*6);
      stroke(c,j%4?'#fff1cecf':'#ad855e',j%4?2:1.2,[0,-f*46],[xt*.6,-f*46-11,xt,-f*46-20]);
    }
    c.restore();
  }
  c.restore();
}
function current(c,t){
  for(let i=0;i<50;i++){
    const x=48+(119*i)%1500+sin(t*.56+i)*17,y=309+sin(i*33)*18+i*.76;
    const w=6+28*(.5+.5*sin(t+i*.2));
    stroke(c,'#fff6d99c',1+(i%2)*.55,[x,y],[x+w,y-.5]);
  }
  for(let i=0;i<6;i++){
    const x=630+(i*43+t*11)%380,y=138+sin(t*.42+i)*6+22*sin(i*31)+i*3;
    const r=5+(i%3)*2,up=sin(t*3+i)*r*.43;
    stroke(c,'#425349bc',1.65,[x-r,y-up],[x-r*.42,y-3,x,y+2],[x+r*.35,y-2,x+r,y-up-1]);
  }
}
function breeze(c,t,front){
  const n=front?9:17;
  for(let i=0;i<n;i++){
    const k=i+40*front,rate=(front?1.28:1)*(.8+.19*cos(i*53));
    const x=1760-((217*k+39*t*rate+60*sin(k+t*.25))%2030),y=(i*73+t*rate*22+28*sin(k+t*.73)+950)%955-80;
    const size=(front?10:5.5)*(1+.52*sin(i*14+t));
    if(x>160&&x<1450&&front&&y<400)continue;
    c.save();c.globalAlpha*=front?.83:.6;
    leaf(c,x,y,size,1.12+sin(t*1.2+k)*1.6,['#ac3f20','#c67331','#bc5028','#8e712e'][i%4]);
    c.restore();
  }
}
function crest(c,x,y){
  c.save();c.translate(x,y);c.rotate(-.041);
  c.fillStyle='#a23d29';c.fillRect(-16,-28,32,56);
  c.strokeStyle='#f5dbb5';c.lineWidth=1;c.strokeRect(-13.5,-25.5,27,51);
  label(c,'江',0,-10,21,'#fff5da','center');label(c,'湖',0,11,21,'#fff5da','center');
  c.restore();
}
function title(c,place,name){
  c.save();c.translate(9,6);c.scale(.87,.87);
  mist(c,125,56,315,128,'#fff4dce6','#fff4dc00');
  crest(c,68,68);
  label(c,name,102,56,41,ink,'left',true,3);
  label(c,place,106,99,21,'#695a42','left',false,6);
  const x=126+27*place.length;
  stroke(c,'#966f3fbb',1,[x,99],[x+70,99]);
  oval(c,x+74,99,3.2,3.2,rust);c.restore();
}
const merchantPoses={
  idle:['standing',272,142,768],
  search:['searching',240,264,763],
  receive:['receive',228,143,765],
  thanks:['bow',191,228,767],
  folk:['accuse',350,137,770]
};
export function buttonRects(v){
  const count=v.node.choices?.length||0;
  if(!count)return [];
  const w=count===4?321:count===2?380:359,gap=count===2?45:24;
  const x=(1600-w*count-(count-1)*gap)/2;
  return v.node.choices.map((a,i)=>({x:x+i*(w+gap),y:v.node.end?694:738,w,h:87}));
}
export function stage(images,atlas,script=null){
  const poses=script?.poses||merchantPoses,name=script?.title||'道旁遗囊';
  const kind=script?.kind;
  function art(c,id,x,y,w,h,alpha=1){
    if(alpha<=0)return;
    const [file,sx,sy,sw,sh]=atlas[id],pic=images[file];
    c.save();c.globalAlpha*=alpha;c.drawImage(pic,sx,sy,sw,sh,x,y,w,h??w*sh/sw);c.restore();
  }
  function cart(c,x,y,k,thread=false){
    c.save();c.translate(x,y);c.scale(k,k);
    shadow(c,50,0,286,37,.32);
    art(c,'cart_broken',-220,-301,390);
    if(thread){
      stroke(c,'#832718',4.5,[55,36],[79,53,85,19,110,30],[121,33,136,26,145,21]);
      stroke(c,'#e65b32',2,[53,39],[79,58,90,23,112,31]);
    }
    art(c,'cart_wheel',84,-96,159);
    art(c,'cargo_bags',-259,-76,135);
    c.restore();
  }
  function npc(c,pose,t,x,y,k,tilt=0,mirror=false){
    const [id,fx,fy]=poses[pose],a=atlas[id];
    c.save();c.translate(x,y);c.scale(mirror?-k:k,k);
    c.translate(0,266);c.rotate(tilt);c.translate(0,-266);
    art(c,id,-fx,-fy,a[3],a[4]);
    if(!script&&pose==='receive'){
      // The parcel on the wheel has to stay the same colour in both shots.
      // Repaint the original hands in front of the story prop at the grip.
      c.save();c.translate(-fx,-fy);
      art(c,'pouch',129,187,124,126);
      c.beginPath();c.moveTo(116,245);c.lineTo(137,241);c.lineTo(142,268);
      c.lineTo(162,277);c.lineTo(165,289);c.lineTo(194,285);
      c.lineTo(214,267);c.lineTo(230,264);c.lineTo(242,269);c.lineTo(239,280);
      c.lineTo(249,279);c.lineTo(256,290);c.lineTo(269,335);c.lineTo(123,343);c.closePath();c.clip();
      art(c,id,0,0,a[3],a[4]);c.restore();
    }
    c.restore();
  }
  // The mountains, footpath and foreground plants come from existing sheets.
  // Compose the static washes once. Wind, actors and props move independently.
  let landscape;
  function location(){
    if(landscape)return landscape;
    landscape=document.createElement('canvas');landscape.width=1676;landscape.height=685;
    const c=landscape.getContext('2d'),pic=images.scenery?.[kind];
    c.drawImage(images.land,0,0,1676,685);
    if(!pic)return landscape;
    const bridge=kind==='villager';
    const area={doctor:[556,16,980,384],injured:[0,0,1240,482],villager:[974,334,562,424]}[kind];
    const slice=document.createElement('canvas');slice.width=1676;slice.height=bridge?607:542;
    const q=slice.getContext('2d');
    q.drawImage(pic,...area,bridge?46:0,0,bridge?1260:1676,slice.height);
    q.globalCompositeOperation='destination-in';
    if(bridge){
      // Centre the crossing between the two figures, fade the banks into the river wash.
      const banks=q.createLinearGradient(46,0,1306,0);
      banks.addColorStop(0,'#0000');banks.addColorStop(.14,'#000');
      banks.addColorStop(.81,'#000');banks.addColorStop(1,'#0000');
      q.fillStyle=banks;q.fillRect(0,0,slice.width,slice.height);
    }
    const veil=q.createLinearGradient(0,0,0,slice.height);
    veil.addColorStop(0,'#0009');veil.addColorStop(.38,'#000e');
    veil.addColorStop(bridge?.79:.69,'#000');veil.addColorStop(1,'#0000');
    q.fillStyle=veil;q.fillRect(0,0,slice.width,slice.height);
    c.drawImage(slice,0,0);
    c.fillStyle={doctor:'#e8f2d031',injured:'#67799225',villager:'#ffefce26'}[kind];
    c.fillRect(0,0,1676,685);
    return landscape;
  }
  function setting(c,wide,pan,shot){
    c.save();c.translate(pan,0);
    if(kind==='doctor'){
      art(c,'fern',-104,241,452,396,.92);
      art(c,'fern',1254,263,428,399,.9);
      if(shot!=='player'){
        shadow(c,662,497,146,18,.36);art(c,'camp_pot',545,278,235,222,.92);
      }else art(c,'plume',607,373,305,267);
    }else if(kind==='injured'){
      art(c,'rocks',-161,239,534,418);
      art(c,'rocks',1217,288,489,392);
      if(shot!=='hand'){
        const x=wide?667:547;
        shadow(c,x+138,522,191,26,.4);art(c,'trail_blade',x,291,293,246);
      }
    }else{
      art(c,'fern',-95,315,407,350);
      art(c,'grass',1240,338,436,366);
    }
    c.restore();
  }
  function backdrop(c,t,detail,wide,pan,shot){
    c.fillStyle='#f2e0bf';c.fillRect(0,0,1600,900);
    const z=1+.025*detail+.012*(1-wide);
    c.save();c.translate(800+pan,328);c.scale(z,z);
    c.drawImage(script?location():images.land,-838,-329,1676,685);
    c.restore();
    const g=c.createLinearGradient(0,523,0,800);g.addColorStop(0,'#e8d2a900');
    g.addColorStop(.56,'#ecd7b2');g.addColorStop(1,'#dec49d');
    c.fillStyle=g;c.fillRect(0,500,1600,400);
    if(!script){
      c.save();c.globalAlpha=.71;
      oval(c,917+pan*.4,96,40,40,'#d67b4dbb');
      mist(c,920+pan*.4,119,132,23,'#fff3deea','#fff3de00');c.restore();
      current(c,t);
    }
    breeze(c,t,false);
    mist(c,654+105*sin(t*.17),274,670,45,'#fff6e69c','#fff6e600');
    mist(c,1140-80*sin(t*.15),245,550,27,'#fff4e2aa','#fff4e200');
    c.save();c.globalAlpha=.55;reeds(c,t,131,541,.69,1,.82);reeds(c,t,1522,514,.81,-1,1.21);c.restore();
    art(c,'grass',-46,440,315,251,.88);
    art(c,'plume',1360,398,315,273,.84);
    if(script){if(!detail)setting(c,wide,pan,shot)}
    else if(!detail){
      c.save();
      if(shot==='player')cart(c,755+pan,563,.76,true);
      else if(shot==='hand'){
        c.globalAlpha=.73;cart(c,478+pan,460,.51);
      }
      else{
        c.globalAlpha=wide?.98:.82;
        cart(c,(wide?818:730)+pan*2,wide?528:484,wide?.77:.61);
      }
      c.restore();
      if(!wide&&shot!=='player')mist(c,718+pan,454,337,195,'#f7e4c247','#ffe6be00');
    }
  }
  function portraits(c,v,t,wide,shot,focus){
    const s=v.node,age=v.reduced?2:v.age;
    const merchant=shot==='merchant'||shot==='witness',player=shot==='player',hand=shot==='hand';
    const m=script?s.person:s.person==='folk'?'folk':wide?(v.finish==='returned'?'thanks':'search'):s.person;
    const seated=poses[m][2]>340;
    const picking=kind==='doctor'&&m==='pick';
    const k2=wide?.5:picking?(merchant?1.04:1):script?(merchant?(m==='wrap'?1.2:m==='grind'?1.35:1.43):hand?1.21:player?1.07:1.22):
      merchant?1.64:hand?1.37:player?1.11:m==='search'?1.14:1.275;
    const mx=wide?(script?1088:994):(picking?(merchant?1015:1160):merchant?939:player?1186:hand?1088:1075)-focus*9;
    const my=wide?590-(poses[m][3]-poses[m][2])*k2:picking?(merchant?225:241):(merchant?m==='grind'?259:243:player?271:245)+
      (seated?53:m==='search'?70:m==='thanks'?83:0);
    if(wide){
      shadow(c,478,593,110,13);shadow(c,442,593,23,4,.47);shadow(c,507,590,27,4,.44);
      shadow(c,mx+20,591,118,16);
    }
    const drift=wide?0:sin(1.95*t)*(s.who===(script?.who||'行脚商人')?1.79:.9);
    const beat=wide||v.reduced?0:sin(PI*ease(age,.04,m==='thanks'?1.7:1.19));
    const bend=script?-.024:m==='thanks'?-.104:m==='search'?-.054:m==='receive'?-.047:m==='folk'?.049:.022;
    npc(c,m,t,mx+drift,my+drift*.64+beat*(m==='thanks'?18:3),k2,beat*bend+drift*.0019,hand&&kind==='injured');
    if(wide){
      drawPortrait(c,images,'stand',478,594,.228,{anchor:'feet'});
      return;
    }
    // Ease the composition into each new illustration without stretching the art.
    const enter=v.reduced?0:1-ease(age,0,.74);
    if(hand){
      drawPortrait(c,images,'offer',299-34*enter,305+16*enter,.79,{
        prop:ctx=>script?art(ctx,s.prop||script.prop,-119,-201,238,213):art(ctx,'pouch',-118,-233,236,245)
      });
    }else if(player){
      const [x,y,k]=kind==='injured'?[654,471,.51]:kind==='villager'?[696,494,.536]:[723,545,.593];
      drawPortrait(c,images,'point',x-23*enter,y+13*enter,k,{anchor:'tip'});
    }else{
      drawPortrait(c,images,'stand',(merchant?248:352)+8*focus,merchant?294:277,merchant?.8:.87);
    }
  }
  function pouch(c,dx){
    c.save();c.translate(757+dx,497);c.rotate(-.21);
    shadow(c,-31,57,189,36,.44);
    art(c,'pouch',-123,-174,232);
    for(let i=0;i<9;i++){
      const u=i*8+1;
      stroke(c,i%2?'#b42b1b':'#e47749',3,[u-24,-117+sin(i)*2],[u-17,-115+sin(i+1)*2]);
    }
    for(const [w,color,add] of [[4.3,'#712219',1],[2.66,'#b3371b',0],[.91,'#f99563',-.93]]){
      stroke(c,color,w,[34,-116+add],[108,-111,82,52,140,64+add],[169,72,173,22,142,36+add],[119,39,145,80,203,81+add],[220,82,234,76,251,87+add]);
    }
    c.restore();
  }
  function remnant(c,shot,dx,t){
    // Return to the same patch of road after the purse has gone.
    c.save();c.translate(dx,0);
    if(shot==='thread'){
      c.fillStyle='#25363824';c.fillRect(-30,0,1670,800);
      const lift=7*sin(t*1.4);
      for(const [w,col,y] of [[6,'#59271947',4],[4,'#76190f',0],[2.4,'#ca3719',-1],[.8,'#ff9860',-2]]){
        stroke(c,col,w,[404,394+y],[433,367,443,398,424,407+y],[408,420,403,388,430,401+y],
          [477,427+lift,489,503,597,499+y],[699,495,769,437+lift,779,477+y],
          [789,519,670,494,745,475+y],[805,460+lift,830,503,884,492+y]);
      }
      for(let i=0;i<5;i++)stroke(c,'#9c311c',1.1,[878,492],[891,488+i*1.6,899+i*5,483+i*4]);
    }else{
      shadow(c,758,513,138,19,.26);
      c.translate(763,489);c.scale(1,.6);c.rotate(.94);
      const wash=c.createLinearGradient(-47,-80,36,38);
      wash.addColorStop(0,'#ec772c');wash.addColorStop(.5,'#bc3a18');wash.addColorStop(1,'#812319');
      mapleLeaf(c,1,3,88,0,'#73361d99');mapleLeaf(c,0,0,88,0,wash);
      for(const [x,y] of [[-72,-18],[-44,-46],[0,-88],[39,-56],[69,-20]]){
        stroke(c,'#6f1b10ab',1.9,[0,26],[x*.43,y*.41+9,x,y]);
        stroke(c,'#ffbb65a1',1,[1,26],[x*.43+1,y*.41+9,x+1,y]);
      }
    }
    c.restore();
  }
  function closeup(c,v,t){
    const {warning:alert,shot}=v.node;
    const dx=v.reduced?0:18*(1-ease(v.age,0,2.8));
    if(script){
      const id=v.node.prop||script.prop,[,,,w,h]=atlas[id];
      const k=Math.min(373/w,366/h);
      art(c,'rocks',-162,226,668,467,.86);
      art(c,'fern',1086+dx,199,632,503,.92);
      mist(c,800,365,661,380,'#fff3d6f0','#fff3d600');
      shadow(c,805,557,235,32,.49);
      c.save();c.translate(800+dx,553);c.rotate(kind==='doctor'?-.04:.095);
      art(c,id,-w*k/2,-h*k,w*k,h*k);c.restore();
      art(c,'grass',-93,406,651,399);
      art(c,'plume',1046+dx,330,713,535,.87);
      return;
    }
    shadow(c,442,514,603,65,.35);
    art(c,'cart_broken',-522+dx,92,918);
    art(c,'cart_wheel',4+dx,90,543);
    art(c,'plume',1038+dx*.4,103,705);
    art(c,'grass',-130,370,682);
    if(shot==='maple'||shot==='thread')remnant(c,shot,dx,t);
    else pouch(c,dx);
    c.save();c.globalAlpha=.75;reeds(c,t,1070+dx,564,1.03,-1,4.8);c.restore();
    if(v.key==='find'&&!v.reduced&&v.age<1.43){
      const u=ease(v.age,.07,1.43);
      c.save();c.globalAlpha=1-u*u;c.translate(15+u*234,45*u);c.rotate(u*.06);
      art(c,'plume',539,257,685,514,.96);c.restore();
    }
    if(alert||v.node.sight){
      if(alert){c.fillStyle='#331b112e';c.fillRect(0,0,1600,900)}
      const x=1260,y=274;
      c.save();c.translate(x,y);c.rotate(.048);
      const danger=v.watched;
      art(c,danger?'red':'jade',-162,-57,324,114);
      label(c,danger?'有人正望着你':'眼下无人注视',0,0,27,'#fff9e5','center');
      c.restore();
    }
  }
  function scene(c,v,t,wide=false){
    const shot=wide?'wide':v.node.shot;
    const focus=v.reduced?0:ease(v.age,.04,1.47);
    const f=v.node.who==='行脚商人'?-1:1;
    const pan=wide?0:f*focus*6;
    const z=wide?1:1+.005*focus;
    c.save();c.translate(800,366);c.scale(z,z);c.translate(-800,-366);
    const detail=shot==='item'||shot==='risk'||shot==='maple'||shot==='thread';
    backdrop(c,t,detail,wide,pan,shot);
    c.save();
    if(!wide){c.beginPath();c.rect(-40,-20,1680,803);c.clip()}
    if(detail)closeup(c,v,t);else portraits(c,v,t,wide,shot,focus);
    c.restore();
    const y=wide?857:834;
    art(c,'plume',-208+pan,y-309,507,433,.89);
    art(c,'grass',1254+pan,y-378,518,461,.91);
    if(wide||detail)reeds(c,t,31+pan*3,676,1.16,1,9);
    reeds(c,t,1576+pan*3,685,1.21,-1,5);
    if(wide){
      art(c,'plume',1149,y-207,487);
      art(c,'grass',157,y-150,359);
      reeds(c,t,492,903,1.31,-1,6);
      reeds(c,t,1136,920,1.35,1,1.4);
    }
    breeze(c,t,true);
    c.restore();
    if(!wide){
      const wash=c.createLinearGradient(0,590,0,840);
      wash.addColorStop(0,'#d4c19b00');wash.addColorStop(.27,'#ded1b377');
      wash.addColorStop(.76,'#c5b495');wash.addColorStop(1,'#cfb991');
      c.fillStyle=wash;c.fillRect(0,590,1600,310);
    }
    const edge=c.createRadialGradient(800,387,420,800,387,976);
    edge.addColorStop(0,'#3a261400');edge.addColorStop(.87,'#56331417');edge.addColorStop(1,'#4a2b113a');
    c.fillStyle=edge;c.fillRect(0,0,1600,900);
  }
  function paper(c,x,y,w,h){
    shadow(c,800,y+h-1,853,50,.25);
    // Preserve the square corners, branch and painted paper fibres at any width.
    const [file,sx,sy,sw,sh]=atlas.paper;
    const xs=[0,128,sw-292,sw],xx=[0,109,w-248,w],ys=[0,81,sh-125,sh],yy=[0,58,h-87,h];
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      c.drawImage(images[file],sx+xs[i],sy+ys[j],xs[i+1]-xs[i],ys[j+1]-ys[j],
        x+xx[i],y+yy[j],xx[i+1]-xx[i]+.65,yy[j+1]-yy[j]+.65);
    }
  }
  function buttons(c,v){
    const btns=buttonRects(v);
    btns.forEach(({x,y,w,h},i)=>{
      const [caption,,danger,disabled,note]=v.node.choices[i],over=i===v.hover&&!disabled;
      c.save();c.translate(x,y-(over?4:0));
      if(danger&&v.lock>0)c.globalAlpha*=.48;
      if(disabled)c.filter='grayscale(.9)';
      art(c,danger?'red':'jade',0,0,w,h,disabled?.74:1);
      if(disabled)c.filter='none';
      if(over){
        stroke(c,'#ecca7f',1.6,[32,h-14],[w-32,h-14]);
        oval(c,w-33,h/2,3.7,3.7,'#ffdfa5');
      }
      label(c,String(i+1),43,h/2+2,22,'#f1d299','center');
      stroke(c,'#e2c486ae',1,[65,31],[65,56]);
      label(c,caption,w*.55,note?32:h/2+1,note?26:29,'#fff7dd','center',false,1.4);
      if(note)label(c,note,w*.55,61,19,'#ffdfa5','center',false,1);
      c.restore();
    });
  }
  function caption(c,v,t){
    const s=v.node;
    if(!s.text&&!s.end)return;
    const a=v.reduced||(!s.end&&v.key!=='search')?1:ease(v.age,0,.29);
    if(s.end){
      c.save();c.globalAlpha=a;
      const g=c.createLinearGradient(0,490,0,900);g.addColorStop(0,'#112e2e00');g.addColorStop(.31,'#17262299');g.addColorStop(1,'#0e211fdb');
      c.fillStyle=g;c.fillRect(0,500,1600,400);
      c.shadowColor='#192421d6';c.shadowBlur=5;c.shadowOffsetY=2;
      const [title,detail='']=v.receipt.shown.split('\n');
      label(c,title,800,594,60,'#fff5dc','center',true,6);
      label(c,detail,800,653,25,'#f4dba9','center',false,2);
      c.shadowColor='transparent';
      if(s.aside)label(c,s.aside,800,809,22,'#ffebc8','center',false,1);
      buttons(c,v);c.restore();return;
    }
    c.save();c.globalAlpha=a;c.translate(0,(1-a)*16);
    paper(c,60,617,1480,249);
    const name=s.who,small=name.length===2,tagW=small?187:254;
    art(c,s.warning?'red':'jade',118,577,tagW,84);
    label(c,name,118+tagW/2,620,35,'#fff3cf','center',true,4);
    if(s.choices){
      c.font=face(34,false);
      const edge=800-(c.measureText(s.text).width+1.25*(Array.from(s.text).length-1))/2;
      label(c,v.line.shown,edge,696,34,ink,'left',false,1.25);buttons(c,v);
      if(s.aside)label(c,s.aside,800,837,21,'#705833','center',false,1);
    }else{
      const full=s.text.split('\n'),show=v.line.shown.split('\n');
      const pos=full.length>1?697:s.outcome?702:722;
      for(let i=0;i<show.length;i++)label(c,show[i],169,pos+i*54,35,'#202f2c','left',false,2.25);
      if(s.outcome){
        label(c,v.receipt.shown.replace('\n','   ·   '),170,773,25,rust,'left',false,1);
      }
      if(v.lit>=1){
        const px=1432,py=811+sin(t*3.8)*3;
        c.save();c.translate(px,py);c.rotate(PI/4);c.fillStyle=rust;c.fillRect(-7,-7,14,14);
        c.strokeStyle=rust;c.lineWidth=1.5;c.strokeRect(-10,-10,20,20);c.restore();
      }
    }
    c.restore();
  }
  function wipe(c,u){
    if(u<=0||u>=1)return;
    const start=ease(u,.02,.5),end=ease(u,.5,.99);
    for(let j=0;j<12;j++){
      const x1=-530+2460*end-130*sin(j*7.6),x2=-400+2600*start+130*sin(j*7.6);
      if(x2<=x1)continue;
      c.save();c.translate(0,-142+j*108);c.rotate(-.083);
      art(c,'jade',x1,0,x2-x1,302,.96);
      c.restore();
    }
    const a=ease(u,.33,.485)*(1-ease(u,.52,.67));
    c.fillStyle=`rgba(16,55,53,${a})`;c.fillRect(0,0,1600,900);
  }
  let transition;
  return function paint(c,v){
    const t=v.reduced?1.3:v.time;
    c.save();c.lineCap='round';c.lineJoin='round';c.imageSmoothingEnabled=true;
    const opening=v.key==='opening',out=v.key==='out';
    if(opening||out){
      const u=clamp(v.age/(v.reduced?.24:opening?1.62:1.27));
      const wide=opening?u<.51:u>=.51;
      const z=v.reduced?1:opening?(wide?1+ease(u,0,.55)*.17:1.08-.08*ease(u,.51,1)):
        wide?1+.16*(1-ease(u,.51,1)):1+ease(u,0,.47)*.05;
      c.save();c.translate(800,385);c.scale(z,z);c.translate(-800,-385);
      if(!script&&!wide&&out&&v.finish){
        const old=storyView(v);
        scene(c,old,t,false);
      }else scene(c,v,t,wide);
      c.restore();
      if(opening&&wide){
        c.save();c.globalAlpha=1-ease(u,.22,.47);
        mist(c,800,175,309,152,'#fff4def0','#fff4de00');
        label(c,Array.from(v.place).join(' '),800,98,24,'#8b4535','center',false,3);
        label(c,name,800,168,69,ink,'center',true,6);c.restore();
      }else title(c,v.place,name);
      if(!v.reduced)wipe(c,ease(u,.16,.85));
    }else{
      scene(c,v,t,v.node.end);
      if(v.prev&&!v.reduced&&v.age<.18){
        c.save();c.globalAlpha=1-ease(v.age,0,.18);
        if(!transition){transition=document.createElement('canvas');transition.width=1600;transition.height=900}
        const q=transition.getContext('2d');q.save();q.lineCap=q.lineJoin='round';
        scene(q,{...v,...v.prev,prev:null},t,false);q.restore();c.drawImage(transition,0,0);c.restore();
      }
      if(!v.clean){title(c,v.place,name);caption(c,v,t)}
    }
    c.restore();
  };
}
function storyView(v){
  const show=v.finish==='returned'?'thanks':v.finish==='exposed'?'folk':'search';
  return {...v,node:{...v.node,person:show,shot:show==='folk'?'witness':'pair'}};
}
