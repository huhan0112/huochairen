import reference from '../art/wind-armored.png';
import {bake,portrait} from './pose.js';
import {paintYan} from './costume.js';
import {write} from './stage.js';
import {offscreen,line} from '../../paint.js';

const cardW=728,cardH=536,top=184;
const gold='#ab9165',ink='#193a38',red='#963522';
export async function createStudy(bg,sideView){
  const art=new Image();art.src=reference;await art.decode();
  const page=offscreen(1600,900),c=page.getContext('2d');
  c.drawImage(bg,0,0);c.fillStyle='#faf5e9e8';c.fillRect(0,0,1600,900);
  c.drawImage(bg,0,0,295,155,0,0,295,155);
  const g=c.createLinearGradient(0,120,0,162);
  g.addColorStop(0,'#f8f5e900');g.addColorStop(1,'#f8f5e9');
  c.fillStyle=g;c.fillRect(0,136,295,30);
  write(c,'守崖将 · 回风枪',62,149,23);
  line(c,[[305,57],[305,129]],gold,1.15);
  write(c,'衣 甲 对 照',337,91,35,ink);
  write(c,'止 马 台     /     白 缨   ·   金 鳞   ·   绛 披',339,128,18,'#826942');
  for(const [x,label,sub] of [[54,'首领登场原画','断 风 崖    ·    原 画 局 部'],[818,'燕回定势','演 武 模 型    ·    实 时 绘 制']]){
    c.strokeStyle=gold;c.lineWidth=1;c.strokeRect(x-5,top-5,cardW+10,cardH+10);
    if(x===54){
      // Show the original, already shipped painting at its natural aspect.
      c.drawImage(art,1034,233,634,634*cardH/cardW,x,top,cardW,cardH);
    }else c.drawImage(bg,334,67,919,919*cardH/cardW,x,top,cardW,cardH);
    for(const u of [-1,1]){
      const a=x+cardW/2+u*145;
      line(c,[[a,777],[a+u*88,777]],'#ad935da3',1);
      c.save();c.translate(a,777);c.rotate(Math.PI/4);c.fillStyle=gold;c.fillRect(-3,-3,6,6);c.restore();
    }
    write(c,label,x+cardW/2,791,39,ink,'center','YanBrush,KaiTi,serif');
    write(c,sub,x+cardW/2,839,19,red,'center');
  }
  const poses=bake(portrait).map(sideView);
  return (ctx,frame)=>{
    ctx.drawImage(page,0,0);
    ctx.save();ctx.beginPath();ctx.rect(818,top,cardW,cardH);ctx.clip();
    ctx.translate(1090,647);ctx.scale(-3.21,3.21);
    paintYan(ctx,poses[frame],{cloth:true,bones:false});
    ctx.restore();
  };
}
