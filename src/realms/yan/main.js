import {STEP} from '../../math.js';
import {bake,frames} from './pose.js';
import {chapters,duration} from './score.js';
import {paintYan} from './costume.js';
import {background,leaves,compareLabels,dust,wake} from './stage.js';
import {recordHero,paintReference} from './reference.js';

const $=s=>document.querySelector(s);
const canvas=$('canvas'),c=canvas.getContext('2d',{alpha:false});
const main=$('main'),seek=$('#seek'),play=$('#play'),track=$('#track');
const settings={compare:false,bones:false,cloth:true};
const numerals='壹贰叁肆伍陆柒捌';
const round=t=>Math.round(t/STEP);
const wrap=j=>(j%frames+frames)%frames;
const lower=([x,y,z])=>[x,y*.42,z];
function sideView(q){
  const result={...q};
  for(const key of ['hip','neck','head','tip','butt','ferrule','helm','pin'])result[key]=lower(q[key]);
  for(const key of ['L','R','left','right','hair','silk','fringe'])result[key]=q[key].map(lower);
  return result;
}
async function start(){
  const bg=await background();
  const gamePoses=bake(),solo=gamePoses.map(sideView);
  let hero,frame=0,last=-1,playing=true,rate=1,time=0,previous=performance.now();
  function draw(){
    const q=settings.compare?gamePoses[frame]:solo[frame];
    c.drawImage(bg,0,0);leaves(c,q.t);
    c.save();
    if(settings.compare){c.translate(414,531);c.scale(1.76,1.76)}
    else{c.translate(830,main.classList.contains('clean')?663:602);c.scale(3.23,3.23)}
    if(!settings.bones)wake(c,settings.compare?gamePoses:solo,frame);
    dust(c,q);paintYan(c,q,settings);c.restore();
    if(settings.compare){
      hero??=recordHero();
      paintReference(c,hero[frame],1180,531,1.76);
      compareLabels(c);
    }
    let index=0;
    while(index+1<chapters.length&&frame>=round(chapters[index+1][0]))index++;
    if(index!==last){
      for(const [i,el] of [...$('#chapters').children].entries()){
        el.classList.toggle('current',i===index);el.setAttribute('aria-current',String(i===index));
      }
      $('#caption').textContent=chapters[index][2];last=index;
    }
    seek.value=frame;track.style.setProperty('--fill',frame*100/(frames-1)+'%');
    $('#clock').textContent=q.t.toFixed(2)+' / '+duration.toFixed(2)+' s';
    seek.setAttribute('aria-valuetext',chapters[index][1]+' '+q.t.toFixed(2)+' 秒');
  }
  function pause(paused){
    playing=!paused;previous=performance.now();
    play.setAttribute('aria-label',playing?'暂停':'播放');
    play.querySelector('path').setAttribute('d',playing?'M5 3h5v18H5zm9 0h5v18h-5z':'M6 3v18l15-9z');
  }
  function go(j,stop=true){
    frame=wrap(j);time=frame*STEP;if(stop)pause(true);
    draw();previous=performance.now();
  }
  function loop(now){
    if(playing){
      time=(time+Math.max(0,Math.min(.1,(now-previous)*.001))*rate)%duration;
      const j=Math.floor(time/STEP)%frames;
      if(j!==frame){frame=j;draw()}
    }
    previous=now;requestAnimationFrame(loop);
  }
  seek.max=frames-1;seek.oninput=()=>go(Number(seek.value));
  play.onclick=()=>pause(playing);$('#prev').onclick=()=>go(frame-1);$('#next').onclick=()=>go(frame+1);
  for(const [i,[t,label,meaning]] of chapters.entries()){
    const el=document.createElement('button');
    el.innerHTML='<i>'+numerals[i]+'</i>'+label;el.title=meaning+'（'+(i+1)+'）';
    el.onclick=()=>go(round(t),false);$('#chapters').append(el);
    const dot=document.createElement('b');dot.style.left=round(t)*100/(frames-1)+'%';track.prepend(dot);
  }
  const speeds=document.querySelectorAll('[data-rate]');
  for(const el of speeds)el.onclick=()=>{
    rate=Number(el.dataset.rate);for(const b of speeds)b.setAttribute('aria-pressed',String(b===el));
  };
  for(const key of Object.keys(settings)){
    const el=$('#'+key);
    el.onclick=()=>{
      settings[key]=!settings[key];
      el.setAttribute('aria-pressed',String(key==='cloth'?!settings[key]:settings[key]));
      draw();previous=performance.now();
    };
  }
  const clean=()=>{main.classList.toggle('clean');draw()};
  $('#clean').onclick=clean;canvas.onclick=()=>main.classList.contains('clean')?clean():pause(playing);
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)pause(playing)}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();go(frame+(e.key==='ArrowLeft'?-1:1));
    }
    if(e.repeat)return;
    if(/^[1-8]$/.test(e.key))go(round(chapters[Number(e.key)-1][0]),false);
    if(e.code==='KeyC')$('#compare').click();
    if(e.code==='KeyB')$('#bones').click();
    if(e.key==='Escape'&&main.classList.contains('clean'))clean();
  });
  go(0,false);main.classList.add('ready');requestAnimationFrame(loop);
}
start().catch(error=>{console.error(error);$('#status').textContent='画卷未能打开，请使用新版桌面浏览器。'});
