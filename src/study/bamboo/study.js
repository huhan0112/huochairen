import {Game,NEUTRAL} from '../../game.js';
import {drawHero} from '../../swordsman.js';
import {DEPTH,HERO_SCALE,STEP,PI,proj,clamp} from '../../math.js';
import {oval,line} from '../../paint.js';
import {paintBamboo} from '../../jianghu/bamboo/costume.js';
import {drawBambooSetting} from './setting.js';
import {frames,chapters,sample} from './score.js';
import painting from '../../../art/jianghu/bamboo-intro.jpg';

const $=id=>document.getElementById(id),canvas=document.querySelector('canvas'),c=canvas.getContext('2d',{alpha:false});
const art=new Image();art.src=painting;
const brush='BambooBrush,KaiTi,serif',kai='KaiTi,STKaiti,SimSun,serif',ink='#163d35',red='#9b3926';
const options={solo:false,bones:false,quiet:matchMedia('(prefers-reduced-motion:reduce)').matches,slow:false};
let mode='play',k=0,turn=0,frac=0,last=0,playing=!location.search.includes('capture'),hero=[];
const views=[PI,0,PI/2,-PI/2],faces=['左向','右向','正面','背面'];
function record(){
  const g=new Game({quiet:true,seed:'bamboo-study'});
  g.land.stream=()=>{};g.land.tree.clear();g.land.animals=[];g.land.props=[];
  for(let j=-140;j<frames;j++){
    g.tick(STEP,{...NEUTRAL,aim:0,click:j===105||j===475||j===686,guard:j===424});
    if(j<0)continue;
    const p=g.p;
    hero.push({...p,action:p.action?{...p.action}:null,pose:p.pose.display||p.pose,silk:p.silk.map(v=>v.slice())});
  }
}
function text(s,x,y,size,color=ink,align='left',font=kai){
  c.fillStyle=color;c.textAlign=align;c.font=`${size}px ${font}`;c.fillText(s,x,y);
}
function seal(x,y,label){
  c.save();c.translate(x,y);c.rotate(.048);c.fillStyle=red;c.fillRect(0,0,31,58);
  c.strokeStyle='#faeacf';c.lineWidth=1.1;c.strokeRect(2,2,27,54);
  for(let j=0;j<2;j++)text(label[j],15.5,24+j*24,21,'#fdf3dc','center',brush);
  c.restore();
}
function feet(q,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s);
  for(const f of [q.L,q.R]){
    const a=proj(f[3]),b=proj(f[2]),h=f[3][2];
    oval(c,(a[0]+b[0])/2,f[3][1]*DEPTH,14+h*.32,2.8,'#203d3028');
    if(h<2)oval(c,(a[0]+b[0])/2,f[3][1]*DEPTH,8,1.5,'#172b2744');
  }
  c.restore();
}
function knight(q,x,y,s,rank,bones=false){
  feet(q,x,y,s);c.save();c.translate(x,y);c.scale(s,s);
  paintBamboo(c,q,{rank,bones});c.restore();
}
function showHero(p,x,y,s){
  feet(p.pose,x,y,s);c.save();c.translate(x,y);c.scale(s/HERO_SCALE,s/HERO_SCALE);
  c.translate(-p.x,-p.y*DEPTH);drawHero(c,p);c.restore();
}
function heading(title,sub){
  text('画 中 行   /   听 雨 竹 海',62,42,19,'#677668');
  text(title,57,111,62,ink,'left',brush);seal(325,58,'演武');
  text(sub,381,99,23,'#5b7061');
}
function paint(){
  const {q,label,chapter}=sample(k,views[turn]);
  drawBambooSetting(c,k*STEP,options.quiet);
  if(mode==='art'){
    if(art.naturalWidth)c.drawImage(art,0,0,1440,810);
    text('听 雨 竹 海    /    守 护 四 阶',89,232,24);
    text('青竹剑客',77,336,93,ink,'left',brush);seal(471,272,'听雨');
    text('你看的是我的手，还是我的脚？',87,414,28);
    text('点 击 返 回 演 武',89,719,18);
  }else if(mode==='shade'){
    heading('青竹剑客','二阶至四阶  ·  衣装剪影');
    for(let j=0;j<3;j++){
      const x=284+442*j;
      const stand=sample([96,349,567][j]).q;
      c.save();c.translate(x+111,537);c.scale(1.88,1.88);
      paintBamboo(c,stand,{rank:j+2,silhouette:true});c.restore();
      text(['二阶   短蓑','三阶   长护臂','四阶   断边笠'][j],x,645,33,ink,'center',brush);
      text(['露肩，侧身出剑','护腕延至肘下','笠檐压低，白眼外露'][j],x,693,22,'#587264','center');
    }
    text('点 击 返 回 演 武',720,773,17,'#687664','center');
  }else{
    heading('青竹剑客','听雨一刺');
    text(['壹','贰','叁'][chapter]+'  '+chapters[chapter][1],1371,73,44,ink,'right',brush);
    text(label,1370,112,24,red,'right');
    const solo=options.solo,s=turn>=2?2.26:solo?3.38:2.91,y=turn===2?415:562;
    if(!solo){
      showHero(hero[k],286,562,s);
      text('少侠  ·  直剑',306,629,25,'#715147','center');
    }
    const x=(solo?720:1040)+[1,-1,0,0][turn]*(solo?143:turn===1?150:76);
    knight(q,x,y,s,4,options.bones);
    text(`青竹剑客  ·  ${faces[turn]}`,solo?720:1038,629,25,ink,'center');
    text(chapters[chapter][2],720,692,29,ink,'center');
    for(const [i,[at,name]] of chapters.entries()){
      const x=68+438*i,span=(chapters[i+1]?.[0]??frames)-at;
      line(c,[[x,727],[x+426,727]],'#b2baaa',3);
      if(k>at)line(c,[[x,727],[x+426*clamp((k-at)/span),727]],red,4);
      text('壹贰叁'[i]+'   '+name,x+213,776,26,i===chapter?red:'#53695c','center');
    }
  }
  $('seek').value=k;$('clock').textContent=(k*STEP).toFixed(3)+' 秒 · '+(k+1)+' 帧';
  $('play').textContent=playing&&mode==='play'?'暂停':'播放';
}
function sync(){
  for(const [id,v] of Object.entries({...options,art:mode==='art',shade:mode==='shade'}))$(id).setAttribute('aria-pressed',v);
  $('turn').textContent='转面 · '+faces[turn];paint();
}
function seek(j){mode='play';k=(j%frames+frames)%frames;frac=last=0;playing=false;sync()}
function toggle(){if(mode==='play')playing=!playing;else mode='play';last=0;sync()}
function view(to){mode=mode===to?'play':to;last=0;sync()}
function step(ms){
  if(playing&&mode==='play'&&last){
    frac+=Math.min(ms-last,100)*(options.slow?.5:1)/(STEP*1000);
    const n=Math.floor(frac);frac-=n;
    if(n){k=(k+n)%frames;paint()}
  }
  last=ms;requestAnimationFrame(step);
}
function init(){
  record();$('seek').max=frames-1;
  for(const key of Object.keys(options))$(key).onclick=()=>{options[key]=!options[key];mode='play';sync()};
  $('turn').onclick=()=>{turn=(turn+1)%views.length;mode='play';sync()};
  $('art').onclick=()=>view('art');$('shade').onclick=()=>view('shade');
  $('prev').onclick=()=>seek(k-1);$('next').onclick=()=>seek(k+1);$('play').onclick=toggle;
  $('seek').oninput=e=>seek(+e.target.value);
  canvas.onclick=e=>{
    const r=canvas.getBoundingClientRect(),y=(e.clientY-r.top)*810/r.height,x=(e.clientX-r.left)*1440/r.width;
    if(mode==='play'&&y>711&&x>=68&&x<1372)seek(chapters[Math.floor((x-68)/438)][0]);
    else toggle();
  };
  window.onkeydown=e=>{
    if(e.code==='Space'){e.preventDefault();toggle()}
    if(e.key.startsWith('Arrow')){e.preventDefault();seek(k+(['ArrowDown','ArrowLeft'].includes(e.key)?-1:1))}
    if(/^[123]$/.test(e.key))seek(chapters[Number(e.key)-1][0]);
    if(e.key==='Escape'&&mode!=='play')view('play');
  };
  window.onblur=()=>{playing=false;last=0;paint()};
  document.onvisibilitychange=()=>{if(document.hidden)window.onblur()};
  window.poseAtStep=j=>{seek(j);return {frames,k,chapter:sample(k).chapter}};
  sync();requestAnimationFrame(step);
}
Promise.all([document.fonts.load('62px BambooBrush'),art.decode().catch(()=>{})]).then(init);
