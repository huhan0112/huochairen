'use strict';
(async()=>{
  const $=id=>document.getElementById(id),R=Riverside;
  const images={},screen=$('screen'),ctx=screen.getContext('2d',{alpha:false});
  const game=R.makePlay(),v=game.v;
  let paint,last=0,mute=false,audio=null;
  function tone(f=392,a=.045){
    if(mute||!window.AudioContext||document.hidden)return;
    try{
      if(!audio){if(!navigator.userActivation?.hasBeenActive)return;audio=new AudioContext()}
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const t=audio.currentTime;
      for(const [mult,gain,delay] of [[1,a,0],[2.001,a*.22,0],[1.5,a*.5,.083]]){
        const osc=audio.createOscillator(),vol=audio.createGain();osc.type='sine';osc.frequency.value=f*mult;
        vol.gain.setValueAtTime(0,t+delay);vol.gain.linearRampToValueAtTime(gain,t+delay+.013);
        vol.gain.exponentialRampToValueAtTime(.0001,t+delay+.61);osc.connect(vol).connect(audio.destination);
        osc.start(t+delay);osc.stop(t+delay+.66);
      }
    }catch{mute=true}
  }
  function draw(){paint(ctx,v)}
  function tick(now){
    if(!document.hidden&&document.hasFocus()&&!v.panel&&(!last||now-last>=1000/60-.5)){
      const dt=last?Math.min(.079,(now-last)*.001):0;last=now;game.update(dt);sync();draw();
    }
    requestAnimationFrame(tick);
  }
  await Promise.all([...Object.entries(PICTURES).map(async([id,url])=>{const image=new Image();image.src=url;await image.decode();images[id]=image}),document.fonts.load('32px ScrollBrush').catch(()=>{})]);
  paint=R.stage(images,FRAMES);v.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const {sync,keys,release}=R.controls(document,game,{draw,tone,muted:()=>mute,setMuted:on=>{mute=on},resetTime:()=>{last=0}});
  document.addEventListener('keydown',keys);document.addEventListener('keyup',e=>{if(e.key==='Control')v.fast=false});
  window.addEventListener('blur',release);document.addEventListener('visibilitychange',release);
  sync();draw();$('loading').hidden=true;requestAnimationFrame(tick);
})().catch(e=>{document.getElementById('loading').textContent='画卷未能展开，请用电脑版 Chrome 或 Edge 重新打开。';console.error(e)});
