// The main build provides one isolated manifest. Practice and the standalone
// seal never include its 55 source sheets. Keep only screen-sized plates in RAM.
const frames=typeof INK_JIANGHU==='undefined'?{}:INK_JIANGHU.frames;
const cache=new Map();
const surfaceMarks=new Map();
const pending=new Map();
export const definition=id=>frames[id];
export const plateFor=id=>cache.get(id);
export const catalogue=()=>Object.values(frames);
export function loadBook(native=new Set(),group='all'){
  if(typeof INK_JIANGHU==='undefined')return Promise.resolve();
  if(pending.has(group))return pending.get(group);
  const urls=INK_JIANGHU.urls;
  const byIndex=urls.map(()=>[]);
  for(const f of catalogue())byIndex[f.image].push(f);
  let next=0;
  async function worker(){
    while(next<urls.length){
      const i=next++,image=new Image();
      const combat=byIndex[i][0].sheet==='combat';
      if(group!=='all'&&combat!==(group==='combat')||byIndex[i].every(f=>cache.has(f.id)))continue;
      image.src=urls[i];await image.decode();
      for(const f of byIndex[i]){
        const [sx,sy,w,h]=f.rect;
        const limit=f.group==='guard'||f.id==='paper'?1024:
          f.sheet==='characters'||f.sheet==='actors'||f.sheet==='effect'?420:
          f.sheet==='combat'?340:292;
        const scale=native.has(f.id)?1:Math.min(1,limit/Math.max(w,h));
        const plate=document.createElement('canvas');
        plate.width=Math.ceil(w*scale);plate.height=Math.ceil(h*scale);
        const c=plate.getContext('2d',{willReadFrequently:true});
        c.imageSmoothingQuality='high';
        // Only the listed source rectangles belong to this pose. A single
        // bounding-box read also catches a neighbouring sword or sleeve.
        for(const [x,y,sw,sh] of f.parts||[[0,0,w,h]]){
          const x0=Math.round(x*plate.width/w),y0=Math.round(y*plate.height/h);
          c.drawImage(image,sx+x,sy+y,sw,sh,x0,y0,
            Math.round((x+sw)*plate.width/w)-x0,Math.round((y+sh)*plate.height/h)-y0);
        }
        cache.set(f.id,plate);
      }
      image.removeAttribute('src');
    }
  }
  const task=Promise.allSettled([worker(),worker(),worker()]).then(results=>{
    const fail=results.find(r=>r.status==='rejected');
    if(fail){pending.delete(group);throw fail.reason}
  });
  pending.set(group,task);return task;
}
export function drawSprite(c,id,x,y,{width,height,scale,flip=false,pivot,alpha=1}={}){
  const f=frames[id],img=cache.get(id);
  if(!img||!f||alpha<=0)return false;
  const [,,w,h]=f.rect,[u,v]=pivot||f.pivot;
  const s=scale??(height?height/h:width?width/w:1);
  if(alpha!==1||flip){
    c.save();c.globalAlpha*=alpha;
    if(flip){c.translate(x,0);c.scale(-1,1);x=0}
  }
  c.drawImage(img,x-u*s,y-v*s,w*s,h*s);
  if(alpha!==1||flip)c.restore();
  return true;
}
// Cache a small number of paint masks per illustration. Use the exact same
// alpha, pivot and destination rect as the plate, including its blank margins.
export function drawSurface(c,id,scale,mark,opacity,paint){
  const f=frames[id],img=cache.get(id);
  if(!img||opacity<=0)return;
  const key=id+'/'+mark;
  let mask=surfaceMarks.get(key);
  if(!mask){
    mask=document.createElement('canvas');
    mask.width=img.width;mask.height=img.height;
    const ctx=mask.getContext('2d');
    paint(ctx,mask.width,mask.height,mark);
    ctx.globalCompositeOperation='destination-in';
    ctx.drawImage(img,0,0);
    surfaceMarks.set(key,mask);
  }
  const [,,w,h]=f.rect,[u,v]=f.pivot;
  c.save();c.globalAlpha*=opacity;
  c.drawImage(mask,-u*scale,-v*scale,w*scale,h*scale);
  c.restore();
}
export function paintSprite(c,id,x,y,width,height){
  const f=frames[id],img=cache.get(id);
  if(!img||!f)return false;
  const [,,w,h]=f.rect,s=Math.min(width/w,height/h);
  c.drawImage(img,x+(width-w*s)/2,y+(height-h*s)/2,w*s,h*s);
  return true;
}
export function drawChest(c,tier,x,y,width,open=false,bloom=0,bonus=false){
  const state=open?(bloom>0?'bloom':'open'):'closed';
  const id='chest-'+tier+'-'+state,f=definition(id);
  if(!f)return;
  const s=width/f.baseWidth;
  drawSprite(c,id,x,y,{scale:s});
  if(bloom>0&&bonus)drawSprite(c,'chest-bonus',x+(f.mouth[0]-f.pivot[0])*s,y+(f.mouth[1]-f.pivot[1])*s,
    {width:width*definition('chest-bonus').relativeWidth,alpha:Math.min(1,3*bloom)});
}
