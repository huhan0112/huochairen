import {master} from './ink-masters.js';
import {inkLegs} from '../src/jianghu/ink-resident.js';
import style from '../art/portable/style.json' with {type:'json'};
import {drawHero} from '../src/swordsman.js';
import {loadArt} from '../src/paint.js';
import {Game} from '../src/game.js';
import {FieldKit} from '../src/field-kit.js';
import {setLook} from '../src/drape.js';
import {poseAt,cloth} from '../src/rig.js';
import {spawn} from '../src/spirits.js';
import {maskSpirit} from '../src/mask-art.js';
import {spirit} from '../src/entities.js';
import {mountFighter,animateFighter} from '../src/realms/enemy-rig.js';
import {actor} from '../src/realms/actors.js';
import {proj,STEP,HERO_SCALE} from '../src/math.js';
import alea from 'alea';
function canvas(width,height){return Object.assign(document.createElement('canvas'),{width,height})}
async function bitmap(src){const i=new Image();i.src=src;await i.decode();return i}
function bounds(c,x,y,w,h){
  const {data}=c.getImageData(x,y,w,h);let l=w,t=h,r=0,b=0;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(data[(j*w+i)*4+3]>=24){l=Math.min(l,i);t=Math.min(t,j);r=Math.max(r,i);b=Math.max(b,j)}
  if(l<=0||r>=w-1||t<=0||b>=h-1||l>r)throw Error('Empty or clipped '+[x,y,l,t,r,b]);
  return [l,t,r,b];
}
export async function render(originals,source){
  Math.random=alea('7366');
  const art=await loadArt(),concept=await bitmap(source),people=await Promise.all(originals.map(f=>bitmap(f.src)));
  const g=new Game({seed:'7366',quiet:true,wide:true});new FieldKit().attach(g);
  const p=g.p;setLook(p,1);p.style=0;
  function hero(angle){
    p.a=p.moveA=angle;p.silk=p.pose=p.feet=p.unwrap=null;
    for(let i=0;i<95;i++){p.pose=poseAt(p);cloth(p,STEP)}
    const q=p.pose.display||p.pose;
    const h=(Math.max(...[q.L,q.R].map(a=>proj(a[3])[1]))-proj(q.head)[1]+10.35)*HERO_SCALE;
    return {h,draw:c=>drawHero(c,p)};
  }
  const h=hero(.23).h;console.log('Hero crown to foot, world units',h);
  const mob=kind=>Object.assign(spawn(g,0,0,kind,true),{r:kind?33:20,x:0,y:0,a:Math.PI,phase:1,side:1,anim:.8});
  const knife=mob(0),elite=mob(2),yan={role:'wind',x:0,y:0,id:3,boss:true,a:Math.PI,hp:100,maxHp:100};
  mountFighter(yan);for(let j=1;j<90;j++)animateFighter(yan,j*STEP);
  const ids=Object.keys(style.roles),density=4,w=288*density,H=208*density;
  const plate=canvas(3*w,ids.length*H),ctx=plate.getContext('2d',{willReadFrequently:true});
  const manifest={version:1,texture:'cast.png',size:[plate.width,plate.height],density,origin:'top-left',axes:'right,down',pivot:'frame-local ground',bounds:'frame-local inclusive alpha >= 24',style:'style.json',rig:'rig.json',actions:['actions.json','yan.json'],frames:{}};
  const board=canvas(1774,2035),c=board.getContext('2d');c.fillStyle='#f6eedc';c.fillRect(0,0,board.width,board.height);
  const label=(s,x,y,size=20,col='#193b3a',align='left')=>{c.fillStyle=col;c.textAlign=align;c.font=`${size}px "Microsoft YaHei",sans-serif`;c.fillText(s,x,y)};
  const rule=(y,color='#c4b597')=>{c.fillStyle=color;c.fillRect(46,y,1682,1)};
  const title=(y,n,s,note)=>{rule(y);label(n,47,y+39,23,'#a13623');label(s,116,y+40,26);label(note,1724,y+39,18,'#725f48','right')};
  label('画中行   /   角色校样',46,64,40);label('丹枫卷     ·     01     /     墨线与体量',1726,60,23,'#98402e','right');
  title(91,'01','游戏内实际角色','同一世界比例   ·   旧版野外人物与战斗绘制函数直接出图   /   斗笠单件试穿');
  title(455,'02','同尺正侧样板','少侠沿用实战绘制   ·   村民与商人试装   ·   敌方三件待审，未替换战斗');
  title(844,'03','原寸辨识','按 100% 查看   /   头顶至足底   ·   不含兵器、发髻、帽饰和背旗');
  for(const y of [369,768,982])rule(y,'#cbbd9f');
  const columns=[151,414,652,880,1150,1517];
  for(const [i,id] of ids.entries()){
    const x=columns[i],role=style.roles[id],s=role.scale;
    c.save();c.translate(x,357);c.scale(1.4,1.4);c.lineCap=c.lineJoin='round';
    if(!i)hero(.23).draw(c);
    if(i===1||i===2){const f=originals[i-1],k=74/f.referenceHeight;c.drawImage(people[i-1],...f.rect,-f.pivot[0]*k,-f.pivot[1]*k,f.rect[2]*k,f.rect[3]*k)}
    if(i===3)maskSpirit(c,knife,g,art);
    if(i===4)spirit(c,elite,g,art,[]);
    if(i===5)actor(c,g,yan);c.restore();
    label(role.label,x,404,23,'#193b3a','center');label(['drawHero','villager-idle','merchant-idle','maskSpirit  /  0','spirit  /  2','drawYan  /  wind'][i],x,430,16,'#7b6249','center');
    for(const [j,view] of ['front','right','left'].entries()){
      const rect=[w*j,H*i,w,H],pivot=[w/2,H-70*density];
      ctx.save();ctx.translate(rect[0]+pivot[0],rect[1]+pivot[1]);ctx.scale(density,density);
      if(!i){const a=hero([Math.PI/2,0,Math.PI][j]);ctx.scale(100/a.h,100/a.h);ctx.translate(0,-Math.max(...[p.pose.L,p.pose.R].map(a=>proj(a[3])[1]))*HERO_SCALE);a.draw(ctx)}else master(ctx,id,view);
      ctx.restore();
      const layer=i===1||i===2?'upper':'study';
      const f={name:role.label,actor:id,layer,facing:view,rect,pivot,bounds:bounds(ctx,...rect),referenceHeight:100*density,frameCount:1,durationMs:0};
      manifest.frames[id+'-'+view]=f;
      function show(x,y,size){
        c.save();c.translate(x,y);c.scale(size*s/100,size*s/100);
        if(layer==='upper')inkLegs(c,view);
        c.drawImage(plate,...rect,-pivot[0]/density,-pivot[1]/density,w/density,H/density);c.restore();
      }
      if(j<2){show(x+(j?1:-1)*(i===5?117:i===4?68:54),766,117);show(x+(j?45:-45),982,40)}
    }
    label(role.heads+' 头身   /   '+s.toFixed(2)+' ×',x,804,20,'#193b3a','center');
    label('识别组 ≤ '+role.details,x,829,16,'#7b6249','center');
    label((40*s).toFixed(1)+' px',x,1010,17,'#7b6249','center');
  }
  rule(1034);label('1×   外轮廓 0.45–0.80 px     /     内结构 0.28–0.48 px     /     四肢主墨 1.39–1.69 px     /     甲纹禁金',46,1071,21);
  title(1091,'04','首轮概念稿   ·   仅参考气氛与身份','保留原画   /   原稿服装、金色、比例不作为制作标准');
  c.drawImage(concept,0,1148,1774,887);
  return {board:board.toDataURL(),image:plate.toDataURL(),manifest};
}
