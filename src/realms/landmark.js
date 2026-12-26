import {volumeFor} from './journey.js';

// Draw a pass marker at the actual interactable crossing. The map calls
// this only for explored sites, before compositing its fog mask.
export function gateMark(c,kind,x,y,scale,open=false,t=0){
  const forge=kind==='forge',dark=forge?'#422421':'#183135',tile=forge?'#883923':'#386467';
  const trim=forge?'#efaf60':'#e4cd94',cloth=forge?'#b6361c':'#2d7474';
  c.save();c.translate(x,y);c.scale(scale,scale);c.lineJoin='round';
  function shape(color,...pts){
    c.beginPath();for(const p of pts)c.lineTo(...p);
    c.closePath();c.fillStyle=color;c.fill();c.strokeStyle=dark;c.lineWidth=2;c.stroke();
  }
  c.fillStyle='#30231730';c.beginPath();c.ellipse(0,-6,148,30,0,0,Math.PI*2);c.fill();
  for(let i=0;i<4;i++){
    const a=104-i*7,h=-i*9;
    shape(i%2?'#af9f83':'#cfc2a1',[-a,h],[a,h],[a-7,h-10],[7-a,h-10]);
  }
  if(open){
    const glow=c.createRadialGradient(0,-56,1,0,-56,83);
    glow.addColorStop(0,forge?'#ffac39ba':'#9dfcf3bc');glow.addColorStop(1,'#fff0');
    c.fillStyle=glow;c.fillRect(-84,-140,168,168);
  }
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    c.fillStyle=dark;c.fillRect(63,-147,19,122);c.fillRect(98,-167,4,131);
    c.fillStyle=tile;c.fillRect(65,-146,7,114);
    c.fillStyle=trim;for(const h of [-130,-115,-56,-48])c.fillRect(61,h,23,4);
    shape('#a69b86',[53,-21],[59,-42],[88,-42],[94,-21]);
    const f=Math.sin(t*3.5+side)*5;
    shape(cloth,[101,-160],[144,-151+f],[135,-117+f],[150,-83+f],[102,-96]);
    shape(trim,[110,-144],[131,-132+f],[113,-111],[123,-132+f]);
    if(forge){
      shape(dark,[84,-38],[115,-38],[126,-66],[78,-66]);
      shape(open?'#ffb038':'#cc5b29',[86,-68],[93,-86],[99,-78],[108,-103+f],[116,-69]);
    }
    c.restore();
  }
  shape(tile,[-116,-156],[-80,-150],[0,-184],[80,-150],[116,-156],[89,-133],[-89,-133]);
  shape(trim,[-94,-141],[94,-141],[83,-136],[-83,-136]);
  c.fillStyle=dark;c.fillRect(-58,-154,116,38);c.strokeStyle=trim;c.lineWidth=2;c.strokeRect(-54,-150,108,30);
  c.textAlign='center';c.font='bold 24px KaiTi,serif';c.fillStyle='#ffebbb';
  c.fillText(volumeFor(kind).name,0,-127);c.restore();
}
