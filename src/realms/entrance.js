import {clamp} from '../math.js';

// One cutscene for the main scroll and the study. Only the caller advances
// time. Decoding an image after dismissal can never begin combat.
export function entrance(host,b,road,duel,controls,minimal,sound){
  host.innerHTML=`<div class="movie"><img class="road" id="pan" alt=""><img class="scene" id="duel" alt="${b.boss}披甲出战">
    <div class="matte"></div><canvas id="dust" width="1440" height="810"></canvas>
    <div class="inscription" id="title"><div class="role">${b.rooms[2][0]}　／　${b.title}</div><h2>${b.boss}<span class="seal">决战</span></h2><div class="quote">${b.line}</div><div class="purpose">此战目的　${b.rooms[2][6]||b.purpose||b.theme}</div></div>
    <div id="ink"></div>${controls}</div>`;
  const parts=Object.fromEntries([...host.querySelectorAll('[id]')].map(node=>[node.id,node]));
  const $=id=>parts[id],forge=b.id==='forge',film={t:0,ready:false,stroke:false};
  $('pan').src=road;$('duel').src=duel;
  Promise.all([$('pan').decode?.(),$('duel').decode?.()]).catch(()=>{}).then(()=>{film.ready=true});
  advance(0);sound('cloth');
  return advance;
  function advance(dt){
    if(film.ready)film.t+=dt;
    const t=film.t,duration=minimal?3.1:5.8,entry=minimal?0:1.38;
    if(t>=duration)return true;
    if(t>entry+.12&&!film.stroke){film.stroke=true;sound('gong',forge?.77:1.08)}
    $('pan').style.transform=minimal?'none':'translateX('+Math.max(0,1-t/1.58)*9+'%)';
    $('duel').style.opacity=+(t>=entry);
    // Reveal the opponent first, then the entire standoff, without distorting the painting.
    const s=minimal?1:clamp((t-entry)/.63),a=100*(1-s);
    $('duel').style.clipPath=s===1?'none':'polygon('+a+'% 0,100% 0,100% 100%,'+(a-18)+'% 100%,'+(a-11)+'% 72%,'+(a-15)+'% 74%,'+(a-4)+'% 38%,'+(a-7)+'% 39%)';
    $('title').style.opacity=clamp((t-entry-.19)/.58);
    $('ink').style.opacity=Math.max(clamp(1-t/.36),minimal?0:clamp(1-Math.abs(t-entry)/.36),clamp(1-(duration-t)/.48));
    if(minimal)return false;
    const c=$('dust').getContext('2d');c.clearRect(0,0,1440,810);
    for(let n=0;n<85;n++){
      const speed=1+(n%7)/6;
      const x=forge?(n*273.4+48*Math.sin(t*speed+n))%1440:1510-(n*207.1+t*speed*198)%1610;
      const y=forge?790-((n*127+t*speed*63)%780):n*133.68%800+Math.sin(t*speed+n)*23;
      c.beginPath();c.ellipse(x,y,forge?2:4*speed,forge?3:1.3,forge?t:.15*Math.sin(n+t),0,Math.PI*2);
      c.fillStyle=forge?'#ffc763b8':n%4?'#fffdeecd':'#aa683b91';c.fill();
    }
    return false;
  }
}
