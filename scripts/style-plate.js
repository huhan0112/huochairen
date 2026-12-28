import {master} from './ink-masters.js';
import poses from '../art/portable/residents.json' with {type:'json'};
import {inkLegs,inkGuard} from '../src/jianghu/ink-resident.js';
import style from '../art/portable/style.json' with {type:'json'};
import combatData from '../art/portable/combat-actors.json' with {type:'json'};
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
import {drawGuardBoss} from '../src/jianghu/guard-ink.js';
import {guardVisual} from '../src/jianghu/guard-trial.js';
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
export async function render(originals,source,portraits){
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
  const ids=['hero',...Object.keys(style.residents),...poses.guards.map(id=>'guard-'+id),'wind'],density=4,w=288*density,H=208*density;
  const plate=canvas(3*w,2*H+Math.ceil((ids.length-2)/2)*128*density),ctx=plate.getContext('2d',{willReadFrequently:true});
  const manifest={version:3,residents:Object.keys(style.residents),combat:Object.keys(combatData.roles),nonHuman:style.nonHuman.kinds,texture:'cast.png',size:[plate.width,plate.height],density,origin:'top-left',axes:'right,down',pivot:'frame-local ground',bounds:'frame-local inclusive alpha >= 24',style:'style.json',rig:'rig.json',actions:['actions.json','yan.json','residents.json','combat-actors.json','guard-shapes.json'],frames:{}};
  manifest.realmVisuals='realm-visuals.json';
  const board=canvas(1774,4930),c=board.getContext('2d');c.fillStyle='#f6eedc';c.fillRect(0,0,board.width,board.height);
  const label=(s,x,y,size=20,col='#193b3a',align='left')=>{c.fillStyle=col;c.textAlign=align;c.font=`${size}px "Microsoft YaHei",sans-serif`;c.fillText(s,x,y)};
  const rule=(y,color='#c4b597')=>{c.fillStyle=color;c.fillRect(46,y,1682,1)};
  const title=(y,n,s,note)=>{rule(y);label(n,47,y+39,23,'#a13623');label(s,116,y+40,26);label(note,1724,y+39,18,'#725f48','right')};
  label('画中行   /   角色校样',46,64,40);label('丹枫卷     ·     01     /     墨线与体量',1726,60,23,'#98402e','right');
  title(91,'01','游戏内实际角色 · 基准','同一世界比例   ·   旧版居民与当前战斗绘制函数直接出图   /   斗笠单件试穿');
  title(455,'02','造型对照','人形正侧   /   墨灵常态与起手   /   燕回为图集研究稿，实战见 06');
  title(844,'03','原寸辨识','按 100% 查看   /   少侠 40 px   ·   墨灵按同镜头实战比例   ·   燕回为目标比例');
  for(const y of [369,768,982])rule(y,'#cbbd9f');
  const columns=[151,414,652,880,1150,1517];
  // Full-height studies occupy the outside rows. Pack resident torsos more tightly.
  let row=0,second=false;
  for(const key of ids){
    const armed=key.startsWith('guard-'),id=armed?key.slice(6):key;
    const resident=style.residents[id],height=resident?128*density:H;
    for(const [j,view] of (armed?['right','left']:['front','right','left']).entries()){
      const width=resident?w/2:w;
      const rect=[width*j+(second?1.5*w:0),row,width,height],pivot=[width/2,resident?118*density:H-70*density];
      ctx.save();ctx.translate(rect[0]+pivot[0],rect[1]+pivot[1]);ctx.scale(density,density);
      if(id==='hero'){
        const a=hero([Math.PI/2,0,Math.PI][j]);ctx.scale(100/a.h,100/a.h);
        ctx.translate(0,-Math.max(...[p.pose.L,p.pose.R].map(a=>proj(a[3])[1]))*HERO_SCALE);a.draw(ctx);
      }else master(ctx,id,view,armed);
      ctx.restore();
      manifest.frames[key+'-'+view]={name:(resident||style.roles[id]).label,actor:id,layer:armed?'guard':resident?'upper':'study',facing:view,
        rect,pivot,bounds:bounds(ctx,...rect),referenceHeight:100*density,frameCount:1,durationMs:0};
    }
    second=!!resident&&!second;
    if(!second)row+=height;
  }
  function show(id,view,x,y,size){
    const {rect,pivot,layer}=manifest.frames[id+'-'+view];
    const k=size*style.roles[style.residents[id]?.tier||id].scale/100;
    c.save();c.translate(x,y);c.scale(k,k);c.imageSmoothingQuality='high';
    if(layer==='upper')inkLegs(c,view);
    c.drawImage(plate,...rect,-pivot[0]/density,-pivot[1]/density,rect[2]/density,rect[3]/density);c.restore();
  }
  function shade(e,wind,x,y,size){
    const pose=wind?{...e,state:'wind',timer:e.windup*.24}:e;
    c.save();c.translate(x,y);c.scale(size/h,size/h);c.lineCap=c.lineJoin='round';
    if(e.elite)spirit(c,pose,g,art,[]);else maskSpirit(c,pose,g,art);
    c.restore();
  }
  for(const [i,id] of Object.keys(style.roles).entries()){
    const x=columns[i],role=style.roles[id],s=role.scale;
    c.save();c.translate(x,342);c.scale(1.29,1.29);c.lineCap=c.lineJoin='round';
    if(!i)hero(.23).draw(c);
    if(i===1||i===2){const f=originals[i-1],k=74/f.referenceHeight;c.drawImage(people[i-1],...f.rect,-f.pivot[0]*k,-f.pivot[1]*k,f.rect[2]*k,f.rect[3]*k)}
    if(i===3)maskSpirit(c,knife,g,art);
    if(i===4)spirit(c,elite,g,art,[]);
    if(i===5)actor(c,g,yan);c.restore();
    label(role.label,x,404,23,'#193b3a','center');label(['drawHero','villager-idle','merchant-idle','maskSpirit  /  0','spirit  /  2','drawYan  /  wind'][i],x,430,16,'#7b6249','center');
    for(const [j,view] of ['front','right'].entries()){
      const sign=j?1:-1;
      if(role.form==='spirit'){
        const e=id==='knife'?knife:elite;
        shade(e,j,x+sign*(e.elite?89:53),744,102);shade(e,j,x+sign*45,974,40);
      }else{
        show(id,view,x+sign*(id==='wind'?117:54),766,117);show(id,view,x+sign*45,982,40);
      }
    }
    label(role.form==='spirit'?'非人形  /  '+(id==='elite'?'双角重爪':'圆面短刀'):role.heads+' 头身   /   '+s.toFixed(2)+' ×',x,804,20,'#193b3a','center');
    label('识别组 ≤ '+role.details,x,829,16,'#7b6249','center');
    label(role.form==='spirit'?'常态   /   起手':(40*s).toFixed(1)+' px',x,1010,17,'#7b6249','center');
  }
  rule(1034);label('1×   外轮廓 0.45–0.80 px     /     内结构 0.28–0.48 px     /     四肢主墨 1.39–1.69 px     /     甲纹禁金',46,1071,21);
  title(1091,'04','山野十型 · 正式图集','左向   /   正面   /   右向      ·      下排为 40 px 基准');
  for(const [i,[id,r]] of Object.entries(style.residents).entries()){
    const x=116+i*171;
    for(const [j,v] of ['left','front','right'].entries())show(id,v,x+(j-1)*53,1277,82);
    label(r.label,x,1314,18,'#193b3a','center');show(id,'right',x,1375,40);
  }
  for(const [i,name] of ['圆面短刀','双尾狐影','大型墨灵','鹤面弓手','断环盾卫'].entries()){
    const e=mob(i);e.r=[20,22,33,22,28][i];const x=197+i*342;
    shade(e,false,x-40,1476,40);shade(e,true,x+40,1476,40);label(name,x,1502,17,'#7b6249','center');
  }
  title(1511,'05','据点随从 · 实战姿态','按同一绘制函数导出   /   待机、起手、出刀、受击');
  for(const [i,id] of poses.guards.entries()){
    const x=248+424*i;
    for(const [j,phase] of ['idle','wind','hit','hurt'].entries()){
      inkGuard(c,plate,manifest,{actor:id,id:i},{phase,flip:true,fxPhase:phase==='hit'?.66:1},x+[-139,-61,31,149][j],1687,85,0);
    }
    label(style.residents[id].label,x,1716,18,'#193b3a','center');
  }
  function combatSample(role,angle){
    const boss=role==='forge'||role==='wind',e={role,x:0,y:0,a:angle,boss,elite:boss||role==='guard'||role==='shield',id:700+role.length,hp:100,maxHp:100,flash:0,dead:false,tornAt:undefined};
    mountFighter(e);for(let j=1;j<80;j++)animateFighter(e,j*STEP);return e;
  }
  function combatShow(role,x,y,size,angle){
    const k=size/h;
    c.save();c.translate(x,y);c.scale(k,k);actor(c,g,combatSample(role,angle));c.restore();
  }
  title(1741,'06','杂兵、精英、首领 · 统一战斗层','实战绘制函数   /   斜正面、侧面、原寸   /   以少侠 40 px 为标尺，标注为档位参考高度');
  const tier={soldier:'杂兵',elite:'精英',boss:'首领'};
  for(const [i,[id,spec]] of Object.entries(combatData.roles).filter(([,spec])=>!spec.legacyActor).entries()){
    const col=i%3,row=Math.floor(i/3),x=46+col*568,y=1932+row*235;
    combatShow(id,x+82,y,83,1.1);
    combatShow(id,x+332,y,83,Math.PI);
    combatShow(id,x+490,y,40,Math.PI);
    label(tier[spec.tier]+'   /   '+spec.label,x+16,y+61,20);
    label(`${id}     ·     ${40*spec.scale} px     /     ${spec.details} 组`,x+525,y+60,16,'#725f48','right');
    if(row<2){c.fillStyle='#d9ccae';c.fillRect(x+14,y+78,512,1)}
  }
  rule(2485);
  label('首领 vs 杂兵轮廓差异说明',50,2525,22,'#a13623');
  label('杂兵窄肩短衣     /     燕回挑肩、分叉背旗、宽刃长枪     /     铸阙覆肩、双片重摆、切角重锤',370,2525,20);
  label('精英',50,2564,19,'#a13623');
  label('校尉斜肩配单侧短披，镇砧卫沉肩配前置大盾。四人均以主墨定形，淡墨分出披挂厚度。',132,2564,19);
  rule(2597);
  label('登场原画与接战墨线',50,2642,24);
  label('第三关演出结束或跳过即接战    /    仅回看时返回选卷页',1724,2642,18,'#725f48','right');
  for(const [j,id] of ['wind','forge'].entries()){
    const x=50+j*854,img=await bitmap(portraits[id]);
    c.drawImage(img,x,2671,454,255);
    combatShow(id,x+717,2882,106,Math.PI);
    label(combatData.roles[id].label+'    /    封面与登场原画',x+227,2959,18,'#725f48','center');
    label('接战    /    实时墨线',x+645,2959,18,'#193b3a','center');
  }
  title(2990,'06 续',' 据点首领 · 正侧同尺','少侠标尺 69 px    /    统一 60 px    /    起手与释放    /    40 px 标尺剪影');
  const notes=['白鬃长吻 · 四足伏身','厚肩低胯 · 长臂重拳','覆肩沉胯 · 前盾重刀','低甲双螯 · 翘尾毒针','斜披弓步 · 破笠长剑'];
  for(const [i,role] of Object.values(combatData.status.guardMapping).entries()){
    const spec=combatData.roles[role],x=213+334*i;
    const showBoss=(dx,y,height,a,phase='idle',ctx=c)=>{
      const e={actor:spec.legacyActor,boss:true,rank:4,id:0,a,dummy:phase==='idle',state:phase,timer:.12,
        move:phase==='idle'?null:{a,wind:1,active:1,line:true}};
      if(e.actor==='bamboo'&&e.move)Object.assign(e.move,{bamboo:'straight',bodyTravel:()=>0,length:0});
      drawGuardBoss(ctx,e,guardVisual(e),x+dx,y,height,0);
    };
    label(spec.id+'    /    '+spec.label,x,3083,22,'#193b3a','center');
    showBoss(-79,3226,69*spec.scale,Math.PI/2);showBoss(72,3226,69*spec.scale,0);
    label('正面         '+spec.scale.toFixed(2)+' ×         侧面',x,3296,17,'#725f48','center');
    showBoss(-65,3403,60,Math.PI/2);showBoss(63,3403,60,0);
    label('60 px    /    '+notes[i],x,3442,17,'#193b3a','center');
    showBoss(-78,3604,77,0,'wind');showBoss(68,3604,77,0,'rush');
    label('蓄力                  出手',x,3646,17,'#725f48','center');
    const strip=canvas(316,96),pen=strip.getContext('2d');
    pen.save();pen.translate(65,78);pen.scale(40/h,40/h);
    actor(pen,g,combatSample('saber',0));pen.restore();
    showBoss(208-x,78,40*spec.scale,0,'idle',pen);
    pen.globalCompositeOperation='source-in';pen.fillStyle=style.palette.ink;pen.fillRect(0,0,316,96);
    c.drawImage(strip,x-158,3664);
    label(`刀客 40 px        ${spec.id}  ${40*spec.scale} px`,x-15,3773,16,'#725f48','center');
  }
  for(const y of [3323,3470,3662])rule(y,'#d9ccae');
  c.translate(0,810);
  title(2990,'07','居民纯黑剪影测试','去掉颜色与道具明暗，只看 40px 轮廓   /   目标至少 6 类可分');
  function silhouette(id,x){
    const temp=canvas(88,88),tc=temp.getContext('2d');const f=manifest.frames[id+'-right'];tc.save();tc.translate(44,82);tc.scale(.4,.4);inkLegs(tc,'right');tc.drawImage(plate,...f.rect,-f.pivot[0]/density,-f.pivot[1]/density,f.rect[2]/density,f.rect[3]/density);tc.restore();tc.globalCompositeOperation='source-in';tc.fillStyle='#101b21';tc.fillRect(0,0,88,88);c.drawImage(temp,x-44,3093-82);}
  for(const [i,[id,r]] of Object.entries(style.residents).entries()){const x=100+i*176;silhouette(id,x);label(r.label,x,3122,16,'#193b3a','center');}
  label('上轮静态评审稳定分出至少 7 类。村民手篮与行脚商人货包在腰侧连成近似黑块，保留两类身份，结合摊位与交互提示辨认。',46,3156,17,'#7b6249');
  title(3176,'08','首轮概念稿 · 仅参考气氛与身份','保留原画   /   原稿服装、金色、比例不作为制作标准');
  c.drawImage(concept,0,3233,1774,887);
  return {board:board.toDataURL(),image:plate.toDataURL(),manifest};
}
