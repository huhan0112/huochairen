import {drawSprite} from './atlas.js';
import {seals} from './treasure.js';

const palettes={
  field:['#d9aa54','#776124'],forest:['#629579','#254d3d'],bamboo:['#5b9e8b','#205347'],
  hills:['#789bb3','#324655'],bowl:['#df915b','#894535']
};
// Small ink plates live in the journal only. The three panels reveal an
// illustration, never any part of the player's real map or hidden anchors.
export function paintLandscape(canvas,{id,rubbings,stamp}){
  canvas.width=416;canvas.height=144;
  const c=canvas.getContext('2d'),[wash,ink]=palettes[id];
  c.fillStyle='#f3e6c8';c.fillRect(0,0,416,144);
  c.save();
  c.beginPath();c.rect(0,0,416*rubbings/3,144);c.clip();
  const sky=c.createLinearGradient(0,0,0,144);
  sky.addColorStop(0,wash+'63');sky.addColorStop(.54,'#fff9e487');sky.addColorStop(1,ink+'69');
  c.fillStyle=sky;c.fillRect(0,0,416,144);
  const sunset=id==='bowl',peaks=id==='hills';
  c.beginPath();c.arc(sunset?208:279,sunset?59:35,sunset?31:16,0,Math.PI*2);
  c.fillStyle=sunset?'#c85735':'#f8eccd';c.fill();
  for(let row=0;row<3;row++){
    c.beginPath();c.moveTo(0,144);
    for(let x=0;x<=420;x+=4){
      const u=x/64+row*7.6,h=Math.sin(u*2.4)+Math.sin(u*4.05)*.4+Math.sin(u*13)*.14;
      c.lineTo(x,76+row*16+h*(peaks?20:9)-(sunset?Math.abs(x-208)*.16:0));
    }
    c.lineTo(420,144);c.fillStyle=ink+['29','42','54'][row];c.fill();
  }
  const brush=(x,y,u,v,w)=>{
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.strokeStyle=ink;c.stroke();
  };
  c.globalAlpha=.75;
  if(id==='field')for(let i=0;i<23;i++){
    const x=(i*73)%343-12,h=17+(i*31)%56;
    brush(x,144,x+16,144-h,1.4);brush(x+16,144-h,x+31,134-h,4);
  }
  if(id==='forest'||id==='bamboo')for(let i=0;i<8;i++){
    const x=i*47+12,h=50+(i*53)%77;
    brush(x,146,x-7,144-h,3);
    for(let j=1;j<=5;j++){
      const y=144-h+j*8;
      if(id==='forest'){
        c.beginPath();c.moveTo(x-7,y-12);c.lineTo(x-7-j*4,y+6);c.lineTo(x+j*4,y+8);
        c.fillStyle=ink;c.fill();
      }else{
        const side=(j+i)%2?1:-1;
        brush(x-5,y,x+side*21,y-11,1.6);
        brush(x+side*13,y-7,x+side*32,y,3.6);
      }
    }
  }
  c.globalAlpha=.93;
  drawSprite(c,id+'_l_a',peaks?90:55,139,{width:peaks?198:118});
  drawSprite(c,id+'_m_b',326,142,{width:137});
  c.restore();
  for(let n=rubbings;n<3;n++){
    const x=(n+.5)*416/3;
    c.strokeStyle=ink+'44';c.strokeRect(x-62,7,124,130);
    c.fillStyle=ink+'91';c.font='26px KaiTi,serif';c.textAlign='center';c.fillText('待拓',x,81);
  }
  if(stamp){
    c.save();c.translate(379,44);c.rotate(-.055);
    c.fillStyle='#8b341e';c.fillRect(-21,-35,42,70);
    c.strokeStyle=c.fillStyle='#ffe096';c.lineWidth=2;c.strokeRect(-18,-32,36,64);
    c.font='bold 26px KaiTi,serif';c.textAlign='center';
    c.fillText(seals[id][0],0,-4);c.fillText(seals[id][1],0,24);c.restore();
  }
}
