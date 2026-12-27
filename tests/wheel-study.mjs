// Run from the project root. This isolated motion viewer has no storage or game menu.
import {localBuild} from '../scripts/bundle.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';
const out=process.argv[2]||'dist/checks/wheel/motion.html';
const {outputFiles}=await localBuild({stdin:{resolveDir:process.cwd(),contents:`
import {Game,NEUTRAL} from './src/game.js';
import {dressParts} from './src/attire.js';
import {setLook} from './src/drape.js';
import {drawHero,heroShadow} from './src/swordsman.js';
import {STEP,DEPTH} from './src/math.js';
const $=id=>document.getElementById(id),c=$('sheet').getContext('2d');
const beats=['向上跑','向下跑','向左跑','向右跑','急转回身','翻滚','出剑','收剑','弹反','受击'];
const duration=120*beats.length;
let actors,tick,playing=!location.search.includes('capture'),rate=1,prev=0,fraction=0;
function make(armour){
  const g=new Game({quiet:true,seed:'wheel'}),p=g.p;
  g.land.stream=()=>{};g.land.tree.clear();g.land.animals=[];g.land.props=[];
  if(armour){dressParts(p,[-1,1,-1,-1,-1,-1],[0,2]);setLook(p,2)}
  for(let k=0;k<65;k++)g.tick(STEP,{...NEUTRAL,aim:-Math.PI/2,my:-1});
  return g;
}
function step(g,k){
  const n=Math.floor(k/120),t=k%120,p=g.p;
  const a=[-.5,.5,1,0,t<45?-.5:.5,1,0,0,0,0][n]*Math.PI;
  const input={...NEUTRAL,aim:a};
  if(n<=5){input.mx=Math.cos(a);input.my=Math.sin(a)}
  if(n===5&&t===18)input.evade='roll';
  if(n===6&&t<88)input.fire=true;
  if(n===8&&t===25)input.guard=true;
  g.tick(STEP,input);
  if(n===8&&t===40||n===9&&t===27)g.wound({x:p.x+30,y:p.y,cause:'arrow'});
}
function text(s,x,y,size,color='#213d3b',align='center',font='KaiTi,serif'){
  c.fillStyle=color;c.font=size+'px '+font;c.textAlign=align;c.fillText(s,x,y);
}
function paint(){
  const bg=c.createLinearGradient(0,0,0,810);bg.addColorStop(0,'#f8f5ea');bg.addColorStop(1,'#e8e4d3');
  c.fillStyle=bg;c.fillRect(0,0,1440,810);
  c.fillStyle='#a74430';c.fillRect(64,48,6,50);
  text('汲水轮甲',90,88,43,'#1c3f3d','left');text('墨门机关   /   甲衣',292,85,20,'#6d735f','left');
  const n=Math.floor(tick/120);
  text(String(n+1).padStart(2,'0')+'    '+beats[n],1374,85,30,'#893a2d','right');
  c.fillStyle='#ccc7b3';c.fillRect(64,126,1312,1);c.fillRect(720,156,1,496);
  for(const [i,g] of actors.entries()){
    const p=g.p,x=360+720*i;
    const center=()=>{c.translate(x,505);c.scale(2.98,2.98);c.translate(-p.x,-p.y*DEPTH)};
    c.save();center();heroShadow(c,p);c.restore();
    const fade=c.createLinearGradient(0,538,0,600);fade.addColorStop(0,"#ece9db00");fade.addColorStop(1,"#ece8d9");
    c.fillStyle=fade;c.fillRect(i*720,538,720,62);
    c.save();c.beginPath();c.rect(i*720,600,720,210);c.clip();
    c.fillStyle=bg;c.fillRect(0,0,1440,810);c.restore();
    c.save();center();drawHero(c,p);c.restore();
    text(i?'汲水轮甲':'原身',x,644,29);
  }
  for(let i=0;i<beats.length;i++){
    const x=64+i*132;
    c.fillStyle='#d2cbb6';c.fillRect(x,702,123,4);
    c.fillStyle='#a74430';c.fillRect(x,702,123*Math.min(1,Math.max(0,tick/120-i)),4);
    text(beats[i],x+61,749,22,i===n?'#a13e2d':'#686c5a');
  }
  $('time').textContent=(tick/120).toFixed(3)+' 秒    ·    第 '+(tick+1)+' / '+duration+' 步';
  $('seek').value=tick;$('pause').textContent=playing?'暂停':'播放';
}
function seek(k){
  k=(k%duration+duration)%duration;
  if(!actors||k<tick){actors=[make(false),make(true)];tick=0}
  while(tick<k){for(const g of actors)step(g,tick);tick++}
  paint();
}
function move(k){playing=false;fraction=0;seek(k)}
function toggle(){playing=!playing;prev=0;paint()}
$('pause').onclick=toggle;$('prev').onclick=()=>move(tick-1);$('next').onclick=()=>move(tick+1);
$('speed').onclick=()=>{rate=rate===1?.5:1;$('speed').textContent=rate===1?'半速':'原速'};
$('seek').oninput=e=>move(+e.target.value);
$('sheet').onclick=e=>{
  const rect=e.target.getBoundingClientRect(),x=(e.clientX-rect.left)*1440/rect.width;
  if((e.clientY-rect.top)*810/rect.height>675&&x>=64&&x<1376)move(Math.floor((x-64)/132)*120);
  else toggle();
};
window.onkeydown=e=>{
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(tick+(e.key==='ArrowLeft'?-1:1))}
};
function frame(ms){
  if(playing&&prev){fraction+=Math.min(120,ms-prev)*rate*.12;const steps=Math.floor(fraction);fraction-=steps;if(steps)seek(tick+steps)}
  prev=ms;requestAnimationFrame(frame);
}
window.poseAtStep=k=>{move(k);return actors.map(g=>({rolls:g.stats.rolls,parries:g.stats.parries,hurt:g.stats.hurt,style:g.p.style}))};
seek(0);requestAnimationFrame(frame);`},bundle:true,write:false,format:'iife',loader:{'.png':'empty'}});
await mkdir(dirname(out),{recursive:true});
await writeFile(out,`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>画中行 · 汲水轮甲动作对照</title>
<style>*{box-sizing:border-box}body{margin:0;background:#182f2e;color:#eee8d5;font:15px 'Microsoft YaHei',sans-serif}main{width:min(100%,1440px,calc((100vh - 105px)*16/9));margin:0 auto}canvas{display:block;width:100%;cursor:pointer}nav{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px}button{color:inherit;background:#264846;border:1px solid #82968c;border-radius:3px;padding:7px 14px;cursor:pointer}button:hover{background:#3c6158}input{accent-color:#ce7957;min-width:140px;flex:1}output{min-width:215px;text-align:right;font-variant-numeric:tabular-nums}small{display:block;text-align:center;color:#b4c8bc}@media(max-width:800px){main{width:100%}}</style>
<main><canvas id="sheet" width="1440" height="810" aria-label="同一输入，左侧原身，右侧汲水轮甲"></canvas><nav><button id="pause">暂停</button><button id="speed">半速</button><button id="prev">上一步</button><button id="next">下一步</button><input type="range" min="0" max="1199" id="seek" aria-label="动作进度"><output id="time"></output></nav><small>空格播放或暂停　 ·　 左右键逐步查看　 ·　 点击画面下方动作名跳转　 ·　 120 步 / 秒</small></main><script>${outputFiles[0].text.replaceAll('</script>','<\\/script>')}</script></html>`);
console.log(out);
